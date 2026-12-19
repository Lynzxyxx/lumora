// Pencarian lewat server: kunci YouTube tetap rahasia dan hasilnya di-cache 24 jam untuk semua pengguna.
// v2.3: tanpa filter kategori (lagu Indonesia sering bukan kategori Musik), hanya video yang bisa disematkan,
// durasi disaring (bukan Shorts, bukan kompilasi berjam-jam), kategori Musik diurutkan paling atas.
const dec = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const secs = d => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
module.exports = async (req, res) => {
  const q = String(req.query.q || '').slice(0, 100).trim();
  if (!q) return res.status(400).json({ error: 'Kata kunci kosong' });
  const key = process.env.YT_API_KEY || process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(500).json({ error: 'YT_API_KEY belum diisi di Vercel (atau YOUTUBE_API_KEY), lalu Redeploy' });
  const call = async (path, o) => {
    const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
    Object.entries({ ...o, key }).forEach(([k, v]) => u.searchParams.set(k, v));
    return (await fetch(u)).json();
  };
  try {
    const j = await call('search', { part: 'snippet', type: 'video', maxResults: 25, q, regionCode: 'ID', relevanceLanguage: 'id', videoEmbeddable: 'true', safeSearch: 'moderate' });
    if (j.error) {
      const quota = j.error.errors && j.error.errors[0].reason === 'quotaExceeded';
      return res.status(quota ? 429 : 502).json({ error: quota ? 'KUOTA' : j.error.message });
    }
    const items = (j.items || []).filter(i => i.id && i.id.videoId);
    let meta = {};
    try {
      const d = await call('videos', { part: 'contentDetails,snippet,status', id: items.map(i => i.id.videoId).join(',') });
      (d.items || []).forEach(v => { meta[v.id] = { sec: secs(v.contentDetails.duration), cat: v.snippet.categoryId, ok: !v.status || v.status.embeddable !== false }; });
    } catch (e) {}
    const out = items.filter(i => { const m = meta[i.id.videoId]; return !m || (m.ok && m.sec >= 45 && m.sec <= 900); })
      .map(i => ({ id: i.id.videoId, title: dec(i.snippet.title), artist: dec(i.snippet.channelTitle).replace(/ - Topic$/, ''), thumb: (i.snippet.thumbnails.high || i.snippet.thumbnails.default).url, m: (meta[i.id.videoId] || {}).cat === '10' ? 0 : 1 }));
    out.sort((a, b) => a.m - b.m);
    if (out.length) res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.status(200).json(out.slice(0, 20).map(({ m, ...x }) => x));
  } catch (err) { res.status(502).json({ error: 'Gagal menghubungi YouTube' }); }
};
