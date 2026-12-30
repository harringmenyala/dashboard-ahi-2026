const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const fmt = v => (v == null || Number.isNaN(v) ? '–' : nf.format(v));
export const pct = (a, b) => (b ? new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(a / b) : '–');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function countBy(list, f) {
  const m = new Map();
  for (const x of list) { const k = typeof f === 'function' ? f(x) : x[f]; m.set(k, (m.get(k) ?? 0) + 1); }
  return m;
}
export const top = (map, n = 10) => [...map].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0])).slice(0, n);

// Tabel silang untuk grafik bertumpuk: satu baris per grup, satu seri per kategori.
export function cross(list, group, cat, series, { sortBy = null, limit = null } = {}) {
  const m = new Map();
  for (const x of list) {
    const g = x[group] || 'Tidak diisi';
    if (!m.has(g)) m.set(g, series.map(() => 0));
    const i = series.findIndex(s => s.v === x[cat]);
    if (i >= 0) m.get(g)[i]++;
  }
  const w = r => (sortBy ? sortBy.reduce((s, i) => s + r[i], 0) : r.reduce((a, b) => a + b, 0));
  let rows = [...m].sort((a, b) => w(b[1]) - w(a[1]) || a[0].localeCompare(b[0]));
  if (limit) rows = rows.slice(0, limit);
  return {
    labels: rows.map(r => r[0]),
    datasets: series.map((s, i) => ({ label: s.name, color: s.color, data: rows.map(r => r[1][i]) })),
  };
}
export const single = (pairs, label, color) => ({ labels: pairs.map(p => p[0]), datasets: [{ label, color, data: pairs.map(p => p[1]) }] });
