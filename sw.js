// 앱 파일을 폰에 저장해 두고, 열 때는 저장본을 먼저 쓴다. 인터넷이 되면 뒤에서 새 버전을 받아 다음에 열 때 적용한다.
const CACHE = 'piano-chords-v16';
const OCR = 'piano-ocr-v1';   // 제목 읽기 엔진(ocr/). 크고 잘 바뀌지 않아 따로 두고, 바꾸면 이 번호를 올릴 것
const FILES = ['./', 'reader.js', 'sync.js', 'link.js', 'manifest.webmanifest', 'fonts/figtree.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('piano-chords-') || k.startsWith('piano-ocr-')) && k !== CACHE && k !== OCR).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.url.startsWith(self.registration.scope + 'ocr/')) {
    e.respondWith(caches.open(OCR).then(async c => {
      const saved = await c.match(e.request.url);
      if (saved) return saved;
      const r = await fetch(e.request);
      if (r.ok) await c.put(e.request.url, r.clone());
      return r;
    }));
    return;
  }
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(async c => {
    const saved = await c.match(key);
    const fresh = fetch(e.request, {cache: 'no-cache'}).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return saved;
  }));
});
