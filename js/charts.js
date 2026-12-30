// Pembungkus Chart.js. Tiap grafik punya tampilan tabel, sehingga angkanya bisa dibaca tanpa mengandalkan warna.
import { esc, fmt, pct } from './aggregation.js';

const Chart = window.Chart;
Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
Chart.defaults.font.size = 12;
Chart.defaults.color = '#4a6078';
Chart.defaults.animation = false;
const live = [];
export function clearCharts() { live.splice(0).forEach(c => c.destroy()); }

const labelPlugin = {
  id: 'angka',
  afterDatasetsDraw(c, _a, o) {
    if (!o.show) return;
    const horiz = c.options.indexAxis === 'y', { ctx } = c, stacked = o.stacked;
    ctx.save(); ctx.fillStyle = '#1b3550'; ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = horiz ? 'left' : 'center'; ctx.textBaseline = horiz ? 'middle' : 'bottom';
    const sets = c.data.datasets.map((d, i) => ({ d, m: c.getDatasetMeta(i) })).filter(x => !x.m.hidden);
    if (stacked) c.data.labels.forEach((_, i) => {
      let sum = 0, far = null;
      for (const { d, m } of sets) { const v = d.data[i] || 0; sum += v; const p = m.data[i]; if (v && p && (!far || (horiz ? p.x > far.x : p.y < far.y))) far = p; }
      if (far) horiz ? ctx.fillText(o.f(sum), far.x + 6, far.y) : ctx.fillText(o.f(sum), far.x, far.y - 4);
    });
    else for (const { d, m } of sets) m.data.forEach((p, i) => { const v = d.data[i]; if (v != null) horiz ? ctx.fillText(o.f(v), p.x + 6, p.y) : ctx.fillText(o.f(v), p.x, p.y - 4); });
    ctx.restore();
  },
};
Chart.register(labelPlugin);

// Persentase di dalam irisan pie. Irisan kecil cukup dibaca di legenda.
const pieLabels = {
  id: 'persen',
  afterDatasetsDraw(c) {
    const { ctx } = c, d = c.data.datasets[0].data, sum = d.reduce((a, v) => a + v, 0);
    ctx.save(); ctx.font = '650 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    c.getDatasetMeta(0).data.forEach((p, i) => {
      if (d[i] / sum < 0.08) return;
      const { x, y } = p.tooltipPosition(true), [r, g, b] = c.data.datasets[0].backgroundColor[i].match(/\w\w/g).map(h => parseInt(h, 16));
      ctx.fillStyle = 0.3 * r + 0.59 * g + 0.11 * b > 140 ? '#14304c' : '#fff';
      ctx.fillText(pct(d[i], sum), x, y);
    });
    ctx.restore();
  },
};

