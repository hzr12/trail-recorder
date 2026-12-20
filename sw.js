/* 途刻 TraceCraft - Service Worker
 * 缓存应用壳（HTML/CSS/JS/字体/图标），离线可打开、二次加载秒开。
 * 不缓存：腾讯地图瓦片（rt*.gtimg.com）、天气 API —— 需联网的数据保持实时。
 * 策略：precache 静态壳（install 时写入，单项失败不中断），运行时网络优先、失败回退缓存（stale-while-revalidate）。
 */
const CACHE = 'trailcraft-v1';
// 只 precache 确定存在且无重定向的入口；assets（app.js/css/字体，文件名带 Vite hash）用网络优先+缓存兜底。
// 注意：不要加 './'（目录请求 302 重定向到 index.html，caches.addAll 会因重定向而整体失败）。
const PRECACHE = [
  './index.html',
  './manifest.webmanifest',
  './favicon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) =>
      // 逐个缓存：任一失败只跳过该条，不影响整体安装
      Promise.allSettled(PRECACHE.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 只处理同源 GET（应用壳）；跨域（腾讯地图/天气/CDN）不拦截
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // 网络优先，失败回退缓存（离线打开）
  e.respondWith(
    fetch(e.request).then((res) => {
      // 只缓存成功响应（200/opaque 均可，但跳过非 GET 结果）
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html')))
  );
});
