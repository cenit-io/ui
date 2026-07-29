#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const uiUrl = process.env.CENIT_UI_URL || 'http://localhost:3002';
const serverUrl = process.env.CENIT_SERVER_URL || 'http://localhost:3000';
const email = process.env.CENIT_E2E_EMAIL || 'support@cenit.io';
const password = process.env.CENIT_E2E_PASSWORD || 'password';
const outputDir = process.env.CENIT_E2E_OUTPUT_DIR || path.resolve(process.cwd(), 'output/playwright');
const stamp = process.env.CENIT_E2E_TIMESTAMP || new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);

const namespaceName = process.env.CENIT_E2E_JOURNEY_NAMESPACE || 'E2E_USER_JOURNEY';
const dataTypeName = process.env.CENIT_E2E_JOURNEY_DATATYPE_NAME || 'Contact';
const recordNameOne = process.env.CENIT_E2E_JOURNEY_RECORD_ONE || 'John Journey E2E';
const recordNameTwo = process.env.CENIT_E2E_JOURNEY_RECORD_TWO || 'Jane Journey E2E';
const recordCollection = process.env.CENIT_E2E_JOURNEY_RECORD_COLLECTION || `${dataTypeName}s`;
const headed = process.env.CENIT_E2E_HEADED === '1';
const cleanupEnabled = process.env.CENIT_E2E_CLEANUP !== '0';
const authStateFile = process.env.CENIT_E2E_AUTH_STATE_FILE || '';

const screenshotFile = path.join(outputDir, `cenit-ui-user-journey-${stamp}.png`);
const cleanupScreenshotFile = path.join(outputDir, `cenit-ui-user-journey-cleanup-${stamp}.png`);
const stateFile = path.join(outputDir, `cenit-ui-user-journey-auth-state-${stamp}.json`);
const reportFile = path.join(outputDir, `cenit-ui-user-journey-${stamp}.txt`);
const failedScreenshotFile = path.join(outputDir, `cenit-ui-user-journey-failed-${stamp}.png`);
const failedReportFile = path.join(outputDir, `cenit-ui-user-journey-failed-${stamp}.txt`);
const failedDomFile = path.join(outputDir, `cenit-ui-user-journey-failed-${stamp}.html`);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isSignIn = (page) => /\/users\/sign_in/.test(page.url());
const isOAuth = (page) => /\/oauth\/authorize/.test(page.url());
const hasOauthCallbackCode = (page) => {
  try {
    const url = new URL(page.url());
    return url.origin === new URL(uiUrl).origin && url.searchParams.has('code');
  } catch (_) {
    return false;
  }
};

const hasTextInCurrentPanel = async (page, regex) => {
  const panel = await resolveWorkPanel(page);
  const match = panel.getByText(regex).first();
  return match.isVisible().catch(() => false);
};

const isAppShellVisible = async (page) => {
  const hasDocumentTypes = await page.getByRole('button', { name: /Document Types/i }).first().isVisible().catch(() => false);
  const hasRecent = await page.getByRole('button', { name: 'Recent' }).first().isVisible().catch(() => false);
  const hasBanner = await page.getByRole('banner').first().isVisible().catch(() => false);
  const hasAvatar = await page.locator('.MuiAvatar-root').first().isVisible().catch(() => false);
  const hasNav = await page.locator('nav').first().isVisible().catch(() => false);
  const hasMenuHeading = await page.getByRole('heading', { name: /^Menu$/i }).first().isVisible().catch(() => false);
  return hasDocumentTypes || hasRecent || hasBanner || hasAvatar || hasNav || hasMenuHeading;
};

async function clickOAuthApproval(page) {
  const button = page.getByRole('button', { name: /(allow|authorize|approve|grant)/i }).first();
  if (!(await button.isVisible().catch(() => false))) return false;
  const enabled = await button.isEnabled().catch(() => false);
  if (!enabled) return false;

  await button.click().catch(() => null);
  await page.waitForURL(
    (url) =>
      /\/oauth\/authorize/.test(url.href) ||
      /\/users\/sign_in/.test(url.href) ||
      (url.origin === new URL(uiUrl).origin && url.searchParams.has('code')) ||
      url.href.startsWith(uiUrl) ||
      url.href.startsWith(serverUrl),
    { timeout: 15000 }
  ).catch(() => null);
  return true;
}

