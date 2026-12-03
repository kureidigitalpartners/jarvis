// JARVIS · Agents-Büro
// Ein animiertes Mini-Büro: Comic-Agents stehen für die echten KI-Werkzeuge hinter JARVIS.
// Echte Aktivität (aus dem Aktivitäts-Feed der Bridge) wird als Arbeit, Laufwege und Sprechblasen gezeigt.

export const AGENTS = [
  { id: "jarvis",   name: "JARVIS",       role: "Chef & Sprachassistent",           color: "#00ff6e", hat: "headset",  desk: [0.50, 0.30] },
  { id: "claude",   name: "Claude",       role: "Denker & Schreiber (Claude Max)",  color: "#ff9f43", hat: "beret",    desk: [0.20, 0.30] },
  { id: "gpt",      name: "GPT",          role: "Zweite Meinung (ChatGPT-Abo)",     color: "#2ee6c9", hat: "cap",      desk: [0.80, 0.30] },
  { id: "kalender", name: "Kalli",        role: "Kalender & Termine",               color: "#ff6bd6", hat: "bow",      desk: [0.14, 0.66] },
  { id: "listen",   name: "Liste",        role: "Listen & To-dos",                  color: "#ffe14d", hat: "pencil",   desk: [0.32, 0.72] },
  { id: "archivar", name: "Archivar",     role: "Gedächtnis",                       color: "#b388ff", hat: "glasses",  desk: [0.50, 0.78] },
  { id: "bote",     name: "Postbote",     role: "Mails (Gmail/Outlook)",            color: "#4da3ff", hat: "mailcap",  desk: [0.68, 0.72] },
  { id: "waechter", name: "Wächter",      role: "Website-Wächter",                  color: "#ff4d4d", hat: "helmet",   desk: [0.86, 0.66] },
  { id: "mac",      name: "Mac-Link",     role: "Steuert Marcs Mac",                color: "#c9d6df", hat: "antenna",  desk: [0.50, 0.55] },
];

const IDLE_LINES = [
  ["waechter", "archivar", "Alle Seiten im Blick.", "Ich notiere es. Für die Ewigkeit."],
  ["claude", "gpt", "Zweite Meinung gefällig?", "Immer. Aber deine ist meist schon gut."],
  ["listen", "kalender", "Drei To-dos offen.", "Dann blocke ich Zeit dafür."],
  ["bote", "jarvis", "Postfach-Runde gedreht.", "Sehr wohl. Nichts Dringendes?"],
  ["mac", "jarvis", "Mac meldet: alles ruhig.", "Ausgezeichnet. Bereithalten."],
  ["archivar", "claude", "Erinnerst du dich an …?", "Ich nicht. Du schon. Darum gibt's dich."],
  ["kalender", "jarvis", "Morgen ist noch Platz.", "Ich behalte es im Auge, Kalli."],
];

