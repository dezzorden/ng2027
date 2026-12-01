import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // относительные пути — собранный проект можно открыть из любой папки/хостинга
  base: './',
});
