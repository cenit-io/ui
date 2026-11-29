import { describe, expect, it } from 'vitest';

import { jsonControlResources } from './jsonControlResources';

describe('jsonControlResources', () => {
  it('defers lint modules until vendor scripts are ready', () => {
    const resources = jsonControlResources(false, false);

    expect(resources.lint).toBe(false);
    expect(resources.addons).not.toContainEqual(['lint', 'json-lint.js']);
    expect(resources.gutters).toEqual(['CodeMirror-foldgutter']);
  });

  it('enables JSON lint after vendor scripts load successfully', () => {
    const resources = jsonControlResources(true, true);

    expect(resources.lint).toBe(true);
    expect(resources.addons).toContainEqual(['lint', 'json-lint.js']);
    expect(resources.gutters).toContain('CodeMirror-lint-markers');
  });

  it('keeps the editor usable when vendor script loading fails', () => {
    expect(jsonControlResources(true, false).lint).toBe(false);
  });
});
