// Pencarian lewat server: kunci YouTube tetap rahasia dan hasilnya di-cache 24 jam untuk semua pengguna.
module.exports = async (req, res) => {
  const q = String(req.query.q || '').slice(0, 100).trim();
  if (!q) return res.status(400).json({ error: 'Kata kunci kosong' });
  const key = process.env.YT_API_KEY || process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(500).json({ error: 'YT_API_KEY belum diisi di Vercel (atau YOUTUBE_API_KEY), lalu Redeploy' });
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  Object.entries({ part: 'snippet', type: 'video', videoCategoryId: '10', maxResults: 15, q, key }).forEach(([k, v]) => u.searchParams.set(k, v));
  try {
    const j = await (await fetch(u)).json();
    if (j.error) {
      const quota = j.error.errors && j.error.errors[0].reason === 'quotaExceeded';
      return res.status(quota ? 429 : 502).json({ error: quota ? 'KUOTA' : j.error.message });
    }
    const dec = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.status(200).json(j.items.map(i => ({
      id: i.id.videoId, title: dec(i.snippet.title),
      artist: dec(i.snippet.channelTitle).replace(/ - Topic$/, ''),
      thumb: (i.snippet.thumbnails.high || i.snippet.thumbnails.default).url
    })));
  } catch (err) { res.status(502).json({ error: 'Gagal menghubungi YouTube' }); }
};
