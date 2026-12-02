import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // относительные пути — собранный проект можно открыть из любой папки/хостинга
  base: './',
  // в режиме разработки запросы к API уходят на сервер (npm run server)
  server: {
    proxy: { '/api': `http://localhost:${process.env.API_PORT || 3000}` },
  },
});
