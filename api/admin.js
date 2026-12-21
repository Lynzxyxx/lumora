// Endpoint admin: semua aksi lewat POST. Dilindungi ADMIN_PASSWORD (token bertanda tangan, berlaku 12 jam).
const crypto = require('crypto'), admin = require('firebase-admin'), { secret } = require('./_secret');
const DUR = { '1jam': 36e5, '1hari': 864e5, '3hari': 2592e5, '7hari': 6048e5, '30hari': 2592e6 };
const PERM = 4102444800000;
function sdk() {
  if (!admin.apps.length) {
    let s = secret('FIREBASE_SERVICE_ACCOUNT') || '';
    try { s = JSON.parse(s); } catch { s = JSON.parse(Buffer.from(s, 'base64').toString()); }
    admin.initializeApp({ credential: admin.credential.cert(s) });
  }
  return admin;
}
const key = () => crypto.createHash('sha256').update('lumora:' + secret('ADMIN_PASSWORD')).digest();
const mac = p => crypto.createHmac('sha256', key()).update(p).digest('hex');
const sign = exp => exp + '.' + mac(String(exp));
const valid = t => {
  const [p, h] = String(t || '').split('.');
  if (!p || !h || +p < Date.now()) return false;
  const e = mac(p); return e.length === h.length && crypto.timingSafeEqual(Buffer.from(e), Buffer.from(h));
};
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak didukung' });
  if (!secret('ADMIN_PASSWORD') || !secret('FIREBASE_SERVICE_ACCOUNT'))
    return res.status(500).json({ error: 'ADMIN_PASSWORD atau FIREBASE_SERVICE_ACCOUNT belum diisi di Vercel' });
  let b = req.body || {}; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  if (b.action === 'login') {
    await new Promise(r => setTimeout(r, 700));
    if (!same(String(b.password || ''), secret('ADMIN_PASSWORD'))) return res.status(401).json({ error: 'Kata sandi admin salah' });
    return res.json({ token: sign(Date.now() + 12 * 36e5) });
  }
  if (!valid((req.headers.authorization || '').replace('Bearer ', ''))) return res.status(401).json({ error: 'Sesi habis, masuk lagi' });
  try {
    const a = sdk(), db = a.firestore(), au = a.auth(), uid = String(b.uid || '');
    if (b.action === 'users') {
      const list = await au.listUsers(1000), st = {};
      (await db.collection('status').get()).forEach(d => st[d.id] = d.data());
      return res.json({ users: list.users.map(u => ({
        uid: u.uid, email: u.email, created: u.metadata.creationTime, last: u.metadata.lastSignInTime,
        disabled: u.disabled, premiumUntil: (st[u.uid] || {}).premiumUntil || 0 })) });
    }
    if (b.action === 'songs') {
      const m = {}, add = (s, k) => { (m[s.id] = m[s.id] || { id: s.id, title: s.title, artist: s.artist, thumb: s.thumb, likes: 0, plays: 0 })[k]++; };
      (await db.collection('users').limit(1000).get()).forEach(d => { const x = d.data(); (x.likes || []).forEach(s => add(s, 'likes')); (x.recent || []).forEach(s => add(s, 'plays')); });
      return res.json({ songs: Object.values(m).sort((p, q) => (q.likes * 2 + q.plays) - (p.likes * 2 + p.plays)).slice(0, 200) });
    }
    if (b.action === 'ytkeys') return res.json({ keys: await require('./_yt').probe() });
    if (b.action === 'notify') {
      const title = String(b.title || '').trim().slice(0, 80), body = String(b.body || '').trim().slice(0, 300), url = String(b.url || '').trim().slice(0, 500);
      if (!title || !body) return res.status(400).json({ error: 'Judul dan isi wajib diisi' });
      if (url && !/^https:\/\//i.test(url)) return res.status(400).json({ error: 'Tautan harus diawali https://' });
      // pesan data ke topik "all": semua perangkat yang memasang aplikasi Lumora (termasuk yang belum login)
      const id = await a.messaging().send({ topic: 'all', data: { title, body, url }, android: { priority: 'high', ttl: 864e5 } });
      await db.collection('notifs').add({ title, body, url, at: Date.now(), msg: id });
      return res.json({ ok: true, id });
    }
    if (b.action === 'notifs') {
      const q = await db.collection('notifs').orderBy('at', 'desc').limit(20).get();
      return res.json({ notifs: q.docs.map(d => { const x = d.data(); return { title: x.title, body: x.body, url: x.url, at: x.at }; }) });
    }
    if (!uid) return res.status(400).json({ error: 'uid kosong' });
    if (b.action === 'premium') {
      const ref = db.collection('status').doc(uid); let until = 0;
      if (b.duration === 'permanen') until = PERM;
      else if (b.duration !== 'off') {
        const ms = DUR[b.duration]; if (!ms) return res.status(400).json({ error: 'Durasi tidak dikenal' });
        const cur = ((await ref.get()).data() || {}).premiumUntil || 0;
        until = Math.max(Date.now(), cur >= 4e12 ? 0 : cur) + ms;   // menambah sisa waktu yang ada
      }
      await ref.set({ premiumUntil: until }, { merge: true }); return res.json({ ok: true, premiumUntil: until });
    }
    if (b.action === 'block' || b.action === 'unblock') {
      const x = b.action === 'block';
      await au.updateUser(uid, { disabled: x }); if (x) await au.revokeRefreshTokens(uid);
      await db.collection('status').doc(uid).set({ blocked: x }, { merge: true }); return res.json({ ok: true });
    }
    if (b.action === 'delete') {
      await au.deleteUser(uid);
      await Promise.all([db.collection('users').doc(uid).delete(), db.collection('status').doc(uid).delete()]);
      return res.json({ ok: true });
    }
    return res.status(400).json({ error: 'Aksi tidak dikenal' });
  } catch (e) { return res.status(500).json({ error: e.message }); }
};
