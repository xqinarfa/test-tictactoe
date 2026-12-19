# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Teman sebaya dan pemain santai yang bermain di sela kerja atau kuliah — kombinasi HP dan desktop secara seimbang. Mereka ingin ronde cepat melawan AI yang menantang atau duel online singkat dengan teman menggunakan kode room 4 huruf.

## Product Purpose

**Game Gabut CCMUK** adalah game papan *Sliding Infinite Tic-Tac-Toe* (varian *Three Men's Morris / Rota*): setiap pemain maksimal memiliki 3 bidak di grid 3×3 lalu menggeser bidak 1 langkah ke kotak kosong bersebelahan (8 arah) hingga 3 sejajar. Game ini dibuat agar duel singkat terasa tajam, lucu, tidak membosankan (tanpa seri buntu seperti Tic-Tac-Toe biasa), dan langsung bisa dimainkan tanpa login.

## Positioning

Tidak seperti Tic-Tac-Toe biasa yang cepat seri atau aplikasi papan kasual generik, **Game Gabut CCMUK** menggabungkan:
- **Mekanisme geser 3 bidak tanpa batas** dengan **GM AI** (Web Worker Minimax + Alpha-Beta + Zobrist Transposition Table + anti-undo *Breaking the Loop*) serta **Evaluation Bar** ala catur.
- **Duel Online Firebase** dengan **sistem poin anti-farming** (`+25/-25` game pertama, `+10/-10` saat pemenang bertahan menang rematch, `+25/-25` saat pihak kalah membalas dendam / *revenge*).

## Operating Context

- Dimainkan di browser desktop maupun HP (seimbang) tanpa instalasi dan tanpa akun/login.
- Mode permainan: **Lawan AI** (Santai, Menengah, GM Mode), **2 Pemain** (lokal satu perangkat), dan **Online** (Firebase Realtime Database dengan kode room 4 huruf & nickname wajib 2–14 karakter).
- Identitas pemain disimpan lokal via `localStorage` (`player_id`, `player_nickname`, `theme`, `processed_online_rounds`).

## Capabilities and Constraints

- **Wajib dipertahankan:**
  - Semua aturan main: papan 3×3, maks 3 bidak per pemain, geser 1 langkah ke kotak kosong bersebelahan (8 arah, tanpa lompat).
  - Semua fitur: Lawan AI + Eval Bar + *Breaking the Loop*, 2 Pemain lokal, Online Firebase + Nickname wajib + Leaderboard Top 10 & Progres Kamu (poin mulai 0, floor 0, tanpa pangkat/tier).
  - Toggle **Light Mode & Dark Mode** (keduanya harus dirancang penuh dan terbaca jelas).
  - Efek menang/kalah **Confetti & Poop Shower** (GSAP) + hormati `prefers-reduced-motion`.
- **Teknis:** React 19 + TypeScript + Vite + Tailwind CSS v4 + GSAP + Firebase RTDB, deploy statis di Vercel.
- **Tanpa:** Firebase Auth, backend custom, atau sistem tier/pangkat.

## Brand Commitments

- **Nama:** `Game Gabut CCMUK`
- **Bahasa & suara:** Bahasa Indonesia santai, jenaka, akrab, tidak korporat.
- **Keterbatasan visual lama:** Tampilan Tailwind putih-slate saat ini dianggap terlalu generik dan kurang berkarakter — harus diganti dengan dunia visual baru yang punya identitas kuat namun tetap mempertahankan Light & Dark Mode.

## Product Principles

1. **Langsung main tanpa hambatan** — Papan 3×3 dan giliran aktif selalu menjadi pusat perhatian di viewport pertama (baik HP maupun desktop).
2. **Taktis sekaligus jenaka** — Serius di mekanik (eval bar, GM anti-undo, skor rematch/revenge), tapi tetap santai dan menghibur (bahasa Indonesia akrab, poop shower).
3. **Keseimbangan HP & desktop** — Nyaman disentuh satu tangan di HP dan terasa proporsional, bukan sekadar kolom sempit terapung, di desktop.
4. **Identitas visual yang nyata** — Keluar dari estetika template putih-slate generik; setiap tombol, kartu, dan bidak harus terasa satu keluarga desain yang matang.
