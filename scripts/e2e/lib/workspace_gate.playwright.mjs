import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { workspaceGate } from './workspace_gate.mjs';

test('ignores a stale nested slide until the intended workspace and row render', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.setContent(`
            <style>
              #viewport { overflow-x: hidden; }
              .react-swipeable-view-container { display: flex; transition: transform 350ms; transform: translateX(-100%); }
              .react-swipeable-view-container > div { flex: 0 0 100%; }
            </style>
            <header><div role="tablist">
              <div><button id="types">MY CUSTOM TITLES</button></div>
              <div><button>Templates</button></div>
            </div></header>
            <div id="viewport"><div class="react-swipeable-view-container">
              <div data-swipeable="true" aria-hidden="true" id="document-pane">
                <h2>Data | Document Types | New</h2>
                <button onclick="this.nextElementSibling.hidden = false">List</button>
                <table hidden><tr><td>Lead_unique</td><td><input type="checkbox"></td></tr></table>
              </div>
              <div data-swipeable="true" aria-hidden="false" id="template-pane">
                <h2>Transformations | Templates | New</h2>
                <button onclick="window.clickedWrongList = true">List</button>
              </div>
            </div></div>
            <div data-swipeable="true" aria-hidden="false" id="nested">
              <h2>Data | Document Types | New</h2>
              <button onclick="window.clickedWrongList = true">List</button>
            </div>
            <script>
              document.querySelector('#types').onclick = () => setTimeout(() => {
                document.querySelector('#template-pane').setAttribute('aria-hidden', 'true');
                document.querySelector('#document-pane').setAttribute('aria-hidden', 'false');
                document.querySelector('.react-swipeable-view-container').style.transform = 'translateX(0)';
              }, 350);
            </script>`);
        const legacy = page.locator('div[data-swipeable="true"][aria-hidden="false"]');
        assert.equal(await legacy.getByRole('heading', { name: /Document Types/ }).count(), 1);
        assert.equal(await legacy.getByRole('button', { name: 'List', exact: true }).count(), 2);
        const gate = workspaceGate(page);
        const panel = await gate.activate(/^MY CUSTOM TITLES$/, /^Data \| Document Types/);
        assert.equal(await panel.evaluate(node =>
            Math.abs(node.getBoundingClientRect().left - document.querySelector('#viewport').getBoundingClientRect().left) < 1
        ), true);
        await panel.getByRole('button', { name: 'List', exact: true }).click();
        const row = panel.getByRole('row').filter({ hasText: 'Lead_unique' });
        await row.getByRole('checkbox').check();
        assert.equal(await panel.getAttribute('id'), 'document-pane');
        assert.equal(await row.getByRole('checkbox').isChecked(), true);
        assert.equal(await page.evaluate(() => Boolean(window.clickedWrongList)), false);
    } finally {
        await browser.close();
    }
});
