// Parser CSV: mendukung kutip ganda dan baris baru di dalam sel. Baris kosong dipertahankan
// supaya nomor baris tetap sama dengan nomor baris di Google Sheets.
export function parseCSV(text) {
  const rows = [];
  let row = [], i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = text.length;
  while (i < n) {
    if (text[i] === '"') {
      let cell = '', start = ++i;
      for (;;) {
        const q = text.indexOf('"', i);
        if (q < 0) { cell += text.slice(start); i = n; break; }
        if (text[q + 1] === '"') { cell += text.slice(start, q + 1); i = start = q + 2; continue; }
        cell += text.slice(start, q); i = q + 1; break;
      }
      row.push(cell);
    } else {
      let j = i;
      while (j < n) { const c = text.charCodeAt(j); if (c === 44 || c === 10 || c === 13) break; j++; }
      row.push(text.slice(i, j)); i = j;
    }
    if (text[i] === ',') { i++; if (i === n) row.push(''); else if (text[i] === '\n' || text[i] === '\r') row.push(''); else continue; }
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    rows.push(row); row = [];
  }
  return rows;
}

// Awalan ' mencegah isi sel dijalankan sebagai rumus saat CSV dibuka di Excel.
const cell = v => {
  let s = v == null ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && s.length > 1 && !/^-?[\d.]+$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCSV = rows => '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
