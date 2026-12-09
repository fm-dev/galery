# Aya & Iyan — Galeri Kenangan

Galeri pasangan Aya dan Iyan dengan masonry responsif bergaya Pinterest, pencarian, detail gambar, unduhan, dan koleksi favorit. Dibangun di atas starter Next.js Clean Architecture.

## Logo Aya & Iyan

Monogram A–I dengan aksen hati, warna hijau zaitun `#3D5143` dan terracotta `#D96545`, serta tulisan serif **Aya & Iyan**. Logo memakai latar transparan.

- Logo lengkap: `public/brand/aya-iyan-logo.svg` dan `public/brand/aya-iyan-logo.png`.
- Monogram: `public/brand/aya-iyan-mark.svg` dan `public/brand/aya-iyan-mark.png`.
- Favicon: `src/app/icon.svg`. SVG dipasang langsung di header, sidebar, dan footer agar tetap tajam pada berbagai ukuran.
- Logo untuk latar gelap: `public/brand/aya-iyan-logo-dark.svg` dan `public/brand/aya-iyan-mark-dark.svg`.

## Fitur galeri

- Feed membaca foto dari bucket S3 `galeri`, termasuk seluruh halaman daftar objek. File bawaan lama sudah dihapus.
- Gambar ditampilkan bertahap, 20 foto per tahap, dengan tombol **Muat lebih banyak**. Next.js membuat thumbnail responsif agar file asli berukuran besar tidak langsung dimuat ke feed. Skeleton tampil selama gambar dimuat, termasuk saat mencoba lagi, dan mengikuti tema serta preferensi reduced motion. Gambar yang gagal dimuat memiliki tombol ikon untuk mencoba lagi, baik di feed maupun dialog detail.
- Layout 2 kolom di ponsel, 3–6 kolom di layar lebih besar; navigasi bawah di ponsel.
- Switch tema di header untuk mengaktifkan mode gelap atau terang. Tema mengikuti perangkat sebelum pengguna memilih, lalu pilihan disimpan di browser.
- Pencarian langsung, kategori, pengurutan judul, dan pilihan tampilan lebih rapat.
- Dialog detail dengan sumber asli, tag pencarian, simpan, dan unduh.
- Favorit tersimpan di `localStorage`, termasuk setelah halaman dimuat ulang.
- Galeri publik tanpa profil pengguna, menu Karyaku, atau pembuatan pin. Foto dikelola langsung melalui bucket S3.
- Dialog detail mendukung Escape, fokus keyboard, dan reduced motion.

**Favorit:** tidak membutuhkan akun dan disimpan di browser pengunjung. Menghapus data situs atau berpindah browser/origin tidak membawa daftar favorit. Favorit versi lama tetap terbaca; unggahan pribadi versi lama tidak lagi ditampilkan dan data penyimpanan lamanya tidak dihapus otomatis.

**Tema:** pilihan disimpan terpisah dari favorit pada `aya-iyan:theme:v1`, disinkronkan antar-tab, dan diterapkan oleh skrip awal di `<head>` sebelum halaman ditampilkan. Jika penyimpanan browser diblokir, perubahan tema tetap bekerja selama sesi halaman tersebut. Logo, teks, dialog, kontrol, dan navigasi menyesuaikan tema; warna asli foto tidak diubah.

Foto feed berasal dari koleksi S3. Filter **Prewed** membaca foto di folder `prewed/`, sedangkan **Wedding** membaca folder `wedding/`, termasuk subfolder di dalamnya. Filter **Semua** menampilkan seluruh foto. Nama folder dicocokkan tanpa membedakan huruf besar/kecil; file di luar folder kategori yang dikenali masuk ke `Fotografi`. Judul diambil dari nama file.

Pada urutan bawaan **Semua**, foto ditampilkan bergantian **Prewed → Wedding → Prewed → Wedding**. Urutan foto dalam setiap album dipertahankan. Jika salah satu album habis, sisanya tetap ditampilkan; foto kategori lain ditambahkan setelah kedua album. Pencarian dan favorit difilter sebelum penggabungan, lalu hasilnya ditampilkan bertahap seperti biasa. Pilihan **Judul A–Z** tetap mengurutkan seluruh hasil berdasarkan judul.

Hanya JPG/JPEG, PNG, WebP, AVIF, dan GIF yang ditampilkan. Dimensi awal memakai rasio 3:2 jika metadata tidak tersedia; sesudah gambar dimuat, browser menggunakan rasio asli. Untuk menambahkan foto ke feed bersama, unggah ke folder yang sesuai di bucket melalui pengelola S3, lalu muat ulang halaman setelah cache daftar (60 detik) diperbarui.

