import { COLOR } from '../config.js';
import { countBy, cross, fmt, pct, esc, single, top } from '../aggregation.js';
import { matchWilayah, matchPeriod } from '../filters.js';

const ALL = ['Normal', 'Bahaya II', 'Bahaya I', 'Kritis'].map(v => ({ v, name: v, color: COLOR.row[v] }));
const cls = { Normal: 'a2', 'Bahaya II': 'a3', 'Bahaya I': 'a4', Kritis: 'a5' };
const badge = s => `<span class="badge ${cls[s] ?? 'none'}">${esc(s)}</span>`;
const bulan = ym => new Date(`${ym}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });

export default {
  id: 'row', source: 'row', title: 'Kerawanan ROW', desc: 'Ancaman di ruang bebas jaringan transmisi', date: true, kondisiLabel: 'Status kerawanan',
  kondisi: ALL.map(a => a.v),
  extra: () => [{ k: 'kategori', label: 'Jenis kerawanan', opts: ['Vegetasi / lainnya', 'Bangunan', 'Belum diklasifikasi'] }, { k: 'tl', label: 'Tindak lanjut', opts: ['Sudah', 'Belum', 'Salah input'] }],
  base: d => d.row.records,
  select: (d, f) => d.row.records.filter(r => matchWilayah(r, f) && matchPeriod(r.tgl, f) && (!f.kondisi || r.status === f.kondisi) && (!f.kategori || r.kategori === f.kategori) && (!f.tl || r.tl === f.tl)),

  view(rows, f, d, pick) {
    const bahaya = rows.filter(r => r.status !== 'Normal'), kritis = rows.filter(r => r.status === 'Kritis').length;
    const belum = bahaya.filter(r => r.tl === 'Belum').length, sudah = rows.filter(r => r.tl === 'Sudah'), selesai = sudah.filter(r => r.status === 'Normal').length;
    // Grafik fokus ke objek berbahaya. Bila pengguna memilih status tertentu, pilihan itu yang diikuti.
    const g = f.kondisi ? rows : bahaya, S = f.kondisi ? ALL.filter(a => a.v === f.kondisi) : ALL.slice(1), ket = f.kondisi ? `Status ${f.kondisi}` : 'Objek Bahaya II, Bahaya I, dan Kritis';
    const bln = [...countBy(g.filter(r => r.tglIn), r => r.tglIn.slice(0, 7))].sort((a, b) => a[0].localeCompare(b[0]));
    const seriBln = [];
    if (bln.length) for (let [y, m] = bln[0][0].split('-').map(Number), i = 0; i < 240; i++) {
      const k = `${y}-${String(m).padStart(2, '0')}`; seriBln.push([bulan(k), bln.find(b => b[0] === k)?.[1] ?? 0]);
      if (k >= bln.at(-1)[0]) break; if (++m > 12) { m = 1; y++; }
    }
    const u = top(countBy(bahaya, 'upt'), 1)[0], p = top(countBy(bahaya, 'penghantar'), 1)[0], tlS = [{ v: 'Sudah', name: 'Sudah', color: COLOR.good }, { v: 'Belum', name: 'Belum', color: COLOR.muted }, { v: 'Salah input', name: 'Salah input', color: '#5f7489' }];
    return {
      kpis: [
        { label: 'Objek dipantau', value: fmt(rows.length), note: 'Pohon, bangunan, dan objek lain', lead: true },
        { label: 'Objek berbahaya', value: fmt(bahaya.length), note: `${pct(bahaya.length, rows.length)} dari objek dipantau` },
        { label: 'Kritis', value: fmt(kritis), note: 'Status KRITIS di sumber' },
        { label: 'Bahaya belum ditindaklanjuti', value: fmt(belum), note: `${pct(belum, bahaya.length)} dari objek berbahaya` },
        { label: 'Sudah ditindaklanjuti', value: fmt(sudah.length), note: 'Tercatat pangkas atau tebang' },
        { label: 'Selesai', value: fmt(selesai), note: 'Sudah ditindaklanjuti dan kini Normal' },
      ],
      insights: !rows.length ? [] : [
        `${fmt(belum)} objek berbahaya belum memiliki catatan tindak lanjut.`,
        kritis > 0 && `${fmt(kritis)} objek berstatus Kritis; ${fmt(rows.filter(r => r.status === 'Kritis' && r.tl === 'Belum').length)} di antaranya belum ditindaklanjuti.`,
        u && !f.upt && `${esc(u[0])} memiliki objek berbahaya terbanyak: ${fmt(u[1])}.`,
        p && `Penghantar dengan objek berbahaya terbanyak: ${esc(p[0])}, ${fmt(p[1])} objek.`,
      ],
      charts: [
        { title: 'Kerawanan per UPT', sub: ket, type: 'hbar', stacked: true, data: cross(g, 'upt', 'status', S), onPick: v => pick('upt', v) },
        { title: 'Kerawanan per ULTG', sub: ket, type: 'hbar', stacked: true, data: cross(g, 'ultg', 'status', S), onPick: v => pick('ultg', v) },
        { title: '10 penghantar terbanyak', sub: ket, type: 'hbar', stacked: true, data: cross(g, 'penghantar', 'status', S, { limit: 10 }) },
        { title: 'Tren objek menurut tanggal input', sub: `${ket}, per bulan`, type: 'line', span: 2, data: single(seriBln, 'Objek', COLOR.primary) },
        { title: 'Status tindak lanjut', sub: 'Menurut status kerawanan saat ini', type: 'share', data: cross(rows, 'status', 'tl', tlS) },
        { title: 'Status seluruh objek', sub: 'Jumlah objek per status', type: 'bar', data: { labels: ALL.map(a => a.name), datasets: [{ label: 'Objek', color: COLOR.primary, colors: ALL.map(a => a.color), data: ALL.map(a => rows.filter(r => r.status === a.v).length) }] } },
        { title: 'Jenis kerawanan', sub: `${ket}, 12 jenis terbanyak (kolom TIPE)`, type: 'hbar', stacked: true, span: 2, data: cross(g, 'tipe', 'status', S, { limit: 12 }) },
      ],
      table: {
        title: 'Detail objek kerawanan', sub: 'Urut dari status terberat. Klik baris untuk melihat isi kolom sumber', file: 'kerawanan_row', rows: [...rows].sort((a, b) => ALL.findIndex(s => s.v === b.status) - ALL.findIndex(s => s.v === a.status)),
        columns: [
          { label: 'UPT', get: r => r.upt }, { label: 'ULTG', get: r => r.ultg }, { label: 'Penghantar', get: r => r.penghantar }, { label: 'Lokasi (span)', get: r => r.span }, { label: 'Status', get: r => r.status, html: r => badge(r.status) }, { label: 'Tindak lanjut', get: r => r.tl },
          { label: 'Tower', get: r => r.tower }, { label: 'kV', get: r => +r.teg || null, num: true }, { label: 'Jenis', get: r => r.kategori }, { label: 'Tipe', get: r => r.tipe }, { label: 'Jumlah', get: r => r.jumlahNum, num: true }, { label: 'Posisi', get: r => r.posisi },
          { label: 'Tanggal input', get: r => r.tglIn.slice(0, 10) }, { label: 'Inspeksi terakhir', get: r => r.tgl.slice(0, 10) },
        ],
        heading: r => [r.span, badge(r.status) + (r.gps ? ` <a href="https://www.google.com/maps?q=${r.lat},${r.lng}" target="_blank" rel="noopener">Buka peta</a>` : '')],
      },
    };
  },
};
