const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Stub out native-only modules that use import.meta (not web compatible)
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web') {
    const nativeOnlyModules = [
      'react-native-worklets-core',
      'react-native-worklets',
      'react-native-gifted-charts',
    ];
    if (moduleName === 'react-native-reanimated') {
      return {
        filePath: require.resolve('./src/web-stubs/reanimated.js'),
        type: 'sourceFile',
      };
    }
    if (nativeOnlyModules.some((m) => moduleName === m || moduleName.startsWith(m + '/'))) {
      return { type: 'empty' };
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
