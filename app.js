const KEY = 'pengeluaran';
/** @typedef {{id: number, nama: string, jumlah: number, kategori: string, tanggal: string}} Pengeluaran */

/** @param {string} id */
const $ = id => document.getElementById(id);

// Ambil data tersimpan; kalau belum ada, mulai dari daftar kosong
/** @type {Pengeluaran[]} */
let data = JSON.parse(localStorage.getItem(KEY)) || [];

/** @param {number} n */
const rupiah = n => 'Rp' + n.toLocaleString('id-ID');
// Format 'sv-SE' menghasilkan YYYY-MM-DD sesuai zona waktu HP
const hariIni = () => new Date().toLocaleDateString('sv-SE');

function simpan() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

/** @param {(d: Pengeluaran) => boolean} filter */
function hitung(filter) {
  return data.filter(filter).reduce((total, d) => total + d.jumlah, 0);
}

function tampilkan() {
  // Total
  const hari = hariIni();
  const bulan = hari.slice(0, 7); // YYYY-MM
  $('totalHari').textContent = rupiah(hitung(d => d.tanggal === hari));
  $('totalBulan').textContent = rupiah(hitung(d => d.tanggal.startsWith(bulan)));

  // Daftar, yang terbaru di atas
  const daftar = $('daftar');
  daftar.textContent = '';

  if (data.length === 0) {
    const kosong = document.createElement('li');
    kosong.className = 'kosong';
    kosong.textContent = 'Belum ada pengeluaran. Tambahkan yang pertama di atas.';
    daftar.append(kosong);
    return;
  }

  [...data]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id)
    .forEach(item => {
      const li = document.createElement('li');

      const info = document.createElement('div');
      const nama = document.createElement('span');
      nama.textContent = item.nama;
      const ket = document.createElement('small');
      ket.textContent = item.kategori + ' • ' + item.tanggal;
      info.append(nama, ket);

      const kanan = document.createElement('div');
      kanan.className = 'kanan';
      const jumlah = document.createElement('strong');
      jumlah.textContent = rupiah(item.jumlah);
      const tombol = document.createElement('button');
      tombol.className = 'hapus';
      tombol.textContent = 'Hapus';
      tombol.addEventListener('click', () => hapus(item.id));
      kanan.append(jumlah, tombol);

      li.append(info, kanan);
      daftar.append(li);
    });
}

/** @param {number} id */
function hapus(id) {
  data = data.filter(d => d.id !== id);
  simpan();
  tampilkan();
}

$('form').addEventListener('submit', e => {
  e.preventDefault();
  data.push({
    id: Date.now(),
    nama: $('nama').value.trim(),
    jumlah: Number($('jumlah').value),
    kategori: $('kategori').value,
    tanggal: $('tanggal').value
  });
  simpan();
  $('form').reset();
  $('tanggal').value = hariIni();
  tampilkan();
});

// Unduh semua data sebagai file Excel
$('unduh').addEventListener('click', () => {
  if (data.length === 0) {
    alert('Belum ada data untuk diunduh.');
    return;
  }
  unduhExcel(data, 'pengeluaran-' + hariIni() + '.xlsx');
});

// Mulai
$('tanggal').value = hariIni();
tampilkan();

// Daftarkan service worker agar bisa dipasang dan jalan offline
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(err => console.log('Service worker gagal:', err));
}
