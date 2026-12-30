// Mengubah baris mentah menjadi record. Data mentah tidak diubah: tiap record menyimpan
// rujukan ke baris aslinya (raw) dan nomor barisnya di sheet (baris).
import { SOURCES, HIDDEN_HEADERS } from './config.js';
import { parseCSV } from './csv.js';

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const headKey = s => clean(s).toUpperCase();
export const towerKey = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9#+]/g, '');
export const num = s => {
  const t = clean(s);
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return null; // '', '-', 'KOSONG', '#N/A' bukan nol
  return Number(t.replace(',', '.'));
};
// Menghasilkan 'YYYY-MM-DD HH:MM:SS' yang bisa diurutkan sebagai teks, atau '' bila kosong / tanggal nol spreadsheet.
export function isoDate(s) {
  const t = clean(s);
  const p = x => String(x).padStart(2, '0');
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  let y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) [, d, mo, y] = m;
  else return '';
  if (y < 2000) return '';
  return `${y}-${p(mo)}-${p(d)} ${p(m[4] ?? 0)}:${p(m[5] ?? 0)}:${p(m[6] ?? 0)}`;
}
const teg = (...cands) => {
  for (const c of cands) {
    const t = clean(c);
    if (t === '150' || t === '500') return t;
    const m = t.match(/(150|500)(?:\+\d+)?\s*kV/i);
    if (m) return m[1];
  }
  return '';
};
export function jenisAset(name) {
  const n = clean(name).toUpperCase();
  if (n.startsWith('GANTRY')) return 'Gantry';
  if (n.startsWith('JOINT')) return 'Joint kabel SKTT';
  if (/^SPAN SKTT/.test(n)) return 'Kabel SKTT';
  if (n.startsWith('SPAN')) return 'Span konduktor';
  if (/^TOWER SUTET/.test(n)) return 'Tower SUTET';
  if (/^TOWER SUTT/.test(n)) return 'Tower SUTT';
  return 'Lainnya';
}

// Menemukan baris header dan indeks tiap kolom lewat teks header.
export function mapColumns(key, rows) {
  const { columns, required, sheet } = SOURCES[key];
  const spec = Object.entries(columns).map(([k, v]) => (Array.isArray(v) ? [k, headKey(v[0]), v[1]] : [k, headKey(v), 0]));
  let best = null;
  for (let r = 0; r < Math.min(8, rows.length); r++) {
    const h = rows[r].map(headKey), idx = {};
    for (const [k, name, nth] of spec) {
      let seen = 0;
      idx[k] = h.findIndex(x => x === name && seen++ === nth);
    }
    const found = Object.values(idx).filter(i => i >= 0).length;
    if (!best || found > best.found) best = { row: r, idx, found };
  }
  const nama = k => { const v = columns[k]; return `"${clean(Array.isArray(v) ? v[0] : v).slice(0, 60)}"`; };
  const missing = best ? Object.keys(columns).filter(k => best.idx[k] < 0) : Object.keys(columns);
  const fatal = missing.filter(k => required.includes(k));
  if (fatal.length) throw new Error(`Kolom wajib tidak ditemukan di tab ${sheet}: ${fatal.map(nama).join(', ')}. Periksa apakah header sheet berubah.`);
  return { ...best, missing: missing.map(nama) };
}

function table(key, text) {
  const rows = parseCSV(text);
  const map = mapColumns(key, rows);
  const above = map.row > 0 ? rows[map.row - 1] : [];
  const headers = rows[map.row].map((h, i) => clean(h) || clean(above[i]));
  const list = [];
  for (let i = map.row + 1; i < rows.length; i++) {
    const raw = rows[i];
    if (!raw.some(c => c.trim())) continue;
    const g = {};
    for (const k in map.idx) g[k] = map.idx[k] < 0 ? '' : clean(raw[map.idx[k]]);
    list.push({ g, raw, baris: i + 1 });
  }
  return { headers, list, missing: map.missing };
}
// Isi sel asli untuk panel detail, tanpa kolom kosong dan tanpa nama orang.
export const rawFields = (headers, raw) => headers
  .map((h, i) => [h, clean(raw[i])])
  .filter(([h, v]) => h && v && !/^\d+$/.test(h) && !HIDDEN_HEADERS.includes(h.toUpperCase()));

export function transformAhi(text) {
  const { headers, list, missing } = table('ahi', text);
  const records = [], tanpaId = [], dobel = [], seen = new Set();
  for (const { g, raw, baris } of list) {
    if (!g.bay) { tanpaId.push(baris); continue; }
    const key = towerKey(g.bay);
    if (seen.has(key)) { dobel.push(baris); continue; }
    seen.add(key);
    const s = num(g.ahi);
    records.push({
      ...g, raw, baris, key, upt: g.upt.toUpperCase(), ultg: g.ultg.toUpperCase(), teg: teg(g.teg),
      jenis: jenisAset(g.bay), ahi: s >= 1 && s <= 5 ? s : null, r: num(g.rParalel),
      skorInsulator: num(g.skorInsulator), skorStruktur: num(g.skorStruktur), skorJunction: num(g.skorJunction),
      skorProteksi: num(g.skorProteksi), skorTahanan: num(g.skorTahanan),
      kualitasNum: num(g.kualitas.replace('%', '')),
    });
  }
  return { headers, records, missing, info: { tanpaId, dobel } };
}

const wilayah = (g, master, ultgMap) => {
  const ultg = g.ultg.toUpperCase();
  return {
    ultg: master?.ultg ?? (/^ULTG /.test(ultg) ? ultg : 'TIDAK TERIDENTIFIKASI'),
    upt: master?.upt ?? (g.upt ? g.upt.toUpperCase() : ultgMap.get(ultg) ?? 'TIDAK TERIDENTIFIKASI'),
  };
};
export function masterIndex(ahi) {
  return { tower: new Map(ahi.records.map(r => [r.key, r])), ultg: new Map(ahi.records.map(r => [r.ultg, r.upt])) };
}

