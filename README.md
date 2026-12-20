# Game Gabut CCMUK

Kumpulan mini-game web ringan untuk main bareng teman di sela kerja atau kuliah, tanpa perlu login atau install aplikasi. Dibangun dengan **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **GSAP**, dan **Firebase Realtime Database**.

## Daftar Permainan

Aplikasi memiliki **Game Switcher** di bagian atas untuk berpindah antar dua permainan:

### 1. Sliding Infinite Tic-Tac-Toe
Varian *Three Men's Morris* di papan 3x3 yang tidak pernah berakhir seri buntu.

- **Aturan singkat:** Setiap pemain maksimal memiliki **3 bidak**. Setelah 3 bidak terpasang, geser 1 langkah ke kotak kosong bersebelahan (8 arah: lurus atau diagonal, tanpa melompati bidak lain). Pemain pertama yang membentuk 3 sejajar menang.
- **Mode permainan:**
  - **Lawan AI:** 3 tingkat kesulitan (`Santai`, `Menengah`, `GM Mode`). AI berjalan di **Web Worker** menggunakan Minimax + Alpha-Beta Pruning + Zobrist Hashing Transposition Table, lengkap dengan deteksi anti-undo (*Breaking the Loop*) dan **Evaluation Bar** ala catur.
  - **2 Pemain:** Main lokal bergantian di satu perangkat.
  - **Online Firebase:** Duel menggunakan kode room 4 huruf dan nickname wajib (2 sampai 14 karakter).
- **Progresi & Leaderboard Duel Online:**
  - Game pertama di room: menang **`+25`**, kalah **`-25`**.
  - Rematch (pemenang sama): menang **`+10`**, kalah **`-10`** (mencegah *farming*).
  - Balas dendam (*revenge*, pemenang berbalik): menang **`+25`**, kalah **`-25`**.
  - Poin dimulai dari `0` dengan batas minimum `0` (tidak bisa minus). Identitas pemain tersimpan otomatis di `localStorage` (`player_id`).

### 2. ABC 5 Dasar (Online 2 sampai 6 Pemain)
Game tebak kata klasik versi online multiplayer berbasis nyawa (*Last Man Standing*).

- **Aturan singkat:**
  - 6 kategori: **Buah**, **Hewan**, **Negara**, **Kota Indonesia**, **Makanan**, dan **Benda** (Host bisa memilih *Acak Tiap Ronde* atau satu kategori tetap).
  - Setiap ronde dimulai dari **Huruf Start acak**, lalu setiap pemain hidup memilih **1 sampai 10 jari** secara rahasia (timer 10 detik). Huruf target dihitung maju memutar melewati huruf yang tersedia di kamus kategori, sehingga 2 pemain pun tetap bisa mendapatkan huruf akhir seperti `Z`.
  - Waktu menjawab **15 detik**. Jawaban divalidasi otomatis menggunakan kamus Bahasa Indonesia lokal (`src/data/abcDictionary.ts`).
  - Setiap pemain mulai dengan **3 nyawa**. Salah atau kosong mengurangi **1 nyawa**, jawaban valid yang kembar tetap aman. Pemain terakhir yang bertahan menang.
- **Ketahanan room:** Migrasi Host otomatis jika Host keluar atau terputus.

## Fitur UI & UX

- **Desain *Meja Taktik Klub*:** Dua tema penuh (**Light Mode** & **Dark Mode**) yang tersimpan di `localStorage` dan mengikuti preferensi sistem.
- **Papan SVG 8-Arah:** Garis penghubung antar node permanen; jalur geser valid menyala hijau putus-putus saat bidak dipilih.
- **Responsif:** Layout 2 kolom di desktop (`>= 1024px`) dan 1 kolom ergonomis di HP.
- **Animasi & Aksesibilitas:** Koreografi GSAP (place, slide, win line, confetti, poop shower), transisi tab *sliding pill*, dukungan keyboard penuh (`Tab`, `Enter`, `Escape`), dan `prefers-reduced-motion`.

## Menjalankan Secara Lokal

Pastikan sudah terpasang **Node.js** (disarankan LTS v20+) dan **Git**.

