/* 動画カッター：オフラインでも起動できるようにするサービスワーカー
   アプリ本体はキャッシュからすぐ表示し、裏で最新版を取りにいく（次に開いたときに反映）。
   変換エンジン（MP4/MOV以外の形式で使う）と、PDFの表紙を読む部品（tesseract*.js・jpn*.traineddata.gz）は、一度読み込んだらキャッシュから使う。 */
const APP = 'douga-cutter-app-v2';
const ENGINE = 'douga-cutter-engine-v1';
const OCR = 'douga-cutter-ocr-v1';   // 表紙の読み取り（tesseract*.js・jpn*.traineddata.gz）：大きくて変わらないので、一度読んだらキャッシュから
const OCR_RE = new RegExp('/(tesseract[^/]*[.]js|jpn(_vert)?[.]traineddata[.]gz)$');
const FILES = ['./', 'index.html', 'mp4cut.js', 'worker.js', 'pdfview.js', 'pdf.min.js', 'pdf.worker.min.js', 'jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== APP && k !== ENGINE && k !== OCR).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && OCR_RE.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(OCR);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) { try { await cache.put(req, res.clone()); } catch (err) {} }
      return res;
    })());
  } else if (url.origin === self.location.origin) {
    const net = fetch(req).then(async (res) => {
      if (res && res.ok) {
        const copy = res.clone();
        const cache = await caches.open(APP);
        await cache.put(req, copy);
      }
      return res;
    }).catch(() => null);
    e.waitUntil(net.then(() => undefined));
    e.respondWith((async () => {
      const cache = await caches.open(APP);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await net;
      if (res) return res;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    })());
  } else if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith((async () => {
      const cache = await caches.open(ENGINE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })());
  }
});
