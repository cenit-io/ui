import { describe, expect, it } from 'vitest';

import { codeMirrorResourceLoaders } from './codeMirrorResources';

describe('codeMirrorResourceLoaders', () => {
  it('exposes CodeMirror for legacy UMD resources', () => {
    expect(globalThis.CodeMirror).toBeDefined();
  });

  it('resolves known lazy theme, mode, and addon resources', () => {
    const loaders = codeMirrorResourceLoaders({
      theme: 'material',
      mode: 'javascript',
      addons: [
        ['lint', 'lint.js'],
        ['fold', 'foldgutter.css'],
      ],
    });

    expect(loaders).toHaveLength(4);
    loaders.forEach(loader => expect(loader).toBeTypeOf('function'));
  });

  it('accepts addon names with or without a JavaScript extension', () => {
    const withExtension = codeMirrorResourceLoaders({
      addons: [['lint', 'lint.js']],
    });
    const withoutExtension = codeMirrorResourceLoaders({
      addons: [['lint', 'lint']],
    });

    expect(withExtension).toHaveLength(1);
    expect(withoutExtension).toHaveLength(1);
  });

  it('does not load a module for the null mode', () => {
    expect(codeMirrorResourceLoaders({ mode: 'null' })).toEqual([]);
  });

  it('rejects unsupported resources with a useful error', () => {
    expect(() => codeMirrorResourceLoaders({ mode: 'missing-mode' }))
      .toThrow('Unsupported CodeMirror resource: /mode/missing-mode/missing-mode.js');
  });
});
