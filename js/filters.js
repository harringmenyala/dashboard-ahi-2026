// Status filter. Wilayah dan tegangan berlaku di semua tab; sisanya disimpan per tab.
import { esc } from './aggregation.js';

const SHARED = ['upt', 'ultg', 'teg', 'jenis'];
const shared = {}, own = {};
export const getFilters = tab => ({ ...shared, ...(own[tab] ?? {}) });
export function setFilter(tab, k, v) {
  const t = SHARED.includes(k) ? shared : (own[tab] ??= {});
  if (v) t[k] = v; else delete t[k];
  if (k === 'upt') delete shared.ultg;
}
export function resetFilters(tab) { for (const k in shared) delete shared[k]; own[tab] = {}; }

export const matchWilayah = (r, f) =>
  (!f.upt || r.upt === f.upt) && (!f.ultg || r.ultg === f.ultg) && (!f.teg || r.teg === f.teg) && (!f.jenis || r.jenis === f.jenis);
export const hasPeriod = f => !!(f.tahun || f.dari || f.sampai);
export function matchPeriod(tgl, f) {
  if (!hasPeriod(f)) return true;
  if (!tgl) return false;
  const d = tgl.slice(0, 10);
  return (!f.tahun || d.startsWith(f.tahun)) && (!f.dari || d >= f.dari) && (!f.sampai || d <= f.sampai);
}

const uniq = (list, k) => [...new Set(list.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

export function renderFilters(el, tab, base, onChange) {
  const f = getFilters(tab.id);
  const inUpt = f.upt ? base.filter(r => r.upt === f.upt) : base;
  const defs = [
    { k: 'upt', label: 'UPT', opts: uniq(base, 'upt') },
    { k: 'ultg', label: 'ULTG', opts: uniq(inUpt, 'ultg') },
    { k: 'teg', label: 'Tegangan', opts: uniq(base, 'teg').map(v => [v, `${v} kV`]) },
    { k: 'jenis', label: 'Jenis aset', opts: uniq(base, 'jenis') },
    { k: 'kondisi', label: tab.kondisiLabel, opts: tab.kondisi },
    ...tab.extra(base),
  ];
  // Pilihan bersama yang tidak ada di tab ini (mis. Joint kabel di tab AHI) dilepas agar hasil tidak kosong tanpa sebab.
  let dropped = false;
  for (const k of SHARED) if (f[k] && !defs.find(d => d.k === k).opts.some(o => (Array.isArray(o) ? o[0] : o) === f[k])) { setFilter(tab.id, k, ''); dropped = true; }
  if (dropped) return renderFilters(el, tab, base, onChange);

  const sel = d => `<label class="filter"><span>${esc(d.label)}</span><select data-k="${d.k}" class="${f[d.k] ? 'on' : ''}"><option value="">Semua</option>${
    d.opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(f[d.k] ?? '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
  const years = tab.date ? [...new Set(base.map(r => r.tgl?.slice(0, 4)).filter(Boolean))].sort().reverse() : [];
  const off = tab.date ? '' : ' disabled title="Sumber tab ini tidak memiliki kolom tanggal yang terisi"';
  const date = (k, label) => `<label class="filter"><span>${label}</span><input type="date" data-k="${k}" value="${f[k] ?? ''}" class="${f[k] ? 'on' : ''}"${off}></label>`;
  el.innerHTML = defs.map(sel).join('')
    + sel({ k: 'tahun', label: 'Tahun', opts: years }).replace('<select', `<select${off}`)
    + date('dari', 'Periode dari') + date('sampai', 'Periode sampai')
    + `<button type="button" class="btn reset"${Object.keys(f).length ? '' : ' disabled'}>Reset filter</button>`;
  el.onchange = e => { const k = e.target.dataset.k; if (k) { setFilter(tab.id, k, e.target.value); onChange(); el.querySelector(`[data-k="${k}"]`)?.focus(); } };
  el.querySelector('.reset').onclick = () => { resetFilters(tab.id); onChange(); };
}
