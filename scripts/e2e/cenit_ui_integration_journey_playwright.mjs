#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { workspaceGate } from './lib/workspace_gate.mjs';
import { verifyJourneyDatabase } from './lib/verify_journey_db.mjs';

const ui = new URL(process.env.CENIT_UI_URL || 'http://localhost:3002');
const api = new URL(process.env.CENIT_SERVER_URL || 'http://localhost:3000');
assert([ui, api].every(url => ['localhost', '127.0.0.1'].includes(url.hostname)), 'Use only disposable local endpoints');
const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8);
const output = path.join(process.env.CENIT_E2E_OUTPUT_DIR || 'output/playwright', `journey-${stamp}`);
const suffix = stamp.slice(-8);
await fs.mkdir(output, { recursive: true, mode: 0o700 });
console.log('Journey artifacts:', output);
const browser = await chromium.launch({ headless: process.env.CENIT_E2E_HEADED !== '1' });
const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    recordVideo: { dir: path.join(output, 'video'), size: { width: 1440, height: 960 } }
});
await context.tracing.start({ screenshots: true, snapshots: true });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const workspace = workspaceGate(page);
let main = workspace.active;
const namespace = process.env.CENIT_E2E_JOURNEY_NAMESPACE || 'E2E_INTEGRATION';
const type = `${process.env.CENIT_E2E_JOURNEY_DATATYPE_NAME || 'Lead'}_${suffix}`;
const escapedType = type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const template = `${process.env.CENIT_E2E_JOURNEY_TEMPLATE_NAME || 'Lead_to_CRM'}_${suffix}`;
const webhook = `${process.env.CENIT_E2E_JOURNEY_WEBHOOK_NAME || 'LeadWebhook'}_${suffix}`;
const flow = `${process.env.CENIT_E2E_JOURNEY_FLOW_NAME || 'Export_Leads'}_${suffix}`;
const record = `${process.env.CENIT_E2E_JOURNEY_RECORD_NAME || 'Jordan Lead E2E'} ${suffix}`;
const cleanup = process.env.CENIT_E2E_CLEANUP !== '0';
const step1Only = process.env.CENIT_E2E_STEP1_ONLY === '1';
const loadedModules = new Set();
const created = [];
let receipt = {};
let stage = 'sign-in';
let sequence = 0;

page.on('response', response => {
    const url = new URL(response.url());
    if (url.origin === ui.origin && response.request().resourceType() === 'script') {
        loadedModules.add(url.pathname);
    }
});