// spec: { title, sub, type: 'bar'|'hbar'|'line'|'share'|'pie', data: {labels, datasets}, stacked, span, onPick, unit }
export function renderCharts(el, specs) {
  el.innerHTML = specs.map((s, i) => {
    const { labels, datasets } = s.data, empty = !labels.length || datasets.every(d => d.data.every(v => !v));
    const h = s.type === 'hbar' || s.type === 'share' ? Math.max(150, labels.length * (labels.length > 12 ? 25 : 32) + 40) : 250;
    const total = i2 => datasets.reduce((a, d) => a + (d.data[i2] || 0), 0);
    return `<section class="card chart span${s.span ?? 1}">
      <header><div><h3>${esc(s.title)}</h3>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div>${empty ? '' : `<button type="button" class="link" data-t="${i}" aria-expanded="false">Tabel</button>`}</header>
      ${empty ? '<div class="empty">Tidak ada data untuk filter ini.</div>' : `
      ${datasets.length > 1 ? `<div class="legend">${datasets.map(d => `<span><i style="background:${d.color}"></i>${esc(d.label)}</span>`).join('')}</div>` : ''}
      ${s.type === 'pie' ? `<div class="legend">${labels.map((l, j) => `<span><i style="background:${datasets[0].colors[j]}"></i>${esc(l)}: <b>${fmt(datasets[0].data[j])}</b> (${pct(datasets[0].data[j], datasets[0].data.reduce((a, v) => a + v, 0))})</span>`).join('')}</div>` : ''}
      <div class="plot" style="min-height:${h}px"><canvas data-c="${i}" role="img" aria-label="${esc(s.title)}. Buka tampilan Tabel untuk angkanya."></canvas></div>
      <div class="mini" hidden><table><thead><tr><th></th>${datasets.map(d => `<th>${esc(d.label)}</th>`).join('')}${datasets.length > 1 ? '<th>Total</th>' : ''}</tr></thead>
      <tbody>${labels.map((l, j) => `<tr><th>${esc(l)}</th>${datasets.map(d => `<td>${fmt(d.data[j])}</td>`).join('')}${datasets.length > 1 ? `<td>${fmt(total(j))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`}
    </section>`;
  }).join('');
  el.onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const card = b.closest('.card'), m = card.querySelector('.mini'), open = m.hidden;
    m.hidden = !open; card.querySelector('.plot').hidden = open;
    b.textContent = open ? 'Grafik' : 'Tabel'; b.setAttribute('aria-expanded', open);
  };
  el.querySelectorAll('canvas').forEach(cv => draw(cv, specs[cv.dataset.c]));
}

function drawPie(cv, s) {
  const d = s.data.datasets[0], sum = d.data.reduce((a, v) => a + v, 0);
  live.push(new Chart(cv, {
    type: 'pie', plugins: [pieLabels],
    data: { labels: s.data.labels, datasets: [{ data: d.data, backgroundColor: d.colors, borderColor: '#fff', borderWidth: d.data.filter(Boolean).length > 1 ? 2 : 0 }] },
    options: { maintainAspectRatio: false, radius: c => Math.min(135, c.chart.width / 2 - 6, c.chart.height / 2 - 6), plugins: { legend: { display: false }, angka: { show: false },
      tooltip: { backgroundColor: '#0c2a47', padding: 10, callbacks: { label: c => ` ${fmt(c.raw)} tower (${pct(c.raw, sum)})` } } } },
  }));
}

function draw(cv, s) {
  if (s.type === 'pie') return drawPie(cv, s);
  const horiz = s.type === 'hbar' || s.type === 'share', line = s.type === 'line', share = s.type === 'share';
  const sum = s.data.labels.map((_, i) => s.data.datasets.reduce((a, d) => a + (d.data[i] || 0), 0));
  const stacked = share || !!s.stacked;
  const val = { beginAtZero: true, max: share ? 1 : undefined, stacked, grace: share ? 0 : horiz ? '14%' : '10%', border: { display: false }, grid: { color: '#e8eef4' }, ticks: { precision: 0, maxTicksLimit: 6, callback: v => (share ? pct(v, 1) : fmt(v)) } };
  const cat = { stacked, grid: { display: false }, border: { color: '#cfdae5' }, ticks: { autoSkip: line, maxRotation: line ? 0 : 40, callback(v) { const t = String(this.getLabelForValue(v)).replace(/^(UPT|ULTG|TRS) /, ''), n = horiz ? Math.max(12, Math.floor(this.chart.width * 0.42 / 7.4)) : 18; return t.length > n ? t.slice(0, n - 1) + '…' : t; } } };
  live.push(new Chart(cv, {
    type: line ? 'line' : 'bar',
    data: {
      labels: s.data.labels,
      datasets: s.data.datasets.map(d => ({
        label: d.label, data: share ? d.data.map((v, i) => (sum[i] ? v / sum[i] : 0)) : d.data, raw: d.data,
        backgroundColor: d.colors ?? (line ? d.color + '1f' : d.color), borderColor: line ? d.color : '#fff',
        borderWidth: line ? 2 : stacked ? { right: horiz ? 1 : 0, top: horiz ? 0 : 1 } : 0, borderRadius: stacked ? 2 : 4, maxBarThickness: 26,
        fill: line, pointRadius: s.data.labels.length > 40 ? 0 : 3, pointHitRadius: 12, tension: 0,
      })),
    },
    options: {
      indexAxis: horiz ? 'y' : 'x', maintainAspectRatio: false, interaction: { mode: line || stacked ? 'index' : 'nearest', axis: horiz ? 'y' : 'x', intersect: false },
      scales: horiz ? { x: val, y: cat } : { x: cat, y: val },
      onClick: s.onPick ? (_e, p) => p.length && s.onPick(s.data.labels[p[0].index]) : undefined,
      onHover: s.onPick ? (e, p) => { e.native.target.style.cursor = p.length ? 'pointer' : 'default'; } : undefined,
      plugins: {
        legend: { display: false }, angka: { show: !line && !share, stacked, f: fmt },
        tooltip: { backgroundColor: '#0c2a47', padding: 10, callbacks: {
          label: c => { const v = c.dataset.raw[c.dataIndex]; return ` ${c.dataset.label}: ${fmt(v)}${s.unit ?? ''}${stacked && sum[c.dataIndex] ? ` (${pct(v, sum[c.dataIndex])})` : ''}`; },
          footer: () => (s.onPick ? 'Klik untuk memfilter' : ''),
        } },
      },
    },
  }));
}
