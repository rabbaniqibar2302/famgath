# FamGath — Silsilah Keturunan Keluarga

Aplikasi web silsilah keturunan keluarga yang ringan, cepat, self-hostable (tanpa Supabase), dibangun dengan **Astro.js**, **PostgreSQL**, **Tailwind CSS v4**, **Lenis**, **GSAP**, dan font **Roboto** lokal.

## Fitur Utama
- **Halaman Publik Sederhana & Seamless** — Beranda bersih, pohon silsilah interaktif (geser, zoom, cari nama, filter cabang, panel profil cepat), penelusuran per generasi, dan linimasa momen keluarga.
- **Studio Admin Tunggal (1 Admin)** — Antarmuka bento gelap untuk mengelola anggota, unggah foto (maks 2 MB), relasi orang tua-anak & pasangan, catatan momen/reuni, pengaturan keluarga, ganti kata sandi, dan unduh backup JSON.
- **Switch Mode Terang / Gelap / Otomatis** — Tersimpan di browser tanpa kedipan warna saat halaman dimuat.
- **Smooth Scroll (Lenis) & Animasi (GSAP)** — Terintegrasi rapi dan menghormati preferensi `prefers-reduced-motion`.
- **Font Roboto Self-Hosted** — Tidak bergantung pada Google Fonts CDN eksternal.
- **Hemat Resource untuk Debian 1GB RAM / 1 Core** — Menggunakan `pg` murni (pool maks 5 koneksi) tanpa ORM berat dan Astro SSR standalone (~60–90 MB RAM).

## Pengembangan Lokal Cepat
```bash
npm install
npm run dev
```
Jika `DATABASE_URL` belum disetel, aplikasi otomatis menggunakan fallback SQLite bawaan Node (`./data/famgath.db`). Untuk mengisi data contoh (*Keluarga Kartawijaya*), jalankan dengan `SEED_DEMO_DATA=true npm run dev`.

- Halaman publik: `http://localhost:4321/`
- Pohon silsilah penuh: `http://localhost:4321/silsilah`
- Panel admin: `http://localhost:4321/admin`
- Kredensial admin tunggal diatur melalui variabel `ADMIN_USERNAME` dan `ADMIN_PASSWORD` pada file `.env` (dan dapat diganti kapan saja di menu **Pengaturan**).

## Deploy ke Server Debian (1GB RAM / 1 Core)
Lihat panduan lengkap di [deploy/DEBIAN_SETUP.md](./deploy/DEBIAN_SETUP.md).
- Konfigurasi PostgreSQL hemat RAM: `deploy/postgres.conf`
- Unit systemd (`MemoryMax=280M`): `deploy/famgath.service`
- Reverse proxy Nginx + gzip: `deploy/nginx.conf`
- Alternatif Docker: `docker-compose.yml`

## Repository
`https://github.com/rabbaniqibar2302/famgath.git`
