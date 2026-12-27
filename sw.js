const CACHE = 'pengeluaran-v4';
const ASET = ['./', 'index.html', 'style.css', 'app.js', 'export.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

// Saat pertama dipasang: simpan semua file utama
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASET)));
  self.skipWaiting();
});

// Hapus cache versi lama
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Coba internet dulu supaya perubahan kode langsung terlihat;
// kalau offline, pakai salinan yang tersimpan
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        const salinan = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, salinan));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
