// LingoUp — basit çevrimdışı önbellek (cache-first) service worker
const CACHE_NAME = 'lingoup-v7';
const ASSETS = [
  './styles.css', './app.js', './app_events.js', './auth.js', './firebase-config.js',
  './course_a1.js', './course_a2.js', './course_b1.js', './course_b2.js', './course_c1.js',
  './manifest.json',
  './icons/logo-mark.png', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-192.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e)=>{
  e.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(ASSETS)).catch(()=>{}));
  self.skipWaiting();
});

self.addEventListener('activate', (e)=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e)=>{
  if(e.request.method !== 'GET') return;

  // Sayfa navigasyonlarına (uygulamayı açma/index.html isteğine) HİÇ dokunma.
  // respondWith() çağırmazsak tarayıcı isteği kendi başına, normal şekilde
  // yönetir — Vercel'in olası bir yönlendirmesi de sorunsuz çalışır.
  // Bir önceki sürümde bu isteği fetch() ile sarmalayıp geri veriyorduk;
  // yönlendirme olduğunda dönen cevap "redirected" işaretli oluyordu ve
  // Safari bunu navigasyon için servis işçisinden kabul etmiyordu.
  if(e.request.mode === 'navigate'){
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached=>{
      const fetchPromise = fetch(e.request).then(networkResp=>{
        if(networkResp && networkResp.status===200 && !networkResp.redirected){
          const clone = networkResp.clone();
          caches.open(CACHE_NAME).then(cache=>cache.put(e.request, clone));
        }
        return networkResp;
      }).catch(()=>cached);
      return cached || fetchPromise;
    })
  );
});
