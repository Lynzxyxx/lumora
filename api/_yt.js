// Pengelola kunci YouTube (file berawalan "_" tidak menjadi endpoint publik di Vercel).
// - Mendukung sampai 10 kunci: YT_API_KEY_1 ... YT_API_KEY_10 (YT_API_KEY / YOUTUBE_API_KEY lama tetap jalan,
//   dan YT_API_KEYS boleh berisi beberapa kunci dipisah koma).
// - Kunci habis kuota/ditolak -> otomatis pindah ke kunci berikutnya, dan kunci itu dilewati sampai kuotanya reset.
// - Keamanan: kunci hanya dibaca dari environment variable, dikirim lewat header (bukan URL, supaya tidak masuk log),
//   tidak pernah dicatat, dan tidak pernah dikirim ke browser. Pesan error dibersihkan dari pola kunci.

const { secret } = require('./_secret');
const ORDER = ['YT_API_KEY'];
for (let i = 1; i <= 10; i++) ORDER.push('YT_API_KEY_' + i);
ORDER.push('YOUTUBE_API_KEY');

const dead = new Map(); // kunci -> waktu (ms) sampai dilewati

function entries() {
  const out = [], seen = new Set();
  const add = (v, name) => {
    v = String(v || '').trim().replace(/^["']|["']$/g, '');
    if (/^[\w-]{30,60}$/.test(v) && !seen.has(v)) { seen.add(v); out.push({ k: v, name }); }
  };
  ORDER.forEach(n => add(secret(n), n));
  String(secret('YT_API_KEYS') || '').split(/[\s,;]+/).forEach((v, i) => add(v, 'YT_API_KEYS[' + (i + 1) + ']'));
  return out.slice(0, 10);
}

// YouTube mereset kuota harian tiap tengah malam Waktu Pasifik.
function pacificReset() {
  const now = new Date();
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(now);
  const g = t => +p.find(x => x.type === t).value;
  const since = (((g('hour') % 24) * 60 + g('minute')) * 60 + g('second')) * 1000;
  return now.getTime() + (864e5 - since) + 2000;
}

const scrub = s => String(s || '').replace(/[\w-]{30,}/g, '***');

function classify(j) {
  const e = j.error || {};
  const reasons = [].concat((e.errors || []).map(x => x.reason), (e.details || []).map(x => x.reason), e.status).filter(Boolean);
  const has = (...r) => r.some(x => reasons.includes(x));
  if (has('quotaExceeded', 'dailyLimitExceeded')) return 'quota';
  if (has('rateLimitExceeded', 'userRateLimitExceeded')) return 'rate';
  if (has('keyInvalid', 'keyExpired', 'API_KEY_INVALID', 'accessNotConfigured', 'ipRefererBlocked', 'SERVICE_DISABLED', 'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_SERVICE_BLOCKED')) return 'bad';
  if (e.code === 403 && !has('forbidden')) return 'bad';
  return 'other';
}

async function raw(k, path, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
  for (const [a, b] of Object.entries(params)) u.searchParams.set(a, b);
  const r = await fetch(u, { headers: { 'x-goog-api-key': k }, signal: AbortSignal.timeout(8000) });
  return r.json();
}

// Panggil YouTube; pindah ke kunci berikutnya kalau kunci sekarang habis/ditolak.
// Melempar Error dengan properti kind: 'nokey' | 'quota' | 'bad' | 'net' | 'other'.
async function yt(path, params) {
  const all = entries();
  if (!all.length) throw Object.assign(new Error('nokey'), { kind: 'nokey' });
  const now = Date.now();
  const live = all.filter(x => (dead.get(x.k) || 0) <= now);
  if (!live.length) throw Object.assign(new Error('semua kunci sedang habis'), { kind: 'quota' });
  let last = 'quota';
  for (const { k } of live) {
    let j;
    try { j = await raw(k, path, params); }
    catch { throw Object.assign(new Error('net'), { kind: 'net' }); }
    if (!j.error) return j;
    const kind = classify(j);
    if (kind === 'quota') { dead.set(k, pacificReset()); last = 'quota'; continue; }
    if (kind === 'rate') { dead.set(k, now + 60e3); last = 'quota'; continue; }
    if (kind === 'bad') { dead.set(k, now + 30 * 60e3); last = 'bad'; continue; }
    throw Object.assign(new Error(scrub(j.error.message)), { kind: 'other' });
  }
  throw Object.assign(new Error('semua kunci habis'), { kind: last });
}

// Uji setiap kunci (1 unit kuota per kunci), tanpa menampilkan isi kunci. Untuk panel admin.
async function probe() {
  const all = entries();
  return Promise.all(all.map(async ({ k, name }, i) => {
    let state;
    try {
      const j = await raw(k, 'videos', { part: 'id', id: 'dQw4w9WgXcQ' });
      if (!j.error) { state = 'aktif'; dead.delete(k); }
      else {
        const c = classify(j);
        state = c === 'quota' ? 'kuota habis' : c === 'rate' ? 'terlalu cepat (coba lagi)' : c === 'bad' ? 'ditolak / tidak valid' : 'error';
        if (c === 'quota') dead.set(k, pacificReset());
      }
    } catch { state = 'gagal terhubung'; }
    return { n: i + 1, name, state };
  }));
}

// Pembatas sederhana per alamat IP (per instance server) agar kuota tidak dikuras oleh skrip.
const hits = new Map();
function rateLimited(req, max = 25, windowMs = 60e3) {
  const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.headers['x-real-ip'] || 'x').trim();
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < windowMs);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}

module.exports = { yt, probe, entries, rateLimited };
