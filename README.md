# Whack-a-Mole: Monster Detective

Monster Detective adalah game *whack-a-mole* berbasis web dengan tema detektif. Beberapa monster kabur dari lab rahasia dan bersembunyi di lubang-lubang taman. Pemain berperan sebagai detektif yang harus **menangkap monster jahat** dan **melindungi monster baik**. Tiap kasus punya aturan sendiri, jadi pemain perlu membaca misi dengan teliti dan tidak asal memukul.

Game ini dibuat dengan **HTML, CSS, dan JavaScript murni** tanpa library apa pun. Semua gambar monster dibuat dari kode SVG, dan semua efek suara dibuat langsung dengan Web Audio API, jadi tidak ada file gambar atau suara.

## Anggota Kelompok

| NRP | Nama |
|---|---|
| 5025231055 | Thalyta Vius Pramesti |
| 5025231150 | Mazaya Khairana Nariswari |

---

## Daftar Isi

1. [Cara Menjalankan](#cara-menjalankan)
2. [Struktur File](#struktur-file)
3. [Cara Bermain](#cara-bermain)
4. [Daftar Monster](#daftar-monster)
5. [Power-up](#power-up)
6. [Sistem Skor](#sistem-skor)
7. [Daftar Level (Kasus)](#daftar-level-kasus)
8. [Peringkat Detektif](#peringkat-detektif)
9. [Fitur Lain](#fitur-lain)
10. [Pengembangan Level](#pengembangan-level)

---

## Cara Menjalankan

1. Unduh atau *clone* folder proyek.
2. Buka `index.html` di browser modern (Chrome, Edge, atau Firefox).
3. Game langsung bisa dimainkan tanpa instalasi atau server. Koneksi internet hanya dipakai untuk memuat font *Fredoka* dari Google Fonts. Jika tidak ada koneksi, game tetap berjalan dengan font bawaan.

Game bisa dimainkan dengan mouse (desktop) maupun sentuhan (HP atau tablet).

## Struktur File

| File | Isi |
|---|---|
| `index.html` | Struktur semua layar: menu, pilih kasus, ensiklopedia, cara bermain, briefing, gameplay, hasil, dan laporan akhir. |
| `style.css` | Tampilan, tata letak papan, animasi monster, HUD, dan efek visual. |
| `game.js` | Seluruh logika game: data monster dan level, *game loop*, spawn monster, input, skor, power-up, boss, suara, serta penyimpanan data. |
| `README.md` | Dokumentasi game dan pengembangan level. |

## Cara Bermain

1. **Baca briefing kasus.** Tiap kasus menampilkan cerita, misi aktif, daftar monster yang akan muncul, dan target skor.
2. **Klik atau tap lubang** saat monster target muncul.
3. **Jangan memukul monster baik.** Setiap salah pukul mengurangi skor dan memutus combo. **5 kesalahan** membuat kasus langsung gagal.
4. **Kumpulkan combo** dengan menangkap monster target berturut-turut tanpa salah.
5. **Pukul gelembung item** untuk menyimpan power-up, lalu pakai dengan tombol di layar atau tombol keyboard `1`–`4`.
6. **Capai skor minimal** sebelum waktu habis untuk membuka kasus berikutnya, lalu kalahkan Boss di kasus terakhir.

### Kontrol

| Input | Fungsi |
|---|---|
| Klik / tap lubang | Memukul monster |
| `1` `2` `3` `4` | Memakai power-up (Kaca Pembesar, Time Freeze, Double Score, Shield) |
| `P` / `Esc` | Pause / lanjut |

Game otomatis berhenti (pause) jika pemain pindah tab.

## Daftar Monster

| Monster | Tindakan | Efek | Penjelasan |
|---|---|---|---|
| **Red Rascal** | TANGKAP | +10 | Monster merah bertanduk, pembuat onar. |
| **Blue Ghost** | JANGAN PUKUL | −5, dihitung kesalahan | Hantu baik penjaga lab. |
| **Green Slime** | ABAIKAN | −2, combo putus | Lendir netral yang cuma numpang lewat. Tidak dihitung kesalahan. |
| **Golden Goblin** | BONUS | +25 | Monster langka bermahkota yang munculnya sangat singkat. |
| **Speedy Zap** | CEPAT! | +15 | Monster merah bertanda petir. Hanya muncul sekitar 0,6 detik. |
| **Sleepy Snore** | TUNGGU BANGUN | +12 setelah bangun | Pura-pura tidur, lalu bangun setelah 1 detik dan menjadi target. Jika dipukul saat masih tidur: −2. |
| **Mimic** | TUNGGU "?" | +15 jika aslinya pelaku | Penyamar bertanda "?" yang bergoyang. Wujud aslinya terlihat setelah 0,75 detik dan bisa berupa pelaku atau Blue Ghost. |
| **Twin Trouble** | CARI TANDUK | +12 untuk yang benar, −5 untuk yang salah | Monster **oranye** yang muncul berdua dengan pita TWIN. Hanya yang bertanduk pelakunya. |
| **Mata Merah** (Boss) | PUKUL! | +15, HP boss −1 | Titik lemah Dr. Mastermind. |
| **Tanduk Beracun** (Boss) | HINDARI | −8, dihitung kesalahan | Tanduk beracun Dr. Mastermind. |
| **Dr. Mastermind** | BOSS | — | Dalang semua kekacauan di lab. |

Setiap monster baru yang ditemui otomatis tercatat di **Monster Encyclopedia**, lengkap dengan jumlah tangkapannya.

## Power-up

Power-up muncul sebagai gelembung item di lubang. Pukul gelembungnya untuk menyimpan item, lalu pakai kapan saja.

| Item | Tombol | Durasi | Efek |
|---|---|---|---|
| 🔍 Kaca Pembesar | `1` | 5 dtk | Menampilkan identitas asli setiap monster (✔ tangkap, ✖ jangan, – abaikan) dan langsung membuka penyamaran Mimic. |
| ❄️ Time Freeze | `2` | 3 dtk | Menghentikan waktu dan pergerakan monster. |
| ✨ Double Score | `3` | 5 dtk | Poin tangkapan dikali 2. |
| 🛡️ Shield | `4` | 1 kali | Menahan satu kesalahan berikutnya. Pemain mendapat 1 Shield gratis di awal pertarungan Boss. |

## Sistem Skor

- **Tangkapan benar:** sesuai poin monster (lihat tabel di atas).
- **Bonus combo:** x3 = +10, x5 = +25, x10 = +50, lalu +50 lagi setiap kelipatan 10 berikutnya.
- **Salah pukul monster baik:** −5 (Tanduk Beracun −8). Combo putus dan jumlah kesalahan bertambah.
- **Memukul monster netral:** −2 dan combo putus, tetapi tidak dihitung kesalahan.
- **Skor tidak bisa negatif.**
- **Bonus sisa waktu (Boss):** setiap detik yang tersisa saat boss kalah bernilai +5.

### Bintang

| Jenis level | ★ | ★★ | ★★★ |
|---|---|---|---|
| Kasus biasa | Lulus target | Skor ≥ batas 2★ level | Skor ≥ batas 3★ level |
| Boss | Boss kalah | +1 jika kesalahan ≤ 2 | +1 jika sisa waktu ≥ 10 detik |

## Daftar Level (Kasus)

| Kasus | Nama | Kesulitan | Lubang | Waktu | Syarat Lulus | 2★ / 3★ | Monster yang muncul |
|---|---|---|---|---|---|---|---|
| #001 | Rookie Detective | Easy | 4 (2×2) | 45 dtk | Skor ≥ 180 | 320 / 450 | Red, Blue |
| #002 | Monster Hunter | Medium | 6 (3×2) | 40 dtk | Skor ≥ 280 | 420 / 540 | Red, Blue, Slime, Gold, Speedy, Sleepy |
| #003 | The Mastermind | Hard | 9 (3×3) | 35 dtk | Skor ≥ 300 | 430 / 550 | Semua di atas + Mimic, Twin Trouble. Twin asli = **bertanduk** |
| #004 | Boss: Dr. Mastermind | Boss | 9 (3×3) | 40 dtk | Kalahkan boss (HP 24) | aturan Boss | Mata Merah, Tanduk Beracun, Blue Ghost |

**Cerita singkat:**

- **#001 Rookie Detective:** Alarm lab berbunyi. Beberapa Red Monster kabur ke taman belakang, sementara Blue Ghost sedang berpatroli di sana.
- **#002 Monster Hunter:** Monster makin banyak dan makin gesit. Muncul Golden Goblin yang langka, Green Slime, dan Sleepy Snore yang pura-pura tidur.
- **#003 The Mastermind:** Kaki tangan Dr. Mastermind ikut beraksi. Twin Trouble muncul berdua, tetapi hanya yang bertanduk yang bersalah. Mimic juga menyamar.
- **#004 Boss:** Semua jejak mengarah ke Dr. Mastermind, yang mengintip dari semua lubang. Saat HP-nya tinggal setengah, ia **MURKA**: monster muncul 28% lebih sering dan menghilang 20% lebih cepat.

Kasus berikutnya baru terbuka setelah kasus sebelumnya diselesaikan.

## Peringkat Detektif

Setelah Boss dikalahkan (atau ketika pemain memilih "Akhiri & Lihat Rank"), skor dari semua kasus yang lulus dalam satu sesi dijumlahkan menjadi **Total Skor Investigasi**:

| Peringkat | Total skor |
|---|---|
| 🔰 Rookie | 0 – 699 |
| 🔎 Junior Detective | 700 – 1.399 |
| 🕵️ Senior Detective | 1.400 – 1.949 |
| 👑 Master Detective | 1.950+ |

## Fitur Lain

- **Penyimpanan otomatis (LocalStorage):** kasus yang sudah terbuka, skor terbaik per kasus, *high score*, koleksi ensiklopedia, dan pengaturan suara tetap tersimpan meskipun browser ditutup.
- **Tombol suara ON/OFF** di menu utama.
- **Efek visual:** hitung mundur 3-2-1-GO, teks skor melayang, partikel, layar bergetar saat salah pukul, banner combo, kursor palu, dan bar HP boss.
- **Mobile-friendly:** ukuran papan dihitung otomatis dari ruang layar yang tersisa (portrait maupun landscape), jadi HUD, papan, dan tombol power-up tidak pernah saling tumpang tindih. Petunjuk keyboard disembunyikan di layar sentuh, dan notifikasi tampil di baris status sendiri.

---

## Pengembangan Level

Bagian ini mencatat proses penyeimbangan ulang (*rebalancing*) tingkat kesulitan level.

### Parameter level

Setiap level didefinisikan di array `LEVELS` dalam `game.js`. Parameter yang memengaruhi kesulitan:

| Parameter | Arti | Pengaruh |
|---|---|---|
| `holes`, `cols` | Jumlah lubang dan kolom | Lebih banyak lubang berarti lebih banyak area yang harus diawasi. |
| `time` | Durasi level (detik) | Lebih singkat berarti lebih sulit. |
| `interval` | Jeda rata-rata antar-kemunculan monster (detik, diacak ±30%) | Lebih kecil berarti monster muncul lebih sering. |
| `life` | Lama monster berada di atas lubang (detik) | Lebih kecil berarti pemain harus bereaksi lebih cepat. |
| `goal` | Skor minimal untuk lulus | Lebih tinggi berarti lebih sulit. |
| `stars` | Batas skor untuk 2★ dan 3★ (**parameter baru**) | Menentukan seberapa sulit mendapat bintang penuh. |
| `power` | Peluang yang muncul adalah power-up | Lebih tinggi berarti lebih banyak bantuan. |
| `pool` | Bobot peluang setiap jenis monster | Menentukan campuran target, jebakan, dan monster netral. |
| `bossHP` | Nyawa boss | Lebih tinggi berarti boss lebih lama dikalahkan. |

### Langkah 1: Memetakan kesulitan awal

Kesulitan level diukur dengan **simulasi Monte Carlo**. Setiap level dimainkan 3.000 kali oleh tiga profil pemain virtual. Simulator meniru logika spawn game yang asli: jeda acak, lubang yang sedang terisi, *cooldown* lubang, Twin, Mimic, Sleepy, combo, dan mode murka boss.

| Profil | Waktu reaksi | Jeda antar-pukulan | Peluang tertipu jebakan |
|---|---|---|---|
| Anak/Casual | ±0,80 dtk | 0,35 dtk | Tinggi (mis. Twin palsu 30%) |
| Rata-rata | ±0,58 dtk | 0,26 dtk | Sedang (mis. Twin palsu 16%) |
| Jago | ±0,42 dtk | 0,20 dtk | Rendah (mis. Twin palsu 5%) |

**Hasil sebelum perubahan:**

| Level | Target | Lulus (Casual / Rata-rata / Jago) | Masalah |
|---|---|---|---|
| #001 | 120 | 100% / 100% / 100% | 3★ didapat 99–100% pemain. |
| #002 | 180 | 100% / 100% / 100% | Skor tengah 388–515, jauh di atas target. |
| #003 | 200 | 68% / 95% / 100% | Target terlalu rendah dibanding skor yang bisa dicapai. |
| #004 Boss | HP 20 | 88% / 100% / 100% | Pemain rata-rata masih punya sisa waktu sekitar 17 detik. |
| Peringkat | 101 / 251 / 401 | — | Total skor satu sesi sekitar 1.500+, sehingga semua pemain langsung menjadi Master. |

**Kesimpulan:** semua level terlalu mudah, tidak ada kenaikan kesulitan yang terasa antarlevel, dan bintang serta peringkat tidak membedakan kemampuan pemain. Penyebab utamanya adalah bonus combo yang menaikkan skor jauh melewati target.

### Langkah 2: Menentukan target kurva kesulitan

Dipilih **kurva bertahap**:

- **#001:** tetap ramah pemula. Hampir semua pemain lulus, tetapi 3★ butuh usaha.
- **#002:** sedang. Pemain casual sebagian besar masih lulus.
- **#003:** menantang. Pemain casual sekitar 50% lulus, pemain rata-rata di atas 90%.
- **Boss:** sulit, tetapi tetap bisa dikalahkan pemain rata-rata.

### Langkah 3: Perubahan yang diterapkan

| Level | `interval` | `life` | `goal` | `stars` (2★ / 3★) | Lainnya |
|---|---|---|---|---|---|
| #001 | 0,95 (tetap) | 1,6 (tetap) | 120 → **180** | **320 / 450** | — |
| #002 | 0,78 → **0,74** | 1,3 → **1,22** | 180 → **280** | **420 / 540** | — |
| #003 | 0,66 → **0,64** | 1,15 → **1,08** | 200 → **300** | **430 / 550** | — |
| #004 Boss | 0,62 (tetap) | 1,05 → **1,0** | — | — | `bossHP` 20 → **24** |

Perubahan kode lain:

1. **Batas bintang per level.** Sebelumnya bintang dihitung dengan rumus tetap (2★ = 1,6 × target, 3★ = 2,2 × target). Setelah target dinaikkan, rumus itu membuat 3★ hampir mustahil. Sekarang setiap level punya properti `stars: [2★, 3★]`. Jika properti ini tidak diisi, game kembali memakai rumus lama.
2. **Batas peringkat** disesuaikan dengan rentang total skor yang baru: Junior 700, Senior 1.400, Master 1.950 (sebelumnya 101 / 251 / 401).

### Langkah 4: Hasil setelah perubahan

| Level | Lulus (Casual / Rata-rata / Jago) | 3★ (Casual / Rata-rata / Jago) |
|---|---|---|
| #001 | 100% / 100% / 100% | 36% / 38% / 37% |
| #002 | 95% / 100% / 100% | 2% / 27% / 59% |
| #003 | 53% / 93% / 100% | 0% / 17% / 47% |
| #004 Boss | 35% / 99% / 100% | 2% / 65% / 74% |

Rata-rata total skor satu sesi: **Casual ±1.190** (Junior), **Rata-rata ±1.920** (Senior), **Jago ±2.080** (Master). Dengan begitu, peringkat akhir kini membedakan kemampuan pemain.

### Langkah 5: Pengujian

- **Pemeriksaan sintaks:** `node --check game.js` lolos.
- **Uji main penuh di browser:** game dijalankan di Chrome (mode headless) dengan bot yang memainkan Kasus #001 sampai Boss secara berurutan. Semua kasus lulus, kasus berikutnya terbuka dengan benar, layar hasil, bintang, dan laporan akhir tampil, dan tidak ada error JavaScript.

| Kasus | Hasil bot | Skor | Bintang |
|---|---|---|---|
| #001 | CASE CLOSED | 395 | ★★ |
| #002 | CASE CLOSED | 519 | ★★ |
| #003 | CASE CLOSED | 800 | ★★★ |
| #004 Boss | KASUS DITUTUP | 525 | ★★ |
| Akhir | Master Detective | 2.239 | — |

### Catatan dan batasan

- Simulasi memakai model pemain yang disederhanakan dan tidak memakai power-up, jadi pemain manusia bisa mendapat skor sedikit lebih tinggi.
- Di Kasus #001, peluang 3★ lebih bergantung pada jumlah monster merah yang muncul (hanya ada 4 lubang) daripada pada kemampuan pemain.
- Nilai parameter lama tercatat di tabel [Langkah 3](#langkah-3-perubahan-yang-diterapkan), jadi tingkat kesulitan lama bisa dikembalikan dengan mengisi ulang angka-angka tersebut.
- Untuk menyetel ulang kesulitan, ubah parameter level di array `LEVELS` dalam `game.js` (lihat tabel [Parameter level](#parameter-level)).
