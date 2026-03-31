// Replaces import.meta (ESM-only) with a compatible object for Metro's CommonJS bundle
function importMetaPlugin() {
  return {
    visitor: {
      MetaProperty(path) {
        if (
          path.node.meta.name === 'import' &&
          path.node.property.name === 'meta'
        ) {
          path.replaceWithSourceString('({env:{MODE:"production"},url:""})');
        }
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { reanimated: false }]],
    plugins: [importMetaPlugin],
  };
};
