const foldingAddons = [
  ['fold', 'foldcode.js'],
  ['fold', 'foldgutter.js'],
  ['fold', 'brace-fold.js'],
  ['fold', 'foldgutter.css']
];

const lintAddons = [
  ['lint', 'lint.js'],
  ['lint', 'lint.css'],
  ['lint', 'json-lint.js'],
  ...foldingAddons
];

export function jsonControlResources(isScriptLoaded, isScriptLoadSucceed) {
  const lint = Boolean(isScriptLoaded && isScriptLoadSucceed);
  return {
    addons: lint ? lintAddons : foldingAddons,
    gutters: lint
      ? ['CodeMirror-lint-markers', 'CodeMirror-foldgutter']
      : ['CodeMirror-foldgutter'],
    lint
  };
}
