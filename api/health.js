// Cek cepat konfigurasi: buka /api/health. Hanya menampilkan ada/tidak dan jumlah, bukan isi apa pun.
// Uji kunci YouTube ada di panel admin (tab Kunci) supaya orang luar tidak bisa memakai kuota.
const { entries } = require('./_yt');
module.exports = async (req, res) => {
  const e = process.env, has = v => !!v;
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ node: process.version, env: {
    YT_API_KEY: entries().length > 0, FIREBASE_API_KEY: has(e.FIREBASE_API_KEY), FIREBASE_AUTH_DOMAIN: has(e.FIREBASE_AUTH_DOMAIN),
    FIREBASE_PROJECT_ID: has(e.FIREBASE_PROJECT_ID), FIREBASE_APP_ID: has(e.FIREBASE_APP_ID),
    FIREBASE_SERVICE_ACCOUNT: has(e.FIREBASE_SERVICE_ACCOUNT), ADMIN_PASSWORD: has(e.ADMIN_PASSWORD) },
    jumlah_kunci_youtube: entries().length,
    API_BASE: e.API_BASE ? 'terisi (kosongkan kecuali kamu memang memakai server terpisah)' : 'kosong (benar)' });
};
