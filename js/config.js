// Semua pengaturan sumber data, pemetaan kolom, warna, dan definisi ada di berkas ini.
// Tidak ada API key. SHEET_ID menunjuk ke spreadsheet PUBLIK berisi kolom terpilih,
// bukan spreadsheet asli. Jangan pernah menulis alamat spreadsheet asli di repository ini.

export const SHEET_ID = '1NJiZItZXQhLV2foTI0QfOiFX1F67venakyay4c4jvLs';
export const BASELINE_TOWER = 4976; // Ditetapkan pemilik sistem. Jangan disesuaikan ke rekap sheet.
export const CACHE_MINUTES = 10;
export const AUTO_REFRESH_MINUTES = 15;
export const FETCH_TIMEOUT_MS = 90_000;
export const FETCH_RETRIES = 2;

// Kolom dicocokkan dengan TEKS HEADER, bukan posisi.
// Bila header muncul lebih dari sekali, tulis [header, urutan kemunculan].
// required: tanpa kolom ini modul tidak bisa dihitung, jadi dashboard menampilkan error.
export const SOURCES = {
  ahi: {
    sheet: 'Eval_RST_Tower', gid: '',
    columns: {
      upt: 'UPT', ultg: 'ULTG', gi: 'WIL.KERJA', ruas: 'RUAS', bay: 'BAY', teg: 'Teg kV',
      bodiInsulator: 'Kondisi Bodi Insulator', rencengInsulator: 'Posisi Renceng Insulator',
      bendaAsing: 'Benda Asing di tower & konduktor',
      stub: 'Kondisi Stub', chimney: 'Kondisi Chimney / Kepala Pondasi', tiang: 'Kondisi Konstruksi Tiang',
      plat: 'Kondisi Plat Sambungan', murBaut: 'Kondisi dan Kelengkapan Mur Baut Plat Sambungan Rangka',
      diagonal: 'Kondisi Besi Diagonal', deadEnd: 'Kondisi Dead End',
      pentanahanVisual: 'Kondisi Pentanahan (IL2)', bendaAsingGsw: 'Benda Asing GSW OPGW',
      rParalel: 'Pengukuran Tahanan Pentanahan (R Paralel) (Ohm)',
      skorTahanan: 'Tahanan Pentanahan', skorKorona: 'Korona', skorVertikaliti: 'Vertikaliti',
      skorProteksi: 'Inspeksi Visual Kondisi Proteksi Tower', skorJunction: 'Inspeksi Visual Kondisi Junction',
      skorStruktur: 'Inspeksi Visual Kondisi Stuktur Tower', skorInsulator: 'Inspeksi Visual Kondisi Insulator Tower',
      ahi: 'Skor AHI', kualitas: 'Kualitas Data',
    },
    required: ['upt', 'ultg', 'bay', 'teg', 'ahi'],
  },
  il1: {
    sheet: 'Import IL1 NS', gid: '',
    columns: {
      ultg: 'ULTG', penghantar: 'PENGHANTAR', lokasi: 'LOKASI ( tdk ada = normal)',
      sid: 'SID', tanggal: 'TANGGAL',
      kondisi: 'KONDISI', teg: 'TEGANGAN', alat: 'ALAT2', ci: 'CI',
      komponen: 'KOMPONEN2', upt: 'upt',
    },
    required: ['ultg', 'lokasi', 'tanggal', 'komponen', 'kondisi', 'upt'],
  },
  il2: {
    sheet: 'Import IL2 Pentanahan NS', gid: '',
    columns: {
      lokasi: 'Lokasi ( tdk ada = blm diuji / diinput)', tanggal: 'Tanggal', upt: 'Upt', ultg: 'Ultg',
      legA: 'Leg A', legB: 'Leg B', legC: 'Leg C', legD: 'Leg D',
      rLeg: 'R total LEG (paralel) (leg A, B, C, D)',
      // Ada dua kolom kriteria. Yang ini menilai "R total LEG" dan hasilnya dipakai Eval_RST_Tower;
      // kolom satunya berakhiran "(KOLOM H - O)" dan ikut menghitung titik ukur lain.
      kondisi: '150 -500kV max >=10ohm = BURUK 1-5 tower terdekat GI >= 3 ohm ( 150 kv) = BURUK >= 1 ohm (500kV) = BURUK',
      legKosong: 'blm di uji 4 leg (leg A, B, C, D)', teg: 'teg',
    },
    required: ['lokasi', 'tanggal', 'upt', 'ultg', 'legA', 'legB', 'legC', 'legD', 'rLeg', 'kondisi'],
  },
  row: {
    // Permintaan awal menyebut "Import ROW_NS"; nama tab yang benar-benar ada di spreadsheet adalah "ROW_NS".
    sheet: 'ROW_NS', gid: '',
    columns: {
      span: 'SPAN', upt: 'UNIT', ultg: 'ULTG', penghantar: 'PENGHANTAR', id: 'ID',
      tglInput: 'TGL INPUT', tglUpdate: 'TGL UPDATE', tindakLanjut: 'TINDAK LANJUT',
      tipe: 'TIPE', posisi: 'POSISI', line: 'LINE',
      tinggi: 'TINGGI (M)', tinggiSpan: 'TINGGI SPAN (M)', samping: 'SAMPING SPAN (M)',
      jumlah: 'JML', status: 'STATUS',
      lat: 'LAT', lng: 'LNG', nilai: 'NILAI', tower: ['TOWER SEHARUSNYA', 0],
    },
    required: ['span', 'upt', 'ultg', 'penghantar', 'status', 'tindakLanjut'],
  },
  rekap: { sheet: 'Rekap RST', gid: '' }, // Hanya untuk jumlah joint kabel dan rekonsiliasi total tower.
};

