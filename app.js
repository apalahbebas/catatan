const KEY = 'pengeluaran';
/** @typedef {{id: number, nama: string, jumlah: number, kategori: string, tanggal: string, kelompok: string, catatan: string, jenis: string}} Pengeluaran */

/** @param {string} id */
const $ = id => document.getElementById(id);

// Ambil data tersimpan; kalau belum ada, mulai dari daftar kosong
/** @type {Pengeluaran[]} */
let data = JSON.parse(localStorage.getItem(KEY)) || [];

// Kelompok pengeluaran. 'batas' = jangan sampai lewat, 'target' = capai angka ini tiap bulan
const KELOMPOK = [
  { id: 'pokok', nama: 'Pengeluaran pokok', jenis: 'batas' },
  { id: 'cicilan', nama: 'Cicilan', jenis: 'target', lunas: 'Cicilan bulan ini sudah terbayar' },
  { id: 'darurat', nama: 'Dana darurat', jenis: 'target' },
  { id: 'tabungan', nama: 'Tabungan', jenis: 'target' },
  { id: 'lainnya', nama: 'Lainnya', jenis: 'batas' }
];

/** @type {Object<string, number>} */
let batas = JSON.parse(localStorage.getItem('batas')) || {};

// Data lama belum punya kelompok dan catatan
data.forEach(d => {
  d.jenis = d.jenis || 'keluar';
  d.kelompok = d.kelompok || (d.jenis === 'masuk' ? '' : 'pokok');
  d.catatan = d.catatan || '';
});

/** @param {string} id */
const namaKelompok = id => (KELOMPOK.find(k => k.id === id) || KELOMPOK[0]).nama;

/** @param {number} n */
const rupiah = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID');

// Ambil angka murni dari teks berformat, mis. "1.500.000" jadi 1500000
/** @param {string} teks */
const angkaSaja = teks => Number(teks.replace(/\D/g, '')) || 0;

// Beri titik pemisah ribuan otomatis saat mengetik
/** @param {HTMLElement} kolom */
function pasangTitik(kolom) {
  kolom.addEventListener('input', () => {
    const digit = kolom.value.replace(/\D/g, '').slice(0, 12);
    kolom.value = digit ? Number(digit).toLocaleString('id-ID') : '';
  });
}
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
  $('periode').textContent = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const pengeluaran = hitung(d => d.jenis !== 'masuk' && d.tanggal.startsWith(bulan));
  const pendapatan = hitung(d => d.jenis === 'masuk' && d.tanggal.startsWith(bulan));
  $('totalHari').textContent = rupiah(hitung(d => d.jenis !== 'masuk' && d.tanggal === hari));
  $('totalBulan').textContent = rupiah(pengeluaran);
  $('totalMasuk').textContent = rupiah(pendapatan);
  $('totalSaldo').textContent = rupiah(pendapatan - pengeluaran);
  $('totalSaldo').parentElement.classList.toggle('minus', pendapatan < pengeluaran);
  tampilkanBatas(bulan);

  // Daftar, yang terbaru di atas
  const daftar = $('daftar');
  daftar.textContent = '';

  if (data.length === 0) {
    const kosong = document.createElement('li');
    kosong.className = 'kosong';
    kosong.textContent = 'Belum ada catatan. Tambahkan yang pertama di atas.';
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
      const grup = item.jenis === 'masuk' ? 'Pendapatan' : namaKelompok(item.kelompok);
      ket.textContent = [grup, item.kategori !== grup ? item.kategori : '', item.tanggal].filter(Boolean).join(' • ');
      info.append(nama, ket);
      if (item.catatan) {
        const cat = document.createElement('small');
        cat.className = 'catatan';
        cat.textContent = item.catatan;
        info.append(cat);
      }

      const kanan = document.createElement('div');
      kanan.className = 'kanan';
      const jumlah = document.createElement('strong');
      jumlah.textContent = (item.jenis === 'masuk' ? '+' : '') + rupiah(item.jumlah);
      if (item.jenis === 'masuk') jumlah.className = 'plus';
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
  const jumlah = angkaSaja($('jumlah').value);
  const jenis = jenisDipilih();
  if (jumlah < 1) {
    alert('Jumlah harus lebih dari 0.');
    return;
  }
  data.push({
    id: Date.now(),
    nama: $('nama').value.trim(),
    jumlah,
    kategori: jenis === 'masuk' ? $('kategori').value : namaKelompok($('kategori').value),
    jenis,
    kelompok: jenis === 'masuk' ? '' : $('kategori').value,
    catatan: jenis === 'masuk' ? '' : $('catatan').value.trim(),
    tanggal: $('tanggal').value
  });
  simpan();
  $('form').reset();
  aturForm();
  $('tanggal').value = hariIni();
  tampilkan();
});

