# Studio Cat Air

Aplikasi melukis cat air (watercolor) untuk tablet, dengan simulasi air dan pigmen berbasis WebGL2. Tanpa server, tanpa build, tanpa akun.

## Fitur
- 9 kuas: bulat, pipih, mop, liner, kering, percik, air, spons, masking
- Palet 17 pigmen termasuk hitam dan putih, campuran di kuas, dan 12 sumur campuran yang bisa dipakai ulang
- Pelajaran langkah demi langkah dengan lukisan referensi
- Undo dan redo, zoom, putar, dan geser dengan dua jari
- Simpan karya, buka lagi dari galeri, dan simpan gambar PNG
- Semua data tersimpan di perangkat (IndexedDB dan localStorage)

## Menjalankan
Buka lewat server statis, misalnya:

    python3 -m http.server 8000

lalu buka http://localhost:8000. WebGL2 tidak berjalan dari `file://` pada sebagian browser.

## Menerbitkan di GitHub Pages
1. Unggah semua isi folder ini ke repositori.
2. Settings, Pages, Source: Deploy from a branch, pilih `main` dan folder `/ (root)`.
3. Buka alamat yang diberikan, lalu di tablet pilih Tambahkan ke layar utama.

## PWA
Aplikasi ini PWA: bisa dipasang ke layar utama dan dibuka tanpa internet setelah kunjungan pertama. Service worker ada di `sw.js`. Setelah mengubah berkas aplikasi, naikkan `VERSION` di `sw.js` agar cache lama diganti. PWA hanya aktif lewat HTTPS (GitHub Pages) atau localhost.

## Struktur
- `index.html`, `app.css`, `app.js`: antarmuka dan logika
- `wc-engine.js`: mesin simulasi cat air (WebGL2)
- `palette.js`: pigmen dan pencampuran
- `lessons.js`, `references.js`: pelajaran dan lukisan referensi
- `manifest.webmanifest`, `sw.js`, `icon-*.png`: berkas PWA
- `ref/`: gambar referensi hasil render mesin