```bash
git clone https://github.com/xqinarfa/test-tictactoe.git
cd test-tictactoe
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite di browser.

## Skrip Tersedia

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan dev server Vite (`--host`) |
| `npm run typecheck` | Cek tipe TypeScript (`tsc --noEmit`) |
| `npm test` | Menjalankan unit test Vitest (`rules`, `minimax`, `scoring`, `abcRules`) |
| `npm run build` | Typecheck sekaligus build produksi ke `dist/` |
| `npm run preview` | Preview hasil build produksi secara lokal |

## Struktur Proyek

```text
src/
├── components/
│   ├── AbcGame.tsx             # Arena & lobby ABC 5 Dasar (2-6 pemain)
│   ├── Board.tsx               # Papan 3x3 SVG 8-arah & bidak puck X/O
│   ├── Controls.tsx            # Tombol Mulai Ulang & Reset Skor
│   ├── DifficultySelector.tsx  # Pilihan Santai / Menengah / GM Mode
│   ├── EvalBar.tsx             # Evaluation bar real-time ala catur
│   ├── FxOverlay.tsx           # Overlay confetti & poop shower
│   ├── GameSwitcher.tsx        # Tab pindah Tic-Tac-Toe / ABC 5 Dasar
│   ├── Header.tsx              # Judul, tombol Peringkat, & toggle tema
│   ├── LeaderboardModal.tsx    # Modal Progres Kamu & Top 10 Global
│   ├── ModeSelector.tsx        # Tab Lawan AI / 2 Pemain / Online
│   ├── OnlinePanel.tsx         # Lobby buat/gabung room Tic-Tac-Toe
│   ├── ScoreBoard.tsx          # Kartu skor & indikator 3 bidak
│   └── StatusBar.tsx           # Badge fase, status giliran, & toast
├── data/
│   └── abcDictionary.ts        # Kamus 6 kategori Bahasa Indonesia
├── engine/
│   ├── abcRules.ts             # Aturan murni ABC 5 Dasar
│   ├── minimax.ts              # Mesin AI Minimax + Alpha-Beta + anti-undo
│   ├── rules.ts                # Aturan murni Sliding Tic-Tac-Toe
│   ├── scoring.ts              # Perhitungan poin duel, rematch, & revenge
│   ├── transposition.ts        # Transposition table untuk GM Mode
│   ├── zobrist.ts              # Zobrist hashing 64-bit
│   └── __tests__/              # Unit test Vitest
├── hooks/
│   ├── useAbcGame.ts           # State, timer, & auto-advance Host ABC
│   ├── useGame.ts              # State Tic-Tac-Toe, worker AI, & sync Firebase
│   └── useTheme.ts             # Pengaturan Light/Dark Mode
├── network/
│   ├── abcClient.ts            # Sinkronisasi Firebase node abcRooms/
│   └── firebaseClient.ts       # Koneksi Firebase, node rooms/ & leaderboard/
├── types/
│   └── game.ts                 # Definisi tipe TypeScript bersama
├── ui/
│   └── fx.ts                   # Animasi GSAP & efek menang/kalah
├── worker/
│   ├── ai.worker.ts            # Web Worker untuk komputasi AI
│   └── aiClient.ts             # Wrapper Promise untuk komunikasi Worker
├── App.tsx                     # Root layout & orkestrasi antar game
├── main.tsx                    # Entry point React
└── style.css                   # Token tema Light/Dark & utilitas CSS
```

## Catatan Firebase & Deploy Vercel

- **Firebase Realtime Database** menggunakan 3 node terpisah:
  - `rooms/{code}` untuk duel online Tic-Tac-Toe
  - `leaderboard/{playerId}` untuk progres & Top 10 Global Tic-Tac-Toe
  - `abcRooms/{code}` untuk room online ABC 5 Dasar
  Pastikan Security Rules di Firebase mengizinkan `.read` dan `.write` pada ketiga node tersebut jika tidak menggunakan mode test.
- **Vercel:** Proyek sudah dikonfigurasi di `vercel.json` (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`). Setiap push ke branch `main` akan memicu deploy otomatis.
- Dokumentasi desain dan konteks produk tersedia di [PRODUCT.md](PRODUCT.md) dan [DESIGN.md](DESIGN.md).
