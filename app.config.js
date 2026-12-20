module.exports = {
  expo: {
    name: 'TMS Manager',
    slug: 'tms-manager-mobile',
    version: '1.0.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    platforms: ['android'],
    plugins: ['expo-sharing'],
    android: {
      package: 'com.tms.manager',
      adaptiveIcon: {
        backgroundColor: '#0F172A',
      },
    },
  },
};
