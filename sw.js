const version="2a1edeec73a78d69",files=["NOTICES.txt","assets/berry-CvI2tNO8.png","assets/brush-wERnqapb.ttf","assets/coast-12-PHhXOK_l.aac","assets/coast-15-CDG6De9t.aac","assets/coast-18-Bn4CIoS4.aac","assets/coast-22-NzsjM19C.aac","assets/coast-26-CCrqNXHr.aac","assets/coast-7-cUQORBa-.aac","assets/es-DYgzUc_Q.js","assets/extras-v7F4IqvB.png","assets/feasts-B-KzRJUd.png","assets/flora-CtxwlCS3.png","assets/hobbies-CJjDh1k5.png","assets/index-C-CagUeA.css","assets/index-Ce_Xqgbg.js","assets/ink-BQx6EXZN.png","assets/linen-12-11xTLIsY.aac","assets/linen-15-Db0m50fB.aac","assets/linen-18-ClftbQga.aac","assets/linen-22-Bk0QDU2I.aac","assets/linen-26-BZ4WPuM2.aac","assets/linen-7-DA50_GSP.aac","assets/living-B18hI0tv.png","assets/lunar-12-BoAxY1j4.aac","assets/lunar-15-Bc1gUIqf.aac","assets/lunar-18-bV1qNSJi.aac","assets/lunar-22-BKd8odQq.aac","assets/lunar-26-D56TARQw.aac","assets/lunar-7-WnTtw39K.aac","assets/moments-DhWCbDIu.png","assets/mp4-muxer-CR73arlb.js","assets/night-DAaN_L6g.png","assets/objects-Bt8RgIGw.png","assets/pen-BAg7qzZg.ttf","assets/places-DPUg6n2o.png","assets/post-C0dV--nc.png","assets/seasons-DoIuDqu9.png","assets/shore-BNHFTnkV.png","assets/stickers-CmWuiDxz.png","assets/stories-DjsQv289.png","assets/vosk-CB6eCBJN.js","assets/web-PnYBKwNv.js","assets/web-qgUGEzgY.js","assets/zh-cn.tar-DgyndtBy.gz","index.html","jinye-180.png","jinye-192.png","jinye-512.png","manifest.webmanifest"];
// Build injects a versioned list of public assets. Never cache journal data.
const root = self.registration.scope;
const prefix = "jinye-family-" + new URL(root).pathname + "-";
const bucket = prefix + version;
const resources = new Set(files.map((f) => new URL(f, root).href));
const home = new URL("index.html", root).href;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      try {
        for (let i = 0; i < files.length; i += 5) {
          await cache.addAll(
            files.slice(i, i + 5).map(
              (f) =>
                new Request(new URL(f, root), {
                  cache: "reload",
                  redirect: "error",
                }),
            ),
          );
        }
      } catch (error) {
        await caches.delete(bucket);
        throw error;
      }
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== bucket)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Launcher URLs are versioned for OS icon caches. The offline cache is already versioned.
  if (/\/jinye-(180|192|512)\.png$/.test(url.pathname)) url.search = "";
  const key =
    e.request.mode === "navigate" &&
    (url.pathname === new URL(root).pathname ||
      url.pathname === new URL(home).pathname)
      ? home
      : url.href;
  if (!resources.has(key)) return;
  e.respondWith(
    caches
      .open(bucket)
      .then(async (cache) => (await cache.match(key)) || fetch(e.request)),
  );
});
