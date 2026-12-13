import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.crimsonscar.demo',
  appName: '绯红刻痕',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
