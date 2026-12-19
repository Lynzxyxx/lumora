# Lumora

Pemutar musik web: liquid glass, dynamic island berisi lirik, akun, premium, dan panel admin.

## Pasang di Vercel
1. Upload folder ini ke GitHub, Import di Vercel (Framework Preset: Other).
2. Isi Environment Variables, lalu Redeploy:

| Nama | Isi |
|---|---|
| `YT_API_KEY` | Kunci YouTube Data API v3 (nama `YOUTUBE_API_KEY` juga dikenali) |
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` | Firebase > Project settings > Your apps > Web app |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase > Project settings > Service accounts > Generate new private key. Tempel seluruh isi file JSON-nya |
| `ADMIN_PASSWORD` | Kata sandi panel admin (pakai yang panjang dan unik) |
| `ADMIN_PATH` | Opsional. Default `lumora`, jadi alamat admin `https://domainmu.vercel.app/admin/lumora` |
| `PREMIUM_GATE` | Opsional. `1` = lirik di island hanya untuk Premium. Default `0` (semua boleh) |

## Firebase
1. Authentication > aktifkan **Email/Password** dan **Google**, lalu tambahkan domain Vercel ke Authorized domains.
2. Firestore Database > Create database, lalu tempel rules ini:
```
rules_version = '2';
service cloud.firestore { match /databases/{db}/documents {
  match /users/{uid}  { allow read, write: if request.auth != null && request.auth.uid == uid; }
  match /status/{uid} { allow read: if request.auth != null && request.auth.uid == uid; allow write: if false; }
  match /ids/{id} {
    allow read: if request.auth != null;
    allow create: if request.auth != null && request.resource.data.uid == request.auth.uid;
    allow update, delete: if false;
  }
  match /rooms/{code} {
    allow read: if request.auth != null;
    allow create: if request.auth != null && request.resource.data.host == request.auth.uid;
    allow update, delete: if request.auth != null && resource.data.host == request.auth.uid;
    match /members/{uid} {
      allow read: if request.auth != null;
      allow create, update: if request.auth != null && request.auth.uid == uid;
      allow delete: if request.auth != null && (request.auth.uid == uid || resource.data.h == request.auth.uid);
    }
    match /messages/{m} {
      allow read: if request.auth != null && (
        get(/databases/$(db)/documents/rooms/$(code)).data.host == request.auth.uid ||
        exists(/databases/$(db)/documents/rooms/$(code)/members/$(request.auth.uid)));
      allow create: if request.auth != null && request.resource.data.uid == request.auth.uid;
      allow delete: if request.auth != null && (resource.data.uid == request.auth.uid || resource.data.h == request.auth.uid);
    }
    match /chunks/{c} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && request.resource.data.uid == request.auth.uid;
      allow delete: if request.auth != null && (resource.data.uid == request.auth.uid || resource.data.h == request.auth.uid);
    }
  }
} }
```
Koleksi `status` (premium dan blokir) hanya bisa diubah dari panel admin, pengguna tidak bisa memberi premium ke dirinya sendiri.

## Panel admin
Buka `/admin/lumora`, masuk dengan `ADMIN_PASSWORD`. Bisa: melihat pengguna dan statistik, lagu terpopuler, memberi premium (1 jam, 1 hari, 3 hari, 7 hari, 30 hari, permanen; durasi menambah sisa waktu yang ada), mencabut premium, blokir dan buka blokir, hapus pengguna. Blokir menonaktifkan akun di Firebase Auth dan mencabut sesinya. Daftar pengguna dibatasi 1000 akun.

## Catatan
- Pencarian lewat `api/search.js`, kunci YouTube tidak terlihat di browser, hasil di-cache 24 jam (kuota gratis 10.000 unit per hari, pencarian sekitar 100 kali).
- Jadi APK: bungkus **alamat Vercel** kamu, bukan file lokal.
- Pemutar YouTube harus tetap terlihat (200x200), bisa digeser lewat pegangan di atasnya. Di web/WebView lagu biasanya berhenti saat layar mati.
- Dengar bersama: host membuat sesi, kode 4 digit dipakai teman untuk bergabung dalam 10 menit pertama. Lagu, jeda, dan posisi mengikuti host. Butuh akun (login).
- Pemutar layar penuh: ketuk mini player. Menu titik tiga (⋮) di dalamnya: radio, playlist, salin link, lihat artis, tempo, Dengar bersama.
- Tidak tersedia: Unduh (melanggar ketentuan YouTube), Ekualiser (YouTube tidak mengizinkan akses audio), filter Album dan Podcast (API tidak menyediakannya).

- Cek konfigurasi: buka `/api/health` (tambah `?test=1` untuk menguji kunci YouTube). Kalau muncul "Failed to fetch", biarkan `API_BASE` kosong.

## Pengaturan, kecilkan video, tutup lagu (v1.5)
- Menu hamburger ada di bar bawah. Isinya: Dynamic Island (minta izin notifikasi), putar di latar belakang, layar tetap menyala, izin notifikasi, info akun (tanggal dibuat, terakhir masuk, status Premium), ganti kata sandi, keluar.
- Jendela video: tombol "-" mengecilkan jadi gelembung di tepi kanan (ketuk untuk membuka, atau geser jendela ke tepi kanan). Tombol X menutup lagu.
- Latar belakang hanya usaha terbaik: browser dan WebView sering menghentikan pemutar YouTube saat layar mati. Untuk APK, pakai pembungkus yang mendukung layanan latar depan (foreground service) dan izin notifikasi.

