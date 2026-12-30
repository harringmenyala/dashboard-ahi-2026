import { COLOR } from '../config.js';
import { countBy, fmt, pct, esc, single, top } from '../aggregation.js';
import { matchWilayah, matchPeriod } from '../filters.js';

const uniq = (l, k) => [...new Set(l.map(r => r[k]).filter(Boolean))].sort();
// Temuan yang sama dicatat ulang tiap kunjungan. Digabung per lokasi + SID + komponen + kondisi, catatan terbaru dipakai.
function gabung(rows) {
  const m = new Map();
  for (const r of rows) {
    const a = m.get(r.temuan);
    if (!a) m.set(r.temuan, { ...r, kali: 1, pertama: r.tgl });
    else { const kali = a.kali + 1, pertama = r.tgl < a.pertama ? r.tgl : a.pertama; m.set(r.temuan, { ...(r.tgl > a.tgl ? r : a), kali, pertama }); }
  }
  return [...m.values()];
}

export default {
  id: 'il1', source: 'il1', title: 'Inspeksi IL1 Transmisi', desc: 'Temuan inspeksi visual aset transmisi', date: true, kondisiLabel: 'Kondisi',
  kondisi: [], // diisi dari data
  extra: base => [{ k: 'komponen', label: 'Komponen', opts: uniq(base, 'komponen') }, { k: 'ci', label: 'Kode CI (status)', opts: uniq(base, 'ci') }],
  base(d) { this.kondisi = uniq(d.il1.records, 'kondisi'); return d.il1.records; },
  select: (d, f) => d.il1.records.filter(r => matchWilayah(r, f) && matchPeriod(r.tgl, f) && (!f.kondisi || r.kondisi === f.kondisi) && (!f.komponen || r.komponen === f.komponen) && (!f.ci || r.ci === f.ci)),

  view(rows, f, d, pick) {
    const t = gabung(rows), tower = d.ahi.records.filter(r => matchWilayah(r, f)), kena = new Set(rows.filter(r => r.diMaster).map(r => r.key));
    const lokKabel = new Set(rows.filter(r => /SKTT/.test(r.jenis)).map(r => r.key)).size;
    const komp = top(countBy(t, 'komponen'), 12), kond = top(countBy(t, 'kondisi'), 12), ci = countBy(t, 'ci');
    // Hari tanpa catatan tetap ditampilkan sebagai 0 agar jeda pencatatan terlihat di grafik.
    const perHari = countBy(rows.filter(r => r.tgl), r => r.tgl.slice(0, 10)), tgl = [...perHari.keys()].sort(), hari = [];
    if (tgl.length) for (let t = Date.parse(tgl[0]); t <= Date.parse(tgl.at(-1)); t += 864e5) { const k = new Date(t).toISOString().slice(0, 10); hari.push([k, perHari.get(k) ?? 0]); }
    const u = top(countBy(t, 'upt'), 1)[0], last = hari.at(-1)?.[0];
    const seri = (k, onPick) => ({ type: 'hbar', data: single(top(countBy(t, k), 30), 'Temuan', COLOR.primary), onPick: onPick && (v => pick(k, v)) });
    return {
      kpis: [
        { label: 'Temuan unik', value: fmt(t.length), note: 'Per lokasi, peralatan, komponen, kondisi', lead: true },
        { label: 'Catatan inspeksi', value: fmt(rows.length), note: 'Termasuk temuan yang dicatat berulang' },
        { label: 'Tower dengan temuan', value: fmt(kena.size), note: `${pct(kena.size, tower.length)} dari ${fmt(tower.length)} tower di master` },
        { label: 'Tower tanpa temuan tercatat', value: fmt(tower.length - kena.size), note: 'Belum tentu sudah diinspeksi' },
        { label: 'Lokasi kabel/joint SKTT', value: fmt(lokKabel), note: 'Lokasi yang punya temuan' },
        { label: 'Temuan per kode CI', value: [...ci].sort().map(([k, v]) => `<small>CI ${esc(k)}</small> ${fmt(v)}`).join('<br>') || '–', note: 'Arti kode belum dikonfirmasi', html: true },
      ],
      insights: !t.length ? [] : [
        komp[0] && `Komponen dengan temuan unik terbanyak: ${esc(komp[0][0].toLowerCase())}, ${fmt(komp[0][1])} temuan (${pct(komp[0][1], t.length)}).`,
        u && !f.upt && `${esc(u[0])} mencatat temuan unik terbanyak: ${fmt(u[1])}.`,
        rows.length > t.length && `Rata-rata satu temuan tercatat ${fmt(rows.length / t.length)} kali dalam periode ini.`,
        last && `Catatan terbaru bertanggal ${last.split('-').reverse().join('/')}.`,
      ],
      charts: [
        { title: 'Kondisi temuan', sub: '12 kondisi terbanyak, temuan unik', type: 'hbar', data: single(kond, 'Temuan', COLOR.primary), onPick: v => pick('kondisi', v) },
        { title: 'Temuan per komponen', sub: '12 komponen terbanyak, temuan unik', type: 'hbar', data: single(komp, 'Temuan', COLOR.primary), onPick: v => pick('komponen', v) },
        { title: 'Temuan per ULTG', sub: 'Temuan unik', ...seri('ultg', true) },
        { title: 'Tren catatan inspeksi', sub: 'Jumlah catatan per hari', type: 'line', span: 2, data: single(hari.map(([k, v]) => [k.split('-').reverse().slice(0, 2).join('/'), v]), 'Catatan', COLOR.primary) },
        { title: 'Temuan per UPT', sub: 'Temuan unik', ...seri('upt', true) },
        { title: 'Temuan per tegangan', sub: 'Temuan unik', type: 'bar', data: single(top(countBy(t, r => (r.teg ? `${r.teg} kV` : 'Tidak diisi'))), 'Temuan', COLOR.primary) },
        { title: 'Temuan per jenis aset', sub: 'Tower, kabel, dan span dihitung terpisah', span: 2, ...seri('jenis', true) },
      ],
      table: {
        title: 'Detail temuan IL1', sub: 'Satu baris per temuan unik, memakai catatan terbaru', file: 'inspeksi_il1', rows: t,
        columns: [
          { label: 'UPT', get: r => r.upt }, { label: 'ULTG', get: r => r.ultg }, { label: 'Penghantar', get: r => r.penghantar }, { label: 'Lokasi', get: r => r.lokasi },
          { label: 'Identitas teknis (SID)', get: r => r.sid }, { label: 'kV', get: r => +r.teg || null, num: true }, { label: 'Tanggal terakhir', get: r => r.tgl.slice(0, 10) },
          { label: 'Peralatan', get: r => r.alat }, { label: 'Komponen', get: r => r.komponen }, { label: 'Kondisi', get: r => r.kondisi }, { label: 'Kode CI', get: r => r.ci },
          { label: 'Dicatat (kali)', get: r => r.kali, num: true }, { label: 'Pertama tercatat', get: r => r.pertama.slice(0, 10) },
        ],
        heading: r => [r.lokasi, `<span class="badge none">${esc(r.kondisi)}</span>`],
      },
    };
  },
};