export function createOffice(root, api) {
  root.innerHTML = `
    <div class="office-wrap">
      <canvas class="office-canvas"></canvas>
      <div class="office-bubbles"></div>
      <div class="office-legend">AGENTS-BÜRO · Figur anklicken für Aufträge · <span class="live-dot"></span> live</div>
    </div>
    <aside class="agent-panel" hidden>
      <button class="ap-close" title="Schließen">✕</button>
      <div class="ap-head"><canvas class="ap-avatar" width="96" height="96"></canvas><div><div class="ap-name"></div><div class="ap-role"></div><div class="ap-status"></div></div></div>
      <div class="ap-quick"></div>
      <div class="ap-log"></div>
      <form class="ap-form"><textarea rows="2" placeholder="Auftrag an diesen Agenten …"></textarea><button>SENDEN</button></form>
    </aside>`;
  const cv = root.querySelector(".office-canvas"), ctx = cv.getContext("2d");
  let G = ctx; // Zeichenziel für Figuren (Büro oder Avatar)
  const bubbleLayer = root.querySelector(".office-bubbles");
  const panel = root.querySelector(".agent-panel");
  let W = 0, H = 0, DPR = 1, visible = false, raf = 0, lastT = 0;
  let state = null, seen = 0;
  const actors = AGENTS.map((a) => ({ ...a, x: a.desk[0], y: a.desk[1], tx: a.desk[0], ty: a.desk[1], work: 0, mood: "idle", alert: false, sleep: false, queue: [], bob: Math.random() * 6 }));
  const byId = Object.fromEntries(actors.map((a) => [a.id, a]));
  let selected = null;

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * DPR; cv.height = H * DPR;
  }
  new ResizeObserver(resize).observe(cv);

  /* ---------- Zeichnen ---------- */
  const P = (x, y) => [x * W, y * H];
  function drawRoom(t) {
    ctx.fillStyle = "#020a05"; ctx.fillRect(0, 0, W, H);
    // Boden-Raster mit Perspektive
    ctx.strokeStyle = "rgba(0,255,110,.07)"; ctx.lineWidth = 1;
    for (let i = 0; i <= 20; i++) { const y = H * 0.14 + (H * 0.86) * (i / 20) ** 1.3; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let i = -10; i <= 30; i++) { ctx.beginPath(); ctx.moveTo(W * 0.5 + (i - 10) * W * 0.02, H * 0.14); ctx.lineTo(W * 0.5 + (i - 10) * W * 0.09, H); ctx.stroke(); }
    // Rückwand mit „Fenster“ voller Code
    ctx.fillStyle = "#03150a"; ctx.fillRect(0, 0, W, H * 0.14);
    ctx.fillStyle = "rgba(0,255,110,.5)"; ctx.font = `${Math.max(9, H * 0.018)}px "Share Tech Mono", monospace`;
    for (let i = 0; i < 40; i++) { const x = (i * 97.3) % W, y = ((t * 0.04 + i * 53) % (H * 0.14)); ctx.fillText(String.fromCharCode(0x30a0 + ((i * 7 + (t / 120 | 0)) % 90)), x, y); }
    ctx.strokeStyle = "rgba(0,255,110,.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H * 0.14); ctx.lineTo(W, H * 0.14); ctx.stroke();
    // Großer Wandbildschirm
    const [sx, sy] = P(0.36, 0.015), sw = W * 0.28, sh = H * 0.1;
    ctx.fillStyle = "rgba(0,0,0,.8)"; ctx.fillRect(sx, sy, sw, sh); ctx.strokeStyle = "#00ff6e"; ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = "#00ff6e"; ctx.font = `bold ${Math.max(10, H * 0.022)}px Orbitron, sans-serif`; ctx.textAlign = "center";
    ctx.fillText("J.A.R.V.I.S. OPS", sx + sw / 2, sy + sh * 0.42);
    ctx.font = `${Math.max(9, H * 0.017)}px "Share Tech Mono", monospace`;
    const ticker = state ? `${state.events?.length || 0} TERMINE · ${(state.inbox || []).length} AUFTRÄGE · MAC ${state.mac?.online ? "ONLINE" : "OFFLINE"}` : "VERBINDE …";
    ctx.fillText(ticker, sx + sw / 2, sy + sh * 0.8); ctx.textAlign = "left";
    // Kaffeemaschine (Treffpunkt)
    const [kx, ky] = P(0.93, 0.2);
    ctx.fillStyle = "#1b2a22"; ctx.fillRect(kx - 14, ky - 26, 28, 36); ctx.fillStyle = "#00ff6e"; ctx.fillRect(kx - 8, ky - 20, 16, 4);
    ctx.fillStyle = "rgba(255,255,255,.3)"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(kx - 4 + i * 4, ky - 32 - ((t / 300 + i * 9) % 12), 2, 0, 7); ctx.fill(); }
    // Pflanzen
    for (const [px, py] of [[0.04, 0.2], [0.04, 0.9], [0.96, 0.92]]) { const [x, y] = P(px, py); ctx.fillStyle = "#3a2a1a"; ctx.fillRect(x - 9, y - 10, 18, 14); ctx.fillStyle = "#1fa34a"; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x + (i - 2) * 5, y - 18 - Math.abs(i - 2) * -3, 5, 12, (i - 2) * 0.4, 0, 7); ctx.fill(); } }
  }
  function drawDesk(a, t) {
    const [x, y] = P(a.desk[0], a.desk[1]); const s = Math.min(W, H * 1.6) / 900;
    // Schreibtisch
    ctx.fillStyle = "#0b1f14"; ctx.strokeStyle = "rgba(0,255,110,.35)"; ctx.lineWidth = 1;
    ctx.fillRect(x - 46 * s, y + 6 * s, 92 * s, 22 * s); ctx.strokeRect(x - 46 * s, y + 6 * s, 92 * s, 22 * s);
    // Monitor
    const on = a.work > 0 || a.id === "jarvis";
    ctx.fillStyle = "#000"; ctx.fillRect(x - 22 * s, y - 26 * s, 44 * s, 28 * s);
    ctx.strokeStyle = a.color; ctx.globalAlpha = on ? 1 : 0.4; ctx.strokeRect(x - 22 * s, y - 26 * s, 44 * s, 28 * s);
    ctx.fillStyle = a.color; ctx.globalAlpha = on ? 0.85 : 0.2;
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 18 * s, y - 22 * s + i * 6 * s, (on ? 10 + ((t / 90 + i * 13) % 26) : 20) * s, 2.5 * s);
    ctx.globalAlpha = 1;
    // Namensschild
    ctx.fillStyle = a.color; ctx.font = `${Math.max(9, 11 * s)}px "Share Tech Mono", monospace`; ctx.textAlign = "center";
    ctx.fillText(a.name.toUpperCase(), x, y + 42 * s); ctx.textAlign = "left";
    // Auftragsstapel
    const pending = (state?.inbox || []).filter((i) => (a.id === "gpt" ? i.to === "chatgpt" : i.to === a.id)).length;
    if (pending) { ctx.fillStyle = "#fff"; for (let i = 0; i < Math.min(pending, 5); i++) ctx.fillRect(x + 28 * s, y + 2 * s - i * 3 * s, 14 * s, 3 * s); ctx.fillStyle = a.color; ctx.fillText(String(pending), x + 46 * s, y); }
  }
  function drawAgent(a, t, size, cx, cy, mini) {
    const s = size, bob = Math.sin(t / 300 + a.bob) * (a.mood === "walk" ? 2.5 : 1.2) * s;
    const x = cx, y = cy + bob;
    // Schatten
    if (!mini) { G.fillStyle = "rgba(0,0,0,.45)"; G.beginPath(); G.ellipse(x, cy + 22 * s, 13 * s, 4 * s, 0, 0, 7); G.fill(); }
    // Körper
    G.fillStyle = a.color; G.beginPath(); G.roundRect(x - 11 * s, y - 2 * s, 22 * s, 22 * s, 8 * s); G.fill();
    G.fillStyle = "rgba(0,0,0,.25)"; G.fillRect(x - 11 * s, y + 12 * s, 22 * s, 3 * s);
    // Arme (tippen beim Arbeiten)
    const arm = a.work > 0 ? Math.sin(t / 60) * 3 * s : 0;
    G.strokeStyle = a.color; G.lineWidth = 4 * s; G.lineCap = "round";
    G.beginPath(); G.moveTo(x - 10 * s, y + 4 * s); G.lineTo(x - 15 * s, y + 12 * s + arm); G.moveTo(x + 10 * s, y + 4 * s); G.lineTo(x + 15 * s, y + 12 * s - arm); G.stroke();
    // Kopf
    G.fillStyle = "#f4e3d1"; if (a.id === "mac") G.fillStyle = "#dfe7ec";
    G.beginPath(); a.id === "mac" ? G.roundRect(x - 11 * s, y - 24 * s, 22 * s, 20 * s, 4 * s) : G.arc(x, y - 13 * s, 11 * s, 0, 7); G.fill();
    // Augen
    const blink = (t / 1000 + a.bob) % 4 < 0.12 || a.sleep;
    G.fillStyle = "#111";
    if (blink) { G.fillRect(x - 6 * s, y - 14 * s, 4 * s, 1.5 * s); G.fillRect(x + 2 * s, y - 14 * s, 4 * s, 1.5 * s); }
    else { G.beginPath(); G.arc(x - 4 * s, y - 14 * s, 2 * s, 0, 7); G.arc(x + 4 * s, y - 14 * s, 2 * s, 0, 7); G.fill(); }
    // Mund
    G.strokeStyle = "#111"; G.lineWidth = 1.2 * s; G.beginPath();
    if (a.alert) G.arc(x, y - 7 * s, 2.5 * s, 0, 7); else G.arc(x, y - 9 * s, 3 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    G.stroke();
    // Accessoire
    G.fillStyle = a.color; G.strokeStyle = a.color; G.lineWidth = 2 * s;
    switch (a.hat) {
      case "headset": G.beginPath(); G.arc(x, y - 14 * s, 13 * s, Math.PI * 1.05, Math.PI * 1.95); G.stroke(); G.fillRect(x - 15 * s, y - 16 * s, 4 * s, 7 * s); G.fillRect(x + 11 * s, y - 16 * s, 4 * s, 7 * s); G.beginPath(); G.moveTo(x + 13 * s, y - 9 * s); G.lineTo(x + 6 * s, y - 6 * s); G.stroke(); break;
      case "beret": G.beginPath(); G.ellipse(x - 2 * s, y - 23 * s, 12 * s, 5 * s, -0.2, 0, 7); G.fill(); G.fillRect(x - 1 * s, y - 30 * s, 2 * s, 4 * s); break;
      case "cap": G.beginPath(); G.arc(x, y - 19 * s, 10 * s, Math.PI, 0); G.fill(); G.fillRect(x, y - 20 * s, 14 * s, 3 * s); break;
      case "bow": G.beginPath(); G.moveTo(x + 6 * s, y - 24 * s); G.lineTo(x + 14 * s, y - 29 * s); G.lineTo(x + 14 * s, y - 19 * s); G.closePath(); G.moveTo(x + 6 * s, y - 24 * s); G.lineTo(x - 2 * s, y - 29 * s); G.lineTo(x - 2 * s, y - 19 * s); G.closePath(); G.fill(); break;
      case "pencil": G.save(); G.translate(x + 9 * s, y - 25 * s); G.rotate(0.6); G.fillRect(0, 0, 3 * s, 12 * s); G.restore(); break;
      case "glasses": G.strokeStyle = "#222"; G.lineWidth = 1.4 * s; G.beginPath(); G.arc(x - 4 * s, y - 14 * s, 3.5 * s, 0, 7); G.moveTo(x + 7.5 * s, y - 14 * s); G.arc(x + 4 * s, y - 14 * s, 3.5 * s, 0, 7); G.moveTo(x - 0.5 * s, y - 14 * s); G.lineTo(x + 0.5 * s, y - 14 * s); G.stroke(); break;
      case "mailcap": G.beginPath(); G.arc(x, y - 20 * s, 10 * s, Math.PI, 0); G.fill(); G.fillStyle = "#fff"; G.fillRect(x - 4 * s, y - 27 * s, 8 * s, 5 * s); break;
      case "helmet": G.beginPath(); G.arc(x, y - 17 * s, 12 * s, Math.PI, 0); G.fill(); G.fillStyle = a.alert && (t / 250 | 0) % 2 ? "#fff" : "#ffd84d"; G.beginPath(); G.arc(x, y - 29 * s, 3 * s, 0, 7); G.fill(); break;
      case "antenna": G.beginPath(); G.moveTo(x, y - 24 * s); G.lineTo(x, y - 32 * s); G.stroke(); G.fillStyle = a.sleep ? "#555" : (t / 400 | 0) % 2 ? "#00ff6e" : "#0a5"; G.beginPath(); G.arc(x, y - 33 * s, 3 * s, 0, 7); G.fill(); break;
    }
    if (a.sleep && !mini) { G.fillStyle = "rgba(255,255,255,.7)"; G.font = `${12 * s}px sans-serif`; G.fillText("z", x + 12 * s, y - 24 * s - (t / 200 % 10)); G.fillText("Z", x + 18 * s, y - 32 * s - (t / 260 % 10)); }
    if (a.alert && !mini) { G.fillStyle = "#ff4d4d"; G.font = `bold ${16 * s}px sans-serif`; G.fillText("!", x - 3 * s, y - 36 * s); }
    if (!mini && selected === a) { G.strokeStyle = "#fff"; G.setLineDash([4, 4]); G.beginPath(); G.ellipse(x, cy + 22 * s, 18 * s, 6 * s, 0, 0, 7); G.stroke(); G.setLineDash([]); }
  }

  /* ---------- Sprechblasen ---------- */
  function say(a, text, ms = 4500) {
    const b = document.createElement("div");
    b.className = "bubble"; b.style.borderColor = a.color; b.textContent = text;
    b._a = a; b._until = performance.now() + ms;
    bubbleLayer.appendChild(b);
    for (const o of [...bubbleLayer.children]) if (o !== b && o._a === a) o.remove();
  }
  function placeBubbles(t) {
    const s = Math.min(W, H * 1.6) / 900;
    for (const b of [...bubbleLayer.children]) {
      if (t > b._until) { b.remove(); continue; }
      const [x, y] = P(b._a.x, b._a.y);
      b.style.left = `${x}px`; b.style.top = `${y - 48 * s}px`;
    }
  }

  /* ---------- Verhalten ---------- */
  function walkTo(a, x, y) { a.tx = x; a.ty = y; a.mood = "walk"; }
  function goHome(a) { walkTo(a, a.desk[0], a.desk[1]); }
  function schedule(a, steps) { a.queue.push(...steps); }
  async function runQueue(a) {
    if (a.busy || !a.queue.length) return;
    a.busy = true;
    while (a.queue.length) {
      const step = a.queue.shift();
      await step();
    }
    a.busy = false;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const arrived = (a) => new Promise((r) => { const iv = setInterval(() => { if (a.mood !== "walk") { clearInterval(iv); r(); } }, 100); });

  // Echte Aktivität: Agent arbeitet, bringt Ergebnis zu JARVIS
  function playActivity(ev) {
    const a = byId[ev.agent] || byId.jarvis, j = byId.jarvis;
    if (a === j) { say(j, ev.ask ? `„${ev.ask}“` : `Erledige ${ev.tool} …`); j.work = 3500; return; }
    schedule(a, [
      async () => { if (ev.by === "jarvis") { walkTo(j, a.desk[0] + 0.05, a.desk[1] + 0.06); await arrived(j); say(j, ev.ask ? `Auftrag: ${ev.ask}` : "Kurzer Auftrag für dich."); await wait(1500); goHome(j); } },
      async () => { a.work = 3200; say(a, "Bin dran …", 3000); await wait(3200); },
      async () => { walkTo(a, j.desk[0] - 0.06, j.desk[1] + 0.07); await arrived(a); say(a, ev.res ? ev.res.slice(0, 110) : "Erledigt.", 6000); await wait(2600); say(j, "Danke. Sehr gut.", 2500); await wait(1200); goHome(a); },
    ]);
    runQueue(a);
  }
  // Leerlauf: zwei Agents treffen sich an der Kaffeemaschine
  function idleChat() {
    if (!visible) return;
    const pick = IDLE_LINES[(Math.random() * IDLE_LINES.length) | 0];
    const a = byId[pick[0]], b = byId[pick[1]];
    if (a.busy || b.busy || a.sleep) return;
    schedule(a, [async () => {
      a.busy = b.busy = true;
      walkTo(a, 0.88, 0.24); walkTo(b, 0.9, 0.3); await arrived(a); await arrived(b);
      say(a, pick[2], 3200); await wait(2200); say(b, pick[3], 3500); await wait(3000);
      goHome(a); goHome(b); await arrived(a); b.busy = false;
    }]);
    runQueue(a);
  }
  setInterval(idleChat, 16000);

  function applyState(s) {
    state = s;
    const down = Object.entries(s.sites || {}).filter(([, up]) => !up).map(([d]) => d);
    byId.waechter.alert = down.length > 0;
    if (down.length && !byId.waechter._said) { say(byId.waechter, `⚠ ${down.join(", ")} nicht erreichbar!`, 7000); byId.waechter._said = true; }
    if (!down.length) byId.waechter._said = false;
    byId.mac.sleep = !s.mac?.online;
    byId.bote.sleep = !(s.connected?.google || s.connected?.microsoft);
    const fresh = (s.activity || []).filter((e) => e.t > seen);
    if (seen === 0) { seen = Date.now(); return; }      // Beim ersten Laden keine alten Ereignisse nachspielen
    for (const ev of fresh.slice(-4)) playActivity(ev);
    if (fresh.length) seen = Math.max(...fresh.map((e) => e.t));
    if (selected) renderPanel();
  }

  /* ---------- Hauptschleife ---------- */
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (!visible || !W) return;
    const dt = Math.min(64, t - (lastT || t)); lastT = t;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawRoom(t);
    const s = Math.min(W, H * 1.6) / 900;
    // Bewegung
    for (const a of actors) {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = 0.00025 * dt;
      if (d > sp) { a.x += (dx / d) * sp; a.y += (dy / d) * sp; } else { a.x = a.tx; a.y = a.ty; if (a.mood === "walk") a.mood = "idle"; }
      if (a.work > 0) a.work -= dt;
    }
    for (const a of actors) drawDesk(a, t);
    for (const a of [...actors].sort((p, q) => p.y - q.y)) { const [x, y] = P(a.x, a.y); drawAgent(a, t, 1.25 * s * 1.4, x, y - 6 * s, false); }
    placeBubbles(t);
  }
  raf = requestAnimationFrame(frame);

  /* ---------- Interaktion ---------- */
  cv.addEventListener("click", (e) => {
    const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / W, my = (e.clientY - r.top) / H;
    let best = null, bd = 0.06;
    for (const a of actors) { const d = Math.hypot(a.x - mx, (a.y - 0.02 - my) * 0.7); if (d < bd) { bd = d; best = a; } }
    if (best) openPanel(best);
  });
  panel.querySelector(".ap-close").onclick = () => { selected = null; panel.hidden = true; };

  const QUICK = {
    jarvis: [["☀ Briefing", () => api.sendToJarvis("Briefing bitte.")], ["📰 Nachrichten", () => api.sendToJarvis("Was gibt's Neues?")]],
    claude: [["💡 Idee für heute", () => ask("claude", "Gib mir eine konkrete, kleine Idee, wie ich heute als Website-Azubi etwas Neues lernen oder verbessern kann.")]],
    gpt: [["🔁 Zweite Meinung", () => ask("gpt", "Nenne drei häufige Fehler kleiner Firmen-Websites und wie man sie schnell behebt.")]],
    kalender: [["📅 Diese Woche", () => run("calendar_events", { range: "week" })]],
    listen: [["📋 Alle Listen", () => run("lists", { action: "all" })]],
    archivar: [["🧠 Was weißt du?", () => run("memory", { action: "list" })]],
    bote: [["✉ Ungelesene", () => run("mail_list", { unread_only: true })]],
    waechter: [["🛡 Jetzt prüfen", () => run("website_status", {})]],
    mac: [["💻 Status", () => run("mac_action", { action: "status" })], ["🔔 Test-Mitteilung", () => run("mac_action", { action: "notify", value: "Grüße aus dem Agents-Büro!" })]],
  };
  function openPanel(a) {
    selected = a; panel.hidden = false;
    const av = panel.querySelector(".ap-avatar"), c2 = av.getContext("2d");
    c2.clearRect(0, 0, 96, 96);
    drawAvatar(c2, a);
    panel.querySelector(".ap-name").textContent = a.name; panel.querySelector(".ap-name").style.color = a.color;
    panel.querySelector(".ap-role").textContent = a.role;
    const q = panel.querySelector(".ap-quick"); q.innerHTML = "";
    for (const [label, fn] of QUICK[a.id] || []) { const b = document.createElement("button"); b.textContent = label; b.onclick = fn; q.appendChild(b); }
    panel.querySelector("textarea").placeholder = a.id === "jarvis" ? "Sag JARVIS etwas …" : `Auftrag an ${a.name} …`;
    renderPanel();
  }
  function drawAvatar(c2, a) { G = c2; try { drawAgent(a, performance.now(), 2.2, 48, 58, true); } finally { G = ctx; } }
  function renderPanel() {
    const a = selected; if (!a) return;
    const st = panel.querySelector(".ap-status");
    st.textContent = a.sleep ? (a.id === "mac" ? "schläft (Mac offline)" : "nicht verbunden") : a.alert ? "ALARM" : a.work > 0 ? "arbeitet …" : "bereit";
    const items = (state?.activity || []).filter((e) => e.agent === a.id).slice(-6).reverse();
    panel.querySelector(".ap-log").innerHTML = items.length ? items.map((e) => `<div class="ap-item"><span>${new Date(e.t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}</span> ${esc(e.ask || e.tool)}<br><small>${esc(e.res)}</small></div>`).join("") : `<div class="ap-item"><small>Noch keine Aufträge heute.</small></div>`;
  }
  function out(a, text) { say(a, text.slice(0, 140), 7000); const l = panel.querySelector(".ap-log"); l.insertAdjacentHTML("afterbegin", `<div class="ap-item ap-new">${esc(text)}</div>`); }
  async function run(tool, args) {
    const a = selected || byId.jarvis; a.work = 60000; say(a, "Bin dran …", 60000);
    try { const r = await api.bridge("run", { tool, args }); a.work = 0; out(a, r.result || r.error || "?"); if (String(r.result || "").length > 160) api.card(`${a.name}`, r.result); }
    catch (e) { a.work = 0; out(a, `Fehler: ${e.message}`); }
  }
  function ask(model, question) {
    const j = byId.jarvis, a = byId[model === "gpt" ? "gpt" : "claude"];
    walkTo(j, a.desk[0] + 0.05, a.desk[1] + 0.06); say(j, "Auftrag von Marc für dich.");
    setTimeout(() => goHome(j), 2500);
    selected = a; return run("ask_ai", { model, question, detail: "ausführlich" });
  }
  panel.querySelector(".ap-form").onsubmit = (e) => {
    e.preventDefault(); const ta = panel.querySelector("textarea"); const text = ta.value.trim(); if (!text || !selected) return; ta.value = "";
    const a = selected;
    out(a, `Marc: ${text}`);
    if (a.id === "jarvis") return api.sendToJarvis(text);
    if (a.id === "claude" || a.id === "gpt") return ask(a.id, text);
    if (a.id === "archivar") return run("memory", { action: "save", text });
    if (a.id === "listen") return run("lists", { action: "add", list: "todo", items: text });
    if (a.id === "mac") return run("mac_action", { action: "notify", value: text });
    if (a.id === "waechter") return run("website_status", { sites: text });
    if (a.id === "kalender" || a.id === "bote") return api.sendToJarvis(text); // natürliche Sprache → JARVIS entscheidet
  };
  panel.querySelector("textarea").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); panel.querySelector(".ap-form").requestSubmit(); } });

  return {
    show(v) { visible = v; if (v) { resize(); lastT = 0; } },
    update: applyState,
  };
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
