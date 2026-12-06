import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * בפיתוח, ה-React (5173) וה-API (3000) רצים על origins שונים.
 * הפרוקסי מפנה /api ו-/openapi.json לשרת ה-Node — בלי CORS ובלי כתובת קשיחה בקוד.
 * ה-API עצמו מאשר את http://localhost:5173 דרך CORS_ORIGINS ב-.env של השרת.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/openapi.json': 'http://localhost:3000',
    },
  },
});