/** @param {string} bulan format YYYY-MM */
function tampilkanBatas(bulan) {
  const wadah = $('ringkasan');
  wadah.textContent = '';

  KELOMPOK.forEach(k => {
    const terpakai = hitung(d => d.kelompok === k.id && d.tanggal.startsWith(bulan));
    const nilai = batas[k.id] || 0;
    const target = k.jenis === 'target';

    const kotak = document.createElement('div');
    kotak.className = 'kelompok';

    const atas = document.createElement('div');
    atas.className = 'kelompok-atas';
    const judul = document.createElement('span');
    judul.textContent = k.nama;
    const jumlah = document.createElement('strong');
    jumlah.textContent = rupiah(terpakai) + (nilai ? ' / ' + rupiah(nilai) : '');
    atas.append(judul, jumlah);
    kotak.append(atas);

    const status = document.createElement('small');
    if (nilai) {
      const tercapai = terpakai >= nilai;
      const lewat = terpakai > nilai;

      const bar = document.createElement('div');
      bar.className = 'bar';
      const isi = document.createElement('div');
      isi.className = 'isi';
      if (target && tercapai) isi.classList.add('baik');
      if (!target && lewat) isi.classList.add('buruk');
      isi.style.width = Math.min(100, Math.round(terpakai / nilai * 100)) + '%';
      bar.append(isi);
      kotak.append(bar);

      if (target) {
        status.textContent = tercapai ? (k.lunas || 'Target bulan ini tercapai') : 'Kurang ' + rupiah(nilai - terpakai) + ' lagi';
      } else {
        status.textContent = lewat ? 'Melebihi batas ' + rupiah(terpakai - nilai) : 'Sisa ' + rupiah(nilai - terpakai);
      }
    } else {
      status.textContent = (target ? 'Target' : 'Batas') + ' bulanan belum diatur';
    }
    kotak.append(status);
    wadah.append(kotak);
  });
}

// Isi form batas dengan nilai tersimpan, dan simpan saat disubmit
KELOMPOK.forEach(k => {
  const kolom = $('batas-' + k.id);
  kolom.value = batas[k.id] ? batas[k.id].toLocaleString('id-ID') : '';
  pasangTitik(kolom);
});
pasangTitik($('jumlah'));

$('formBatas').addEventListener('submit', e => {
  e.preventDefault();
  KELOMPOK.forEach(k => { batas[k.id] = angkaSaja($('batas-' + k.id).value); });
  localStorage.setItem('batas', JSON.stringify(batas));
  $('atur').open = false;
  tampilkan();
});

// Pilihan kategori pendapatan. Untuk pengeluaran, pilihannya adalah kelompok anggaran
const KATEGORI_MASUK = ['Gaji', 'Bonus', 'Usaha', 'Lainnya'];

const jenisDipilih = () => document.querySelector('input[name="jenis"]:checked').value;

// Sesuaikan isi form dengan jenis yang dipilih (pengeluaran atau pendapatan)
function aturForm() {
  const masuk = jenisDipilih() === 'masuk';
  $('labelCatatan').hidden = masuk;
  if (masuk) $('catatan').value = '';
  $('labelNama').textContent = masuk ? 'Sumber pendapatan' : 'Nama pengeluaran';
  $('nama').placeholder = masuk ? 'Contoh: gaji bulan ini' : 'Contoh: makan siang';
  $('tombolSimpan').textContent = masuk ? 'Simpan pendapatan' : 'Simpan pengeluaran';

  const pilihan = $('kategori');
  pilihan.textContent = '';
  if (masuk) KATEGORI_MASUK.forEach(k => pilihan.append(new Option(k, k)));
  else KELOMPOK.forEach(k => pilihan.append(new Option(k.nama, k.id)));
}

document.querySelectorAll('input[name="jenis"]').forEach(r => r.addEventListener('change', aturForm));

// Unduh semua data sebagai file Excel
$('unduh').addEventListener('click', () => {
  if (data.length === 0) {
    alert('Belum ada data untuk diunduh.');
    return;
  }
  unduhExcel(data.map(d => {
    const kel = d.kelompok ? namaKelompok(d.kelompok) : '';
    return { ...d, kelompok: kel, kategori: d.kategori === kel ? '' : d.kategori };
  }), 'pengeluaran-' + hariIni() + '.xlsx');
});

// Mulai
aturForm();
$('tanggal').value = hariIni();
tampilkan();

// Daftarkan service worker agar bisa dipasang dan jalan offline
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(err => console.log('Service worker gagal:', err));
}
