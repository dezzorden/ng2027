import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const sitePath = '/snowflakes';

function serveHome(server) {
  server.middlewares.use((req, _res, next) => {
    if (req.url?.split('?')[0] === sitePath) {
      req.url = sitePath + '/' + req.url.slice(sitePath.length);
    }
    next();
  });
}

export default defineConfig({
  plugins: [react(), {
    name: 'serve-snowflakes-home',
    configureServer: serveHome,
    configurePreviewServer: serveHome,
  }],
  base: sitePath + '/',
  build: { outDir: 'dist' + sitePath },
  server: {
    proxy: { [sitePath + '/api']: `http://localhost:${process.env.API_PORT || 3000}` },
  },
});
