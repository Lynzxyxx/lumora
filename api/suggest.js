// Rekomendasi pencarian saat mengetik (gratis, tanpa kunci API, tidak memakai kuota YouTube API).
module.exports = async (req, res) => {
  const q = String(req.query.q || '').slice(0, 80).trim();
  if (q.length < 2) return res.status(200).json([]);
  try {
    const u = new URL('https://suggestqueries.google.com/complete/search');
    Object.entries({ client: 'firefox', ds: 'yt', hl: 'id', q }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const j = JSON.parse(new TextDecoder('utf-8').decode(await r.arrayBuffer()));
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json((Array.isArray(j[1]) ? j[1] : []).filter(x => typeof x === 'string').slice(0, 12));
  } catch (e) { res.status(200).json([]); }
};
