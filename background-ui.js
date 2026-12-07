const KEY = "jarvis-background-jobs-v1";
const LABELS = {
  queued:"In Warteschlange", running:"Läuft", waiting:"Wartet", paused:"Pausiert",
  waitingForPause:"Wird pausiert", complete:"Abgeschlossen", errored:"Fehler", terminated:"Gestoppt",
};
const OPEN = new Set(["queued","running","waiting","paused","waitingForPause"]);

export function mountBackground(root, {api, isReady, task}) {
  const panel = root.querySelector("#mk-background");
  const start = panel.querySelector("#mk-background-start");
  const model = panel.querySelector("#mk-background-model");
  const review = panel.querySelector("#mk-background-review");
  const rows = panel.querySelector("#mk-background-jobs");
  const feedback = panel.querySelector("#mk-background-status");
  const records = new Map();
  let active = false;
  let attached = false;
  let loading = false;
  let message = "";
  let pending = null;

  function stored() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value.filter(item=>item && /^[\da-f-]{36}$/.test(item.id)).slice(0,8) : [];
    } catch { return []; }
  }

  function render() {
    start.disabled = active || !isReady();
    feedback.textContent = message || (isReady() ? "" : "Eine Gerätekopplung ist erforderlich.");
    if (!isReady()) {
      rows.replaceChildren();
      return;
    }
    const items = stored().map(entry=>{
      const li = document.createElement("li");
      const data = records.get(entry.id);
      const time = new Intl.DateTimeFormat("de-DE",{dateStyle:"short",timeStyle:"short"}).format(entry.at||Date.now());
      const status = data?.output?.outcome==="error" ? "Fehler" : data?.output?.outcome==="partial" ? "Entwurf vorhanden" :
        LABELS[data?.status] || (data?.missing ? "Nicht verfügbar" : "Status wird geladen");
      const heading = document.createElement("strong");
      heading.textContent = `${entry.model} · ${time} · ${status}`;
      li.append(heading);
      if (data?.output?.message) {
        const output = document.createElement("p");
        output.className = "mk-result-text";
        output.textContent = data.output.message;
        li.append(output);
      }
      if (data?.output?.warning) {
        const warning = document.createElement("p");
        warning.textContent = data.output.warning;
        li.append(warning);
      }
      if (OPEN.has(data?.status)) {
        const cancel = document.createElement("button");
        cancel.className = "mk-btn";
        cancel.type = "button";
        cancel.textContent = "Weitere Schritte stoppen";
        cancel.onclick = async () => {
          cancel.disabled = true;
          try {
            records.set(entry.id,await api.bridge("background",{action:"cancel",id:entry.id}));
            render();
          } catch (error) { message = error.message; render(); }
        };
        li.append(cancel);
      }
      return li;
    });
    rows.replaceChildren(...items);
  }

  async function refresh() {
    if (!attached || !panel.open || loading || !isReady()) return;
    loading = true;
    try {
      const latest = stored().filter(({id})=>!records.has(id) || OPEN.has(records.get(id).status));
      if (!latest.length) return;
      await Promise.all(latest.map(async ({id})=>{
        try { records.set(id,await api.bridge("background?id="+encodeURIComponent(id))); }
        catch (error) { if (error.message==="Auftrag nicht gefunden.") records.set(id,{missing:true}); }
      }));
      render();
    } finally { loading = false; }
  }

  start.onclick = async () => {
    const text = task().trim();
    if (!isReady() || active) return;
    if (!text || text.length>4000) {
      message = "Gib einen Auftrag mit höchstens 4.000 Zeichen ein.";
      render();
      return;
    }
    const draft = {task:text,model:model.value,review:review.checked};
    const fingerprint = JSON.stringify(draft);
    if (!pending || pending.fingerprint!==fingerprint) pending = {id:crypto.randomUUID(),fingerprint};
    const {id} = pending;
    const entry = {id,model:model.options[model.selectedIndex].text,at:Date.now()};
    active = true;
    message = "";
    render();
    try {
      // Save only the reference before submitting, so the state remains recoverable if the page closes.
      localStorage.setItem(KEY,JSON.stringify([entry,...stored().filter(old=>old.id!==id)].slice(0,8)));
      await api.bridge("background",{action:"start",id,...draft});
      pending = null;
      records.delete(id);
      message = "Hintergrundauftrag gespeichert.";
    } catch (error) { message = error.message; }
    finally { active=false; render(); refresh(); }
  };
  panel.addEventListener("toggle",()=>{ render(); refresh(); });
  setInterval(refresh,6000);
  return {
    show(visible){ attached=visible; if(visible){render();refresh();} },
    render(){ if(panel.open){render();refresh();} },
    reset(){ records.clear(); pending=null; render(); },
  };
}