export function transformIl1(text, master) {
  const { headers, list, missing } = table('il1', text);
  const records = [], seen = new Set();
  let dobel = 0;
  for (const { g, raw, baris } of list) {
    if (!g.lokasi) continue;
    const id = [g.lokasi, g.sid, g.tanggal, g.komponen, g.kondisi].join('|');
    if (seen.has(id)) { dobel++; continue; }
    seen.add(id);
    const key = towerKey(g.lokasi), m = master.tower.get(key);
    records.push({
      ...g, raw, baris, key, ...wilayah(g, m, master.ultg), diMaster: !!m,
      teg: teg(g.teg, g.lokasi, g.penghantar), jenis: jenisAset(g.lokasi), tgl: isoDate(g.tanggal),
      kondisi: g.kondisi.replace(/\s*\(\d+\)$/, '').toUpperCase(),
      temuan: [key, g.sid, g.komponen, g.kondisi].join('|'),
    });
  }
  return { headers, records, missing, info: { dobel, total: records.length + dobel } };
}

export function transformIl2(text, master) {
  const { headers, list, missing } = table('il2', text);
  const records = list.filter(x => x.g.lokasi).map(({ g, raw, baris }) => {
    const key = towerKey(g.lokasi), m = master.tower.get(key);
    const legs = [g.legA, g.legB, g.legC, g.legD].map(num);
    const diuji = legs.some(v => v !== null);
    const k = g.kondisi.toUpperCase();
    return {
      ...g, raw, baris, key, ...wilayah(g, m, master.ultg), diMaster: !!m, legs,
      teg: m?.teg || teg(g.teg, g.lokasi) || (/SUTET/i.test(g.lokasi) ? '500' : ''),
      jenis: jenisAset(g.lokasi), tgl: isoDate(g.tanggal), r: diuji ? num(g.rLeg) : null,
      // Sheet tetap menulis BAIK/BURUK walau keempat leg kosong. Tanpa hasil ukur, statusnya Belum diuji.
      kondisi: !diuji ? 'Belum diuji' : k === 'BAIK' ? 'Baik' : k === 'BURUK' ? 'Buruk' : 'Tidak dapat dinilai',
    };
  });
  return { headers, records, missing, info: { tanpaUkur: records.filter(r => r.kondisi === 'Belum diuji').length } };
}

const STATUS_ROW = { NORMAL: 'Normal', BAHAYA_II: 'Bahaya II', BAHAYA_I: 'Bahaya I', KRITIS: 'Kritis' };
export function transformRow(text, master) {
  const { headers, list, missing } = table('row', text);
  const noCol = headers.findIndex(h => h.toUpperCase() === 'NO');
  const records = [], seen = new Set();
  let dobel = 0;
  for (const { g, raw, baris } of list) {
    if (!g.span) continue;
    // ID tidak dipakai untuk deduplikasi: sebagian ID rusak menjadi "0.00E+00". Hanya baris identik yang dibuang.
    const id = raw.filter((_, i) => i !== noCol).join('|');
    if (seen.has(id)) { dobel++; continue; }
    seen.add(id);
    const tl = g.tindakLanjut.toUpperCase();
    const lat = num(g.lat), lng = num(g.lng);
    records.push({
      ...g, raw, baris, ...wilayah(g, null, master.ultg), teg: teg(g.penghantar, g.span),
      jenis: /SUTET/i.test(g.span) ? 'Span SUTET' : /SUTT/i.test(g.span) ? 'Span SUTT' : 'Lainnya',
      status: STATUS_ROW[g.status.toUpperCase()] ?? (g.status || 'Tidak diisi'),
      tl: /^(PANGKAS|TEBANG)/.test(tl) ? 'Sudah' : tl.startsWith('SALAH INPUT') ? 'Salah input' : 'Belum',
      kategori: !g.nilai ? 'Belum diklasifikasi' : /BANGUNAN/i.test(g.nilai) ? 'Bangunan' : 'Vegetasi / lainnya',
      tipe: g.tipe.toUpperCase() || 'TIDAK DIISI',
      tglIn: isoDate(g.tglInput), tgl: isoDate(g.tglUpdate), jumlahNum: num(g.jumlah),
      lat, lng, gps: lat !== null && lng !== null && (lat || lng) !== 0,
    });
  }
  return { headers, records, missing, info: { dobel, tanpaTanggal: records.filter(r => !r.tgl).length } };
}

// Rekap RST: total tower dan joint kabel per UPT.
export function transformRekap(text) {
  const rows = parseCSV(text), h = rows.slice(0, 5).find(r => r.some(c => headKey(c) === 'JOINT SKTT'));
  if (!h) throw new Error('Judul kolom JOINT SKTT tidak ditemukan di Rekap RST');
  const col = n => h.findIndex(c => headKey(c) === n);
  const c500 = col('JOINT SKTET'), c150 = col('JOINT SKTT'), perUpt = new Map();
  let total = null;
  for (const r of rows) {
    if (/^UPT /.test(clean(r[1])) && headKey(r[2]) === 'TOTAL UPT') {
      if (!perUpt.has(clean(r[1]))) perUpt.set(clean(r[1]), { j500: num(r[c500]), j150: num(r[c150]) });
    } else if (headKey(r[1]) === 'UIT JBB - TOWER' && total === null) total = num(r[2]);
  }
  return { perUpt, totalTower: total };
}
