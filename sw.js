const version="a038a4c897edacd8",files=["NOTICES.txt","assets/berry-CvI2tNO8.png","assets/brush-wERnqapb.ttf","assets/coast-12-PHhXOK_l.aac","assets/coast-15-CDG6De9t.aac","assets/coast-18-Bn4CIoS4.aac","assets/coast-22-NzsjM19C.aac","assets/coast-26-CCrqNXHr.aac","assets/coast-7-cUQORBa-.aac","assets/es-D37sZvLi.js","assets/extras-v7F4IqvB.png","assets/feasts-B-KzRJUd.png","assets/flora-CtxwlCS3.png","assets/hobbies-CJjDh1k5.png","assets/index-IWcDFR80.css","assets/index-SIfewwH3.js","assets/ink-BQx6EXZN.png","assets/linen-12-11xTLIsY.aac","assets/linen-15-Db0m50fB.aac","assets/linen-18-ClftbQga.aac","assets/linen-22-Bk0QDU2I.aac","assets/linen-26-BZ4WPuM2.aac","assets/linen-7-DA50_GSP.aac","assets/living-B18hI0tv.png","assets/lunar-12-BoAxY1j4.aac","assets/lunar-15-Bc1gUIqf.aac","assets/lunar-18-bV1qNSJi.aac","assets/lunar-22-BKd8odQq.aac","assets/lunar-26-D56TARQw.aac","assets/lunar-7-WnTtw39K.aac","assets/moments-DhWCbDIu.png","assets/mp4-muxer-CR73arlb.js","assets/night-DAaN_L6g.png","assets/objects-Bt8RgIGw.png","assets/pen-BAg7qzZg.ttf","assets/places-DPUg6n2o.png","assets/post-C0dV--nc.png","assets/seasons-DoIuDqu9.png","assets/shore-BNHFTnkV.png","assets/stickers-CmWuiDxz.png","assets/stories-DjsQv289.png","assets/vosk-CB6eCBJN.js","assets/web-Cs3f47Y8.js","assets/web-CuXj46ZO.js","assets/zh-cn.tar-DgyndtBy.gz","index.html","jinye-180.png","jinye-192.png","jinye-512.png","manifest.webmanifest","voice.html"];
// App resources only. Journal records and the private circle API never pass through this cache.
const root = self.registration.scope;
const prefix = "jinye-family-" + new URL(root).pathname + "-";
const bucket = prefix + version;
const urlFor = (f) => new URL(f, root).href;
const resources = new Set(files.map(urlFor));
const home = urlFor("index.html");
const core = files.filter(
  (f) =>
    f === "index.html" ||
    f === "voice.html" ||
    /^assets\/index-.*\.(?:js|css)$/.test(f),
);
const pending = new Map();
async function ensure(file, cache, previous) {
  const url = urlFor(file);
  if (pending.has(url)) return pending.get(url);
  async function populate() {
    if (await cache.match(url)) return;
    // Only content-addressed assets can be safely carried over.
    if (file.startsWith("assets/")) {
      for (const old of previous) {
        const saved = await caches.match(url, { cacheName: old });
        if (saved) {
          await cache.put(url, saved);
          return;
        }
      }
    }
    await cache.add(new Request(url, { cache: "reload", redirect: "error" }));
  }
  const work = populate().finally(() => pending.delete(url));
  pending.set(url, work);
  return work;
}
async function oldCaches() {
  return (await caches.keys()).filter(
    (name) => name.startsWith(prefix) && name !== bucket,
  );
}
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(bucket),
        previous = await oldCaches();
      await Promise.all(core.map((file) => ensure(file, cache, previous)));
      // The new UI must be reachable even when a large offline asset is still downloading.
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
let preparation;
async function prepare() {
  const cache = await caches.open(bucket),
    previous = await oldCaches();
  // Cache the speech resources early. Failed downloads can resume without discarding successes.
  const queue = files
    .filter((f) => !core.includes(f))
    .sort(
      (a, b) =>
        Number(!/vosk-|zh-cn\./.test(a)) - Number(!/vosk-|zh-cn\./.test(b)),
    );
  let missed = false;
  async function process() {
    while (queue.length) {
      const f = queue.shift();
      try {
        await ensure(f, cache, previous);
      } catch {
        missed = true;
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, process));
  if (missed) throw Error("incomplete");
  // Do not delete a cache belonging to a newer installation.
  await Promise.all(previous.map((name) => caches.delete(name)));
}
self.addEventListener("message", (e) => {
  if (e.data !== "prepare" || !e.ports[0]) return;
  if (!preparation)
    preparation = prepare().finally(() => {
      preparation = undefined;
    });
  const response = e.ports[0];
  e.waitUntil(
    preparation.then(
      () => response.postMessage("ready"),
      () => response.postMessage("retry"),
    ),
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (/\/jinye-(180|192|512)\.png$/.test(url.pathname)) url.search = "";
  const key =
    e.request.mode === "navigate" &&
    (url.pathname === new URL(root).pathname ||
      url.pathname === new URL(home).pathname)
      ? home
      : url.href;
  if (!resources.has(key)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(bucket);
      const hit = await cache.match(key);
      if (hit) return hit;
      try {
        await ensure(key.slice(root.length), cache, await oldCaches());
        const saved = await cache.match(key);
        if (saved) return saved;
      } catch {}
      return fetch(e.request);
    })(),
  );
});