async function performDirectServerLogin(page) {
  const signInUrl = `${serverUrl.replace(/\/$/, '')}/users/sign_in`;
  await page.goto(signInUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);

  const emailField = page.getByRole('textbox', { name: 'Email' });
  if (!(await emailField.isVisible().catch(() => false))) return false;

  await emailField.fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL(
    (url) =>
      /\/oauth\/authorize/.test(url.href) ||
      /\/users\/sign_in/.test(url.href) ||
      url.href.startsWith(uiUrl) ||
      url.href.startsWith(serverUrl),
    { timeout: 15000 }
  ).catch(() => null);

  if (isOAuth(page)) {
    await clickOAuthApproval(page);
  }

  if (page.url().startsWith(serverUrl) && !isOAuth(page) && !isSignIn(page)) {
    const adminUrl = `${serverUrl.replace(/\/$/, '')}/app/admin`;
    await page.goto(adminUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
    await page.waitForTimeout(1000);
    if (isOAuth(page)) {
      await clickOAuthApproval(page);
    }
  }

  if (hasOauthCallbackCode(page)) {
    await page.goto(uiUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
    await page.waitForTimeout(1200);
  }

  return isAppShellVisible(page);
}

async function recoverFromServerLanding(page) {
  const onServer = page.url().startsWith(serverUrl);
  if (!onServer || isSignIn(page) || isOAuth(page)) return false;

  const adminUrl = `${serverUrl.replace(/\/$/, '')}/app/admin`;
  await page.goto(adminUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
  await page.waitForURL(
    (url) =>
      /\/oauth\/authorize/.test(url.href) ||
      /\/users\/sign_in/.test(url.href) ||
      url.href.startsWith(uiUrl) ||
      url.href.startsWith(serverUrl),
    { timeout: 15000 }
  ).catch(() => null);
  if (isSignIn(page) || isOAuth(page) || page.url().includes('/app/admin')) return true;

  await page.goto(uiUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
  await page.waitForTimeout(1000);
  return true;
}

async function resolveWorkPanel(page) {
  const panels = page.locator('div[data-swipeable="true"][aria-hidden="false"]');
  const count = await panels.count();
  if (!count) return page.locator('body');

  let bestIndex = 0;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < count; i += 1) {
    const panel = panels.nth(i);
    const box = await panel.boundingBox().catch(() => null);
    if (!box) continue;

    const score = Math.abs(box.x) + Math.abs(box.y - 100);
    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return panels.nth(bestIndex);
}

async function clickNamedButtonInPanel(page, nameMatcher, prefer = 'first') {
  const panel = await resolveWorkPanel(page);
  const locator = panel.getByRole('button', { name: nameMatcher });
  const count = await locator.count();
  if (!count) throw new Error(`Panel button not found: ${String(nameMatcher)}`);

  const indexes = [...Array(count).keys()];
  if (prefer === 'last') indexes.reverse();

  for (const i of indexes) {
    const button = locator.nth(i);
    const visible = await button.isVisible().catch(() => false);
    const enabled = await button.isEnabled().catch(() => false);
    if (visible && enabled) {
      await button.click();
      return;
    }
  }
  throw new Error(`No clickable panel button found: ${String(nameMatcher)}`);
}

async function fillEditableTextboxInPanel(page, roleName, value, exact = false) {
  const panel = await resolveWorkPanel(page);
  const locator = panel.getByRole('textbox', { name: roleName, exact });
  const count = await locator.count();
  if (!count) throw new Error(`Panel textbox not found: ${roleName}`);

  for (let i = 0; i < count; i += 1) {
    const box = locator.nth(i);
    const visible = await box.isVisible().catch(() => false);
    const editable = await box.isEditable().catch(() => false);
    if (visible && editable) {
      await box.fill(value);
      return;
    }
  }
  throw new Error(`No editable panel textbox found for: ${roleName}`);
}

async function hasEditableTextboxInPanel(page, roleName, exact = false) {
  const panel = await resolveWorkPanel(page);
  const locator = panel.getByRole('textbox', { name: roleName, exact });
  const count = await locator.count();
  for (let i = 0; i < count; i += 1) {
    const box = locator.nth(i);
    const visible = await box.isVisible().catch(() => false);
    const editable = await box.isEditable().catch(() => false);
    if (visible && editable) return true;
  }
  return false;
}

async function clickWorkspaceTab(page, nameMatcher, prefer = 'last') {
  const tabs = page.locator('header .MuiTabs-flexContainer button');
  const count = await tabs.count();
  const indexes = [...Array(count).keys()];
  if (prefer === 'last') indexes.reverse();

  for (const i of indexes) {
    const tab = tabs.nth(i);
    const visible = await tab.isVisible().catch(() => false);
    if (!visible) continue;
    const text = ((await tab.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    if (nameMatcher.test(text)) {
      await tab.click();
      await page.waitForTimeout(500);
      return true;
    }
  }
  return false;
}

async function openDeleteAndConfirmInPanel(page, resourceLabel) {
  await clickNamedButtonInPanel(page, /^Delete$/i, 'first');

  let panel = await resolveWorkPanel(page);
  const deleteInput = panel.getByPlaceholder(/permanently delete/i).first();
  const sureButton = panel.getByRole('button', { name: /yes[, ]*i'?m sure!?/i }).first();

  let hasTypedConfirm = false;
  let hasSureButton = false;
  for (let attempt = 1; attempt <= 40; attempt += 1) {
    hasTypedConfirm = await deleteInput.isVisible().catch(() => false);
    hasSureButton = await sureButton.isVisible().catch(() => false);
    if (hasTypedConfirm || hasSureButton) break;
    await page.waitForTimeout(250);
    panel = await resolveWorkPanel(page);
  }

  if (hasTypedConfirm) {
    await deleteInput.fill('permanently delete');
    const confirmDelete = panel.locator('button', { hasText: /^Delete$/i }).first();
    await confirmDelete.waitFor({ timeout: 10000 });
    await confirmDelete.click();
  } else if (hasSureButton) {
    await sureButton.click();
  } else {
    throw new Error(`Cleanup failed for ${resourceLabel}: no supported delete confirmation control appeared.`);
  }

  await page.getByRole('heading', { name: /Successfully/i }).last().waitFor({ timeout: 10000 }).catch(() => null);
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    const currentPanel = await resolveWorkPanel(page);
    const stillDeleteView = await currentPanel.getByRole('heading', { name: /\|\s*Delete$/i }).first().isVisible().catch(() => false);
    if (!stillDeleteView) return;
    await page.waitForTimeout(250);
  }

  throw new Error(`Cleanup failed for ${resourceLabel}: delete confirmation screen is still visible.`);
}

async function closeTopTabs(page, max = 120) {
  for (let step = 0; step < max; step += 1) {
    const closeButtons = page.getByRole('button', { name: /^close$/i });
    const count = await closeButtons.count();
    let clicked = false;

    for (let i = 0; i < count; i += 1) {
      const button = closeButtons.nth(i);
      const visible = await button.isVisible().catch(() => false);
      if (!visible) continue;

      const box = await button.boundingBox().catch(() => null);
      if (!box || box.y > 140) continue;

      await button.click({ timeout: 10000 }).catch(() => null);
      await page.waitForTimeout(200);
      clicked = true;
      break;
    }

    if (!clicked) return;
  }
}

async function getActiveWorkspaceHeadingText(page) {
  const panel = await resolveWorkPanel(page);
  const headingCandidates = panel.locator('h6,h5,h4');
  const count = await headingCandidates.count();
  for (let i = 0; i < count; i += 1) {
    const heading = headingCandidates.nth(i);
    const visible = await heading.isVisible().catch(() => false);
    if (!visible) continue;
    const box = await heading.boundingBox().catch(() => null);
    if (!box || box.x < 280 || box.y > 220) continue;
    const text = ((await heading.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    if (text) return text;
  }
  return '';
}

async function clickToolbarActionByLabel(page, labelRegex) {
  const candidates = page.locator('button[aria-label],button[title]');
  const count = await candidates.count();
  for (let i = 0; i < count; i += 1) {
    const button = candidates.nth(i);
    if (!(await button.isVisible().catch(() => false))) continue;
    const label = (await button.getAttribute('aria-label').catch(() => null))
      || (await button.getAttribute('title').catch(() => null))
      || '';
    if (!labelRegex.test(label)) continue;
    const box = await button.boundingBox().catch(() => null);
    if (!box || box.x <= 320 || box.y >= 260) continue;
    await button.click({ force: true });
    return true;
  }
  return false;
}

async function openDocumentTypes(page) {
  const isInDocumentTypes = async () => {
    const text = await getActiveWorkspaceHeadingText(page);
    if (/\b(Document Types|Jsondatatypes)\b/i.test(text)) return true;

    const panel = await resolveWorkPanel(page);
    const requiredColumns = ['Namespace', 'Name', 'Slug'];
    const columnMatches = await Promise.all(
      requiredColumns.map(column =>
        panel.getByRole('columnheader', { name: column, exact: true }).isVisible().catch(() => false)
      )
    );
    const hasNewAction = await panel
      .getByRole('button', { name: /^New$/i })
      .isVisible()
      .catch(() => false);
    return columnMatches.every(Boolean) && hasNewAction;
  };

  for (let attempt = 1; attempt <= 8; attempt += 1) {
    if (await isInDocumentTypes()) return;
    await clickWorkspaceTab(page, /^Document Types$/i, 'last').catch(() => false);
    await page.waitForTimeout(350);
    if (await isInDocumentTypes()) return;

    const dataCandidates = [
      page.getByRole('button', { name: /^Data$/i }),
      page.locator('li').filter({ hasText: /^Data$/i }),
      page.getByText(/^Data$/i),
    ];
    for (const candidates of dataCandidates) {
      const count = await candidates.count().catch(() => 0);
      for (let i = 0; i < count; i += 1) {
        const item = candidates.nth(i);
        if (!(await item.isVisible().catch(() => false))) continue;
        await item.click({ force: true }).catch(() => null);
        await page.waitForTimeout(200);
        break;
      }
    }

    const documentTypeCandidates = [
      page.getByRole('button', { name: /^Document Types$/i }),
      page.getByRole('listitem').filter({ hasText: /^Document Types$/i }),
      page.locator('li').filter({ hasText: /^Document Types$/i }),
      page.getByText(/^Document Types$/i),
    ];
    for (const candidates of documentTypeCandidates) {
      const count = await candidates.count().catch(() => 0);
      for (let i = 0; i < count; i += 1) {
        const item = candidates.nth(i);
        if (!(await item.isVisible().catch(() => false))) continue;
        const box = await item.boundingBox().catch(() => null);
        if (box && box.x > 320) continue;
        await item.click({ force: true }).catch(() => null);
        await page.waitForTimeout(300);
        break;
      }
    }

    await clickToolbarActionByLabel(page, /^List$/i).catch(() => false);
    await page.waitForTimeout(600);
    if (await isInDocumentTypes()) return;
  }

  throw new Error('Could not activate the Document Types collection.');
}

async function openDataTypeNewForm(page) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await openDocumentTypes(page);
    await clickNamedButtonInPanel(page, /^List$/i, 'first').catch(() => null);
    await page.waitForTimeout(500);
    await clickNamedButtonInPanel(page, /^New$/i, 'first');
    await page.waitForTimeout(700);
    if (await hasEditableTextboxInPanel(page, 'Namespace')) return;
  }
  throw new Error('Could not open editable Document Type new form after retries.');
}

async function openDataTypeShowByList(page) {
  await openDocumentTypes(page);
  await clickNamedButtonInPanel(page, /^List$/i, 'first').catch(() => null);
  await page.waitForTimeout(500);

  const panel = await resolveWorkPanel(page);
  const existingRow = panel.locator('tr').filter({ hasText: namespaceName }).filter({ hasText: dataTypeName }).first();
  const rowVisible = await existingRow.isVisible().catch(() => false);
  if (!rowVisible) throw new Error(`Data type not found in list: ${namespaceName} | ${dataTypeName}`);

  const rowCheckbox = existingRow.getByRole('checkbox').first();
  if (await rowCheckbox.isVisible().catch(() => false)) {
    await rowCheckbox.click();
  }

  await clickNamedButtonInPanel(page, /^Show$/i, 'first');
  await page.waitForTimeout(500);
}

async function deleteExistingDataTypeIfPresent(page) {
  await openDocumentTypes(page);
  await clickNamedButtonInPanel(page, /^List$/i, 'first').catch(() => null);
  await page.waitForTimeout(500);

  const panel = await resolveWorkPanel(page);
  const existingRow = panel.locator('tr').filter({ hasText: namespaceName }).filter({ hasText: dataTypeName }).first();
  const rowVisible = await existingRow.isVisible().catch(() => false);
  if (!rowVisible) return false;

  const rowCheckbox = existingRow.getByRole('checkbox').first();
  if (await rowCheckbox.isVisible().catch(() => false)) {
    await rowCheckbox.click();
  }

  await openDeleteAndConfirmInPanel(page, `existing data type '${namespaceName} | ${dataTypeName}'`);
  return true;
}

async function ensureAuthenticated(page) {
  await page.waitForURL(
    (url) =>
      url.href.startsWith(uiUrl) ||
      url.href.startsWith(serverUrl) ||
      /\/users\/sign_in/.test(url.href) ||
      /\/oauth\/authorize/.test(url.href),
    { timeout: 15000 }
  ).catch(() => null);

  let oauthStreak = 0;
  for (let attempt = 1; attempt <= 40; attempt += 1) {
    await page.waitForTimeout(1200);

    if (await isAppShellVisible(page)) return;

    if (await recoverFromServerLanding(page)) {
      if (await isAppShellVisible(page)) return;
      if (attempt % 2 === 0 && (await performDirectServerLogin(page))) return;
      continue;
    }

    if (hasOauthCallbackCode(page)) {
      await page.waitForTimeout(1200);
      if (await isAppShellVisible(page)) return;
      await page.goto(uiUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
      await page.waitForTimeout(1000);
      if (await isAppShellVisible(page)) return;
    }

    const emailVisible = await page.getByRole('textbox', { name: 'Email' }).isVisible().catch(() => false);
    if (emailVisible || isSignIn(page)) {
      oauthStreak = 0;
      await page.getByRole('textbox', { name: 'Email' }).fill(email);
      await page.getByRole('textbox', { name: 'Password' }).fill(password);
      await page.getByRole('button', { name: /log in/i }).click();
      await page.waitForURL(
        (url) =>
          /\/oauth\/authorize/.test(url.href) ||
          url.href.startsWith(uiUrl) ||
          url.href.startsWith(serverUrl) ||
          /\/users\/sign_in/.test(url.href),
        { timeout: 15000 }
      ).catch(() => null);
      continue;
    }

    const allowVisible = await page.getByRole('button', { name: /(allow|authorize|approve|grant)/i }).first().isVisible().catch(() => false);
    if (isOAuth(page) || allowVisible) {
      oauthStreak += 1;
      await clickOAuthApproval(page);
      await page.waitForTimeout(900);
      if (await isAppShellVisible(page)) return;
      if (oauthStreak % 3 === 0) {
        await page.goto(uiUrl, { waitUntil: 'domcontentloaded' }).catch(() => null);
        await page.waitForTimeout(1000);
      }
      if (oauthStreak >= 8) {
        if (await performDirectServerLogin(page)) return;
        oauthStreak = 0;
      }
      continue;
    }

    oauthStreak = 0;
  }

  const bodyText = await page.locator('body').innerText().catch(() => '');
  if (/invalid email or password/i.test(bodyText)) {
    throw new Error('Login failed: invalid email or password');
  }
  if (await performDirectServerLogin(page)) return;
  throw new Error(`Could not authenticate after retries. Current URL: ${page.url()}`);
}

async function openRecordList(page) {
  const recordsHeading = new RegExp(`^${escapeRegex(recordCollection)}`);
  const recordsTabFound = await clickWorkspaceTab(page, recordsHeading).catch(() => false);
  if (!recordsTabFound) {
    await clickNamedButtonInPanel(page, /^Records$/i, 'first');
  }
  await page.getByRole('heading', { name: recordsHeading }).last().waitFor({ timeout: 30000 });
  await clickNamedButtonInPanel(page, /^List$/i, 'first').catch(() => null);
  await page.waitForTimeout(400);
}

async function openRecordsCollection(page) {
  for (let attempt = 1; attempt <= 40; attempt += 1) {
    const recordsButtons = page.getByRole('button', { name: /^Records$/i });
    const count = await recordsButtons.count().catch(() => 0);
    for (let i = 0; i < count; i += 1) {
      const button = recordsButtons.nth(i);
      if (!(await button.isVisible().catch(() => false))) continue;
      const box = await button.boundingBox().catch(() => null);
      if (!box || box.x <= 320 || box.y >= 260) continue;
      await button.click();
      await page
        .getByRole('heading', { name: new RegExp(`^${escapeRegex(recordCollection)}`, 'i') })
        .last()
        .waitFor({ timeout: 30000 });
      return;
    }

    const successVisible = await page
      .getByRole('heading', { name: 'Successfully created' })
      .last()
      .isVisible()
      .catch(() => false);
    if (successVisible) {
      const viewButton = page.getByRole('button', { name: /^View$/i }).last();
      if (await viewButton.isVisible().catch(() => false)) {
        await viewButton.click().catch(() => null);
      }
    }
    await page.waitForTimeout(500);
  }

  throw new Error('Data type member view did not expose the Records action.');
}

async function createRecord(page, recordName) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await openRecordList(page);
    await clickNamedButtonInPanel(page, /^New$/i, 'first');
    await page.waitForTimeout(700);
    if (await hasEditableTextboxInPanel(page, 'Name')) break;
    if (attempt === 4) {
      throw new Error(`Could not open editable record form for '${recordName}' after retries.`);
    }
  }

  await fillEditableTextboxInPanel(page, 'Name', recordName);
  await clickNamedButtonInPanel(page, /^save$/i, 'first');

  await page.getByRole('heading', { name: 'Successfully created' }).last().waitFor({ timeout: 30000 });
  await clickNamedButtonInPanel(page, /^View$/i, 'first');
  await page.waitForTimeout(900);

  const headingLocator = page.getByRole('heading', { name: new RegExp(escapeRegex(recordName), 'i') }).last();
  const headingVisible = await headingLocator.isVisible().catch(() => false);
  if (!headingVisible) {
    const panelHasText = await hasTextInCurrentPanel(page, new RegExp(escapeRegex(recordName), 'i'));
    if (panelHasText) return;

    const nameField = page.getByRole('textbox', { name: 'Name' }).last();
    const nameFieldVisible = await nameField.isVisible().catch(() => false);
    if (nameFieldVisible) {
      const nameValue = await nameField.inputValue().catch(async () => (await nameField.textContent()) || '');
      if (!String(nameValue).includes(recordName)) {
        throw new Error(`Record view mismatch. Expected '${recordName}', found '${nameValue}'.`);
      }
      return;
    }

    throw new Error(`Record view verification failed for '${recordName}'.`);
  }
}

async function assertRecordVisibleInList(page, recordName) {
  await openRecordList(page);
  const panel = await resolveWorkPanel(page);
  const row = panel.locator('tr').filter({ hasText: recordName }).first();
  await row.waitFor({ timeout: 20000 });
}

async function assertRecordNotVisibleInList(page, recordName) {
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    await openRecordList(page);
    const panel = await resolveWorkPanel(page);
    const row = panel.locator('tr').filter({ hasText: recordName }).first();
    const visible = await row.isVisible().catch(() => false);
    if (!visible) return;
    await page.waitForTimeout(500);
  }
  throw new Error(`Record '${recordName}' is still visible in list after deletion.`);
}

async function openRecordShowByName(page, recordName) {
  await openRecordList(page);
  const panel = await resolveWorkPanel(page);
  const row = panel.locator('tr').filter({ hasText: recordName }).first();
  await row.waitFor({ timeout: 20000 });

  const rowCheckbox = row.getByRole('checkbox').first();
  if (await rowCheckbox.isVisible().catch(() => false)) {
    await rowCheckbox.click();
  }

  await clickNamedButtonInPanel(page, /^Show$/i, 'first');
  await page.waitForTimeout(800);

  const hasHeading = await page.getByRole('heading', { name: new RegExp(escapeRegex(recordName), 'i') }).last().isVisible().catch(() => false);
  if (!hasHeading) {
    const ok = await hasTextInCurrentPanel(page, new RegExp(escapeRegex(recordName), 'i'));
    if (!ok) {
      throw new Error(`Could not open show view for record '${recordName}'.`);
    }
  }
}

async function runStep(page, name, timeoutMs, fn) {
  const startedAt = Date.now();
  console.log(`STEP_START: ${name}`);
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Step "${name}" timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([fn(), timeoutPromise]);
    console.log(`STEP_DONE: ${name} (${Date.now() - startedAt}ms) URL=${page.url()}`);
    return result;
  } catch (error) {
    console.error(`STEP_FAIL: ${name} (${Date.now() - startedAt}ms) URL=${page.url()} ERROR=${error.message}`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const browser = await chromium.launch({ headless: !headed });
const contextOptions = {};
if (authStateFile && fs.existsSync(authStateFile)) {
  contextOptions.storageState = authStateFile;
}
const context = await browser.newContext(contextOptions);
const page = await context.newPage();

try {
  await runStep(page, 'bootstrap-auth', 120000, async () => {
    await page.goto(uiUrl, { waitUntil: 'domcontentloaded' });
    await ensureAuthenticated(page);
    await page.waitForURL((url) => url.href.startsWith(uiUrl), { timeout: 30000 }).catch(() => null);
  });

  await runStep(page, 'prepare-workspace', 120000, async () => {
    await closeTopTabs(page);
    if (cleanupEnabled) {
      await deleteExistingDataTypeIfPresent(page);
    }
  });

  await runStep(page, 'create-data-type', 180000, async () => {
    await openDataTypeNewForm(page);
    await fillEditableTextboxInPanel(page, 'Namespace', namespaceName);
    await fillEditableTextboxInPanel(page, 'Name', dataTypeName, true);
    await clickNamedButtonInPanel(page, /^save$/i, 'first');
    await page.getByRole('heading', { name: 'Successfully created' }).last().waitFor({ timeout: 30000 });
    await clickNamedButtonInPanel(page, /^View$/i, 'first');
    await clickWorkspaceTab(page, new RegExp(`${escapeRegex(namespaceName)}\\s*\\|\\s*${escapeRegex(dataTypeName)}`, 'i'));
  });

  await runStep(page, 'create-records', 180000, async () => {
    await openRecordsCollection(page);
    await createRecord(page, recordNameOne);
    await createRecord(page, recordNameTwo);
    await assertRecordVisibleInList(page, recordNameOne);
    await assertRecordVisibleInList(page, recordNameTwo);
  });

  await runStep(page, 'delete-second-record', 120000, async () => {
    await openRecordShowByName(page, recordNameTwo);
    await openDeleteAndConfirmInPanel(page, `record '${recordNameTwo}'`);
    await assertRecordNotVisibleInList(page, recordNameTwo);
    await assertRecordVisibleInList(page, recordNameOne);
  });

  fs.mkdirSync(outputDir, { recursive: true });
  await page.screenshot({ path: screenshotFile, fullPage: true });

  if (cleanupEnabled) {
    await runStep(page, 'cleanup-data-type', 120000, async () => {
      const removed = await deleteExistingDataTypeIfPresent(page);
      if (!removed) {
        throw new Error(`Cleanup failed: data type '${namespaceName} | ${dataTypeName}' was not found.`);
      }
      await page.screenshot({ path: cleanupScreenshotFile, fullPage: true }).catch(() => null);
    });
  }

  await context.storageState({ path: stateFile });

  const lines = [
    'E2E UI user journey completed successfully.',
    `Namespace: ${namespaceName}`,
    `Data type: ${dataTypeName}`,
    `Record one: ${recordNameOne}`,
    `Record two (deleted): ${recordNameTwo}`,
    `Collection: ${recordCollection}`,
    `Cleanup: ${cleanupEnabled ? 'enabled' : 'disabled'}`,
    `Final URL: ${page.url()}`,
    `Screenshot: ${screenshotFile}`,
    ...(cleanupEnabled ? [`Cleanup screenshot: ${cleanupScreenshotFile}`] : []),
    `Auth state: ${stateFile}`
  ];
  fs.writeFileSync(reportFile, `${lines.join('\n')}\n`, 'utf8');
  for (const line of lines) console.log(line);
} catch (error) {
  fs.mkdirSync(outputDir, { recursive: true });
  await page.screenshot({ path: failedScreenshotFile, fullPage: true }).catch(() => null);
  const dom = await page.content().catch(() => '');
  fs.writeFileSync(failedDomFile, dom, 'utf8');
  const lines = [
    'E2E UI user journey failed.',
    `Namespace: ${namespaceName}`,
    `Data type: ${dataTypeName}`,
    `Record one: ${recordNameOne}`,
    `Record two: ${recordNameTwo}`,
    `Collection: ${recordCollection}`,
    `Cleanup: ${cleanupEnabled ? 'enabled' : 'disabled'}`,
    `Current URL: ${page.url()}`,
    `Failure screenshot: ${failedScreenshotFile}`,
    `Failure DOM: ${failedDomFile}`,
    `Error: ${error.message}`
  ];
  fs.writeFileSync(failedReportFile, `${lines.join('\n')}\n`, 'utf8');
  for (const line of lines) console.error(line);
  throw error;
} finally {
  await context.close();
  await browser.close();
}