function uiOrigin(url) { return new URL(url).origin === ui.origin; }
function visibleText(text, scope = page) { return scope.getByText(text, { exact: true }); }
function input(name) { return main.getByRole('textbox', { name, exact: true }).filter({ visible: true }); }
async function shot(label) {
    await page.screenshot({ path: path.join(output, String(++sequence).padStart(2, '0') + '-' + label + '.png') });
}
async function login() {
    await page.goto(ui.href, { waitUntil: 'domcontentloaded' });
    await page.locator('input[type=email]').fill(process.env.CENIT_E2E_EMAIL || 'support@cenit.io');
    await page.locator('input[type=password]').fill(process.env.CENIT_E2E_PASSWORD || 'password');
    await page.getByRole('button', { name: /log in/i }).click();
    const allow = page.getByRole('button', { name: 'Allow', exact: true });
    const signedIn = visibleText('Recent').first();
    const destination = await Promise.race([
        allow.waitFor({ timeout: 25000 }).then(() => 'consent'),
        signedIn.waitFor({ timeout: 25000 }).then(() => 'app')
    ]);
    if (destination === 'consent') {
        assert.equal(new URL(page.url()).origin, api.origin);
        await shot('oauth-consent');
        await allow.click();
    }
    await page.waitForURL(uiOrigin, { waitUntil: 'domcontentloaded' });
    await signedIn.waitFor({ timeout: 25000 });
    await page.waitForFunction(() =>
        window.__CENIT_UI_DATA_TYPE_SERVICE__?.fingerprint === 'ui/src/services/DataTypeService.ts@local-v2'
    );
    if (process.env.CENIT_E2E_REQUIRE_BUNDLE === '1') {
        assert([...loadedModules].some(file => file.startsWith('/assets/')), 'No compiled UI assets loaded');
        assert(![...loadedModules].some(file => file.startsWith('/src/')), 'Unexpected Vite source modules in deployed UI');
    }
    await shot('signed-in');
}
async function menu(group, item) {
    const navItem = (text, scope = page) => scope.locator('div.MuiListItem-root').filter({ has: visibleText(text) }).filter({ visible: true });
    const root = navItem(group);
    await root.waitFor();
    const panel = root.locator('xpath=following-sibling::*[1]');
    if (!await panel.evaluate(element => element.classList.contains('MuiCollapse-entered'))) await root.click();
    await navItem(item, panel).click();
    const headings = {
        'Document Types': /^Data\s*\|\s*(Document Types|MY CUSTOM TITLES)(?:\s*\||\s*$)/i,
        Templates: /^Transformations\s*\|\s*Templates?(?:\s*\||\s*$)/i,
        'Resource Paths': /^Gateway\s*\|\s*Resource Paths?(?:\s*\||\s*$)/i,
        Flows: /^Workflow\s*\|\s*Flows?(?:\s*\||\s*$)/i
    };
    main = await workspace.activate(item === 'Document Types' ? /^(Document Types|MY CUSTOM TITLES)$/i : item, headings[item]);
    console.log('Opened menu: ' + group + ' > ' + item);
}
async function action(title, icon) {
    const accessible = main.getByRole('button', { name: new RegExp('^' + title + '$', 'i') }).filter({ visible: true });
    if (await accessible.count() === 1) return accessible.click();
    const iconButton = icon && main.locator('button:visible').filter({ has: page.locator('[data-testid="' + icon + '"]') });
    if (iconButton && await iconButton.count() === 1) return iconButton.click();
    const more = main.locator('button:visible').filter({ has: page.locator('[data-testid="MoreVertIcon"]') });
    if (await more.count() === 1) {
        await more.click();
        return page.getByRole('menuitem', { name: title, exact: true }).click();
    }
    return accessible.click();
}
async function newNamed(name) {
    await openNew();
    await input('Namespace').fill(namespace);
    await input('Name').fill(name);
}
async function openNew() {
    const heading = main.getByRole('heading', { name: /\|\s*New$/i });
    const list = main.getByRole('table').filter({ visible: true });
    for (let attempt = 0; attempt < 3; attempt++) {
        if (await heading.isVisible()) return;
        await list.first().waitFor();
        await action('New', 'AddIcon');
        if (await heading.waitFor({ timeout: 2500 }).then(() => true, () => false)) return;
    }
    throw new Error('New did not open the visible form after the list rendered');
}
async function save(label) {
    await shot(label + '-form');
    await action('Save', 'SaveIcon');
    await main.getByText(/successfully created|successfully saved/i).first().waitFor();
    await shot(label + '-saved');
}
async function editor(text) {
    const edit = main.locator('.CodeMirror-code:visible, .cm-content[contenteditable=true]:visible');
    await edit.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(text);
}
async function selectChoice(label, search, match = search) {
    const field = main.getByRole('combobox', { name: label, exact: true }).filter({ visible: true });
    await field.fill(search);
    await page.getByRole('option').filter({ hasText: match }).filter({ visible: true }).click();
}
async function pickReference(label, search) {
    const field = main.getByRole('textbox', { name: new RegExp('^' + label + '$', 'i') }).filter({ visible: true });
    await field.waitFor();
    if (!await field.isEditable()) {
        const row = field.locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," flex ") and ./button][1]');
        await row.getByRole('button').click();
    }
    await field.click();
    await page.waitForTimeout(600);
    await field.fill(search);
    const option = page.locator('nav li:visible').filter({
        hasText: search, hasNotText: /^(No results|Looking for options)/i
    });
    await option.click();
    await option.waitFor({ state: 'hidden' });
    for (let attempt = 0; attempt < 20; attempt++) {
        if ((await field.inputValue()).includes(search)) return;
        await page.waitForTimeout(100);
    }
    throw new Error(`The ${label} picker did not retain the selected option`);
}
async function selectRow(name) {
    const row = main.locator('tr').filter({ has: visibleText(name) });
    await row.waitFor({ timeout: 20000 });
    const checkbox = row.getByRole('checkbox');
    await checkbox.check();
}

async function removeItem(group, collection, name) {
    for (let attempt = 0; attempt < 2; attempt++) {
        if (group) await menu(group, collection);
        const row = main.locator('tr').filter({ has: visibleText(name) });
        if (!await row.isVisible()) await action('List');
        if (await row.waitFor({ timeout: 4000 }).then(() => true, () => false)) break;
        if (!group || attempt === 1) throw new Error(`Could not find "${name}" in the active ${collection} list`);
    }
    await selectRow(name);
    await action('Delete', 'DeleteIcon');
    const confirm = main.getByPlaceholder('permanently delete');
    const proceed = main.getByRole('button', { name: /yes, i.m sure/i });
    await confirm.or(proceed).waitFor();
    if (await confirm.isVisible()) {
        await confirm.fill('permanently delete');
        await main.getByRole('button', { name: /^delete$/i }).last().click();
    } else {
        await proceed.click();
    }
    await main.getByText('Done!', { exact: true }).waitFor();
}

