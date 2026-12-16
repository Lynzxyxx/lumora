// Cek cepat konfigurasi: buka /api/health (tambah ?test=1 untuk menguji kunci YouTube). Hanya menampilkan ada/tidak, bukan isinya.
module.exports = async (req, res) => {
  const e = process.env, yk = e.YT_API_KEY || e.YOUTUBE_API_KEY, has = v => !!v;
  const out = { node: process.version, env: {
    YT_API_KEY: has(yk), FIREBASE_API_KEY: has(e.FIREBASE_API_KEY), FIREBASE_AUTH_DOMAIN: has(e.FIREBASE_AUTH_DOMAIN),
    FIREBASE_PROJECT_ID: has(e.FIREBASE_PROJECT_ID), FIREBASE_APP_ID: has(e.FIREBASE_APP_ID),
    FIREBASE_SERVICE_ACCOUNT: has(e.FIREBASE_SERVICE_ACCOUNT), ADMIN_PASSWORD: has(e.ADMIN_PASSWORD) },
    API_BASE: e.API_BASE ? 'terisi (kosongkan kecuali kamu memang memakai server terpisah)' : 'kosong (benar)' };
  if (req.query.test && yk) {
    try {
      const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=' + yk), j = await r.json();
      out.youtube = r.ok ? 'OK, kunci berfungsi' : ((j.error && j.error.message) || 'ditolak, kode ' + r.status);
    } catch (x) { out.youtube = 'gagal terhubung: ' + x.message; }
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(out);
};
