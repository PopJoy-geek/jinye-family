const version="c0bc2550dfc99de4",files=["NOTICES.txt","assets/berry-CvI2tNO8.png","assets/brush-wERnqapb.ttf","assets/coast-12-PHhXOK_l.aac","assets/coast-15-CDG6De9t.aac","assets/coast-18-Bn4CIoS4.aac","assets/coast-22-NzsjM19C.aac","assets/coast-26-CCrqNXHr.aac","assets/coast-7-cUQORBa-.aac","assets/es-BVBbTsqr.js","assets/extras-v7F4IqvB.png","assets/feasts-B-KzRJUd.png","assets/flora-CtxwlCS3.png","assets/hobbies-CJjDh1k5.png","assets/index-Cye9mCaZ.js","assets/index-DjDmJpZg.css","assets/ink-BQx6EXZN.png","assets/linen-12-11xTLIsY.aac","assets/linen-15-Db0m50fB.aac","assets/linen-18-ClftbQga.aac","assets/linen-22-Bk0QDU2I.aac","assets/linen-26-BZ4WPuM2.aac","assets/linen-7-DA50_GSP.aac","assets/living-B18hI0tv.png","assets/lunar-12-BoAxY1j4.aac","assets/lunar-15-Bc1gUIqf.aac","assets/lunar-18-bV1qNSJi.aac","assets/lunar-22-BKd8odQq.aac","assets/lunar-26-D56TARQw.aac","assets/lunar-7-WnTtw39K.aac","assets/moments-DhWCbDIu.png","assets/mp4-muxer-CR73arlb.js","assets/night-DAaN_L6g.png","assets/objects-Bt8RgIGw.png","assets/pen-BAg7qzZg.ttf","assets/places-DPUg6n2o.png","assets/post-C0dV--nc.png","assets/seasons-DoIuDqu9.png","assets/shore-BNHFTnkV.png","assets/stickers-CmWuiDxz.png","assets/stories-DjsQv289.png","assets/vosk-CB6eCBJN.js","assets/web-CMgdAHGS.js","assets/web-DCIQ2T0M.js","assets/zh-cn.tar-DgyndtBy.gz","index.html","jinye-180.png","jinye-192.png","jinye-512.png","manifest.webmanifest","night.html","voice.html"];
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
    f === "night.html" ||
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

// The network signal contains no personal data. Inspect only local registrations,
// committed rows and the cached page stamp, never drafts or voice recordings.
async function eveningNotices() {
  const conn = await new Promise((ok, no) => {
    const request = indexedDB.open("jinye-family", 2);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => no(request.error);
    request.onsuccess = () => ok(request.result);
  });
  try {
    const notices = [];
    await new Promise((ok, no) => {
      const tx = conn.transaction("diary"),
        store = tx.objectStore("diary");
      const request = store.getAll(
        IDBKeyRange.bound(["night-user"], ["night-user", []]),
      );
      request.onsuccess = () => {
        for (const { profile, zone } of request.result) {
          const parts = Object.fromEntries(
            new Intl.DateTimeFormat("en-CA", {
              timeZone: zone,
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            })
              .formatToParts(new Date())
              .map((x) => [x.type, x.value]),
          );
          const day = [parts.year, parts.month, parts.day].join("-");
          const diary = store.get(profile),
            meta = store.get(["night-stamp", profile]);
          meta.onsuccess = () => {
            const s = diary.result;
            if (!s?.settings.evening) return;
            const filled = s.rows.some((x) => !x.deleted && x.day === day);
            const ready = filled && meta.result?.day === day;
            notices.push({ profile, day, filled, ready });
          };
        }
      };
      tx.oncomplete = ok;
      tx.onabort = () => no(tx.error);
    });
    return notices;
  } finally {
    conn.close();
  }
}
async function notifyEvening(onlyProfile) {
  const list = await eveningNotices().catch(() => [
    { profile: "", day: "", filled: false, unknown: true },
  ]);
  await Promise.all(
    list.map(async (data) => {
      const { profile, day, filled, ready, unknown } = data;
      if (onlyProfile && profile !== onlyProfile) return;
      const title = unknown
        ? "今页 · 晚九点"
        : filled
          ? ready
            ? "今页 · 今天的手账已做好"
            : "今页 · 翻开今天的记录"
          : "今页 · 今天还没留下片段";
      await self.registration.showNotification(
        (onlyProfile ? "试收 · " : "") + title,
        {
          body: unknown
            ? "点开看看今天这一页。"
            : filled
              ? "轻点查看今天的一页，之后还可以补记。"
              : "说一句话，或放一张照片，给今天留个纪念。",
          tag: (onlyProfile ? "jinye-test-" : "jinye-") + profile + "-" + day,
          icon: urlFor("jinye-192.png"),
          data,
        },
      );
    }),
  );
  return list.some((x) => x.profile === onlyProfile);
}
self.addEventListener("push", (event) => event.waitUntil(notifyEvening()));
self.addEventListener("message", (event) => {
  if (
    event.data?.type !== "night-test" ||
    !event.data.profile ||
    !event.ports[0]
  )
    return;
  const port = event.ports[0];
  event.waitUntil(
    notifyEvening(event.data.profile).then(
      (ok) => port.postMessage(ok),
      () => port.postMessage(false),
    ),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const { profile, day } = event.notification.data || {};
      const tabs = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: false,
      });
      const tab = tabs.find((t) => t.url.startsWith(root));
      if (tab) {
        tab.postMessage({ type: "open-evening", profile, day });
        return tab.focus();
      }
      return self.clients.openWindow(root + "#evening/" + profile + "/" + day);
    })(),
  );
});