Fitur utama berada di `src/features/gallery/`: `domain` menyimpan tipe dan kontrak, `application` menangani pencarian/validasi, `infrastructure` menyediakan repository S3 dan adapter penyimpanan browser, `presentation` berisi komponen UI. Wiring server berada di `src/composition/gallery.ts`, wiring browser di `src/app/gallery-client.tsx`. Contoh API Tasks dari starter tetap tersedia.

## Tes koneksi S3 Nevaobjects

Konfigurasi S3 untuk feed berada di `.env.local` (diabaikan Git). Gunakan `.env.example` sebagai acuan; jangan menaruh access key atau secret pada source code, `NEXT_PUBLIC_*`, atau commit Git. `S3_PREFIX` opsional membatasi folder yang ditampilkan.

```bash
npm run test:s3
```

Memerlukan Node.js 24. Skrip membaca `.env.local`, menggunakan AWS SDK v3, lalu menguji `HeadBucket` dan `ListObjectsV2` (maksimal 5 objek). Jika ada objek dengan data pada halaman pertama, tes juga membaca metadata dan maksimal 1024 byte dari satu objek. Tidak melakukan upload, delete, atau perubahan ACL, dan tidak mencetak kredensial, nama objek, atau isi objek.

Endpoint layanan adalah `https://s3.nevaobjects.id`, bucket `galeri`, dan `S3_FORCE_PATH_STYLE=false` mengarahkan request bucket ke `galeri.s3.nevaobjects.id`. Region penandatanganan `us-east-1` sudah berhasil diuji. Endpoint layanan mengikuti [dokumentasi Nevaobjects](https://nevacloud.com/docs/object-storage/s3-client/).

Server membaca S3 dengan AWS SDK v3. Opsi checksum menggunakan `WHEN_REQUIRED` untuk kompatibilitas Nevaobjects. Browser menerima URL `/api/images/<id>` dan thumbnail `/_next/image`, bukan kredensial atau URL bertanda tangan. Endpoint hanya melayani gambar yang terdaftar pada feed; tidak melayani file lain. Endpoint gambar dapat dibaca pengunjung aplikasi, sesuai perilaku galeri, tanpa mengubah ACL bucket S3.

Tautan **Lihat sumber gambar** membuka foto asli, dan **Unduh gambar** mengunduh file asli dengan nama serta ekstensi yang benar. Pengunjung dapat menyimpan favorit secara lokal. Aplikasi hanya membaca S3; foto ditambahkan atau dihapus melalui pengelola bucket, bukan melalui halaman publik.

## Fondasi starter

Starter kit Next.js App Router + TypeScript. Satu fitur `tasks` memperlihatkan alur lengkap dari Server Component dan JSON API menuju use case dan repository. Domain dan application tidak mengimpor Next.js, React, atau implementasi penyimpanan.

## Menjalankan

Gunakan **Node.js 24 LTS** dan npm. `.nvmrc`, `.node-version`, serta `package.json#engines` menyatakan versi runtime. Node 18 tidak didukung.

```bash
npm ci
# Salin .env.example ke .env.local dan isi kredensial S3 sebelum menjalankan feed.
npm run dev
```

Buka http://localhost:3000. Feed membutuhkan konfigurasi S3 pada `.env.local`. Tidak membutuhkan database. Build dapat dijalankan tanpa koneksi S3 karena pengambilan daftar foto dilakukan saat request, bukan saat build.

## Docker

Aktifkan Docker Desktop dengan Linux containers. Dari root proyek, build image:

```bash
docker build -t galery:latest .
```

Build berjalan di dalam Docker dengan Node.js 24. Tidak perlu menjalankan `npm ci` atau `npm run build` di komputer host. Dockerfile menggunakan dua tahap; image akhir hanya membawa hasil standalone, dependensi runtime, dan aset publik. Proses aplikasi berjalan sebagai pengguna `node`.

Isi file konfigurasi runtime sesuai `.env.example`. Gunakan `.env.local` atau `.env` yang sudah berisi konfigurasi S3; sesuaikan nama file pada perintah berikut:

```bash
docker run -d --name galery --restart unless-stopped -p 3000:3000 --env-file .env.local galery:latest
docker logs -f galery
```

Buka http://localhost:3000. File `.env*` dan direktori kredensial lokal dikecualikan dari build context; kredensial S3 diberikan ketika container dijalankan, bukan disimpan di image.

Untuk VPS Linux x64, gunakan `docker build --platform linux/amd64 -t galery:latest .`; untuk VPS ARM64, gunakan `linux/arm64`. Image yang sudah dibangun bisa dikirim melalui registry atau arsip:

```bash
docker save -o galery-image.tar galery:latest
# Kirim galery-image.tar ke VPS, lalu jalankan di VPS:
docker load -i galery-image.tar
```

Di VPS, siapkan Docker dan file konfigurasi S3, lalu jalankan perintah `docker run` di atas dengan nama file konfigurasi yang sesuai. Tidak perlu instalasi dependensi atau build ulang di VPS.

## Struktur

```text
src/
├── app/                         # Adapter Next.js: routing, HTTP, layout, error/loading
│   ├── api/tasks/route.ts
│   └── page.tsx
├── composition/
│   └── tasks.ts                 # Wiring use case dengan implementasi repository
└── features/tasks/
    ├── domain/
    │   ├── task.ts              # Entity
    │   └── task-repository.ts   # Kontrak akses data
    ├── application/
    │   ├── list-tasks.ts        # Use case dan validasi input
    │   └── list-tasks.test.ts   # Unit test tanpa Next.js/database
    ├── infrastructure/
    │   └── demo-task-repository.ts
    └── presentation/
        └── task-list.tsx        # UI menerima data lewat props
```

Dependensi mengarah ke dalam:

```text
App → composition → application → domain
                  ↘ infrastructure → domain
App → presentation → domain
```

`domain` mendefinisikan entity dan kontrak, `application` menjalankan use case, dan `infrastructure` mengimplementasikan kontrak. Composition root menghubungkan semuanya dengan fungsi biasa; tidak ada library dependency injection. UI dan endpoint memakai use case yang sama. Repository diberi `server-only` agar tidak masuk bundle client.

ESLint melarang import framework/layer luar dari domain dan application, serta import infrastructure/composition dari komponen presentation. Alias `@/*` menunjuk ke `src/*`.

## Contoh API

| Request | Respons |
| --- | --- |
| `GET /api/tasks` | `200`, `{ "data": [...] }` |
| `GET /api/tasks?status=pending` | `200`, task yang belum selesai |
| `GET /api/tasks?status=done` | `200`, task yang selesai |
| `GET /api/tasks?status=invalid` | `400`, `{ "error": "..." }` |
| `GET /api/tasks?status=pending&status=done` | `400`, filter ganda ditolak |

Parameter `status` yang kosong juga ditolak. Hapus parameter untuk menampilkan semua task. Kesalahan repository menghasilkan `500` dengan pesan generik; detailnya hanya dicatat di server.

Repository demo berisi data statis dan **hanya mendukung baca**. Tidak ada endpoint mutasi, autentikasi, atau penyimpanan permanen.

## Menambah fitur

1. Buat `src/features/<fitur>/domain` untuk entity dan kontrak yang dibutuhkan.
2. Tulis use case dalam `application` yang menerima kontrak repository.
3. Implementasikan adapter database/API dalam `infrastructure` dan tandai `server-only` untuk akses server.
4. Hubungkan implementasinya di `src/composition/<fitur>.ts`.
5. Panggil composition root dari Server Component, Route Handler, atau Server Action; kirim data ke presentation melalui props.
6. Uji aturan bisnis dengan fake repository. Validasi input dari HTTP/form, dan tambahkan autentikasi/otorisasi sebelum mengekspos data privat.

Untuk menghubungkan database, implementasikan `TaskRepository`, lalu ganti import dan wiring di `src/composition/tasks.ts`. UI dan use case tidak perlu mengetahui driver database.

## Perintah

```bash
npm run dev          # Server development
npm run lint         # ESLint + aturan layer
npm run typecheck    # Generate route types lalu TypeScript strict
npm test             # Unit test use case
npm run test:browser # Tes interaksi + responsif; server lokal harus berjalan dan Chrome/Edge tersedia
npm run check        # Lint + typecheck + test
npm run build        # Build production
npm start            # Jalankan build production
```

Gunakan `npm ci` untuk instalasi yang mengikuti lockfile. CSS biasa dipakai agar starter tidak membutuhkan UI library. Skill project berada dalam `.agents/skills/` dan dikecualikan dari pemeriksaan source aplikasi.

Tes browser memakai profil Chrome/Edge sementara, tanpa menyentuh koleksi browser utama. URL default adalah `http://127.0.0.1:3000`; sesuaikan lewat `GALLERY_TEST_URL`, dan atur `CHROME_PATH` jika browser ada di lokasi lain. Tes mencakup pencarian/filter, simpan setelah reload, migrasi favorit lama, detail dan Escape, absennya kontrol profil/unggah, serta lebar 320, 390, 768, 1024, dan 1440 px. Screenshot pemeriksaan tersimpan di `.taste-skill/shots/`.

Beberapa plugin bawaan `eslint-config-next` masih mendeklarasikan peer dependency ESLint 9, sehingga npm dapat menampilkan peer warning saat memakai ESLint 10. Next.js mendukung ESLint 10; instalasi dan lint starter ini telah diverifikasi tanpa `--force` atau `--legacy-peer-deps`.

Referensi: [instalasi Next.js](https://nextjs.org/docs/app/getting-started/installation), [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [konfigurasi ESLint](https://nextjs.org/docs/app/api-reference/config/eslint).
