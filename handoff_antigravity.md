# Project Handoff: Sliding Infinite Tic-Tac-Toe (GM Edition)

Dokumen ini disiapkan untuk melanjutkan pengembangan **Sliding Infinite Tic-Tac-Toe** di **Antigravity**.

---

## 1. Ringkasan Proyek
Aplikasi web interaktif berbasis permainan papan 3x3 varian *Infinite Tic-Tac-Toe* (mirip *Three Men's Morris* dengan aturan gerak seperti Ratu/Queen di catur) yang dilengkapi mesin AI **GM Mode** bergaya agresif anti-pengulangan serta **Evaluation Bar** ala catur.

- **File Sumber Saat Ini:** `infinite-tictactoe.html` (Single-file HTML/CSS/JS)
- **Tech Stack:** HTML5, Vanilla JavaScript (ES6+), Tailwind CSS (via CDN), Google Fonts (`Inter`).
- **Status:** Fungsional penuh, berjalan langsung di browser tanpa *build step*.

---

## 2. Spesifikasi Aturan Permainan (Core Rules)
1. **Papan:** Grid 3x3 dengan indeks internal `0–8` (ditampilkan di UI sebagai koordinat `1–9`).
2. **Batas Bidak:** Setiap pemain (`X` dan `O`) maksimal memiliki **3 bidak** di papan.
3. **Fase 1 – Penempatan (*Placement Phase*):** Selama pemain memiliki `< 3` bidak, pemain bebas menaruh bidak di kotak kosong mana saja.
4. **Fase 2 – Geser (*Sliding Phase*):** Setelah memiliki `3` bidak, pemain harus memilih salah satu bidaknya dan menggesernya ke kotak kosong.
   - **Arah Gerak:** 8 arah (horizontal, vertikal, dan diagonal — 1 atau 2 kotak, seperti Ratu di catur). Contoh: dari titik `4` bisa diagonal ke titik `8` atau `2`; dari titik `2` bisa langsung ke titik `8` jika titik `5` kosong.
   - **Larangan Melompat (*No Jumping*):** Bidak **tidak boleh** melompati kotak yang sudah terisi bidak sendiri maupun lawan (contoh: jika titik `5` terisi, bidak di `2` terblokir menuju `8`).
5. **Kondisi Menang:** Pemain pertama yang membentuk 3 tanda sejajar (horizontal, vertikal, atau diagonal) langsung menang.

---

## 3. Arsitektur & Fitur yang Sudah Diimplementasikan

### A. Mode & Tingkat Kesulitan
- **Mode:** Lawan AI (`ai`) dan 2 Pemain Lokal (`pvp`).
- **Level AI:**
  - `easy` (Santai): Langkah acak dengan 40% peluang mengambil kemenangan instan.
  - `medium` (Menengah): Minimax dangkal (`depth 2`) + variasi acak.
  - `gm` (GM Mode): Minimax + Alpha-Beta Pruning (`depth 5` saat penempatan, `depth 6` saat geser) dengan sistem anti-pengulangan dan *risk-taking*.

### B. Sistem Anti-Repetition & Anti-Undo (GM Mode)
Dirancang agar AI tidak terjebak pola bolak-balik (*drawish loop*) ketika pemain mencoba memancing pengulangan (misal `9 -> 6` lalu `6 -> 9`):
- **`positionCounts` (`Map`):** Melacak frekuensi kemunculan posisi papan (`board + turn`).
- **`lastGmMove` & `gmMoveHistory`:** Melacak langkah terakhir dan 4 riwayat geser terakhir GM.
- **`lastPlayerMove` & `playerJustUndid`:** Mendeteksi saat pemain membalikkan langkah sebelumnya.
- **Hard Ban Undo:** Selama masih ada langkah lain yang tidak langsung kalah dalam 1 langkah (*non-suicidal*), GM menolak keras langkah *undo* (`!isUndoMove`), memprioritaskan menggeser **bidak lain** (`!samePieceAsLast`), dan menampilkan lencana `⚡ Breaking the Loop`.

### C. UI/UX & Evaluation Bar
- **Chess Evaluation Bar (`updateEvaluationBar`):** Menghitung keunggulan posisi secara *real-time* (dalam satuan pion seperti `+1.2`, `0.0`, atau `+M2` / `-M1`).
- **Feedback Visual:** Animasi `pop-in`, `shake-error` untuk langkah terblokir, indikator titik hijau berdenyut untuk kotak tujuan valid, dan *toast notification* inline.

---

## 4. Peta Kode (`infinite-tictactoe.html`)
| Fungsi / Variabel | Peran |
| :--- | :--- |
| `board`, `currentPlayer`, `gameOver` | State utama papan (`Array(9)`) dan giliran. |
| `getValidSlidesForCell(fromIndex, b)` | Raycasting 8 arah (`DIRECTIONS`) untuk mencari tujuan geser valid tanpa melompat. |
| `getAllLegalMoves(player, b)` | Menghasilkan daftar langkah legal sesuai fase (penempatan/geser). |
| `checkWinner(player, b)` | Mengecek 8 garis kemenangan (`WIN_LINES`). |
| `evaluateBoardHeuristic(b)` | Heuristik posisi (ancaman 2-in-a-row, kontrol pusat `index 4`, sudut, dan mobilitas). |
| `minimax(b, depth, alpha, beta, isMax, pathSet)` | Mesin pencari langkah terbaik dengan Alpha-Beta Pruning & deteksi siklus lokal. |
| `performAiMove()` | Otak pengambilan keputusan AI + logika Hard Anti-Undo & Risk-Taking di GM Mode. |
| `updateEvaluationBar()` | Menjalankan evaluasi cepat (`depth 4`) untuk memperbarui bar keunggulan X vs O. |
| `renderUI()`, `renderBoard()` | Sinkronisasi DOM papan, kartu skor, badge fase, dan status giliran. |

---

## 5. Saran Backlog Pengembangan di Antigravity
1. **Refactor & Modularisasi:** Pisahkan ke struktur proyek Vite (misal `src/engine/minimax.ts`, `src/engine/rules.ts`, `src/ui/board.ts`) agar lebih mudah diuji (*unit test*).
2. **Performa AI (Web Worker + Transposition Table):** Pindahkan `minimax` ke Web Worker dan tambahkan *Transposition Table* (Zobrist Hashing / memoization) agar GM Mode bisa menghitung hingga `depth 8–10` tanpa membekukan UI.
3. **Riwayat Langkah (Move Log):** Tambahkan panel notasi langkah (misal `1. X: 5  O: 1`, `4. X: 9→6  O: 1→2`) agar pemain bisa menganalisis permainan.
4. **Efek Suara & Animasi Geser:** Tambahkan Web Audio API (*click*, *slide*, *win*, *error*) serta animasi transisi geser bidak secara fisik antar kotak.
5. **Mode Tambahan:** Pilihan *Player O goes first*, ukuran papan 4x4 (batas 4 bidak), atau fitur *Multiplayer Online*.

---

## 6. Prompt Siap Pakai untuk Agent di Antigravity
Salin file `infinite-tictactoe.html` dan `HANDOFF_ANTIGRAVITY.md` ke workspace Antigravity, lalu gunakan prompt berikut untuk memulai:

> "Saya baru saja memindahkan proyek **Sliding Infinite Tic-Tac-Toe** (`infinite-tictactoe.html`) ke workspace ini. Tolong baca `HANDOFF_ANTIGRAVITY.md` dan `infinite-tictactoe.html` untuk memahami seluruh aturan main (gerak 8 arah tanpa melompat) dan logika AI GM Mode (Minimax + Anti-Undo). Setelah itu, bantu saya [sebutkan targetmu, misal: refactor ke Vite + TypeScript dan pindahkan mesin AI ke Web Worker dengan Transposition Table]."