function verifyDatabase(shouldBeClean) {
    verifyJourneyDatabase(
        step1Only ? 'data_type' : 'integration', shouldBeClean,
        namespace, type, record, template, flow, webhook,
        receipt.flowId || '', receipt.taskId || '', receipt.executionId || '', receipt.recordId || ''
    );
}

async function runJourney() {
    stage = 'document-type';
    await menu('Data', 'Document Types');
    await shot('document-types-list');
    await newNamed(type);
    // The Document Type form supplies a default JSON schema with a string Name field.
    await save('document-type');
    created.push(['Data', 'Document Types', type]);
    if (step1Only) return;

    stage = 'liquid-template';
    await menu('Transformations', 'Templates');
    await shot('templates-list');
    await openNew();
    await visibleText('Liquid Template', main).filter({ visible: true }).click();
    await input('Namespace').fill(namespace);
    await input('Name').fill(template);
    await pickReference('Source Data Type', type);
    await editor('{"lead_name":"{{ name }}","status":"PROCESSED"}');
    await save('liquid-template');
    created.push(['Transformations', 'Templates', template]);

    stage = 'resource-path';
    await menu('Gateway', 'Resource Paths');
    await newNamed(webhook);
    await input('Path').fill('/e2e/' + suffix);
    await selectChoice('Method', 'post', /post/i);
    await save('resource-path');
    created.push(['Gateway', 'Resource Paths', webhook]);

    stage = 'flow';
    await menu('Workflow', 'Flows');
    await newNamed(flow);
    await pickReference('Translator', template);
    await pickReference('Webhook', webhook);
    const active = visibleText('Active').filter({ visible: true })
        .locator('xpath=ancestor::div[contains(@class,"MuiFormControl-root")][1]');
    if (await active.getByRole('textbox').getAttribute('placeholder') !== 'true') {
        await active.locator('button').filter({ hasNot: page.locator('[data-testid="ClearIcon"]') }).click();
    }
    assert.equal(await active.getByRole('textbox').getAttribute('placeholder'), 'true');
    await save('flow');
    created.push(['Workflow', 'Flows', flow]);

    stage = 'record';
    await menu('Data', 'Document Types');
    await action('List');
    await selectRow(type);
    await action('Records', 'ListIcon');
    main = await workspace.activate(new RegExp(`^${escapedType}s?$`, 'i'), new RegExp(`^${escapedType}s?(?:\\s*\\||\\s*$)`, 'i'));
    await action('New', 'AddIcon');
    await input('Name').fill(record);
    await save('record');

    stage = 'execution';
    await action('List');
    await selectRow(record);
    await action('Send to Flow');
    await pickReference('Flow', flow);
    await shot('send-to-flow');
    const [response] = await Promise.all([
        page.waitForResponse(response => {
            const url = new URL(response.url());
            return url.origin === api.origin && /^\/api\/v3\/setup\/flow\/[a-f\d]{24}\/digest$/i.test(url.pathname)
                && response.request().method() === 'POST';
        }),
        action('Save', 'SaveIcon')
    ]);
    assert(response.ok(), `The Flow digest returned HTTP ${response.status()}`);
    const body = await response.json();
    const payload = response.request().postDataJSON();
    const records = payload.selector?._id?.$in;
    assert(Array.isArray(records) && records.length === 1, 'Expected the UI to send exactly the selected record');
    receipt = {
        flowId: new URL(response.url()).pathname.split('/')[5],
        executionId: body.id,
        taskId: body.task_id,
        recordId: records[0]
    };
    assert(Object.values(receipt).every(id => /^[a-f\d]{24}$/i.test(id)), 'The Flow digest returned incomplete execution evidence');
    await main.getByText(/^completed$/i).first().waitFor({ timeout: 90000 });
    await shot('execution-completed');
}

try {
    await login();
    await runJourney();
    stage = 'database-verification';
    verifyDatabase(false);
    if (cleanup) {
        stage = 'cleanup';
        for (const item of created.reverse()) await removeItem(...item);
        verifyDatabase(true);
    }
    console.log('UI-only integration journey passed.');
} catch (error) {
    process.exitCode = 1;
    console.error('Blocked at ' + stage + ': ' + error.message);
    await shot('blocked-' + stage).catch(() => {});
    await fs.writeFile(path.join(output, 'blocked-' + stage + '.txt'), await page.locator('body').ariaSnapshot().catch(() => ''));
} finally {
    const video = page.video();
    try {
        await fs.writeFile(path.join(output, 'module-origins.json'), JSON.stringify([...loadedModules].sort(), null, 2));
        await context.tracing.stop({ path: path.join(output, 'journey-trace.zip') });
    } finally {
        await context.close();
        if (video) {
            await video.saveAs(path.join(output, 'journey.webm'));
            await video.delete();
        }
        await browser.close();
    }
}
