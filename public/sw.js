/**
 * Service Worker — cho phép học offline.
 *
 * Khi `npm run build`, plugin "sw-precache" trong vite.config.js thay 2 dòng BUILD_VERSION / PRECACHE_URLS
 * bằng mã phiên bản và danh sách file của bản build. Nội dung đổi → trình duyệt thấy sw.js mới →
 * app hiện thông báo "Đã có phiên bản mới". Không cần sửa tay file này khi thêm bài học.
 *
 * Chiến lược:
 *   - Trang (index.html): mạng trước, rớt mạng/chậm > 4 giây thì dùng bản đã cache.
 *   - File trong bản build (JS/CSS có hash, icon...): cache trước.
 *   - Font Google: dùng cache, cập nhật nền.
 */
const BUILD_VERSION = 'dev'
const PRECACHE_URLS = []

const CACHE = `hoc-tieng-anh-${BUILD_VERSION}`
const NETWORK_TIMEOUT_MS = 4000
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('hoc-tieng-anh-') && k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') event.respondWith(networkFirst(event, './'))
    else event.respondWith(cacheFirst(event))
    return
  }
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(event))
})

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function putInCache(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
}

function networkFirst(event, fallbackUrl) {
  const { request } = event
  const network = fetch(request)
  event.waitUntil(
    network
      .then((res) => {
        if (res.ok && res.type === 'basic') return putInCache(request, res.clone())
      })
      .catch(() => {}),
  )
  return (async () => {
    const winner = await Promise.race([network.catch(() => null), delay(NETWORK_TIMEOUT_MS)])
    if (winner) return winner
    const cached = (await caches.match(request, { ignoreSearch: true })) || (await caches.match(fallbackUrl))
    return cached || network
  })()
}

function cacheFirst(event) {
  const { request } = event
  return (async () => {
    const cached = await caches.match(request, { ignoreSearch: true })
    if (cached) return cached
    const res = await fetch(request)
    if (res.ok && res.type === 'basic') event.waitUntil(putInCache(request, res.clone()))
    return res
  })()
}

function staleWhileRevalidate(event) {
  const { request } = event
  const network = fetch(request).then((res) => {
    if (res.ok || res.type === 'opaque') event.waitUntil(putInCache(request, res.clone()))
    return res
  })
  event.waitUntil(network.catch(() => {}))
  return (async () => (await caches.match(request)) || network)()
}
