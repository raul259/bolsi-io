// Config dinamica: el perfil "preview-test" de eas.json genera una APK con
// paquete/bundle id distinto (io.bolsi.app.test) para poder instalarla junto
// a la app real en el mismo dispositivo y probar cambios (p.ej. transporte
// de Firestore) sin arriesgar la app de uso diario.
const IS_TEST_BUILD = process.env.EAS_BUILD_PROFILE === 'preview-test';

const APP_ID = IS_TEST_BUILD ? 'io.bolsi.app.test' : 'io.bolsi.app';
const APP_NAME = IS_TEST_BUILD ? 'Bolsi.io (Test)' : 'Bolsi.io';

module.exports = {
  expo: {
    name: APP_NAME,
    slug: 'bolsi-io',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    splash: {
      image: './assets/SplashBolsi.io_Vertical.png',
      resizeMode: 'contain',
      backgroundColor: '#0F0F1A',
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: APP_ID,
    },
    android: {
      package: APP_ID,
      adaptiveIcon: {
        foregroundImage: './assets/icon.png',
        backgroundColor: '#0F0F1A',
      },
    },
    web: {
      bundler: 'metro',
      output: 'single',
      name: 'Bolsi.io',
      shortName: 'Bolsi',
      description: 'Control de gastos personales con presupuestos, gráficas y seguimiento de vehículo',
      themeColor: '#0F0F1A',
      backgroundColor: '#0F0F1A',
      display: 'standalone',
      orientation: 'portrait',
      scope: '/',
      startUrl: '/',
      favicon: './assets/icon.png',
      icon: './assets/icon.png',
    },
    plugins: ['expo-font', 'expo-router', 'expo-secure-store', 'expo-notifications'],
    extra: {
      router: {},
      eas: {
        projectId: '33459631-0150-48cc-8302-8e5c95ffba59',
      },
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      url: 'https://u.expo.dev/33459631-0150-48cc-8302-8e5c95ffba59',
    },
  },
};
