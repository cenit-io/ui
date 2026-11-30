export function workspaceGate(page) {
    const tabList = page.locator('header').getByRole('tablist');
    const tabs = tabList.locator(':scope > div');
    const panes = tabList.locator('xpath=ancestor::header[1]/following-sibling::*[1]')
        .locator(':scope > .react-swipeable-view-container > [data-swipeable="true"]');
    const active = panes.and(page.locator('[aria-hidden="false"]'));

    async function activate(name, heading) {
        const button = page.getByRole('button', { name, exact: true });
        const tab = tabs.filter({ has: button });
        await tab.waitFor();
        const index = await tab.evaluate(node => Array.from(node.parentElement.children).indexOf(node));
        const pane = panes.nth(index);
        // Only the top-level slide at this tab's index may drive the next action.
        if (!(await pane.and(active).count())) await tab.getByRole('button', { name, exact: true }).click();
        const selected = pane.and(active);
        await selected.getByRole('heading', { name: heading }).first().waitFor({ timeout: 20000 });
        const slide = await selected.elementHandle();
        try {
            await page.waitForFunction(node => {
                if (!node.isConnected || node.getAttribute('aria-hidden') !== 'false') return false;
                const viewport = node.parentElement.parentElement;
                return Math.abs(node.getBoundingClientRect().left - viewport.getBoundingClientRect().left) < 1 &&
                    Math.abs(viewport.scrollLeft) < 1;
            }, slide, { timeout: 5000 });
        } finally {
            await slide.dispose();
        }
        return selected;
    }

    return { active, activate };
}
