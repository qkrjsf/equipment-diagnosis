const CACHE_NAME = 'sulbi-jindan-v104';
const ASSETS = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './updates/v104-menu-pc.png',
  './updates/v104-menu-mo.png',
  './updates/v104-pc-pc.png',
  './updates/v104-pc-mo.png',
  './updates/v104-sched-pc.png',
  './updates/v104-sched-mo.png',
  './updates/v104-rate-pc.png',
  './updates/v104-rate-mo.png',
  './updates/v104-dlg-pc.png',
  './updates/v104-dlg-mo.png',
  './updates/v104-more-pc.png',
  './updates/v104-more-mo.png',
  './updates/v104-click-pc.png',
  './updates/v104-click-mo.png',
  './updates/v104-set-pc.png',
  './updates/v104-set-mo.png',
  './updates/v97-home-pc.png',
  './updates/v97-home-mo.png',
  './updates/v97-sent-pc.png',
  './updates/v97-sent-mo.png',
  './updates/v97-issue-pc.png',
  './updates/v97-issue-mo.png',
  './updates/v97-mtbf-pc.png',
  './updates/v97-mtbf-mo.png',
  './updates/v96-calbar-pc.png',
  './updates/v96-calbar-mo.png',
  './updates/v96-chip-pc.png',
  './updates/v96-chip-mo.png',
  './updates/v96-histpop-pc.png',
  './updates/v96-histpop-mo.png',
  './updates/v95-histedit-pc.png',
  './updates/v95-histedit-mo.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // addAll 대신 개별 요청으로 처리 - 하나가 실패해도 설치 전체가 실패하지 않도록 함
      // {cache:'reload'}로 브라우저 HTTP 캐시를 건너뛰고 항상 최신을 받아옴
      return Promise.allSettled(
        ASSETS.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res && res.ok) return cache.put(url, res);
          })
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k.indexOf('emq-libs') !== 0).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage(CACHE_NAME);
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // 우리 사이트가 아닌 외부 도메인 요청(구글시트 API, 구글드라이브 이미지 등)은
  // 캐싱/가로채기 전혀 하지 않고 그대로 네트워크로 흘려보냄 - 항상 최신 데이터 보장
  if (new URL(req.url).origin !== self.location.origin) {
    return;
  }

  // 버전 확인용 service-worker.js 는 캐시에서 돌려주면 안 됨 (항상 네트워크)
  if (new URL(req.url).pathname.endsWith('/service-worker.js')) {
    return;
  }

  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');

  if (isHTML) {
    // 핵심 화면(index.html)은 네트워크를 항상 먼저 시도 - 최신 내용 우선
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // 그 외 정적 자원(아이콘 등)은 캐시 우선 - 오프라인/속도에 유리
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((response) => {
        if (req.method === 'GET' && response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
