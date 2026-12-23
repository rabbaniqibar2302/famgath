import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone',
  }),
  integrations: [
    icon({
      include: {
        ph: ['*'],
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      watch: {
        ignored: ['**/data/**', '**/uploads/**'],
      },
    },
  },
  security: {
    checkOrigin: true,
  },
  server: {
    port: 4321,
    host: true,
  },
});
