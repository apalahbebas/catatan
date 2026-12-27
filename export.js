// export.js: membuat file Excel (.xlsx) tanpa library tambahan.
// File .xlsx sebenarnya adalah zip berisi beberapa file XML.

const enc = new TextEncoder();

// ---------- Zip sederhana (tanpa kompresi) ----------

const CRC_TABEL = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** @param {Uint8Array} bytes */
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABEL[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** @param {{nama: string, isi: string}[]} berkas */
function buatZip(berkas) {
  const bagian = [];
  const pusat = [];
  let offset = 0;

  for (const b of berkas) {
    const nama = enc.encode(b.nama);
    const isi = enc.encode(b.isi);
    const crc = crc32(isi);

    const lokal = new DataView(new ArrayBuffer(30));
    lokal.setUint32(0, 0x04034b50, true);
    lokal.setUint16(4, 20, true);
    lokal.setUint16(6, 0x0800, true); // nama file UTF-8
    lokal.setUint16(12, 33, true);    // tanggal 1 Jan 1980
    lokal.setUint32(14, crc, true);
    lokal.setUint32(18, isi.length, true);
    lokal.setUint32(22, isi.length, true);
    lokal.setUint16(26, nama.length, true);

    const hdr = new DataView(new ArrayBuffer(46));
    hdr.setUint32(0, 0x02014b50, true);
    hdr.setUint16(4, 20, true);
    hdr.setUint16(6, 20, true);
    hdr.setUint16(8, 0x0800, true);
    hdr.setUint16(14, 33, true);
    hdr.setUint32(16, crc, true);
    hdr.setUint32(20, isi.length, true);
    hdr.setUint32(24, isi.length, true);
    hdr.setUint16(28, nama.length, true);
    hdr.setUint32(42, offset, true);

    bagian.push(new Uint8Array(lokal.buffer), nama, isi);
    pusat.push(new Uint8Array(hdr.buffer), nama);
    offset += 30 + nama.length + isi.length;
  }

  const ukuranPusat = pusat.reduce((t, p) => t + p.length, 0);
  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, berkas.length, true);
  akhir.setUint16(10, berkas.length, true);
  akhir.setUint32(12, ukuranPusat, true);
  akhir.setUint32(16, offset, true);

  return new Blob([...bagian, ...pusat, new Uint8Array(akhir.buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

// ---------- Isi file Excel ----------

/** @param {string} t */
const escXml = t => t
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** @param {string} tgl format YYYY-MM-DD */
function serialTanggal(tgl) {
  const [y, m, d] = tgl.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

const STYLES = XML + `<styleSheet xmlns="${NS}">
<numFmts count="2">
<numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0"/>
<numFmt numFmtId="165" formatCode="dd/mm/yyyy"/>
</numFmts>
<fonts count="3">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0F6B5C"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** @param {Pengeluaran[]} daftar */
function buatXlsx(daftar) {
  const urut = [...daftar].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);

  /** @param {string} ref @param {string} s @param {number} gaya */
  const teks = (ref, s, gaya) =>
    `<c r="${ref}" s="${gaya}" t="inlineStr"><is><t xml:space="preserve">${escXml(s)}</t></is></c>`;
  /** @param {string} ref @param {number} n @param {number} gaya */
  const angka = (ref, n, gaya) => `<c r="${ref}" s="${gaya}"><v>${n}</v></c>`;

  const baris = [];
  baris.push('<row r="1">' +
    ['Tanggal', 'Jenis', 'Nama', 'Kelompok', 'Kategori', 'Catatan', 'Jumlah (Rp)']
      .map((h, i) => teks('ABCDEFG'[i] + '1', h, 1)).join('') +
    '</row>');

  urut.forEach((p, i) => {
    const r = i + 2;
    baris.push(`<row r="${r}">` +
      angka('A' + r, serialTanggal(p.tanggal), 3) +
      teks('B' + r, p.jenis === 'masuk' ? 'Pendapatan' : 'Pengeluaran', 0) +
      teks('C' + r, p.nama, 0) +
      teks('D' + r, p.kelompok || '', 0) +
      teks('E' + r, p.kategori, 0) +
      teks('F' + r, p.catatan || '', 0) +
      angka('G' + r, p.jumlah, 2) +
      '</row>');
  });

  const terakhir = urut.length + 1;
  const masuk = urut.filter(p => p.jenis === 'masuk').reduce((t, p) => t + p.jumlah, 0);
  const keluar = urut.filter(p => p.jenis !== 'masuk').reduce((t, p) => t + p.jumlah, 0);
  const rMasuk = terakhir + 2;
  const rKeluar = rMasuk + 1;
  const rSisa = rKeluar + 1;
  const rumus = (jenis) => `SUMIF(B2:B${terakhir},"${jenis}",G2:G${terakhir})`;

  baris.push(`<row r="${rMasuk}">` + teks('F' + rMasuk, 'Total pendapatan', 4) +
    `<c r="G${rMasuk}" s="5"><f>${rumus('Pendapatan')}</f><v>${masuk}</v></c></row>`);
  baris.push(`<row r="${rKeluar}">` + teks('F' + rKeluar, 'Total pengeluaran', 4) +
    `<c r="G${rKeluar}" s="5"><f>${rumus('Pengeluaran')}</f><v>${keluar}</v></c></row>`);
  baris.push(`<row r="${rSisa}">` + teks('F' + rSisa, 'Sisa', 4) +
    `<c r="G${rSisa}" s="5"><f>G${rMasuk}-G${rKeluar}</f><v>${masuk - keluar}</v></c></row>`);

  const sheet = XML + `<worksheet xmlns="${NS}">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>
<col min="1" max="1" width="13" customWidth="1"/>
<col min="2" max="2" width="13" customWidth="1"/>
<col min="3" max="3" width="28" customWidth="1"/>
<col min="4" max="4" width="20" customWidth="1"/>
<col min="5" max="5" width="16" customWidth="1"/>
<col min="6" max="6" width="30" customWidth="1"/>
<col min="7" max="7" width="16" customWidth="1"/>
</cols>
<sheetData>${baris.join('')}</sheetData>
</worksheet>`;

  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return buatZip([
    { nama: '[Content_Types].xml', isi: XML + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>` },
    { nama: '_rels/.rels', isi: XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/>
</Relationships>` },
    { nama: 'xl/workbook.xml', isi: XML + `<workbook xmlns="${NS}" xmlns:r="${REL}">
<sheets><sheet name="Pengeluaran" sheetId="1" r:id="rId1"/></sheets>
<calcPr fullCalcOnLoad="1"/>
</workbook>` },
    { nama: 'xl/_rels/workbook.xml.rels', isi: XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/>
</Relationships>` },
    { nama: 'xl/styles.xml', isi: STYLES },
    { nama: 'xl/worksheets/sheet1.xml', isi: sheet }
  ]);
}

/**
 * Buat file Excel dari daftar pengeluaran, lalu unduh.
 * @param {Pengeluaran[]} daftar
 * @param {string} namaFile
 */
function unduhExcel(daftar, namaFile) {
  const url = URL.createObjectURL(buatXlsx(daftar));
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
