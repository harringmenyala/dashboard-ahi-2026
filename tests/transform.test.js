// Uji logika dengan data buatan kecil. Data ini hanya dipakai di sini, tidak pernah tampil di dashboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES } from '../js/config.js';
import { parseCSV, toCSV } from '../js/csv.js';
import { num, isoDate, transformAhi, transformIl2, transformRow, masterIndex } from '../js/data-transform.js';

const sheet = (key, rows, above = []) => {
  const cols = Object.entries(SOURCES[key].columns);
  return toCSV([...above, cols.map(([, h]) => (Array.isArray(h) ? h[0] : h)), ...rows.map(r => cols.map(([k]) => r[k] ?? ''))]);
};
const tower = (n, x = {}) => ({ upt: 'UPT A', ultg: 'ULTG B', bay: `TOWER SUTT 150kV X-Y #000${n}`, teg: '150', ahi: '2', kualitas: '60.00%', ...x });
const master = masterIndex(transformAhi(sheet('ahi', [tower(1), tower(2)])));

test('CSV: kutip, koma, baris baru, dan baris kosong', () => {
  assert.deepEqual(parseCSV('a,"b ""x"", y\nz",\r\n,,\n1,2,3'), [['a', 'b "x", y\nz', ''], ['', '', ''], ['1', '2', '3']]);
  assert.match(toCSV([['=1+1', '-', -5]]), /'=1\+1,-,-5/);
});
test('kosong, strip, dan teks bukan nol', () => {
  assert.deepEqual(['0', '', '-', 'KOSONG', '#N/A', '0,5'].map(num), [0, null, null, null, null, 0.5]);
  assert.equal(isoDate('2026-12-30 9:30:44'), '2026-12-30 09:30:44');
  assert.equal(isoDate('1899-12-30'), '');
});
test('AHI: tanpa identitas dan duplikat tidak dihitung, skor kosong tetap kosong', () => {
  const r = transformAhi(sheet('ahi', [tower(1), tower(1), tower(2, { ahi: '' }), { skorTahanan: 'KOSONG' }], [['judul']]));
  assert.equal(r.records.length, 2);
  assert.equal(r.records[1].ahi, null);
  assert.deepEqual([r.info.dobel, r.info.tanpaId], [[4], [6]]);
});
test('IL2: tanpa hasil leg selalu Belum diuji, walau sheet menulis BAIK', () => {
  const l = { lokasi: 'TOWER SUTT 150kV X-Y #0001', upt: 'UPT A', ultg: 'Ultg B', tanggal: '2026-01-01', kondisi: 'BAIK' };
  const r = transformIl2(sheet('il2', [l, { ...l, legA: '0', rLeg: '0' }]), master).records;
  assert.deepEqual(r.map(x => [x.kondisi, x.r]), [['Belum diuji', null], ['Baik', 0]]);
});
test('ROW: status dan tindak lanjut', () => {
  const b = { span: 'SPAN SUTT 150kV X-Y #0001', upt: 'UPT A', ultg: 'ULTG B', penghantar: 'TRS 150kV X-Y', status: 'BAHAYA_I' };
  const r = transformRow(sheet('row', [{ ...b, tindakLanjut: '-' }, { ...b, tindakLanjut: 'PANGKAS (1) : x' }, { ...b, tindakLanjut: '-' }]), master);
  assert.deepEqual(r.records.map(x => x.tl), ['Belum', 'Sudah']);
  assert.equal(r.info.dobel, 1);
});
test('kolom wajib hilang menghasilkan error yang menyebut nama kolom', () => {
  assert.throws(() => transformAhi('UPT,ULTG\na,b'), /Skor AHI/);
});
