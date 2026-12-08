# Whack-a-Mole: Monster Detective

> Tangkap monster jahat, lindungi yang baik!

**Whack-a-Mole: Monster Detective** adalah game arcade *whack-a-mole* berbasis web. Pemain berperan sebagai detektif yang berpatroli di sebuah lab. Monster bermunculan dari lubang, dan pemain harus memukul monster jahat yang kabur dari lab, tanpa memukul monster baik yang ikut membantu.

Game ini tidak hanya menguji kecepatan tangan, tetapi juga ketelitian. Setiap gelombang (*wave*) menghadirkan monster baru dengan triknya masing-masing, sampai akhirnya pemain berhadapan dengan boss **Dr. Mastermind**.

## Cara Menjalankan

Game ini dibuat dengan HTML, CSS, dan JavaScript murni, tanpa *framework* dan tanpa proses *build*.

1. Unduh atau *clone* folder proyek ini.
2. Buka `index.html` di browser modern (Chrome, Edge, Firefox, atau Safari).

Game bisa dimainkan dengan mouse maupun layar sentuh (HP/tablet).

## Cara Bermain

- Klik atau sentuh monster yang muncul dari lubang untuk memukulnya.
- Pukul monster **jahat** untuk mendapatkan poin. Pukulan benar berturut-turut menambah **combo**.
- **Jangan** pukul monster baik. Salah pukul mengurangi 1 nyawa dan memutus combo.
- Pemain memiliki **5 nyawa**. Permainan berakhir jika nyawa habis.
- Untuk lolos ke wave berikutnya, tangkap **minimal 70%** monster target.
- Tekan **P** atau **Esc** untuk *pause*.

Sebelum wave yang memperkenalkan monster baru, akan muncul kartu tips. Pemain baru juga bisa mencoba tutorial lewat menu **Cara Bermain → Coba Tutorial**.

## Monster

| Monster | Aksi | Keterangan |
|---|---|---|
| Red Rascal | Tangkap | Monster merah bertanduk. +10 poin |
| Blue Ghost | Jangan pukul | Hantu baik penjaga lab. Dipukul: -1 nyawa |
| Green Slime | Abaikan | Lendir netral. Dipukul: -2 poin, combo putus |
| Speedy Zap | Pukul cepat | Hanya muncul sekejap. +15 poin |
| Golden Goblin | Bonus | Monster langka bermahkota. +25 poin |
| Sleepy Snore | Tunggu bangun | Jangan dipukul saat tidur; pukul setelah bangun. +12 poin |
| Mimic | Tunggu "?" hilang | Bisa menyamar. Tunggu wujud aslinya terlihat. +15 poin jika pelaku |
| Twin Trouble | Cari tanduk | Muncul berdua; pukul hanya yang bertanduk. +12 poin |
| Dr. Mastermind | Boss | Pukul matanya, hindari tanduk beracunnya |

## Alur Wave

| Wave | Papan | Yang baru |
|---|---|---|
| 1 | 2×2 | Red Rascal & Blue Ghost |
| 2 | 2×2 | Green Slime |
| 3 | 3×2 | Speedy Zap & Golden Goblin |
| 4 | 3×2 | Sleepy Snore |
| 5 | 3×3 | Mimic |
| 6 | 3×3 | Twin Trouble |
| 7 | 3×3 | **Boss Dr. Mastermind** |
| 8+ | 3×3 | Mode tanpa akhir: semua monster aktif, makin cepat, dan boss kembali setiap 4 wave |

Mengalahkan boss sebelum waktu habis memberi **+200 skor** dan **+1 nyawa**.

## Power-up

| Power-up | Efek |
|---|---|
| Slow-Mo | Monster melambat selama 5 detik |
| Double Score | Skor dikali 2 selama 6 detik |
| Shield | Menahan 1 kali salah pukul |
| Obat Lab | +1 nyawa |

## Fitur Lain

- **Misi Harian**: tantangan yang diperbarui setiap hari.
- **Lencana Detektif**: pencapaian bertingkat, misalnya skor, wave tertinggi, combo, jumlah tangkapan, dan kemenangan melawan boss.
- **Encyclopedia Detektif**: buku koleksi monster yang terisi saat monster pertama kali ditemui.
- **Peringkat detektif** di akhir permainan: Rookie, Junior Detective, Senior Detective, hingga Master Detective.
- **High score dan progres tersimpan otomatis** di browser (`localStorage`).
- Efek suara yang bisa dimatikan, dan tampilan responsif untuk desktop maupun ponsel.

## Struktur Proyek

```
monsterdetective-2/
├── index.html   # Struktur semua layar (menu, game, buku panduan, kredit, dll.)
├── style.css    # Tampilan dan animasi
├── game.js      # Logika game, wave, monster, suara, dan penyimpanan
└── assets/      # Foto anggota kelompok untuk layar Kredit
```

## Kredit

Dibuat untuk mata kuliah **Teknik Pengembangan Game**, Departemen Teknik Informatika, Institut Teknologi Sepuluh Nopember (ITS).
Dosen: **Imam Kuswardayan, S.Kom, M.T.**

| NRP | Nama |
|---|---|
| 5025231055 | Thalyta Vius Pramesti |
| 5025231150 | Mazaya Khairana Nariswari |
