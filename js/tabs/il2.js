import { COLOR } from '../config.js';
import { countBy, cross, fmt, pct, esc, single, top } from '../aggregation.js';
import { matchWilayah, matchPeriod, hasPeriod } from '../filters.js';
import { latestByTower } from '../data-validation.js';

const SERIES = [{ v: 'Baik', name: 'Baik', color: COLOR.good }, { v: 'Buruk', name: 'Buruk', color: COLOR.bad }, { v: 'Belum diuji', name: 'Belum diuji', color: COLOR.muted }];
const cls = { Baik: 'a2', Buruk: 'a5' };
const badge = k => `<span class="badge ${cls[k] ?? 'none'}">${esc(k)}</span>`;
const BINS = [[0, 0.5, '< 0,5'], [0.5, 1, '0,5 – 1'], [1, 3, '1 – 3'], [3, 5, '3 – 5'], [5, 10, '5 – 10'], [10, Infinity, '≥ 10']];

// Satu record per tower: pengujian terbaru dalam periode terpilih. Tower master tanpa uji tetap muncul sebagai Belum diuji.
function perTower(d, f) {
  const last = latestByTower(d.il2.records.filter(r => matchPeriod(r.tgl, f)));
  const out = d.ahi.records.map(m => {
    const t = last.get(m.key), base = { key: m.key, tower: m.bay, ruas: m.ruas, upt: m.upt, ultg: m.ultg, teg: m.teg, jenis: m.jenis, diMaster: true };
    return t ? { ...t, ...base } : { ...base, kondisi: 'Belum diuji', r: null, tgl: '', legs: [], raw: null, baris: null, legKosong: '' };
  });
  for (const t of last.values()) if (!t.diMaster) out.push({ ...t, tower: t.lokasi, ruas: '' });
  return out;
}

