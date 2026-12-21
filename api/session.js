// Sesi login lewat cookie httpOnly (14 hari). Mengembalikan login bila penyimpanan WebView/browser terhapus.
const admin = require('firebase-admin'), { secret } = require('./_secret');
const NAME = '__lm_s', AGE = 14 * 24 * 3600;
function sdk() {
  if (!admin.apps.length) {
    let s = secret('FIREBASE_SERVICE_ACCOUNT') || '';
    try { s = JSON.parse(s); } catch { s = JSON.parse(Buffer.from(s, 'base64').toString()); }
    admin.initializeApp({ credential: admin.credential.cert(s) });
  }
  return admin;
}
const jar = req => Object.fromEntries(String(req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
const put = (res, v, age) => res.setHeader('Set-Cookie', `${NAME}=${encodeURIComponent(v)}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`);
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!secret('FIREBASE_SERVICE_ACCOUNT')) return res.status(req.method === 'GET' ? 200 : 501).json({ token: null, error: 'FIREBASE_SERVICE_ACCOUNT belum diisi' });
  try {
    const a = sdk();
    if (req.method === 'POST') {
      const idToken = req.body && req.body.idToken;
      if (!idToken) return res.status(400).json({ error: 'idToken kosong' });
      put(res, await a.auth().createSessionCookie(idToken, { expiresIn: AGE * 1000 }), AGE);
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') { put(res, '', 0); return res.status(200).json({ ok: true }); }
    if (req.method === 'GET') {
      const c = jar(req)[NAME];
      if (!c) return res.status(200).json({ token: null });
      const d = await a.auth().verifySessionCookie(c, true);
      return res.status(200).json({ token: await a.auth().createCustomToken(d.uid) });
    }
    return res.status(405).json({ error: 'metode tidak didukung' });
  } catch (e) {
    if (req.method === 'GET') put(res, '', 0);
    return res.status(req.method === 'GET' ? 200 : 400).json({ token: null, error: String(e.message || e) });
  }
};
