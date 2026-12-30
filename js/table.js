// Tabel detail: cari, urutkan, halaman, ekspor CSV, dan klik baris untuk detail.
import { esc, fmt } from './aggregation.js';
import { toCSV } from './csv.js';

const state = {}; // per tab, agar tidak hilang saat filter atau data berubah
export function renderTable(el, id, { title, sub, columns, rows, file, onOpen }) {
  const st = (state[id] ??= { q: '', sort: null, dir: 1, page: 1, size: 25 });
  el.innerHTML = `<section class="card table-card"><header><div><h3>${esc(title)}</h3><p>${esc(sub)}</p></div>
    <div class="tools"><input type="search" placeholder="Cari di tabel…" aria-label="Cari di tabel" value="${esc(st.q)}"><button type="button" class="btn" data-x>Export CSV</button></div></header>
    <div class="scroll"><table><thead><tr>${columns.map((c, i) => `<th class="${c.num ? 'r' : ''}" data-i="${i}"><button type="button">${esc(c.label)}<i></i></button></th>`).join('')}</tr></thead><tbody></tbody></table></div>
    <footer><span class="count" role="status"></span><div class="pager"><select aria-label="Baris per halaman">${[25, 50, 100].map(n => `<option${n === st.size ? ' selected' : ''}>${n}</option>`).join('')}</select>
    <button type="button" class="btn" data-p="-1">Sebelumnya</button><span class="pg"></span><button type="button" class="btn" data-p="1">Berikutnya</button></div></footer></section>`;
  const $ = q => el.querySelector(q);
  let view = [];
  const hay = new Map();
  const text = r => { if (!hay.has(r)) hay.set(r, columns.map(c => c.get(r) ?? '').join(' ').toLowerCase()); return hay.get(r); };
  function compute() {
    const terms = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    view = terms.length ? rows.filter(r => terms.every(t => text(r).includes(t))) : [...rows];
    const c = columns[st.sort];
    if (c) {
      const blank = v => v === null || v === undefined || v === '';
      view.sort((a, b) => {
        const x = c.get(a), y = c.get(b);
        if (blank(x) || blank(y)) return blank(x) - blank(y); // sel kosong selalu di bawah
        return st.dir * (c.num ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true }));
      });
    }
  }
  function paint() {
    const pages = Math.max(1, Math.ceil(view.length / st.size));
    st.page = Math.min(Math.max(1, st.page), pages);
    const from = (st.page - 1) * st.size, slice = view.slice(from, from + st.size);
    $('tbody').innerHTML = slice.length
      ? slice.map((r, i) => `<tr tabindex="0" data-r="${i}">${columns.map(c => `<td class="${c.num ? 'r' : ''}">${c.html ? c.html(r) : c.num ? fmt(c.get(r)) : esc(c.get(r)) || '–'}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${columns.length}" class="empty">Tidak ada data yang cocok.</td></tr>`;
    $('.count').textContent = view.length ? `${fmt(from + 1)}–${fmt(from + slice.length)} dari ${fmt(view.length)} baris` : '0 baris';
    $('.pg').textContent = `${fmt(st.page)} / ${fmt(pages)}`;
    $('[data-p="-1"]').disabled = st.page === 1; $('[data-p="1"]').disabled = st.page === pages;
    $('[data-x]').disabled = !view.length;
    el.querySelectorAll('th').forEach(h => { const on = +h.dataset.i === st.sort; h.setAttribute('aria-sort', on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'); });
    const open = tr => tr?.dataset.r && onOpen(slice[tr.dataset.r]);
    $('tbody').onclick = e => open(e.target.closest('tr'));
    $('tbody').onkeydown = e => { if (e.key === 'Enter') open(e.target.closest('tr')); };
  }
  let t;
  $('input').oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 1; compute(); paint(); }, 200); };
  $('thead').onclick = e => { const h = e.target.closest('th'); if (!h) return; const i = +h.dataset.i; if (st.sort === i) st.dir *= -1; else { st.sort = i; st.dir = 1; } st.page = 1; compute(); paint(); };
  $('.pager').onclick = e => { const p = e.target.dataset.p; if (p) { st.page += +p; paint(); $('.scroll').scrollTop = 0; } };
  $('.pager select').onchange = e => { st.size = +e.target.value; st.page = 1; paint(); };
  $('[data-x]').onclick = () => {
    const url = URL.createObjectURL(new Blob([toCSV([[...columns.map(c => c.label), 'Baris sumber'], ...view.map(r => [...columns.map(c => c.get(r)), r.baris ?? ''])])], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${file}_${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  compute(); paint();
}
export const resetPage = id => { if (state[id]) state[id].page = 1; };
