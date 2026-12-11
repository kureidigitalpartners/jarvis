// JARVIS · Ansichten: Navigation, Kalender, Listen, Galerie, Agents – mit Daten aus der Bridge.
import { createOffice } from "./office.js?v=mk3.10";

const BRIDGE = "https://jarvis-bridge.marc-hossfeld-0505.workers.dev";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

export function initViews(api) {
  /* ---------- Kopplung ---------- */
  const m = location.hash.match(/pair=([\w-]+)/);
  if (m) { localStorage.setItem("jarvis-device", m[1]); history.replaceState(null, "", location.pathname + location.search); setTimeout(() => api.log("sys", "GERÄT GEKOPPELT – Kalender, Listen und Agents sind freigeschaltet."), 1500); }
  const device = () => localStorage.getItem("jarvis-device");

  async function bridge(kind, body) {
    if (!device()) throw new Error("Gerät nicht gekoppelt");
    const r = await fetch(`${BRIDGE}/app/${kind}`, { method: body ? "POST" : "GET", headers: { "x-device": device(), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json();
    if (j.error === "not_paired") { localStorage.removeItem("jarvis-device"); throw new Error("Gerät nicht (mehr) gekoppelt"); }
    if (!r.ok) throw new Error(j.error || `Bridge antwortet mit HTTP ${r.status}.`);
    return j;
  }
  api.bridge = bridge;

  /* ---------- Navigation ---------- */
  const views = ["hud", "kalender", "listen", "galerie", "agents"];
  let current = "hud";
  function go(v) {
    current = v;
    document.body.dataset.view = v;
    document.querySelectorAll(".nav button").forEach((b) => {
      b.classList.toggle("on", b.dataset.v === v);
      if (b.dataset.v === v) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    office.show(v === "agents");
    if (v !== "hud") refresh();
    render();
    localStorage.setItem("jarvis-view", v);
  }
  document.querySelectorAll(".nav button").forEach((b) => (b.onclick = () => go(b.dataset.v)));
  addEventListener("keydown", (e) => { if (e.altKey && /^[1-5]$/.test(e.key)) go(views[+e.key - 1]); });

  /* ---------- Daten ---------- */
  let state = null;
  async function refresh() {
    if (!device()) { state = null; office.setConnection("unpaired"); render(); return; }
    try { const next = await bridge("state"); if (!next || next.error || typeof next !== "object") throw new Error("Bridge: ungültiger Status"); state = next; render(); office.update(state); api.onState?.(state); }
    catch (e) { console.warn(e); office.setConnection(device() ? "offline" : "unpaired"); if (!device()) state = null; render(); }
  }
  setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15000);

  function notPaired(el) {
    el.innerHTML = `<div class="v-empty"><h2>GERÄT NOCH NICHT GEKOPPELT</h2>
      <p>Für deinen persönlichen Kalender und deine Listen bestätigst du dieses Gerät einmal am Mac.</p>
      <ol><li>Öffne am Mac die Statusseite deiner persönlichen JARVIS Bridge.</li>
      <li>Wähle <b>„QR-Code fürs Handy“</b> und scanne den Code mit der Handy-Kamera. Am Mac kannst du stattdessen <b>„Diesen Browser koppeln“</b> wählen.</li></ol>
      <p>Für berufliche Termine und Teamnachrichten öffne <a href="https://jarvis-team.marc-hossfeld-0505.workers.dev/">JARVIS Team</a> und melde dich mit deinem Profil an.</p></div>`;
  }

  /* ---------- Kalender ---------- */
  let weekOff = 0;
  function renderCal() {
    const el = $("#v-kalender"); if (!device()) return notPaired(el);
    const now = state?.now ? new Date(state.now + ":00") : new Date();
    const mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) + weekOff * 7);
    const days = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return d; });
    const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const H0 = 6, H1 = 23, rowH = 44;
    const evs = state?.events || [];
    const todayY = ymd(now);
    let cols = "";
    for (const d of days) {
      const dy = ymd(d), list = evs.filter((e) => e.start.slice(0, 10) === dy || (e.start.slice(0, 10) < dy && e.end.slice(0, 10) >= dy && e.allDay));
      const blocks = list.filter((e) => !e.allDay).map((e) => {
        const sh = Math.max(H0, +e.start.slice(11, 13) + e.start.slice(14, 16) / 60), eh = Math.min(H1, +e.end.slice(11, 13) + e.end.slice(14, 16) / 60 || H1);
        const top = (sh - H0) * rowH, h = Math.max(22, (Math.max(eh, sh + 0.4) - sh) * rowH - 2);
        return `<div class="ev ${esc(e.source)}" style="top:${top}px;height:${h}px" data-id="${esc(e.id || "")}" data-title="${esc(e.subject)}" title="${esc(e.subject)}"><b>${esc(e.start.slice(11, 16))}</b> ${esc(e.subject)}${e.location ? `<small>${esc(e.location)}</small>` : ""}</div>`;
      }).join("");
      const allDay = list.filter((e) => e.allDay).map((e) => `<div class="ev-all">${esc(e.subject)}</div>`).join("");
      const nowLine = dy === todayY ? `<div class="now-line" style="top:${(now.getHours() + now.getMinutes() / 60 - H0) * rowH}px"></div>` : "";
      cols += `<div class="day ${dy === todayY ? "today" : ""}"><div class="dh">${DAYS[d.getDay()]} <b>${d.getDate()}.${d.getMonth() + 1}.</b></div><div class="allday">${allDay}</div><div class="slots" style="height:${(H1 - H0) * rowH}px">${blocks}${nowLine}</div></div>`;
    }
    const hours = [...Array(H1 - H0)].map((_, i) => `<div style="height:${rowH}px">${String(H0 + i).padStart(2, "0")}:00</div>`).join("");
    let calendarFeed = "";
    try {
      const feed = new URL(state?.calFeed);
      if (feed.origin===BRIDGE && /^\/cal\/[A-Za-z0-9_-]+\.ics$/.test(feed.pathname)) calendarFeed="webcal://"+feed.host+feed.pathname;
    } catch {}
    const upcoming = evs.filter((e) => e.end >= (state?.now || "")).slice(0, 6);
    el.innerHTML = `
      <div class="v-head"><h2>KALENDER</h2>
        <div class="v-tools"><button data-w="-1">‹</button><button data-w="0">HEUTE</button><button data-w="1">›</button>
        <span class="v-sub">${days[0].toLocaleDateString("de-DE")} – ${days[6].toLocaleDateString("de-DE")}</span></div></div>
      <div class="cal-wrap">
        <div class="cal-grid"><div class="hours"><div class="dh"></div><div class="allday"></div>${hours}</div>${cols}</div>
        <aside class="cal-side panel">
          <h3><span>NEUER TERMIN</span><span class="tag">JARVIS-KALENDER</span></h3>
          <form id="calNew"><input name="t" placeholder="Titel, z. B. Zahnarzt" required>
            <div class="row"><input name="d" type="date" required value="${todayY}"><input name="h" type="time" required value="10:00"></div>
            <div class="row"><select name="m"><option value="30">30 Min</option><option value="60" selected>1 Std</option><option value="90">1,5 Std</option><option value="120">2 Std</option><option value="480">ganzer Tag</option></select><input name="o" placeholder="Ort (optional)"></div>
            <button>EINTRAGEN</button></form>
          <h3 style="margin-top:16px"><span>ALS NÄCHSTES</span></h3>
          <div class="upcoming">${upcoming.length ? upcoming.map((e) => `<div><b>${new Date(e.start + ":00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" })} ${e.allDay ? "ganztägig" : e.start.slice(11, 16)}</b> ${esc(e.subject)}</div>`).join("") : "<small>Keine Termine. Sag z. B. „Jarvis, trag mir Freitag 10 Uhr Zahnarzt ein.“</small>"}</div>
          <h3 style="margin-top:16px"><span>QUELLEN</span></h3>
          <div class="sources"><span class="src jarvis">■ JARVIS</span> <span class="src teams">■ Teams/Outlook ${state?.connected?.ics || state?.connected?.microsoft ? "✓" : "(nicht verbunden)"}</span></div>
          ${calendarFeed ? `<a class="sub-link" href="${calendarFeed}">📲 JARVIS-Kalender auf iPhone/Mac abonnieren</a>` : ""}
        </aside>
      </div>`;
    el.querySelectorAll("[data-w]").forEach((b) => (b.onclick = () => { weekOff = +b.dataset.w === 0 ? 0 : weekOff + +b.dataset.w; renderCal(); }));
    const t = el.querySelector(".slots"); el.querySelector(".cal-grid").scrollTop = (Math.max(0, (now.getHours() - H0 - 1)) * rowH) || 0;
    el.querySelector("#calNew").onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      const start = `${f.get("d")}T${f.get("h")}`;
      const r = await bridge("run", { tool: "calendar_create", args: { subject: f.get("t"), start, duration_minutes: +f.get("m"), location: f.get("o") } });
      api.log("sys", r.result); e.target.reset(); refresh();
    };
    el.querySelectorAll(".ev.jarvis").forEach((b) => (b.onclick = async () => {
      if (!confirm(`Termin „${b.dataset.title}“ aus dem JARVIS-Kalender löschen?`)) return;
      const r = await bridge("run", { tool: "calendar_delete", args: { query: b.dataset.id } }); api.log("sys", r.result); refresh();
    }));
  }

  /* ---------- Listen ---------- */
  function renderLists() {
    const el = $("#v-listen"); if (!device()) return notPaired(el);
    const lists = state?.lists || {};
    const names = Object.keys(lists);
    if (!names.includes("todo")) names.unshift("todo");
    if (!names.includes("einkauf")) names.push("einkauf");
    el.innerHTML = `<div class="v-head"><h2>LISTEN</h2><div class="v-tools"><form id="newList"><input name="n" placeholder="Neue Liste …"><button>+</button></form></div></div>
      <div class="lists">${names.map((n) => {
        const items = lists[n] || [], open = items.filter((x) => !x.done).length;
        return `<section class="panel list" data-l="${esc(n)}"><h3><span>${esc(n.toUpperCase())}</span><span class="tag">${open} OFFEN</span></h3>
          <div class="items">${items.map((x) => `<label class="it ${x.done ? "done" : ""}"><input type="checkbox" ${x.done ? "checked" : ""} data-t="${esc(x.t)}"><span>${esc(x.t)}</span><button class="del" data-t="${esc(x.t)}" title="Löschen">✕</button></label>`).join("") || "<small>Leer.</small>"}</div>
          <form class="add"><input placeholder="Eintrag hinzufügen …"><button>+</button></form>
          ${items.some((x) => x.done) ? `<button class="clear">Erledigte entfernen</button>` : ""}
        </section>`;
      }).join("")}</div>`;
    const run = async (args) => { await bridge("run", { tool: "lists", args }); refresh(); };
    el.querySelectorAll(".list").forEach((sec) => {
      const list = sec.dataset.l;
      sec.querySelectorAll("input[type=checkbox]").forEach((c) => (c.onchange = () => { c.closest(".it").classList.toggle("done", c.checked); run({ action: c.checked ? "done" : "undone", list, items: c.dataset.t }); }));
      sec.querySelectorAll(".del").forEach((b) => (b.onclick = (e) => { e.preventDefault(); b.closest(".it").remove(); run({ action: "remove", list, items: b.dataset.t }); }));
      sec.querySelector(".add").onsubmit = (e) => { e.preventDefault(); const i = e.target.querySelector("input"); if (!i.value.trim()) return; run({ action: "add", list, items: i.value.trim() }); i.value = ""; };
      sec.querySelector(".clear")?.addEventListener("click", () => run({ action: "clear", list }));
    });
    el.querySelector("#newList").onsubmit = (e) => { e.preventDefault(); const n = e.target.n.value.trim().toLowerCase(); if (!n) return; state.lists = { ...(state.lists || {}), [n]: [] }; e.target.reset(); renderLists(); };
  }

  /* ---------- Galerie ---------- */
  function renderGallery() {
    const el = $("#v-galerie");
    const local = JSON.parse(localStorage.getItem("jarvis-gallery") || "[]");
    const all = [...(state?.gallery || []), ...local].sort((a, b) => b.t - a.t);
    el.innerHTML = `<div class="v-head"><h2>GALERIE</h2><span class="v-sub">${all.length} Bilder · „Jarvis, mach mir ein Bild von …“ oder Bild-Link nennen</span></div>
      <div class="gallery">${all.length ? all.map((g) => `<figure data-src="${esc(g.url)}" data-cap="${esc(g.prompt || g.caption || "")}"><img loading="lazy" src="${esc(g.url)}" alt=""><figcaption>${esc((g.prompt || g.caption || "").slice(0, 80))}</figcaption></figure>`).join("") : `<div class="v-empty"><p>Noch keine Bilder. Bilder, die JARVIS dir zeigt, landen automatisch hier.</p></div>`}</div>`;
    el.querySelectorAll("figure").forEach((f) => (f.onclick = () => api.openLightbox(f.dataset.src, f.dataset.cap)));
  }
  api.addToGallery = (url, caption) => {
    const g = JSON.parse(localStorage.getItem("jarvis-gallery") || "[]");
    if (!g.some((x) => x.url === url)) g.push({ url, caption, t: Date.now() });
    localStorage.setItem("jarvis-gallery", JSON.stringify(g.slice(-60)));
    if (current === "galerie") renderGallery();
  };

  /* ---------- Agents ---------- */
  const office = createOffice($("#v-agents"), api);

  function render() {
    if (current === "kalender") renderCal();
    else if (current === "listen") renderLists();
    else if (current === "galerie") renderGallery();
  }

  api.refresh = refresh;
  const requested = new URLSearchParams(location.search).get("view");
  const saved = localStorage.getItem("jarvis-view");
  go(views.includes(requested) ? requested : views.includes(saved) ? saved : "agents");
  if (current === "hud") refresh();
  return { go, refresh, hasWork: office.hasWork, get state() { return state; } };
}
