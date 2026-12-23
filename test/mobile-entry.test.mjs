import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";

const base = "https://kureidigitalpartners.github.io/jarvis/";
const team = "https://jarvis-team.marc-hossfeld-0505.workers.dev/";
const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const html = read("index.html");
const entry = html.match(/<script id="kai-start">([\s\S]+?)<\/script>/)[1];
const release = html.match(/name="jarvis-release" content="([^"]+)"/)[1];

function open(suffix, width, coarse = false, onLine = true) {
  const links = [], classes = new Set();
  const url = new URL(suffix, base);
  runInNewContext(entry, {
    URLSearchParams, navigator: { onLine },
    location: { search: url.search, hash: url.hash, replace: dest => links.push(dest) },
    document: { documentElement: { classList: classes } },
    matchMedia: query => ({
      matches: width <= Number(query.match(/max-width:\s*(\d+)px/)[1]) ||
        (coarse && query.includes("pointer: coarse"))
    })
  });
  return { teamEntry: classes.has("kai-entry"), links };
}
const personal = { teamEntry: false, links: [] };
const direct = { teamEntry: true, links: [team] };

test("Ordinary phone, tablet and update launches open KAI without parameters", () => {
  for (const width of [320, 360, 390, 430, 768, 960]) {
    for (const suffix of ["", "?release=" + release, "?campaign=sample", "?next=discard"])
      assert.deepEqual(open(suffix, width), direct);
  }
  assert.deepEqual(open("", 1180, true), direct);
  assert.deepEqual(open("", 1440), personal);
  assert.deepEqual(open("?kai", 1440), direct);
});
test("HUD return, views and device pairing never forward to the team origin", () => {
  for (const suffix of ["?go", "?go&release=" + release, "?view=hud", "?view=agents", "#pair=fixture", "?kai#pair=fixture", "#other", "?kai&go"])
    assert.deepEqual(open(suffix, 360, true), personal);
});
test("Offline launch stays local and leaves HUD available", () => {
  assert.deepEqual(open("", 390, true, false), { teamEntry: true, links: [] });
  assert.deepEqual(open("?go", 390, true, false), personal);
  assert.ok(html.includes('href="./?go"'));
  assert.ok(html.includes('if (!document.documentElement.classList.contains("kai-entry")) initPersonalHUD();'));
  assert.ok(html.includes('name="referrer" content="no-referrer"'));
});
test("Team and private codes have fixed destinations", () => {
  for (const [prefix, url] of [["kai", team], ["hud", base + "?go"]]) {
    assert.ok(read("qr-" + prefix + ".svg").includes("<title>" + url + "</title>"));
    assert.ok(html.includes('const ' + prefix.toUpperCase() + '_URL = "' + url + '"'));
    assert.ok(html.includes("qr-" + prefix + ".svg?v=" + release));
  }
  assert.ok(!html.includes("esm.sh/qrcode"));
});
test("Worker, manifest, shell and module URLs match, all precache assets exist", async () => {
  const worker = read("sw.js");
  const handlers = {}, urls = [];
  let cacheKey;
  runInNewContext(worker, {
    URL, Request, Response,
    self: { registration: { scope: base }, addEventListener: (key, fn) => { handlers[key] = fn; }, skipWaiting() {} },
    fetch: async url => { assert.equal(url, base + "index.html?v=" + release); return new Response(html); },
    caches: { open: async key => {
      cacheKey = key;
      return { addAll: requests => urls.push(...requests.map(r => r.url)), put() {} };
    }}
  });
  let done;
  handlers.install({ waitUntil: p => { done = p; } });
  await done;
  assert.equal(cacheKey, "jarvis-shell:/jarvis/:" + release);
  for (const url of urls) {
    assert.ok(url.startsWith(base) && url.endsWith("?v=" + release), url);
    assert.ok(existsSync(new URL("../" + url.slice(base.length).split("?")[0], import.meta.url)), url);
  }
  for (const name of ["qr-kai.svg", "qr-hud.svg", "manifest.webmanifest", "office.js", "chat-library.js"])
    assert.ok(urls.includes(base + name + "?v=" + release), name);
  for (const file of ["index.html","manifest.webmanifest","background-ui.js","views.js","office.js","collaboration.js"]) {
    for (const version of read(file).matchAll(/\?v=(mk[\d.]+)/g)) assert.equal(version[1], release, file);
  }
  assert.deepEqual(JSON.parse(read("manifest.webmanifest")).shortcuts.map(x => x.url), ["./?kai","./?go"]);
});

test("Device entry keeps personal HUD commands out of the team portal",()=>{
  assert.ok(html.includes('href="'+team+'?geraete=1" target="_blank" rel="noopener noreferrer"'));
  assert.ok(!html.includes("/api/control-device"));
});
