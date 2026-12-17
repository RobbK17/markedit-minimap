import { defineConfig, mergeConfig } from 'vite';
import { defaultViteConfig } from 'markedit-vite';

export default defineConfig(mergeConfig(
  defaultViteConfig({
    copyDistFile: process.env.MARKEDIT_DEPLOY !== '0',
  }),
  {
    build: {
      lib: {
        fileName: () => 'markedit-minimap.js',
      },
    },
  },
));
