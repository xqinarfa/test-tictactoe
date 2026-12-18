# Project Folders Structure Blueprint

Dokumen ini menjadi panduan resmi organisasi folder, konvensi penamaan, dan alur pengembangan proyek **Sliding Infinite Tic-Tac-Toe**.

---

## 1. Ringkasan Struktur & Arsitektur

- **Tech Stack Terdeteksi:** TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest, Node.js (ESM), Express, Socket.IO.
- **Tipe Proyek:** Single-repository web app dengan pemisahan *domain/layer* di `src/` (client + Web Worker) dan server LAN ringan di `server/`.
- **Prinsip Organisasi:**
  - Logika permainan murni (`src/engine/`) terpisah penuh dari DOM (`src/ui/`) dan jaringan (`src/network/`), sehingga bisa dijalankan baik di main thread, Web Worker, maupun unit test Vitest tanpa ketergantungan browser.
  - Komputasi berat AI (Minimax + Alpha-Beta + Transposition Table) diisolasi di `src/worker/`.
  - Server LAN (`server/index.js`) berdiri sendiri dengan ESM Node.js standar agar bisa langsung dijalankan tanpa langkah kompilasi tambahan.

---

## 2. Visualisasi Direktori

```text
game gabut ccmuk/
├── index.html                        # Entry HTML utama Vite
├── package.json                      # Konfigurasi dependensi & npm scripts
├── tsconfig.json                     # Konfigurasi TypeScript (strict, ES2022, WebWorker)
├── vite.config.ts                    # Konfigurasi Vite, Tailwind v4, dan proxy /socket.io
├── HANDOFF_ANTIGRAVITY.md            # Dokumen handoff spesifikasi awal proyek
├── Project_Folders_Structure_Blueprint.md  # Blueprint struktur folder proyek
├── sliding_infinite_tic_tac_toe.html # Arsip prototipe single-file awal
├── server/
│   └── index.js                      # Server LAN Express + Socket.IO (0.0.0.0:3000)
└── src/
    ├── main.ts                       # Entry point aplikasi, state game, & event binding
    ├── style.css                     # Entry Tailwind CSS v4 + animasi & aksesibilitas dasar
    ├── vite-env.d.ts                 # Deklarasi tipe klien Vite
    ├── types/
    │   └── game.ts                   # Tipe domain bersama (Board, Move, Worker, LAN)
    ├── engine/
    │   ├── rules.ts                  # Aturan inti 8 arah tanpa lompat & deteksi menang/undo
    │   ├── zobrist.ts                # Generator hash Zobrist 64-bit deterministik
    │   ├── transposition.ts          # Transposition Table dengan batas kapasitas
    │   ├── minimax.ts                # Mesin Minimax + Alpha-Beta + GM Anti-Undo
    │   └── __tests__/
    │       ├── rules.test.ts         # Unit test aturan inti permainan
    │       └── minimax.test.ts       # Unit test Zobrist, TT, dan GM Mode
    ├── worker/
    │   ├── ai.worker.ts              # Web Worker yang memegang instance TranspositionTable
    │   └── aiClient.ts               # Wrapper Promise untuk komunikasi main thread <-> worker
    ├── network/
    │   └── lanClient.ts              # Wrapper Socket.IO client untuk mode Online LAN
    └── ui/
        └── board.ts                  # Rendering papan 3x3, kontrol mode, LAN panel, & Eval Bar
```

*(Folder hasil build/dependensi seperti `node_modules/` dan `dist/` dikecualikan dari pohon utama.)*

---

## 3. Analisis Direktori Kunci

| Direktori | Peran | Aturan Ketergantungan |
| :--- | :--- | :--- |
| `src/types/` | Definisi tipe TypeScript & kontrak pesan | Tidak mengimpor modul runtime lain |
| `src/engine/` | Logika murni permainan & mesin AI | Hanya boleh mengimpor dari `src/types/` dan sesama `src/engine/` |
| `src/worker/` | Eksekusi AI di background thread | Mengimpor `src/engine/` dan `src/types/`; tidak menyentuh DOM |
| `src/network/` | Klien Socket.IO untuk sinkronisasi LAN | Mengimpor `socket.io-client` dan `src/types/` |
| `src/ui/` | Manipulasi DOM, badge status, & Evaluation Bar | Mengimpor `src/engine/rules` dan `src/types/` |
| `server/` | Server HTTP statis (`dist/`) & room Socket.IO | Node.js ESM murni, independen dari bundler `src/` |

---

## 4. Pola Penempatan & Penamaan File

- **File sumber TypeScript & JS:** `camelCase` (`aiClient.ts`, `lanClient.ts`), atau kata tunggal deskriptif (`rules.ts`, `minimax.ts`, `board.ts`).
- **Web Worker:** akhiran `.worker.ts` (`ai.worker.ts`).
- **Unit Test:** berada di sub-folder `__tests__/` berdekatan dengan modul yang diuji dengan akhiran `.test.ts`.
- **Konfigurasi root:** seluruh file konfigurasi tool (`vite.config.ts`, `tsconfig.json`, `package.json`) berada di root workspace.

---

## 5. Navigasi & Alur Kerja Pengembangan

- **Entry Points:**
  - Client: [index.html](index.html) -> [src/main.ts](src/main.ts)
  - Worker AI: [src/worker/ai.worker.ts](src/worker/ai.worker.ts)
  - Server LAN: [server/index.js](server/index.js)
- **Perintah Utama (`package.json`):**
  - `npm run dev` — menjalankan Vite dev server dengan `--host` dan proxy `/socket.io` ke port `3000`.
  - `npm test` — menjalankan seluruh unit test Vitest.
  - `npm run build` — pengecekan tipe (`tsc --noEmit`) dan build produksi ke `dist/`.
  - `npm run server` — menjalankan server LAN di `0.0.0.0:3000`.
  - `npm start` — menjalankan `npm run build` lalu menyalakan `node server/index.js`.

---

## 6. Template Penambahan Fitur Baru

- **Menambah Aturan / Evaluasi AI Baru:** tambahkan fungsi murni di `src/engine/` dan lengkapi unit test di `src/engine/__tests__/`.
- **Menambah Komponen UI Baru:** buat modul terpisah di `src/ui/` dan hubungkan event-nya melalui `src/main.ts`.
- **Menambah Event Multiplayer LAN Baru:** definisikan payload di `src/types/game.ts`, tangani di `server/index.js`, lalu ekspos callback/method di `src/network/lanClient.ts`.

---

## 7. Pemeliharaan Blueprint

- **Terakhir Diperbarui:** 2026-12-18
- Perbarui dokumen ini setiap kali ada penambahan direktori baru di `src/`, perubahan entry point, atau perubahan arsitektur server.
