# Novea

Aplikasi baca novel mobile-first dengan tampilan bersih dan hangat. Dibangun dengan arsitektur berlapis agar.

## Fitur Utama

- **Pencarian & Katalog Novel**: Cari judul novel, lihat sinopsis, author, skor, genre, dan daftar episode.
- **Reader**: Dukungan 3 tema baca (**Terang** default, **Sepia**, **Gelap**), pilihan font (Serif/Sans), dan pengaturan ukuran teks.
- **Guest Mode & Login Google (Supabase)**:
  - **Guest**: Bookmark & riwayat baca tersimpan lokal di perangkat (`localStorage`).
  - **Login Google**: Sinkronisasi bookmark & riwayat baca ke database Supabase Auth + Postgres.
- **Navigasi Mobile-First**: Bottom navigation 4 tab (`Home`, `Search`, `Library`, `Profile`).
- **In-Memory Caching**: Mencegah spam request ke sumber eksternal saat container hangat.
- **Batasan Akses**: Hanya mengambil chapter publik/gratis; chapter terkunci atau berbayar otomatis dilewati.

## Tech Stack

- **Runtime**: Node.js `>= 18`
- **Backend**: Express.js (dibungkus sebagai Vercel Serverless Function di `api/index.js`)
- **Scraper Engine**: `cheerio` + native `fetch` (dengan request queue, delay, retry backoff, dan validasi URL)
- **Database & Auth**: Supabase (Postgres + Google OAuth)
- **Frontend**: Vanilla HTML5, CSS3, JavaScript (tanpa bundler, siap dibungkus WebView/Capacitor)

## Struktur Proyek

```text
novea/
├── api/
│   └── index.js                # Entry point serverless Vercel (hapus saat pindah ke APK)
├── src/
│   ├── app.js                  # Setup Express app & routes
│   ├── local.js                # Server lokal untuk development
│   ├── scrapers/
│   │   └── noveltoon.js        # Core scraper (queue, retry, parser)
│   ├── services/
│   │   ├── cacheService.js     # In-memory cache dengan TTL
│   │   └── novelService.js     # Wrapper logic cache -> scraper
│   ├── controllers/
│   │   └── novelController.js  # Validasi input & response JSON
│   ├── routes/
│   │   └── novelRoutes.js      # Definisi endpoint API
│   └── middlewares/
│       └── errorHandler.js     # Error handler terpusat
├── public/                     # Frontend statis mobile-first
├── vercel.json                 # Routing Vercel (hapus saat pindah ke APK)
├── .env.example                # Template environment variable
└── package.json