## v1.6
- Dynamic Island bergaya liquid glass.
- Pengaturan > Izin perangkat > Panduan: langkah izin notifikasi, baterai, dan layanan latar depan untuk APK.

## v1.8
- Fitur Lagu Bebas (Audius) dihapus.

## v1.9
- Durasi (berjalan dan total) di pemutar penuh.
- ID Lumora (8 angka) untuk setiap akun. Dengar bersama: buat sesi baru (kode 4 angka) atau gabung lewat ID teman yang sedang punya sesi. **Wajib Publish ulang rules Firestore** di atas (ada tambahan bagian `ids`), kalau tidak ID tidak bisa dibuat.
- Sesi login lewat cookie 14 hari (`/api/session`), butuh env `FIREBASE_SERVICE_ACCOUNT`.
- Menu pengaturan baru: profil, FAQ, dan info developer.

## v2.0
- Pemutar penuh punya 3 mode: Video, Foto (foto lagu), dan Lirik (teks beranimasi, baris yang sudah lewat memudar). Di mode Foto dan Lirik, jendela video YouTube mengecil ke ukuran minimum 200x200 dan tetap terlihat, karena aturan YouTube mewajibkan pemutar tetap tampil.
- Dengar bersama: daftar peserta (nama dan ID), tombol keluar dari sesi, dan bergabung ke sesi lain otomatis menutup sesi lama. **Publish ulang rules Firestore** (ada bagian `members` di dalam `rooms`).

## v2.1
- Tombol orang di pojok kanan atas dihapus. **Dengar bersama** sekarang ada di Menu (hamburger).
- Sesi tidak hilang sendiri: tetap ada sampai host menekan Akhiri sesi, dan tidak ada batas jumlah peserta. Host dan peserta otomatis kembali ke sesinya saat aplikasi dibuka lagi. Kode 4 angka tetap berlaku 10 menit untuk bergabung; host bisa menekan **Buka kode lagi**, dan teman juga bisa masuk lewat ID host kapan saja.
- Obrolan sesi: tombol gelembung muncul di kiri bawah saat berada di sesi. Peserta bisa mengirim teks, foto, video, audio, dan file (maks. 15 MB per file). Foto diperkecil otomatis. File disimpan di Firestore (tanpa Firebase Storage, jadi tidak perlu paket Blaze). Saat host membubarkan sesi, seluruh obrolan dan file dihapus. **Publish ulang rules Firestore** di atas (ada bagian `messages` dan `chunks`).
- Kuota gratis Firestore: 20.000 tulis dan 50.000 baca per hari. Sesi yang ramai dengan banyak file bisa menghabiskannya.

## Jadi APK dengan izin otomatis
Kode web tidak bisa memberi izin Android sendiri. Yang bisa dilakukan Lumora 2.1:
- Lumora sekarang PWA lengkap (manifest, service worker, tombol **Pasang aplikasi** di Menu, Izin perangkat). Di Chrome, pengguna bisa memasangnya langsung ke layar utama dan izin notifikasi muncul lewat dialog Chrome.
- Saat pertama dibuka, Lumora menampilkan dialog **Izinkan Lumora** (notifikasi dan penyimpanan permanen).
- Untuk APK yang memakai mesin Chrome, buat lewat PWABuilder atau Bubblewrap dengan alamat Vercel. Isi env `ANDROID_PACKAGE` dan `ANDROID_SHA256` agar alamat `/.well-known/assetlinks.json` valid dan APK tampil penuh tanpa bar alamat.
- APK pembungkus WebView biasa (seperti web2apk) hanya meminta izin yang ditulis di AndroidManifest pembungkusnya. Pemutaran di latar belakang secara andal butuh foreground service dari pembungkus itu, bukan dari kode web ini.
- Lumora memutar audio senyap dan memakai Media Session supaya Chrome menganggap halaman sedang memutar media. Ini usaha terbaik: lagu YouTube bisa tetap berhenti saat layar mati karena aturan YouTube.

## v2.2
- Pemutar penuh sekarang hanya **Foto** dan **Lirik**. Tombol Video dihapus, dan mengetuk pemutar mini di bawah selalu membuka tampilan Foto.
- Pemutar YouTube tidak bisa dihilangkan sepenuhnya: aturan YouTube mewajibkannya tetap terlihat saat memutar (min. 200x200). Di pemutar penuh ia dikecilkan ke pojok foto dan bisa digeser lewat pegangan di atasnya.
- Lirik berjalan mengikuti lagu (sumber lrclib.net). Pencocokan memakai judul, bagian judul sebelum dan sesudah tanda "-" atau "|", dan durasi lagu. Video kumpulan lagu atau playlist panjang tidak punya lirik yang cocok, jadi tampil "Lirik belum tersedia".
- Rekomendasi saat mengetik di pencarian: dari endpoint saran YouTube lewat `/api/suggest` (tanpa kunci API dan tanpa kuota YouTube API), digabung dengan judul dari riwayat dan pustaka kamu.
