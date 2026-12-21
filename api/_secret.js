// Membaca rahasia dari environment variable. Nilai yang diawali "enc:v1:" didekripsi dengan LUMORA_SECRET
// (AES-256-GCM, kunci turunan PBKDF2). Nilai biasa tetap dibaca apa adanya, jadi bisa dimigrasi satu per satu.
// Tujuannya: yang tampak di dashboard, tangkapan layar, atau log build hanya teks acak, bukan isi rahasianya.
const crypto = require('crypto');
let cached;
function master() {
  if (cached !== undefined) return cached;
  const s = process.env.LUMORA_SECRET;
  cached = s && s.length >= 16 ? crypto.pbkdf2Sync(s, 'lumora-v1', 200000, 32, 'sha256') : null;
  return cached;
}
function secret(name) {
  let v = process.env[name];
  if (!v) return v;
  v = String(v).trim();
  if (!v.startsWith('enc:v1:')) return v;
  const k = master();
  if (!k) return undefined;               // terenkripsi tapi LUMORA_SECRET tidak ada
  try {
    const b = Buffer.from(v.slice(7), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12));
    d.setAuthTag(b.subarray(b.length - 16));
    return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString('utf8');
  } catch { return undefined; }           // salah kunci atau data rusak: jangan bocorkan alasannya
}
module.exports = { secret };
