// Dijalankan Vercel saat build: membuat public/config.js dari environment variable.
const fs = require('fs'), e = process.env;
const fb = e.FIREBASE_API_KEY ? {
  apiKey: e.FIREBASE_API_KEY, authDomain: e.FIREBASE_AUTH_DOMAIN, projectId: e.FIREBASE_PROJECT_ID,
  appId: e.FIREBASE_APP_ID, storageBucket: e.FIREBASE_STORAGE_BUCKET, messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID
} : null;
fs.writeFileSync('public/config.js', 'window.LUMORA=' + JSON.stringify({ firebase: fb, api: e.API_BASE || '', gate: e.PREMIUM_GATE === '1', adminPath: e.ADMIN_PATH || 'lumora' }) + ';');
console.log('config.js dibuat. Firebase:', fb ? 'aktif' : 'tidak diisi');
