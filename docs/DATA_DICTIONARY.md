# Data dictionary dan hasil audit

Audit membaca seluruh baris spreadsheet asli pada 30 Desember 2026. Spreadsheet publik yang dibaca dashboard berisi baris yang sama, tetapi hanya kolom yang dipakai. Angka di bawah adalah kondisi saat itu; dashboard selalu menghitung ulang dari sheet.

## Sumber

| Tab dashboard | Worksheet | Baris header | Kolom | Baris berisi |
|---|---|---|---|---|
| AHI Transmisi | Eval_RST_Tower | 2 | 57 | 4.973 tower + 5 baris tanpa identitas |
| Inspeksi IL1 | Import IL1 NS | 2 | 26 | 25.924 |
| Inspeksi IL2 | Import IL2 Pentanahan NS | 2 | 41 | 6.207 |
| Kerawanan ROW | **ROW_NS** | 3 | 43 | 22.822 |
| Joint kabel dan rekonsiliasi | Rekap RST | 2 | 63 | – |

Tab `Import ROW_NS` tidak ada di spreadsheet. Yang tersedia dan dipakai adalah `ROW_NS`.

Data diambil lewat `export?format=csv`, bukan GViz. GViz menentukan satu tipe per kolom dan dapat mengosongkan sel yang tipenya berbeda tanpa peringatan.

## Eval_RST_Tower

| Kolom | Arti | Catatan |
|---|---|---|
| UPT, ULTG | Wilayah | 6 UPT, 18 ULTG |
| WIL.KERJA, RUAS | Gardu induk, penghantar | |
| BAY | Nama tower, **identitas unik** | 4.973 nama, tanpa duplikat |
| Teg kV | 150 atau 500 | 3.279 dan 1.694 |
| Kondisi … (13 parameter terisi) | `2 - Normal`, `4 - …`, `5 - …` | Tidak ada nilai 1 atau 3 |
| Inspeksi Visual Kondisi Insulator / Struktur / Junction / Proteksi | Skor per kelompok | |
| Tahanan Pentanahan | Skor hasil ukur, atau `KOSONG` | 630 `KOSONG`, termasuk 5 baris tanpa identitas |
| Korona, Vertikaliti | Skor hasil uji | `KOSONG` di semua tower |
| Skor AHI | Kategori akhir | AHI 2: 3.997, AHI 4: 231, AHI 5: 745 |
| Kualitas Data | 40% atau 60% | |
| TIPE, TINGGI, MERK, TYPE, NOMOR SERI, TECHIDENT, TGL HAR | | Kosong di semua baris |

Pada seluruh 4.973 tower, Skor AHI sama dengan nilai tertinggi dari empat skor visual dan skor tahanan pentanahan.

## Import IL1 NS

Hanya berisi temuan. Header lokasi menyebutkan "tdk ada = normal". Rentang tanggal 16 November–30 Desember 2026.

| Kolom | Arti | Catatan |
|---|---|---|
| LOKASI | Tower, span, kabel SKTT, atau joint SKTT | |
| SID | Identitas teknis peralatan | |
| KOMPONEN2, KONDISI | Komponen dan temuan | Angka dalam kurung di KONDISI sama dengan kode CI |
| CI | `1` atau `6` | **Arti belum dikonfirmasi** |
| STATUS_1 | Gabungan alat, komponen, kondisi | Bukan status tindak lanjut |
| upt | UPT | Kosong pada 48 baris; diisi dari ULTG bila dikenali |

Temuan unik = lokasi + SID + komponen + kondisi. Duplikat identik (1.165 baris) tidak dihitung.

## Import IL2 Pentanahan NS

| Kolom | Arti | Catatan |
|---|---|---|
| Lokasi | Nama tower | 4.890 tower; 1.317 punya dua pengujian |
| Leg A–D | Hasil ukur (Ω) | Kosong berarti tidak diukur |
| R total LEG (paralel) | Tahanan paralel | Sama dengan nilai di Eval_RST_Tower |
| 150 -500kV max >=10ohm = BURUK … | BAIK, BURUK, `#N/A` | Dipakai kolom **tanpa** akhiran "(KOLOM H - O)" |
| teg | Tegangan | 131 baris berisi `7` (dari nama "JAWA7"); tegangan diambil dari master |
| 5 tower terdekat GI ? | Y / T | |

Kriteria buruk menurut header sheet: R ≥ 10 Ω; untuk lima tower terdekat GI, ≥ 3 Ω (150 kV) atau ≥ 1 Ω (500 kV). Dashboard memakai hasil sheet.

## ROW_NS

| Kolom | Arti | Catatan |
|---|---|---|
| SPAN, PENGHANTAR | Lokasi | |
| ID | Identitas objek | Sebagian rusak menjadi `0.00E+00`; tidak dipakai untuk deduplikasi |
| TIPE | Jenis pohon atau objek | |
| STATUS | NORMAL, BAHAYA_II, BAHAYA_I, KRITIS | 17.843 / 3.853 / 1.087 / 39 |
| TINDAK LANJUT | `-`, PANGKAS, TEBANG, SALAH INPUT | |
| TGL INPUT, TGL UPDATE | Tanggal | Kosong pada 1.783 baris (semuanya UPT Durikosambi) |
| NILAI | Penilaian | Memuat BANGUNAN untuk objek bangunan |
| LAT, LNG | Koordinat | Kosong di semua baris, jadi peta belum tersedia |

## Definisi angka

| Angka | Definisi |
|---|---|
| Total tower | Baseline 4.976 bila tanpa filter; jumlah record bila difilter |
| Sudah di-assessment | Skor AHI terisi dibagi baseline (tanpa filter) atau dibagi jumlah record (dengan filter) |
| Joint kabel | Kolom JOINT SKTT dan JOINT SKTET di Rekap RST. Tidak dijumlahkan dengan tower |
| Tower sudah diuji (IL2) | Pengujian terbaru punya minimal satu nilai leg A–D |
| Belum diuji (IL2) | Tower di Eval_RST_Tower tanpa nilai leg pada pengujian terbaru, atau tanpa catatan |
| Objek berbahaya (ROW) | STATUS selain NORMAL |
| Sudah ditindaklanjuti (ROW) | TINDAK LANJUT diawali PANGKAS atau TEBANG |
| Selesai (ROW) | Sudah ditindaklanjuti dan STATUS kini NORMAL |
| Filter periode | IL1: TANGGAL. IL2: Tanggal. ROW: TGL UPDATE |

## Perlu dikonfirmasi pemilik data

1. Tower mana saja yang belum masuk ke Eval_RST_Tower (4.973 dibanding baseline 4.976; Rekap RST menulis 4.975)?
2. Apa arti kode CI 1 dan 6 di IL1?
3. Adakah sumber yang mencatat inspeksi IL1 berhasil normal? Tanpa itu, cakupan inspeksi tidak bisa dihitung.
4. Apakah definisi "Selesai" di ROW sudah sesuai?
5. Dua tower dinilai BURUK di IL2 tetapi skor tahanannya 2 di Eval_RST_Tower. Mana yang benar? Nama tower ada di catatan kualitas data tab IL2.
6. Apakah interpretasi AHI 1–5 (sangat baik sampai kritis) sudah sesuai pedoman perusahaan? Header sheet memakai 1-Best, 2-Good, 3-Fair, 4-Poor, 5-Critical.