// Pengaman kedua: bila kolom ini suatu saat ikut tersalin, isinya tetap tidak ditampilkan maupun diekspor.
export const HIDDEN_HEADERS = ['PETUGAS', 'PEMILIK'];

export const AHI = [
  { v: 1, name: 'AHI 1', desc: 'Sangat baik', color: '#0b6b3a' },
  { v: 2, name: 'AHI 2', desc: 'Baik', color: '#35a86b' },
  { v: 3, name: 'AHI 3', desc: 'Sedang', color: '#f0c419' },
  { v: 4, name: 'AHI 4', desc: 'Buruk', color: '#f0801f' },
  { v: 5, name: 'AHI 5', desc: 'Kritis', color: '#d02b2b' },
];
export const COLOR = {
  primary: '#0a6ebd', muted: '#b4c2d1', good: '#35a86b', bad: '#d02b2b',
  row: { Normal: '#35a86b', 'Bahaya II': '#f0c419', 'Bahaya I': '#f0801f', Kritis: '#d02b2b' },
};

// Kelompok parameter pembentuk skor, sesuai header baris 1 Eval_RST_Tower.
export const KOMPONEN = [
  { key: 'skorInsulator', name: 'Insulator tower', params: { bodiInsulator: 'Bodi insulator', rencengInsulator: 'Posisi renceng', bendaAsing: 'Benda asing tower & konduktor' } },
  { key: 'skorStruktur', name: 'Struktur tower', params: { stub: 'Stub', chimney: 'Chimney / kepala pondasi', tiang: 'Konstruksi tiang', plat: 'Plat sambungan', murBaut: 'Mur baut plat sambungan', diagonal: 'Besi diagonal' } },
  { key: 'skorJunction', name: 'Junction', params: { deadEnd: 'Dead end' } },
  { key: 'skorProteksi', name: 'Proteksi tower', params: { pentanahanVisual: 'Kondisi pentanahan (visual)', bendaAsingGsw: 'Benda asing GSW/OPGW' } },
  { key: 'skorTahanan', name: 'Tahanan pentanahan', params: {} },
];
