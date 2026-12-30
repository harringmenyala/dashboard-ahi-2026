import { AHI, COLOR, KOMPONEN, BASELINE_TOWER } from '../config.js';
import { countBy, cross, fmt, pct, esc, single, top } from '../aggregation.js';
import { matchWilayah } from '../filters.js';

const SERIES = AHI.map(a => ({ v: a.v, name: a.name, color: a.color }));
export const badge = v => { const a = AHI[v - 1]; return a ? `<span class="badge a${v}">${a.name}</span>` : '<span class="badge none">Belum ada</span>'; };
const pemicu = r => KOMPONEN.filter(k => r.ahi >= 4 && r[k.key] === r.ahi).map(k => k.name).join(', ');

export default {
  id: 'ahi', source: 'ahi', title: 'AHI Transmisi', desc: 'Indeks kesehatan aset tower SUTT dan SUTET', date: false,
  kondisiLabel: 'Kategori AHI', kondisi: AHI.map(a => [String(a.v), `${a.name} – ${a.desc}`]).concat([['0', 'Belum ada skor']]),
  extra: () => [{ k: 'pemicu', label: 'Komponen pemicu', opts: KOMPONEN.map(k => k.name) }],
  base: d => d.ahi.records,
  select: (d, f) => d.ahi.records.filter(r => matchWilayah(r, f) && (!f.kondisi || (r.ahi ?? 0) === +f.kondisi) && (!f.pemicu || pemicu(r).includes(f.pemicu))),

  view(rows, f, d, pick) {
    const n = rows.length, polos = !Object.keys(f).length, c = countBy(rows, 'ahi');
    const dinilai = rows.filter(r => r.ahi).length, pop = polos ? BASELINE_TOWER : n;
    const v150 = rows.filter(r => r.teg === '150').length, v500 = rows.filter(r => r.teg === '500').length;
    const joints = [...(d.rekap?.perUpt ?? [])].filter(([u]) => !f.upt || u === f.upt);
    const js = k => joints.reduce((s, [, x]) => s + (x[k] ?? 0), 0);
    const kabelOk = d.rekap && !f.ultg && !f.jenis && !f.kondisi && !f.pemicu;
    const j150 = f.teg === '500' ? 0 : js('j150'), j500 = f.teg === '150' ? 0 : js('j500');

    const buruk = rows.filter(r => r.ahi >= 4), perUpt = top(countBy(buruk, 'upt'), 1)[0], perUltg = top(countBy(buruk, 'ultg'), 1)[0];
    const param = [];
    for (const k of KOMPONEN) for (const [key, name] of Object.entries(k.params)) {
      const v = [4, 5].map(s => rows.filter(r => r[key]?.startsWith(String(s))).length);
      if (v[0] + v[1]) param.push([name, v]);
    }
    const tr = [4, 5].map(s => rows.filter(r => r.skorTahanan === s).length);
    if (tr[0] + tr[1]) param.push(['Tahanan pentanahan (ukur)', tr]);
    param.sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]);

    const lengkap = [['Skor AHI', r => r.ahi !== null], ['Inspeksi visual (4 kelompok)', r => ['skorInsulator', 'skorStruktur', 'skorJunction', 'skorProteksi'].every(k => r[k] !== null)],
      ['Tahanan pentanahan', r => r.skorTahanan !== null], ['Korona', r => /^\d/.test(r.skorKorona)], ['Vertikaliti', r => /^\d/.test(r.skorVertikaliti)]]
      .map(([l, t]) => [l, rows.filter(t).length]);

    return {
      kpis: [
        { label: 'Total tower', value: fmt(polos ? BASELINE_TOWER : n), note: polos ? `Baseline. Data detail: ${fmt(n)} tower` : 'Sesuai filter, dari data detail', lead: true },
        { label: 'Tower 150 kV', value: fmt(v150), note: 'SUTT, kolom Teg kV' },
        { label: 'Tower 500 kV', value: fmt(v500), note: 'SUTET, kolom Teg kV' },
        { label: 'Joint kabel SKTT/UGC', value: kabelOk ? fmt(j150 + j500) : '–', note: kabelOk ? `150 kV: ${fmt(j150)}, 500 kV: ${fmt(j500)}. Terpisah dari tower` : d.rekap ? 'Hanya tersedia per UPT dan tegangan' : 'Rekap RST gagal dimuat' },
        { label: 'Sudah di-assessment', value: pct(dinilai, pop), note: `${fmt(dinilai)} dari ${fmt(pop)} tower punya skor AHI` },
      ],
      scale: AHI.map(a => ({ ...a, n: c.get(a.v) ?? 0, share: pct(c.get(a.v) ?? 0, dinilai) })),
      insights: !n ? [] : [
        `${fmt(buruk.length)} dari ${fmt(dinilai)} tower (${pct(buruk.length, dinilai)}) berada di AHI 4 atau AHI 5.`,
        perUpt && !f.upt && `${esc(perUpt[0])} memiliki tower AHI 4–5 terbanyak: ${fmt(perUpt[1])}, atau ${pct(perUpt[1], buruk.length)} dari seluruh tower AHI 4–5.`,
        perUltg && !f.ultg && `Di tingkat ULTG, jumlah terbanyak ada di ${esc(perUltg[0])}: ${fmt(perUltg[1])} dari ${fmt(rows.filter(r => r.ultg === perUltg[0]).length)} tower.`,
        param[0] && `Pemicu terbanyak adalah ${esc(param[0][0].toLowerCase())}, dengan nilai 4 atau 5 pada ${fmt(param[0][1][0] + param[0][1][1])} tower.`,
      ],
      charts: [
        { title: 'Distribusi AHI', sub: 'Jumlah tower per kategori', type: 'bar', data: { labels: AHI.map(a => a.name), datasets: [{ label: 'Tower', color: COLOR.primary, colors: AHI.map(a => a.color), data: AHI.map(a => c.get(a.v) ?? 0) }] } },
        { title: 'AHI per UPT', sub: 'Urut dari tower AHI 4–5 terbanyak', type: 'hbar', stacked: true, data: cross(rows, 'upt', 'ahi', SERIES, { sortBy: [3, 4] }), onPick: v => pick('upt', v) },
        { title: 'Pemicu nilai 4 dan 5', sub: 'Jumlah tower per parameter; satu tower bisa punya beberapa pemicu', type: 'hbar', stacked: true, data: { labels: param.map(p => p[0]), datasets: [3, 4].map((i, j) => ({ label: `Nilai ${i + 1}`, color: AHI[i].color, data: param.map(p => p[1][j]) })) } },
        { title: 'AHI per ULTG', sub: 'Urut dari tower AHI 4–5 terbanyak', type: 'hbar', stacked: true, span: 2, data: cross(rows, 'ultg', 'ahi', SERIES, { sortBy: [3, 4] }), onPick: v => pick('ultg', v) },
        { title: 'Kondisi komponen tower', sub: 'Proporsi nilai pada tiap kelompok yang sudah dinilai', type: 'share', data: { labels: KOMPONEN.map(k => k.name), datasets: AHI.map(a => ({ label: a.name, color: a.color, data: KOMPONEN.map(k => rows.filter(r => r[k.key] === a.v).length) })) } },
        { title: 'Perbandingan 150 kV dan 500 kV', sub: 'Proporsi kategori AHI', type: 'share', data: cross(rows.map(r => ({ ahi: r.ahi, t: r.teg ? `${r.teg} kV` : '' })), 't', 'ahi', SERIES) },
        { title: 'AHI per jenis aset', sub: 'Jenis mengikuti nama aset; joint kabel belum punya skor', type: 'share', data: cross(rows, 'jenis', 'ahi', SERIES) },
        { title: 'Kelengkapan assessment', sub: `Jumlah tower yang nilainya sudah terisi, dari ${fmt(n)}`, type: 'hbar', data: single(lengkap, 'Tower terisi', COLOR.primary) },
      ],
      table: {
        title: 'Detail aset tower', sub: 'Urut dari AHI tertinggi. Klik baris untuk melihat semua isi kolom sumber', file: 'ahi_transmisi', rows: [...rows].sort((a, b) => (b.ahi ?? 0) - (a.ahi ?? 0)),
        columns: [
          { label: 'UPT', get: r => r.upt }, { label: 'ULTG', get: r => r.ultg }, { label: 'Tower', get: r => r.bay }, { label: 'Penghantar', get: r => r.ruas },
          { label: 'kV', get: r => +r.teg || null, num: true }, { label: 'Skor AHI', get: r => r.ahi, num: true, html: r => badge(r.ahi) }, { label: 'Pemicu AHI 4–5', get: pemicu },
          { label: 'Wilayah GI', get: r => r.gi }, { label: 'Jenis', get: r => r.jenis },
          ...KOMPONEN.map(k => ({ label: k.name, get: r => r[k.key], num: true, html: r => (r[k.key] ? `<span class="dot a${r[k.key]}">${r[k.key]}</span>` : '–') })),
          { label: 'R paralel (Ω)', get: r => r.r, num: true }, { label: 'Kualitas data', get: r => r.kualitas },
          { label: 'Status', get: r => (r.ahi ? 'Sudah dinilai' : 'Belum dinilai') },
        ],
        heading: r => [r.bay, badge(r.ahi)],
      },
    };
  },
};
