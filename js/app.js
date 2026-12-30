import { SOURCES, AUTO_REFRESH_MINUTES, SHEET_ID } from './config.js';
import { loadCSV } from './sheets-api.js';
import { transformAhi, transformIl1, transformIl2, transformRow, transformRekap, masterIndex, rawFields } from './data-transform.js';
import { qualityNotes } from './data-validation.js';
import { esc } from './aggregation.js';
import { getFilters, setFilter, renderFilters } from './filters.js';
import { renderCharts, clearCharts } from './charts.js';
import { renderTable, resetPage } from './table.js';
import ahi from './tabs/ahi.js';
import il1 from './tabs/il1.js';
import il2 from './tabs/il2.js';
import row from './tabs/row.js';

const TABS = { ahi, il1, il2, row };
const TRANSFORM = { ahi: transformAhi, il1: transformIl1, il2: transformIl2, row: transformRow, rekap: transformRekap };
const data = {}, meta = {};
let master, notes = {}, current = 'ahi', ticket = 0;
const $ = id => document.getElementById(id);
const jam = t => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function ensure(key, force) {
  const res = await loadCSV(key, force);
  if (data[key] && meta[key]?.at === res.at) { meta[key] = res; delete res.text; return; }
  const parsed = TRANSFORM[key](res.text, master);
  data[key] = parsed;
  if (key === 'ahi') { master = masterIndex(parsed); }
  delete res.text;
  meta[key] = res;
}

async function show(tabId, { force = false, quiet = false } = {}) {
  const my = ++ticket, tab = TABS[tabId];
  current = tabId;
  document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.dataset.tab === tabId ? 'page' : 'false'));
  $('judul').textContent = tab.title; $('desc').textContent = tab.desc;
  $('sumber').textContent = SOURCES[tab.source].sheet;
  if (SOURCES[tab.source].gid) $('sumber').href = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${SOURCES[tab.source].gid}`;
  else $('sumber').removeAttribute('href');
  $('refresh').disabled = true; $('refresh').classList.add('busy');
  if (!quiet) { clearCharts(); $('isi').hidden = true; $('memuat').hidden = false; $('memuat-teks').textContent = `Memuat ${SOURCES[tab.source].sheet}…`; $('pesan').innerHTML = ''; }
  try {
    // Eval_RST_Tower adalah master populasi tower, jadi selalu dimuat lebih dulu.
    const rekap = tabId === 'ahi' ? ensure('rekap', force).catch(e => { meta.rekap = { error: e.message }; }) : null;
    if (!data.ahi || tabId === 'ahi' || force) await ensure('ahi', force && tabId === 'ahi');
    if (tabId !== 'ahi') await ensure(tab.source, force);
    await rekap;
    if (my !== ticket) return;
    notes = qualityNotes(data);
    $('memuat').hidden = true; $('isi').hidden = false;
    render();
  } catch (e) {
    if (my !== ticket) return;
    console.error(e);
    $('memuat').hidden = true;
    if (quiet) { $('pesan').innerHTML = note('warn', `Pembaruan gagal: ${esc(e.message)}. Data sebelumnya tetap ditampilkan.`); return; }
    $('update').textContent = 'Gagal dimuat';
    $('pesan').innerHTML = note('error', `<b>Data ${esc(SOURCES[tab.source].sheet)} gagal dimuat.</b> ${esc(e.message.replace(/\.$/, ''))}. <button type="button" class="btn" id="coba">Coba lagi</button>`);
    $('coba').onclick = () => show(current);
  } finally {
    if (my === ticket) { $('refresh').disabled = false; $('refresh').classList.remove('busy'); }
  }
}

const note = (kind, html) => `<div class="note ${kind}" role="${kind === 'error' ? 'alert' : 'status'}">${html}</div>`;

function render() {
  const tab = TABS[current], base = tab.base(data);
  renderFilters($('filter'), tab, base, () => { resetPage(current); render(); });
  const f = getFilters(current), rows = tab.select(data, f);
  const pick = (k, v) => { setFilter(current, k, getFilters(current)[k] === v ? '' : v); resetPage(current); render(); };
  const v = tab.view(rows, f, data, pick), m = meta[tab.source];

  $('update').textContent = `${jam(m.at)}${m.from === 'cache' ? ' (cache)' : ''}`;
  const pesan = [];
  if (m.from === 'stale') pesan.push(note('warn', `<b>Google Sheets tidak dapat dihubungi.</b> ${esc(m.error)}. Yang tampil adalah data tersimpan dari ${jam(m.at)}.`));
  if (m.from === 'snapshot') pesan.push(note('info', `Data per <b>${jam(m.at)}</b>. Perubahan di Google Sheets setelah waktu itu belum masuk ke halaman ini.`));
  $('pesan').innerHTML = pesan.join('');

  $('kpi').innerHTML = v.kpis.map(k => `<div class="kpi${k.lead ? ' lead' : ''}"><span>${esc(k.label)}</span><strong>${k.html ? k.value : esc(k.value)}</strong><em>${esc(k.note)}</em></div>`).join('');
  $('skala').hidden = !v.scale;
  if (v.scale) {
    $('skala').innerHTML = v.scale.map(a => `<button type="button" data-v="${a.v}" aria-pressed="${f.kondisi === String(a.v)}" style="--c:${a.color}"><span>${a.name} <em>${a.desc}</em></span><strong>${new Intl.NumberFormat('id-ID').format(a.n)}</strong><em>${a.share}</em></button>`).join('');
    $('skala').onclick = e => { const b = e.target.closest('button'); if (b) pick('kondisi', b.dataset.v); };
  }
  const ins = v.insights.filter(Boolean);
  $('ringkas').hidden = !ins.length;
  $('ringkas').innerHTML = `<h3>Ringkasan otomatis</h3><ul>${ins.map(t => `<li>${t}</li>`).join('')}</ul><p>Dihitung langsung dari data yang sedang difilter, tanpa model AI.</p>`;
  clearCharts();
  renderCharts($('grafik'), v.charts);
  $('kaki').hidden = !v.foot; $('kaki').textContent = v.foot ?? '';
  renderTable($('tabel'), current, { ...v.table, onOpen: r => detail(r, v.table) });
  $('mutu').innerHTML = `<summary>Catatan kualitas data (${notes[current].length})</summary><ul>${notes[current].map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
}

