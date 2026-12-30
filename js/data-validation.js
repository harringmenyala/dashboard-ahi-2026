// Pemeriksaan kualitas data. Selisih hanya dilaporkan, tidak pernah dikoreksi otomatis.
import { fmt } from './aggregation.js';

export function qualityNotes(data) {
  const { ahi, il1, il2, row } = data, out = { ahi: [], il1: [], il2: [], row: [] };
  for (const k in out) if (data[k]?.missing.length) out[k].push(`Kolom opsional tidak ditemukan: ${data[k].missing.join(', ')}.`);
  if (ahi) {
    const n = ahi.records.length, rk = data.rekap?.totalTower;
    out.ahi.push(`Total tower dihitung dari data: ${fmt(n)} tower beridentitas unik di Eval_RST_Tower.${rk && rk !== n ? ` Rekap RST menulis ${fmt(rk)}, selisih ${fmt(Math.abs(rk - n))}.` : ''}`);
    if (ahi.info.tanpaId.length) out.ahi.push(`${fmt(ahi.info.tanpaId.length)} baris tanpa identitas tower tidak dihitung (baris ${ahi.info.tanpaId.slice(0, 10).join(', ')}).`);
    if (ahi.info.dobel.length) out.ahi.push(`${ahi.info.dobel.length} baris dengan nama tower ganda tidak dihitung (baris ${ahi.info.dobel.slice(0, 10).join(', ')}).`);
    const beda = ahi.records.filter(r => r.teg === '500' && r.jenis === 'Tower SUTT').length;
    if (beda) out.ahi.push(`${fmt(beda)} tower bertegangan 500 kV memakai nama "TOWER SUTT". Tegangan mengikuti kolom Teg kV, jenis aset mengikuti nama tower.`);
    for (const [k, n] of [['skorKorona', 'Korona'], ['skorVertikaliti', 'Vertikaliti']])
      if (ahi.records.every(r => !/^\d/.test(r[k]))) out.ahi.push(`${n} belum memiliki hasil uji di seluruh tower (sumber: KOSONG).`);
    out.ahi.push('Kolom tanggal pemeliharaan (TGL HAR TERAKHIR) kosong, jadi tab ini tidak bisa disaring per periode.');
    out.ahi.push('Eval_RST_Tower hanya berisi tower. Jumlah joint kabel diambil dari Rekap RST dan belum memiliki skor AHI.');
  }
  if (il1) {
    out.il1.push(`Sheet hanya mencatat temuan ("tidak ada = normal"). Tower tanpa temuan belum tentu sudah diinspeksi, sehingga cakupan inspeksi sebenarnya belum bisa dihitung.`);
    if (il1.info.dobel) out.il1.push(`${fmt(il1.info.dobel)} dari ${fmt(il1.info.total)} baris adalah duplikat identik dan tidak dihitung.`);
    const t = il1.records.filter(r => r.upt === 'TIDAK TERIDENTIFIKASI').length;
    if (t) out.il1.push(`${fmt(t)} baris tidak memiliki UPT/ULTG yang dikenali.`);
    out.il1.push('Tidak ada kolom status tindak lanjut. Kode CI (1 atau 6) ditampilkan apa adanya karena artinya belum dikonfirmasi.');
  }
  if (il2) {
    out.il2.push(`${fmt(il2.info.tanpaUkur)} baris tidak punya hasil ukur leg A–D, tetapi rumus sheet tetap menulis BAIK atau BURUK. Dashboard menghitungnya sebagai Belum diuji.`);
    const luar = new Set(il2.records.filter(r => !r.diMaster).map(r => r.key)).size;
    if (luar) out.il2.push(`${fmt(luar)} tower ada di data IL2 tetapi tidak ada di Eval_RST_Tower. Tower ini tampil di tabel, tidak dihitung di KPI dan grafik.`);
    if (ahi) {
      const last = latestByTower(il2.records);
      const b = ahi.records.filter(r => last.get(r.key)?.kondisi === 'Buruk' && r.skorTahanan !== 5);
      if (b.length) out.il2.push(`${fmt(b.length)} tower dinilai BURUK di IL2 tetapi skor tahanan pentanahannya bukan 5 di Eval_RST_Tower: ${b.slice(0, 5).map(r => r.bay).join('; ')}.`);
    }
  }
  if (row) {
    if (row.info.dobel) out.row.push(`${fmt(row.info.dobel)} baris duplikat identik tidak dihitung.`);
    if (row.info.tanpaTanggal) out.row.push(`${fmt(row.info.tanpaTanggal)} objek tidak memiliki tanggal. Objek ini hilang dari hasil bila filter periode dipakai.`);
    if (!row.records.some(r => r.gps)) out.row.push('Kolom LAT dan LNG kosong di seluruh baris, jadi peta lokasi belum bisa ditampilkan.');
  }
  return out;
}

export function latestByTower(records) {
  const m = new Map();
  for (const r of records) { const a = m.get(r.key); if (!a || r.tgl > a.tgl) m.set(r.key, r); }
  return m;
}
