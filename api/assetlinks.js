// Digital Asset Links untuk APK berbasis Chrome (Trusted Web Activity), agar APK tampil penuh tanpa bar alamat.
// Isi env ANDROID_PACKAGE (mis. com.lumora.app) dan ANDROID_SHA256 (sidik jari sertifikat, pisahkan dengan koma bila lebih dari satu).
module.exports = (req, res) => {
  const p = process.env.ANDROID_PACKAGE, f = String(process.env.ANDROID_SHA256 || '').split(',').map(x => x.trim()).filter(Boolean);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json(p && f.length ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: p, sha256_cert_fingerprints: f } }] : []);
};
