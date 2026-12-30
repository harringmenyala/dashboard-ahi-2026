# Dashboard Monitoring AHI Transmisi – PLN UIT JBB

Situs statis (HTML, CSS, JavaScript modul) yang membaca Google Sheets langsung dari browser. Tidak ada proses build, backend, atau API key.

## Menerbitkan di GitHub Pages

1. Branch `main` berisi kode, tes, dan folder `data/`. Vercel menayangkan branch ini. Branch `gh-pages` berisi situs untuk GitHub Pages dengan folder `data/` yang sama; perbarui keduanya bersamaan.
2. Buka **Settings > Pages**, pilih **Deploy from a branch**, lalu branch `gh-pages` dan folder `/ (root)`.
3. Tunggu satu sampai dua menit, lalu buka alamat yang muncul di halaman itu.

Untuk mencoba di komputer: `python3 -m http.server 8000`, lalu buka `http://localhost:8000`. Membuka `index.html` dengan klik dua kali tidak berfungsi karena browser memblokir modul JavaScript dari `file://`.

## Sumber data

Dashboard membaca **spreadsheet publik** yang hanya berisi kolom yang dipakai dashboard. Spreadsheet ini diisi setiap jam oleh skrip dari spreadsheet asli. Nama petugas, nama pemilik lahan, nomor SPK, dan keterangan bebas tidak ikut disalin.

- Spreadsheet publik harus dibagikan sebagai **Siapa saja yang memiliki link: Pelihat**.
- Skrip penyalin dan alamat spreadsheet asli disimpan di luar repository. Jangan menambahkannya ke sini.
- Untuk menampilkan kolom baru: tambahkan di daftar kolom skrip, lalu di `SOURCES`.
- Selama `gid` di `js/config.js` masih kosong, situs membaca salinan statis di folder `data/`. Setelah kelima `gid` diisi, situs membaca spreadsheet publik.
- Data bisa tertinggal paling lama sekitar satu jam dari spreadsheet asli.

## Pengaturan (`js/config.js`)

| Nama | Fungsi |
|---|---|
| `SHEET_ID`, `gid` | Lokasi spreadsheet publik dan tiap tabnya |
| `CACHE_MINUTES` | Umur cache browser (10 menit). Tombol Refresh data melewati cache |
| `AUTO_REFRESH_MINUTES` | Jeda pembaruan otomatis (15 menit) |
| `SOURCES.*.columns` | Pemetaan kolom menurut teks header |
| `HIDDEN_HEADERS` | Kolom yang tidak ditampilkan maupun diekspor |
| `AHI` | Nama, interpretasi, dan warna kategori |

Bila header di sheet diganti, sesuaikan teksnya di `SOURCES`. Kolom boleh berpindah posisi.

## Struktur

| Berkas | Tanggung jawab |
|---|---|
| `js/sheets-api.js` | Ambil CSV, cache, retry, cadangan data lama |
| `js/csv.js` | Baca dan tulis CSV |
| `js/data-transform.js` | Pemetaan kolom dan normalisasi |
| `js/data-validation.js` | Rekonsiliasi dan catatan kualitas data |
| `js/aggregation.js` | Perhitungan |
| `js/filters.js`, `js/charts.js`, `js/table.js` | Filter, grafik, tabel |
| `js/tabs/*.js` | KPI, grafik, dan tabel tiap tab |
| `js/app.js` | Navigasi dan alur muat data |

Uji logika: `npm test` (Node 22 atau lebih baru). Definisi angka dan kolom ada di [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md).

## AI Insight

Panel **Ringkasan otomatis** dihitung dengan aturan tetap dari data terfilter, tanpa model AI. Bila nanti memakai model AI, kirim ringkasan agregat lewat backend yang menyimpan API key. Jangan menaruh key di repository atau `localStorage`.

Pustaka: Chart.js (MIT) dan Inter (OFL), disertakan di `assets/vendor`.