export default {
  id: 'il2', source: 'il2', title: 'Inspeksi IL2 Pentanahan', desc: 'Hasil ukur tahanan pentanahan tower', date: true, kondisiLabel: 'Kondisi pentanahan',
  kondisi: ['Baik', 'Buruk', 'Belum diuji', 'Tidak dapat dinilai'],
  extra: () => [{ k: 'leg', label: 'Kelengkapan ukur', opts: [['4', 'Lengkap 4 leg'], ['1', 'Sebagian leg'], ['0', 'Belum ada leg']] }],
  base: d => [...d.ahi.records.map(r => ({ upt: r.upt, ultg: r.ultg, teg: r.teg, jenis: r.jenis })), ...d.il2.records],
  select: (d, f) => perTower(d, f).filter(r => {
    const n = r.legs.filter(v => v !== null).length;
    return matchWilayah(r, f) && (!f.kondisi || r.kondisi === f.kondisi) && (!f.leg || (f.leg === '4' ? n === 4 : f.leg === '0' ? !n : n > 0 && n < 4));
  }),

  view(all, f, d, pick) {
    const rows = all.filter(r => r.diMaster), c = countBy(rows, 'kondisi'), n = rows.length;
    const belum = c.get('Belum diuji') ?? 0, uji = n - belum, baik = c.get('Baik') ?? 0, buruk = c.get('Buruk') ?? 0;
    const ukur = rows.filter(r => r.r !== null), tinggi = [...ukur].sort((a, b) => b.r - a.r).slice(0, 10);
    const lengkap = rows.filter(r => r.legs.length === 4 && r.legs.every(v => v !== null)).length;
    const ub = top(countBy(rows.filter(r => r.kondisi === 'Buruk'), 'ultg'), 1)[0], ux = top(countBy(rows.filter(r => r.kondisi === 'Belum diuji'), 'ultg'), 1)[0];
    const tegRows = rows.map(r => ({ kondisi: r.kondisi, t: r.teg === '500' ? 'SUTET 500 kV' : 'SUTT 150 kV' }));
    const p = hasPeriod(f) ? ' pada periode ini' : '';
    return {
      kpis: [
        { label: 'Tower sudah diuji', value: fmt(uji), note: `Dari ${fmt(n)} tower di master`, lead: true },
        { label: 'Persentase diuji', value: pct(uji, n), note: `Minimal satu leg terukur${p}` },
        { label: 'Belum diuji', value: fmt(belum), note: `Tanpa hasil ukur leg A–D${p}` },
        { label: 'Kondisi baik', value: fmt(baik), note: `${pct(baik, uji)} dari tower diuji` },
        { label: 'Kondisi buruk', value: fmt(buruk), note: `${pct(buruk, uji)} dari tower diuji` },
        { label: 'Lengkap 4 leg', value: fmt(lengkap), note: `${pct(lengkap, uji)} dari tower diuji` },
      ],
      insights: !n ? [] : [
        `${fmt(buruk)} tower berkondisi buruk dari ${fmt(uji)} yang diuji (${pct(buruk, uji)}).`,
        ub && !f.ultg && `Pentanahan buruk terbanyak ada di ${esc(ub[0])}: ${fmt(ub[1])} tower.`,
        ux && !f.ultg && `Tower belum diuji terbanyak ada di ${esc(ux[0])}: ${fmt(ux[1])} tower.`,
        tinggi[0] && `R paralel tertinggi: ${fmt(tinggi[0].r)} Ω di ${esc(tinggi[0].tower)}.`,
      ],
      charts: [
        { title: 'Kondisi pentanahan per UPT', sub: 'Pengujian terbaru tiap tower', type: 'hbar', stacked: true, data: cross(rows, 'upt', 'kondisi', SERIES, { sortBy: [1] }), onPick: v => pick('upt', v) },
        { title: 'Distribusi tahanan pentanahan', sub: 'R paralel leg A–D, dalam ohm', type: 'bar', data: single(BINS.map(([a, b, l]) => [l, ukur.filter(r => r.r >= a && r.r < b).length]), 'Tower', COLOR.primary) },
        { title: '10 tahanan tertinggi', sub: 'R paralel leg A–D, dalam ohm', type: 'hbar', unit: ' Ω', data: single(tinggi.map(r => [r.tower.replace(/^TOWER (SUTT|SUTET) (?:(?:150|500)(?:\+\d+)?\s*kV )?/i, ''), r.r]), 'R paralel', COLOR.primary) },
        { title: 'Kondisi pentanahan per ULTG', sub: 'Urut dari kondisi buruk terbanyak', type: 'hbar', stacked: true, span: 2, data: cross(rows, 'ultg', 'kondisi', SERIES, { sortBy: [1] }), onPick: v => pick('ultg', v) },
        { title: 'SUTT dan SUTET', sub: 'Proporsi kondisi menurut tegangan', type: 'share', data: cross(tegRows, 't', 'kondisi', SERIES) },
      ],
      foot: 'Kriteria buruk mengikuti header sheet: R ≥ 10 Ω; untuk lima tower terdekat GI, ≥ 3 Ω (150 kV) atau ≥ 1 Ω (500 kV). Dashboard memakai hasil penilaian sheet, tidak menghitung ulang ambang.',
      table: {
        title: 'Detail pengujian pentanahan', sub: 'Satu baris per tower, memakai pengujian terbaru. Urut dari tahanan tertinggi', file: 'il2_pentanahan', rows: [...all].sort((a, b) => (b.r ?? -1) - (a.r ?? -1)),
        columns: [
          { label: 'UPT', get: r => r.upt }, { label: 'ULTG', get: r => r.ultg }, { label: 'Penghantar', get: r => r.ruas }, { label: 'Tower', get: r => r.tower },
          { label: 'R paralel (Ω)', get: r => r.r, num: true }, { label: 'Kondisi', get: r => r.kondisi, html: r => badge(r.kondisi) },
          { label: 'kV', get: r => +r.teg || null, num: true }, { label: 'Jenis', get: r => r.jenis },
          ...['A', 'B', 'C', 'D'].map((l, i) => ({ label: `Leg ${l} (Ω)`, get: r => r.legs[i] ?? null, num: true })),
          { label: 'Tanggal uji', get: r => r.tgl.slice(0, 10) }, { label: 'Leg belum diuji', get: r => (r.baris ? r.legKosong : 'Tidak ada catatan') },
          { label: 'Master', get: r => (r.diMaster ? 'Ada' : 'Tidak ada') },
        ],
        heading: r => [r.tower, badge(r.kondisi)],
      },
    };
  },
};
