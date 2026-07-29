import CodeMirror from 'codemirror';

// CodeMirror 5 modes and addons are UMD modules that resolve this global at load time.
globalThis.CodeMirror = CodeMirror;

const themeLoaders = import.meta.glob('../../node_modules/codemirror/theme/*.css');
const modeLoaders = import.meta.glob('../../node_modules/codemirror/mode/*/*.js');
const addonLoaders = import.meta.glob('../../node_modules/codemirror/addon/*/*.{js,css}');

function loaderFor(loaders, suffix) {
  const entry = Object.entries(loaders).find(([path]) => path.endsWith(suffix));
  if (!entry) {
    throw new Error(`Unsupported CodeMirror resource: ${suffix}`);
  }
  return entry[1];
}

export function codeMirrorResourceLoaders({ theme, mode, addons = [] }) {
  const loaders = [];
  if (theme) {
    loaders.push(loaderFor(themeLoaders, `/theme/${theme}.css`));
  }
  if (mode && mode !== 'null') {
    loaders.push(loaderFor(modeLoaders, `/mode/${mode}/${mode}.js`));
  }
  addons.forEach(([group, name]) => {
    const fileName = /\.(?:js|css)$/.test(name) ? name : `${name}.js`;
    loaders.push(loaderFor(addonLoaders, `/addon/${group}/${fileName}`));
  });
  return loaders;
}
