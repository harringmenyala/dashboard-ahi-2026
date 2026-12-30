// Mengambil CSV mentah dari Google Sheets, dengan cache IndexedDB, retry, dan cadangan data lama.
import { SHEET_ID, SOURCES, CACHE_MINUTES, FETCH_TIMEOUT_MS, FETCH_RETRIES } from './config.js';

// export?format=csv dipilih, bukan GViz: GViz menebak satu tipe per kolom dan mengosongkan
// sel yang tipenya berbeda (mis. "KOSONG" di kolom angka) tanpa peringatan.
export const sourceUrl = key =>
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SOURCES[key].gid}`;

function db() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('ahi-transmisi', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('csv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function cache(mode, key, value) {
  try {
    const d = await db();
    return await new Promise(ok => {
      const s = d.transaction('csv', mode).objectStore('csv');
      const r = mode === 'readonly' ? s.get(key) : s.put(value, key);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    });
  } catch { return null; } // Mode privat: dashboard tetap jalan tanpa cache.
}

async function fetchOnce(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw Object.assign(new Error(`Google Sheets menjawab HTTP ${r.status}`), { status: r.status });
    const text = await r.text();
    if (/^\s*<(!doctype|html)/i.test(text)) throw Object.assign(new Error('Sheet meminta login, artinya akses "siapa saja yang memiliki link" sudah dimatikan'), { status: 403 });
    return text;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Waktu tunggu habis');
    if (e instanceof TypeError) throw new Error('Tidak dapat terhubung ke Google Sheets (koneksi putus, diblokir jaringan, atau sheet tidak lagi dibagikan lewat link)');
    throw e;
  } finally { clearTimeout(t); }
}

const running = new Map();
// Mengembalikan { text, at, from: 'network' | 'cache' | 'stale', error? }
export function loadCSV(key, force = false) {
  if (!SOURCES[key].gid) return Promise.reject(new Error('Spreadsheet publik sedang disiapkan, jadi data belum tersedia'));
  if (running.has(key)) return running.get(key);
  const p = (async () => {
    const id = `${SHEET_ID}:${SOURCES[key].gid}`;
    const hit = await cache('readonly', id);
    if (!force && hit && Date.now() - hit.at < CACHE_MINUTES * 60_000) return { ...hit, from: 'cache' };
    let err;
    for (let i = 0; i <= FETCH_RETRIES; i++) {
      if (i) await new Promise(r => setTimeout(r, 1000 * 2 ** (i - 1)));
      try {
        const rec = { text: await fetchOnce(sourceUrl(key)), at: Date.now() };
        cache('readwrite', id, rec);
        return { ...rec, from: 'network' };
      } catch (e) { err = e; if (e.status >= 400 && e.status < 500 && e.status !== 429) break; }
    }
    if (hit) return { ...hit, from: 'stale', error: err.message };
    throw err;
  })().finally(() => running.delete(key));
  running.set(key, p);
  return p;
}