function detail(r, t) {
  const src = data[TABS[current].source], [judul, tag] = t.heading(r);
  const fields = r.raw ? rawFields(src.headers, r.raw) : [];
  $('dlg').innerHTML = `<header><div><h2>${esc(judul)}</h2><div>${tag}</div></div><button type="button" class="btn" aria-label="Tutup detail">Tutup</button></header>
    <p>${r.baris ? `Sumber: ${esc(SOURCES[TABS[current].source].sheet)}, baris ${r.baris}. Kolom kosong tidak ditampilkan.` : 'Tower ini tidak memiliki catatan di sumber untuk periode terpilih.'}</p>
    <dl>${fields.map(([h, v]) => `<div><dt>${esc(h)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  $('dlg').querySelector('button').onclick = () => $('dlg').close();
  $('dlg').showModal();
}

$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('refresh').onclick = () => show(current, { force: true, quiet: !!data[TABS[current].source] });
const fromHash = () => (TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'ahi');
addEventListener('hashchange', () => { scrollTo(0, 0); show(fromHash()); });
setInterval(() => {
  const m = meta[TABS[current].source];
  if (!document.hidden && !$('dlg').open && m?.at && m.from !== 'snapshot' && Date.now() - m.at > AUTO_REFRESH_MINUTES * 60_000) show(current, { force: true, quiet: true });
}, 60_000);
show(fromHash());

// Sidebar terbuka saat kursor mengarah ke sana. Di layar sentuh, strip tepinya diketuk.
const side = document.querySelector('aside');
side.addEventListener('pointerenter', e => e.pointerType === 'mouse' && side.classList.add('open'));
side.addEventListener('pointerleave', e => e.pointerType === 'mouse' && side.classList.remove('open'));
document.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse') return;
  side.classList.toggle('open', !!e.target.closest('.handle') && !side.classList.contains('open'));
});
