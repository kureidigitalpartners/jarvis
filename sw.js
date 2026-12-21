const RELEASE = "mk3.13";
const BASE = new URL(self.registration.scope);
const scopeCache = `jarvis-shell:${BASE.pathname}:`;
const CACHE = scopeCache + RELEASE;
const documentURL = new URL(`index.html?v=${RELEASE}`, BASE).href;
const assets = new Set([
  "manifest.webmanifest", "qr-kai.svg", "qr-hud.svg", "icon.svg", "icon-180.png", "icon-192.png",
  "icon-512.png", "team-client.js", "team.css", "chat-library.js", "views.js", "office.js", "collaboration.js", "updates.js",
  "agents-mk3.css", "fonts/anton.woff2", "fonts/montserrat.woff2", "agent-rules.js", "background-ui.js", "result-actions.js",
  ...["jarvis", "claude", "gpt", "gehirn", "mac", "mnemosyne", "kalender", "listen", "archivar", "bote", "waechter"]
    .map(id => `avatars/${id}.webp`),
].map(path => new URL(`${path}?v=${RELEASE}`, BASE).href));
const legacyCaches = /^jarvis-(?:v[1-9]|v10-mk3|v11-team)$/;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const shell = await fetch(documentURL, { cache: "reload" });
    if (!shell.ok || !(await shell.clone().text()).includes(`name="jarvis-release" content="${RELEASE}"`)) {
      throw new Error(`Jarvis shell ${RELEASE} is not available yet`);
    }
    const cache = await caches.open(CACHE);
    await cache.addAll([...assets].map(url => new Request(url, { cache: "reload" })));
    await cache.put(documentURL, shell);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name =>
      (name !== CACHE && name.startsWith(scopeCache)) ||
      (BASE.pathname === "/jarvis/" && legacyCaches.test(name))
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data === "jarvis:release") event.ports[0]?.postMessage(RELEASE);
});

async function navigate(request) {
  const cache = await caches.open(CACHE);
  const fallback = () => cache.match(documentURL);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok && /text\/html/i.test(response.headers.get("content-type") || "")) {
      // The unversioned URL can still return a legacy document from a Pages edge.
      if ((await response.clone().text()).includes(`name="jarvis-release" content="${RELEASE}"`)) return response;
    }
    return await fallback() || response;
  } catch {
    return await fallback() || Response.error();
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin) return;
  if (request.mode === "navigate" &&
      (url.pathname === BASE.pathname || url.pathname === new URL("index.html", BASE).pathname)) {
    if (url.searchParams.get("release") === RELEASE) {
      event.respondWith(caches.open(CACHE).then(async cache => await cache.match(documentURL) || navigate(request)));
    } else {
      event.respondWith(navigate(request));
    }
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache => await cache.match(request) || fetch(request)));
  }
});
