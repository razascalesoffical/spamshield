/* Network pehle: naya deploy foran dikhta hai, internet na ho to purani copy. */
const CACHE = "spamshield-v1";
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const u = new URL(req.url);
  if (u.pathname === "/share") {
    /* Shared text server tak nahi jata, # ke baad rehta hai */
    const text = [u.searchParams.get("text"), u.searchParams.get("url")].filter(Boolean).join(" ") || u.searchParams.get("title") || "";
    e.respondWith(Response.redirect("/#share=" + encodeURIComponent(text), 303));
    return;
  }
  if (u.search) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const old = await cache.match(req);
      if (old) return old;
      throw err;
    }
  })());
});
