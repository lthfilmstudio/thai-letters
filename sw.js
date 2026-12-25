// 這個站搬到 chuea 了：清掉以前存的檔案、把自己移除，開著的頁面重新載入就會轉過去。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter(k => k.startsWith("thai-letters-")).map(k => caches.delete(k)));
  await self.clients.claim();
  const pages = await self.clients.matchAll({ type: "window" });
  await self.registration.unregister();
  await Promise.all(pages.map(p => p.navigate(p.url).catch(() => {})));
})()));
