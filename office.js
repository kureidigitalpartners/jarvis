import { copyResult } from "./result-actions.js?v=mk3.10";
import { mountBackground } from "./background-ui.js?v=mk3.10";
import { createWorkflow, executeWorkflow, suggestContext, readBridgeResult } from "./collaboration.js?v=mk3.10";
import { AGENT_RULES, TEAM_RULES, instructionsFor, readKnowledge, saveKnowledge } from "./agent-rules.js?v=mk3.10";
// J.A.R.V.I.S. MK III: agent command centre, using the existing authenticated bridge.
export const AGENTS = [
  {id:"claude",name:"CLAUDE",role:"Analyse & Schreiben",color:"#ffba61",tags:["Analyse","Strategie","Text"]},
  {id:"jarvis",name:"JARVIS",role:"Zentrale KI & Steuerung",color:"#00f7a4",tags:["Koordination","Sprache","Briefing"]},
  {id:"gpt",name:"GPT",role:"Zweite Meinung & Ideen",color:"#62e9ff",tags:["Ideen","Prüfung","Lösungen"]},
  {id:"gehirn",name:"GEHIRN",role:"Planung & Delegation",color:"#a8bbff",tags:["Planung","Problemlösung","Claude"]},
  {id:"mac",name:"MAC-LINK",role:"Mac-Verbindung",color:"#b0e6ff",tags:["Mac","Status","Mitteilungen"]},
  {id:"mnemosyne",name:"MNEMOSYNE",role:"Wissensmodul · vorhandener Speicher",color:"#ff98db",tags:["Wissen","Erinnerungen","Archiv"]},
  {id:"kalender",name:"KALLI",role:"Kalender & Termine",color:"#ffb660",tags:["Kalender","Termine"]},
  {id:"listen",name:"LISTE",role:"Aufgaben & To-dos",color:"#ffe15f",tags:["Aufgaben","Listen"]},
  {id:"archivar",name:"ARCHIVAR",role:"Notizen & Gedächtnis",color:"#be91ff",tags:["Notizen","Gedächtnis"]},
  {id:"bote",name:"POSTBOTE",role:"Mail & Nachrichten",color:"#71c6ff",tags:["Mail","Postfach"]},
  {id:"waechter",name:"WÄCHTER",role:"Website-Überwachung",color:"#ff666e",tags:["Websites","Verfügbarkeit"]}
];
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const str = x => typeof x === "string" ? x : x == null ? "" : JSON.stringify(x,null,2);
const norm = id => id === "chatgpt" ? "gpt" : id;
const stamp = t => { const d = new Date(t); return Number.isNaN(d.getTime()) ? "–" : d.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}); };
const list = x => Array.isArray(x) ? x : [];
const art = a => '<img class="mk-art" src="avatars/'+a.id+'.webp?v=mk3.10" alt="" width="360" height="360" decoding="async">';
export function createOffice(root, api) {
  root.classList.add("mk3");
  const byId = Object.fromEntries(AGENTS.map(a=>[a.id,a]));
  let state=null, connection="loading", updated=0, selected=byId.jarvis, visible=false;
  const pending=new Set(), localLogs=new Map(), activeTasks=new Map(), agentDrafts=new Map();
  let currentWorkflow=null, teamInitiator="jarvis", lastTeamRender="";
  const q = s=>root.querySelector(s);
  const stateTag = '<span class="mk-state" data-tone="gray"></span>';
  root.innerHTML =
    '<aside class="mk-rail" aria-label="Systemdaten">'+
      '<section class="mk-panel"><h3 class="mk-title">SYSTEM-ÜBERSICHT</h3><div id="mk-connection">'+stateTag+'</div><p class="mk-muted" id="mk-updated">Warte auf Bridge-Daten.</p><div class="mk-line"><span>Mac-Link</span><b id="mk-mac">–</b></div><div class="mk-line"><span>Mail-Anbindung</span><b id="mk-mail">–</b></div><button class="mk-btn mk-wide" id="mk-refresh" type="button">↻ Status aktualisieren</button></section>'+
      '<section class="mk-panel"><h3 class="mk-title">GEDÄCHTNIS</h3><div class="mk-metric" id="mk-memory">–</div><p class="mk-muted">Einträge im bestehenden Jarvis-Speicher</p><button class="mk-btn mk-wide" id="mk-open-memory" type="button">Wissen ansehen</button></section>'+
      '<section class="mk-panel"><h3 class="mk-title">AUFTRÄGE</h3><div class="mk-line"><span>Im Eingang</span><b id="mk-inbox">–</b></div><div class="mk-line"><span>Aktive Aufrufe hier</span><b id="mk-running">0</b></div><div class="mk-line"><span>Offene To-dos</span><b id="mk-todos">–</b></div><button class="mk-btn mk-wide" id="mk-open-tasks" type="button">Listen öffnen</button></section>'+
      '<section class="mk-panel"><h3 class="mk-title">WEBSITE-WÄCHTER</h3><div id="mk-web" class="mk-muted">Noch kein Status.</div><button class="mk-btn mk-wide" id="mk-check" type="button">Jetzt prüfen</button></section>'+
    '</aside>'+
    '<main class="mk-main">'+
      '<header class="mk-banner"><div class="mk-banner-head"><div><h2>J.A.R.V.I.S. COMMAND CENTER</h2></div><div class="mk-banner-actions"><button class="mk-btn" id="mk-open-jobs" type="button">Hintergrundaufträge</button><button class="mk-btn mk-btn-primary" id="mk-open-mission" type="button">Neuer Auftrag ↓</button></div></div><div class="mk-stats">'+
      '<div class="mk-stat"><small>AUFGABEN</small><div class="mk-metric" id="mk-stat-tasks">–</div></div>'+
      '<div class="mk-stat"><small>AGENTS / MODULE</small><div class="mk-metric">'+AGENTS.length+'</div></div>'+
      '<div class="mk-stat"><small>GEDÄCHTNIS</small><div class="mk-metric" id="mk-stat-memory">–</div></div>'+
      '<div class="mk-stat"><small>MAC-STATUS</small><div class="mk-metric" id="mk-stat-mac">–</div></div>'+
      '</div></header>'+
      '<div class="mk-notice" id="mk-notice" hidden><span id="mk-notice-text" role="status"></span> <button class="mk-textbutton" id="mk-pair-help" type="button" hidden>Gerät koppeln</button><button class="mk-textbutton" id="mk-retry" type="button" hidden>Erneut versuchen</button></div>'+
      '<button class="mk-live-jump mk-btn" id="mk-live-jump" type="button" hidden></button>'+
      '<section class="mk-stage" aria-label="Agentenbüro"><div class="mk-stage-head"><h3 class="mk-title">AGENTS // KOMMANDOBRÜCKE</h3><span class="mk-muted">Figur auswählen</span></div><div class="mk-roster">'+
      AGENTS.map(a=>'<button type="button" class="mk-agent" data-agent="'+a.id+'" style="--agent:'+a.color+'" aria-pressed="'+(a.id==="jarvis")+'">'+art(a)+'<span class="mk-platform"></span><span class="mk-name">'+a.name+'</span>'+stateTag+'<span class="mk-agent-role">'+a.role+'</span><span class="mk-agent-work" hidden></span></button>').join("")+
      '</div></section>'+
      '<section class="mk-panel mk-mission" tabindex="-1"><h3 class="mk-title">MISSION CONTROL</h3>'+
      '<form id="mk-team-form" class="mk-command">'+
        '<label for="mk-team-task">Was soll JARVIS erledigen? <span id="mk-team-initiator"></span></label>'+
        '<textarea id="mk-team-task" rows="2" maxlength="8000" required placeholder="Plane, analysiere oder löse eine Aufgabe gemeinsam …"></textarea>'+
        '<div class="mk-examples" id="mk-examples" aria-label="Auftragsvorlagen">'+
          '<button class="mk-btn" type="button" data-template="Hilf mir, meinen Tag zu planen. Schlage drei Prioritäten und einen Zeitplan vor.">Tag planen</button>'+
          '<button class="mk-btn" type="button" data-template="Prüfe meinen Entwurf auf Klarheit und fehlende Informationen: ">Entwurf prüfen</button>'+
          '<button class="mk-btn" type="button" data-template="Erstelle eine Checkliste für folgendes Projekt: ">Checkliste erstellen</button></div>'+
        '<fieldset class="mk-modes"><legend>Ausführung</legend>'+
          '<label><input type="radio" name="mk-execution" value="team" checked><span><b>Team-Mission</b><small>Fortschritt hier verfolgen</small></span></label>'+
          '<label><input type="radio" name="mk-execution" value="background"><span><b>Im Hintergrund</b><small>Ergebnis später abrufen</small></span></label></fieldset>'+
        '<div id="mk-foreground-options"><details class="mk-project" id="mk-context-options"><summary>Kontext und Freigaben</summary>'+
        '<label class="mk-consent"><input type="checkbox" id="mk-context"> Relevante Kalender-, Aufgaben-, Gedächtnis- oder Systemdaten an die beteiligten KI-Dienste übertragen</label>'+
        '<label class="mk-consent"><input type="checkbox" id="mk-use-notes"> Gespeicherte Arbeitshinweise für diese Mission mitgeben</label>'+
        '<details class="mk-project" id="mk-project"><summary>Lokale Projektdatei hinzufügen</summary>'+
          '<label for="mk-project-file" class="mk-muted">Markdown- oder Textdatei</label>'+
          '<input id="mk-project-file" type="file" accept=".md,.markdown,.txt,text/markdown,text/plain">'+
          '<label for="mk-brain-folder" class="mk-muted">Oder den lokalen Ordner „00 Gehirn“ auswählen</label>'+
          '<input id="mk-brain-folder" type="file" webkitdirectory>'+
          '<div id="mk-brain-selection" hidden><label for="mk-brain-document" class="mk-muted">Gehirn-Datei auswählen</label> <select id="mk-brain-document"></select></div>'+
          '<p class="mk-muted" id="mk-project-status" role="status"></p>'+
          '<div class="mk-command" id="mk-project-draft" hidden>'+
            '<label for="mk-project-preview" class="mk-muted">Ausschnitt prüfen und bei Bedarf kürzen</label>'+
            '<textarea id="mk-project-preview" maxlength="4000" rows="5"></textarea>'+
            '<label class="mk-consent"><input type="checkbox" id="mk-share-project"> Diesen Ausschnitt an die beteiligten KI-Dienste übergeben. Nur Inhalte ohne Kundendaten oder Zugangsdaten freigeben.</label>'+
            '<button class="mk-btn" id="mk-remove-project" type="button">Ausschnitt entfernen</button>'+
          '</div>'+
        '</details>'+
        '<p class="mk-muted" id="mk-team-preview"></p></details>'+
        '<div class="mk-team-buttons"><button class="mk-btn mk-btn-primary" id="mk-team-send" type="submit">Team-Mission starten</button>'+
        '<button class="mk-btn" id="mk-team-stop" type="button" hidden>Weitere Schritte stoppen</button></div></div>'+
        '<div id="mk-background-controls" class="mk-background-controls" hidden>'+
          '<label for="mk-background-model">Modell <select id="mk-background-model"><option value="gpt">GPT</option><option value="claude">Claude</option></select></label>'+
          '<label class="mk-consent"><input type="checkbox" id="mk-background-review"> Vom zweiten Modell prüfen lassen</label>'+
          '<p class="mk-muted">Der Text oben wird für die Ausführung über den Mac-Link gespeichert. Das Ergebnis findest du unter Hintergrundaufträge.</p>'+
          '<button class="mk-btn mk-btn-primary" type="submit" id="mk-background-start">Im Hintergrund starten</button></div>'+
        '<p id="mk-background-status" class="mk-muted" role="status"></p></form>'+
      '<details class="mk-project mk-background" id="mk-background"><summary>Hintergrundaufträge <span id="mk-background-meta"></span></summary>'+
        '<p class="mk-muted">Ein laufender Mac-Aufruf kann beim Stoppen noch zu Ende laufen.</p><ul id="mk-background-jobs" class="mk-list"></ul>'+
      '</details><div id="mk-team-flow" class="mk-flow" aria-live="polite"></div><div id="mk-team-result" class="mk-team-result" tabindex="-1" aria-labelledby="mk-result-title" hidden></div></section>'+
      '<div class="mk-ops"><section class="mk-panel"><h3 class="mk-title">OFFENE TASKS</h3><ul id="mk-task-list" class="mk-list"></ul><button class="mk-textbutton" id="mk-all-tasks" type="button">Alle Listen →</button></section><section class="mk-panel"><h3 class="mk-title">LETZTE AKTIVITÄTEN</h3><div class="mk-log" id="mk-global-log"></div></section></div>'+
    '</main>'+
    '<aside class="mk-detail" aria-label="Agent-Details" tabindex="-1">'+
      '<section class="mk-panel"><h3 class="mk-title">AGENT – DETAILS</h3><button class="mk-textbutton mk-back" id="mk-roster-back" type="button">↑ Zurück zu den Figuren</button><div class="mk-profile" id="mk-profile"></div><div class="mk-tags" id="mk-tags"></div><div id="mk-agent-current" class="mk-current"></div><div class="mk-line"><span>Aufträge im Eingang</span><b id="mk-agent-inbox">–</b></div><p class="mk-muted" id="mk-agent-description"></p></section>'+
      '<section class="mk-panel"><h3 class="mk-title">SCHNELLAKTIONEN</h3><div class="mk-quick" id="mk-quick"></div><form class="mk-command" id="mk-command"><label for="mk-input" class="mk-muted">Neuer Auftrag an diesen Agenten</label><textarea id="mk-input" rows="3" maxlength="8000" placeholder="Auftrag eingeben …"></textarea><button type="submit" class="mk-btn mk-btn-primary" id="mk-send">▶ AUFTRAG SENDEN</button><button type="button" class="mk-btn" id="mk-agent-team">Mit Team bearbeiten</button></form></section>'+
      '<details class="mk-panel mk-knowledge" id="mk-knowledge"><summary>Wissen und Arbeitsregeln</summary><ul id="mk-rules"></ul><p id="mk-agent-rule"></p><form id="mk-knowledge-form" class="mk-command"><label for="mk-knowledge-scope">Bereich</label><select id="mk-knowledge-scope"><option value="shared">Gemeinsam</option><option value="agent">Dieser Agent</option></select><label for="mk-knowledge-input">Arbeitshinweise</label><textarea id="mk-knowledge-input" maxlength="1200" rows="3"></textarea><p class="mk-muted">In diesem Browser gespeichert. Bei Team-Missionen kannst du Hinweise für die KI-Dienste freigeben.</p><button class="mk-btn" type="submit">Hinweise speichern</button><span id="mk-knowledge-status" role="status"></span></form></details>'+
      '<section class="mk-panel"><h3 class="mk-title">AGENTENVERLAUF</h3><div class="mk-log" id="mk-agent-log" aria-live="polite"></div></section>'+
    '</aside>';
  const ready = () => connection==="online" && !!state;
  const background = mountBackground(root,{api,isReady:ready,task:()=>q("#mk-team-task").value});
  const tasks = () => list(state?.lists?.todo).filter(x=>!x.done);
  const inbox = a => list(state?.inbox).filter(x=>norm(x.to)===a.id).length;
  const down = () => Object.entries(state?.sites || {}).filter(([,v])=>v===false).map(([k])=>k);
  function status(a) {
    if(currentWorkflow?.steps.some(s=>s.agent===a.id&&s.status==="running"))return ["Arbeitet im Team","blue"];
    if(pending.has(a.id))return ["Aufruf läuft","blue"];
    if(currentWorkflow?.status==="running"&&currentWorkflow.steps.some(s=>s.agent===a.id&&s.status==="queued"))return ["Wartet auf Übergabe","yellow"];
    if(!ready())return [connection==="unpaired"?"Nicht gekoppelt":connection==="offline"?"Nicht erreichbar":"Warte auf Daten",connection==="offline"?"red":"gray"];
    if(a.id==="mac")return state.mac?.online===true?["Mac online","green"]:state.mac?.online===false?["Mac offline","red"]:["Mac-Status unbekannt","gray"];
    if(a.id==="bote")return state.connected?.google || state.connected?.microsoft ? ["Mail gekoppelt","green"]:state.connected?["Mail nicht gekoppelt","yellow"]:["Mail-Status unbekannt","gray"];
    if(a.id==="waechter" && down().length)return [down().length+" Website(s) offline","red"];
    if(inbox(a))return [inbox(a)+" im Eingang","yellow"];
    if(a.id==="gehirn" || a.id==="mnemosyne")return ["Modul verfügbar","blue"];
    return ["Bridge verfügbar","green"];
  }
  function setStatus(el, value) {el.textContent=value[0];el.dataset.tone=value[1];}
  function setText(id,val){q("#"+id).textContent=String(val);}
  function entry(t, title, result, error=false){return '<div class="mk-event" data-error="'+error+'"><time>'+esc(stamp(t))+'</time>'+esc(title)+'<small>'+esc(str(result))+'</small></div>';}
  function failedActivity(event) {
    if (event.error === true) return true;
    if (event.tool !== "ask_ai") return false;
    try {
      readBridgeResult({result:event.res}, event.tool, {model:norm(event.agent)});
      return false;
    } catch {
      return true;
    }
  }
  const names = ids => ids.map(id => byId[id]?.name || id).join(" + ");
  const knowledgeScope = () => q("#mk-knowledge-scope").value === "shared" ? "shared" : selected.id;
  function showKnowledge() {
    setText("mk-agent-rule", AGENT_RULES[selected.id]);
    q("#mk-knowledge-input").value = readKnowledge()[knowledgeScope()] || "";
    setText("mk-knowledge-status", "");
  }
  function history(a) {
    const ids=a.id==="gehirn"?["gehirn"]:a.id==="mnemosyne"?["archivar","mnemosyne"]:[a.id];
    const remote=ready()?list(state.activity).filter(e=>ids.includes(norm(e.agent))).slice(-8).reverse().map(e=>entry(e.t,e.ask||e.tool||"Aktivität",e.res,failedActivity(e))): [];
    const local=list(localLogs.get(a.id)).slice(0,8).map(e=>entry(e.t,e.title,e.result,e.error));
    return local.concat(remote).slice(0,12).join("")||'<p class="mk-muted">Noch keine Aktivität verfügbar.</p>';
  }
  function local(a,title,result,error=false) {
    localLogs.set(a.id,[{t:Date.now(),title,result,error},...list(localLogs.get(a.id))].slice(0,15));render();
  }
  function reveal(el) {
    el.focus({preventScroll:true});
    el.scrollIntoView({block:"start"});
  }
  function select(a,scroll=false){
    agentDrafts.set(selected.id,q("#mk-input").value);
    selected=a;
    showKnowledge();
    root.querySelectorAll(".mk-agent").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.agent===a.id)));
    q("#mk-profile").style.setProperty("--agent",a.color);
    q("#mk-profile").innerHTML=art(a)+'<div class="mk-profile-text"><div class="mk-profile-name">'+a.name+'</div><div class="mk-profile-role">'+a.role+'</div>'+stateTag+'</div>';
    q("#mk-tags").innerHTML=a.tags.map(t=>'<span class="mk-tag">'+esc(t)+'</span>').join("");
    q("#mk-input").value=agentDrafts.get(a.id) || "";
    q("#mk-input").placeholder="Auftrag an "+a.name+" …";
    q("#mk-quick").replaceChildren();
    for(const [label,fn] of quick(a)){const b=document.createElement("button");b.type="button";b.className="mk-btn";b.textContent=label;b.onclick=fn;q("#mk-quick").append(b);}
    render();
    if(scroll && matchMedia("(max-width: 960px)").matches)reveal(q(".mk-detail"));
  }
  async function run(a,tool,args,label){
    if(!ready()||pending.has(a.id))return;
    pending.add(a.id);activeTasks.set(a.id,{title:label,where:"Bridge / "+tool,why:"Direkt beauftragte Aktion",started:Date.now()});local(a,label,"Anfrage an Bridge gesendet.");
    try{
      const r=await api.bridge("run",{tool,args});
      local(a,label,readBridgeResult(r,tool,args));
    }catch(e){local(a,label,"Fehler: "+e.message,true);}
    finally{pending.delete(a.id);activeTasks.delete(a.id);render();api.refresh?.();}
  }
  async function say(a,text){
    if(!ready()||pending.has(a.id))return;
    pending.add(a.id);activeTasks.set(a.id,{title:text,where:"JARVIS / Sprachdialog",why:"Direkt beauftragte Aktion",started:Date.now()});local(a,text,"Übergabe an JARVIS …");
    try {await api.sendToJarvis(text);local(a,text,"An JARVIS übergeben. Antwort im HUD/Sprachdialog.");}
    catch(e){local(a,text,"Fehler: "+e.message,true);}
    finally{pending.delete(a.id);activeTasks.delete(a.id);render();}
  }
  const ask=(a,model,question)=>run(a,"ask_ai",{model,question:instructionsFor(a.id)+"\n\nAuftrag: "+question,detail:"ausführlich"},question);
  function quick(a){
    const R=(tool,args,label)=>()=>run(a,tool,args,label), S=text=>()=>say(a,text);
    switch(a.id){
      case "jarvis":return [["Briefing",S("Briefing bitte.")],["Nachrichten",S("Was gibt's Neues?")],["Mac-Status",R("mac_action",{action:"status"},"Mac-Status")],["System-Check",R("website_status",{},"Website-Status")]];
      case "claude":return [["Idee für heute",()=>ask(a,"claude","Gib mir eine konkrete Idee, wie ich heute meine Website-Arbeit verbessern kann.")]];
      case "gpt":return [["Zweite Meinung",()=>ask(a,"gpt","Nenne drei häufige Fehler kleiner Firmen-Websites und wie man sie behebt.")]];
      case "gehirn":return [["Plan entwickeln",()=>ask(a,"claude","Schlage einen klaren, priorisierten Arbeitsplan für meine nächste Aufgabe vor und frage nach fehlenden Informationen.")],["Neuer Denkauftrag",()=>q("#mk-input").focus()]];
      case "mnemosyne":case "archivar":return [["Wissen anzeigen",R("memory",{action:"list"},"Gedächtnis lesen")],["Notiz speichern",()=>q("#mk-input").focus()]];
      case "kalender":return [["Diese Woche",R("calendar_events",{range:"week"},"Wochentermine")],["Termin planen",()=>q("#mk-input").focus()]];
      case "listen":return [["Alle Listen",R("lists",{action:"all"},"Listen abrufen")],["To-do hinzufügen",()=>q("#mk-input").focus()]];
      case "bote":return [["Ungelesene Mails",R("mail_list",{unread_only:true},"Ungelesene Mails")]];
      case "waechter":return [["Websites prüfen",R("website_status",{},"Website-Status")]];
      case "mac":return [["Mac-Status",R("mac_action",{action:"status"},"Mac-Status")],["Test-Mitteilung",R("mac_action",{action:"notify",value:"Grüße aus dem Jarvis Command Center!"},"Test-Mitteilung")]];
      default:return [];
    }
  }
  function submit(a,text){
    switch(a.id){
      case "claude":case "gpt":return ask(a,a.id,text);
      case "gehirn":return ask(a,"claude",text);
      case "archivar":case "mnemosyne":return run(a,"memory",{action:"save",text}, "Notiz speichern");
      case "listen":return run(a,"lists",{action:"add",list:"todo",items:text},"To-do hinzufügen: "+text);
      case "mac":return run(a,"mac_action",{action:"notify",value:text},"Mitteilung an Mac");
      case "waechter":return run(a,"website_status",{sites:text},"Website prüfen: "+text);
      default:return say(a,text);
    }
  }
  const teamRunning=()=>currentWorkflow?.status==="running";
  const activeFor=a=>currentWorkflow?.steps.find(s=>s.agent===a.id&&s.status==="running")||activeTasks.get(a.id);
  const phase=s=>({queued:"Wartet",running:"Arbeitet",done:"Erledigt",error:"Fehler",skipped:"Übersprungen"}[s]||s);
  const teamPhase=s=>({queued:"Geplant",running:"Läuft",done:"Abgeschlossen",partial:"Teilweise abgeschlossen",error:"Fehler",canceled:"Gestoppt"}[s]||s);
  function renderTeam(){
    const w=currentWorkflow, flow=q("#mk-team-flow"), result=q("#mk-team-result"), running=teamRunning();
    q("#mk-team-send").disabled=!ready()||running||pending.size>0;
    q("#mk-team-stop").disabled=!running||w.cancelRequested;
    q("#mk-team-stop").hidden=!running;
    q("#mk-context").disabled=!!running;
    q("#mk-use-notes").disabled=!!running;
    const jump = q("#mk-live-jump");
    jump.hidden = !w;
    const active = w?.steps.find(item => item.status === "running");
    jump.textContent = !running ? (w?.result ? "Letztes Missionsergebnis ansehen ↓" : "Letzten Missionsverlauf ansehen ↓") : active ? names([active.agent]) + " · " + active.title + " ↓" : "Laufende Mission ansehen ↓";
    const snapshot = JSON.stringify(w);
    if (snapshot === lastTeamRender) return;
    lastTeamRender = snapshot;
    const openSteps = new Set([...flow.querySelectorAll("details[open]")].map(el => el.parentElement.parentElement.dataset.step));

    if(!w){flow.innerHTML='<p class="mk-muted">Gehirn wählt den Hauptagenten. Je nach Auftrag kommen freigegebene Fachmodule oder ein zweites Modell hinzu.</p>';result.hidden=true;return;}
    flow.innerHTML='<div class="mk-flow-head"><b>'+esc(teamPhase(w.status))+'</b><span>'+esc(stamp(w.created))+'</span></div><p class="mk-flow-task">'+esc(w.task)+'</p>'+
      w.steps.map((st,i)=>'<div class="mk-step" data-phase="'+esc(st.status)+'" data-step="'+i+'"><span class="mk-step-no">'+(i+1)+'</span><div class="mk-step-body"><div class="mk-step-title"><b>'+esc(byId[st.agent]?.name||st.agent)+'</b><span>'+esc(phase(st.status))+'</span></div><strong>'+esc(st.title)+'</strong><div class="mk-muted">'+esc(st.why)+' · '+esc(st.where)+(st.started?' · '+esc(stamp(st.started)):'')+'</div>'+(st.received.length?'<div class="mk-handoff">Von '+esc(names(st.received))+' an '+esc(names([st.agent]))+'</div>':'')+(st.result?'<details'+(openSteps.has(String(i))?' open':'')+'><summary>Details ansehen</summary><pre>'+esc(st.result)+'</pre></details>':'')+'</div></div>').join("");
    result.hidden=!w.result;
    result.innerHTML=w.result?'<h3 class="mk-title" id="mk-result-title">MISSIONSERGEBNIS</h3>'+
      '<div class="mk-result-text">'+esc(w.result)+'</div><div class="mk-result-actions"><button class="mk-btn" type="button" id="mk-copy-result">Ergebnis kopieren</button>'+
      '<span class="mk-muted" role="status" id="mk-copy-status"></span></div>':'';
    if (w.result) q("#mk-copy-result").onclick=async()=>{
      const output=result.querySelector(".mk-result-text");
      const feedback=q("#mk-copy-status");
      const message=await copyResult(output);
      if (feedback.isConnected) feedback.textContent=message;
    };
  }
  const projectFile = q("#mk-project-file");
  const projectPreview = q("#mk-project-preview");
  const shareProject = q("#mk-share-project");
  let fileRevision = 0;
  function clearProject() {
    fileRevision++;
    projectFile.value = "";
    projectPreview.value = "";
    shareProject.checked = false;
    q("#mk-project-draft").hidden = true;
    setText("mk-project-status", "");
    previewContext();
  }
  async function loadProject(file) {
    clearProject();
    if (!file) return;
    if (!/\.(?:md|markdown|txt)$/i.test(file.name) || file.size > 65_536) {
      setText("mk-project-status", "Bitte wähle eine Markdown- oder Textdatei mit höchstens 64 KB.");
      return;
    }
    const revision = fileRevision;
    try {
      const content = (await file.text()).trim();
      if (revision !== fileRevision) return;
      if (!content || content.includes("\0") || content.includes("\uFFFD")) {
        setText("mk-project-status", "Die Datei ist leer oder enthält keinen lesbaren UTF-8-Text.");
        return;
      }
      projectPreview.value = content.slice(0,4000);
      q("#mk-project-draft").hidden = false;
      setText("mk-project-status", content.length > 4000 ? "Die Vorschau enthält die ersten 4.000 Zeichen." : "Der Ausschnitt ist bereit zur Prüfung.");
    } catch {
      if (revision === fileRevision) setText("mk-project-status", "Die Datei konnte nicht gelesen werden.");
    }
  }
  projectFile.onchange = ()=>loadProject(projectFile.files[0]);
  const brainFolder = q("#mk-brain-folder");
  const brainDocument = q("#mk-brain-document");
  let brainFiles = [];
  brainFolder.onchange = () => {
    clearProject();
    brainFiles = [...brainFolder.files].filter(file=>{
      const relative = file.webkitRelativePath.split("/");
      return relative[0] === "00 Gehirn" && file.size<=65_536 && (
        relative.length===2 && /^(?:00 (?:LIESMICH|Start)|01 Standards|02 Regeln|03 Projekte).+\.md$/i.test(relative[1]) ||
        relative.length===3 && relative[1]==="Agenten" && /^\d{2} [^/]+\.md$/i.test(relative[2])
      );
    }).sort((a,b)=>a.webkitRelativePath.localeCompare(b.webkitRelativePath,"de"));
    brainDocument.replaceChildren(new Option("Datei auswählen",""),...brainFiles.map((file,index)=>new Option(file.name,String(index))));
    q("#mk-brain-selection").hidden = !brainFiles.length;
    setText("mk-project-status",brainFiles.length ? "Wähle die relevante Regel- oder Agentendatei aus." : "Im ausgewählten Ordner wurden keine passenden Gehirn-Dateien gefunden.");
  };
  brainDocument.onchange = () => loadProject(brainDocument.value==="" ? null : brainFiles[Number(brainDocument.value)]);
  projectPreview.oninput = () => { shareProject.checked = false; previewContext(); };
  shareProject.onchange = previewContext;
  q("#mk-remove-project").onclick = () => { clearProject(); brainDocument.value=""; };

  async function launchTeam(task,initiator){
    if(!ready()||teamRunning()||pending.size||!task.trim())return;
    currentWorkflow=createWorkflow(task,initiator,q("#mk-context").checked);
    const w=currentWorkflow;
    const projectContext = shareProject.checked ? projectPreview.value.trim() : "";
    clearProject();
    try {
      await executeWorkflow(w, {
        bridge:api.bridge, onUpdate:render, canContinue:()=>ready(),
        knowledge:q("#mk-use-notes").checked ? readKnowledge() : {},
        projectContext,
      });
    }
    catch(e){w.status="error";w.result="Fehler: "+String(e.message||e);render();}
    finally{api.refresh?.();render();}
  }
  function previewContext(){
    const allowed=q("#mk-context").checked?suggestContext(q("#mk-team-task").value):[];
    const share = [];
    if (allowed.length) share.push("Kontextmodule zur Auswahl: "+names(allowed)+" (maximal zwei).");
    if (q("#mk-use-notes").checked) share.push("Gespeicherte Arbeitshinweise sind freigegeben.");
    if (shareProject.checked && projectPreview.value.trim()) share.push("Der geprüfte Projektausschnitt ist freigegeben.");
    setText("mk-team-preview", share.join(" ") || "Freigabe: Auftrag und KI-Ergebnisse.");

  }
  function render(){
    background.render();
    const connected=ready(), mac=connected?(state.mac?.online===true?"Online":state.mac?.online===false?"Offline":"Unbekannt"):"–";
    setStatus(q("#mk-connection .mk-state"),connected?["Bridge verbunden","green"]:connection==="unpaired"?["Gerät nicht gekoppelt","yellow"]:connection==="offline"?["Bridge nicht erreichbar","red"]:["Verbindung wird geprüft","gray"]);
    setText("mk-updated",updated?"Letzte Antwort: "+stamp(updated)+(connected?"":" · nicht aktuell"):"Noch keine Bridge-Antwort.");
    setText("mk-mac",mac);setText("mk-stat-mac",mac);
    setText("mk-mail",connected?(state.connected?.google||state.connected?.microsoft?"Gekoppelt":state.connected?"Nicht gekoppelt":"Unbekannt"):"–");
    const count=connected&&Number.isFinite(state.memoryCount)?state.memoryCount:"–";
    setText("mk-memory",count);setText("mk-stat-memory",count);
    const hasInbox=connected && Array.isArray(state.inbox);
    const hasTasks=connected && Array.isArray(state.lists?.todo);
    setText("mk-inbox",hasInbox?state.inbox.length:"–");setText("mk-running",pending.size+(teamRunning()?1:0));
    setText("mk-todos",hasTasks?tasks().length:"–");setText("mk-stat-tasks",hasTasks?tasks().length:"–");
    const notice=q("#mk-notice");notice.hidden=connected;
    setText("mk-notice-text",connection==="unpaired"?"Gerät nicht gekoppelt. Termine, Daten und Aufträge werden nach der Kopplung verfügbar.":connection==="offline"?"Bridge nicht erreichbar. Live-Daten und Aufträge sind vorübergehend deaktiviert.":"Verbindung mit der Bridge wird geprüft …");
    q("#mk-pair-help").hidden=connection!=="unpaired";
    q("#mk-retry").hidden=connection!=="offline";
    q("#mk-web").innerHTML=!connected?'<span class="mk-muted">Kein aktueller Status.</span>':down().length?'<div class="mk-alert">⚠ '+esc(down().join(", "))+'</div>':Object.keys(state.sites||{}).length?'<span class="mk-state" data-tone="green">Keine Offline-Meldung</span>':'<span class="mk-muted">Keine Website-Daten vorhanden.</span>';
    q("#mk-task-list").innerHTML=hasTasks&&tasks().length?tasks().slice(0,6).map(x=>'<li>☐ '+esc(x.t)+'</li>').join(""):'<li class="mk-muted">'+(hasTasks?"Keine offenen To-dos.":"Keine aktuellen Aufgaben-Daten.")+'</li>';
    q("#mk-global-log").innerHTML=connected&&list(state.activity).length?list(state.activity).slice(-5).reverse().map(e=>entry(e.t,(byId[norm(e.agent)]?.name||e.agent||"JARVIS")+" · "+(e.ask||e.tool||"Aktivität"),str(e.res).slice(0,240),failedActivity(e))).join(""):'<p class="mk-muted">Keine aktuellen Aktivitäten.</p>';
    for(const el of root.querySelectorAll(".mk-agent")){const a=byId[el.dataset.agent];setStatus(el.querySelector(".mk-state"),status(a));const task=activeFor(a);el.dataset.busy=String(!!task);const label=el.querySelector(".mk-agent-work");label.hidden=!task;label.textContent=task?task.title.slice(0,85):"";}
    setStatus(q("#mk-profile .mk-state"),status(selected));
    setText("mk-agent-inbox",hasInbox?inbox(selected):"–");
    setText("mk-agent-description",selected.id==="gehirn"?"Planung und Analyse über den vorhandenen Claude-Aufruf.":selected.id==="mnemosyne"?"Greift auf dasselbe Gedächtnis wie Archivar zu. Keine zusätzliche Datenbank.":selected.id==="mac"?"Freitext wird als Mitteilung an den Mac gesendet.":selected.id==="archivar"?"Freitext wird als Gedächtniseintrag gespeichert.":selected.id==="listen"?"Freitext wird zur To-do-Liste hinzugefügt.":selected.id==="waechter"?"Freitext wird als Website-Prüfauftrag verwendet.":"Aufträge werden über die bestehenden Schnittstellen übergeben.");
    const work=activeFor(selected);const related=currentWorkflow?.steps.filter(s=>s.agent===selected.id)||[];
    q("#mk-agent-current").innerHTML=work?'<div class="mk-current-active"><b>AKTUELL: '+esc(work.title)+'</b><div>'+esc(work.where)+'</div><div>'+esc(work.why)+'</div>'+(work.received?.length?'<div class="mk-handoff">Übergabe von '+esc(names(work.received))+'</div>':'')+'<small>Seit '+esc(stamp(work.started))+'</small></div>':related.length?'<div class="mk-muted">Team-Mission: '+esc(related.map(s=>phase(s.status)).join(" · "))+'</div>':'<div class="mk-muted">Kein aktiver Auftrag in dieser Ansicht.</div>';
    q("#mk-agent-log").innerHTML=history(selected);
    renderTeam();
    q("#mk-send").disabled=!connected||pending.has(selected.id)||teamRunning();
    q("#mk-agent-team").disabled=!connected||teamRunning()||pending.size>0;
    q("#mk-quick").querySelectorAll("button").forEach(b=>b.disabled=!connected||pending.has(selected.id)||teamRunning());
    q("#mk-check").disabled=!connected||pending.has("waechter")||teamRunning();
  }
  root.querySelectorAll(".mk-agent").forEach(el=>el.onclick=()=>select(byId[el.dataset.agent],true));
  q("#mk-command").onsubmit=e=>{e.preventDefault();const text=q("#mk-input").value.trim();if(!text||q("#mk-send").disabled)return;q("#mk-input").value="";agentDrafts.delete(selected.id);submit(selected,text);};
  q("#mk-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();q("#mk-command").requestSubmit();}});
  const execution = () => q('[name="mk-execution"]:checked').value;
  function showExecution() {
    const isTeam = execution()==="team";
    q("#mk-foreground-options").hidden=!isTeam;
    q("#mk-background-controls").hidden=isTeam;
    background.render();
  }
  for (const choice of root.querySelectorAll('[name="mk-execution"]')) choice.onchange=showExecution;
  q("#mk-team-form").onsubmit=e=>{
    e.preventDefault();
    if (execution()==="team") launchTeam(q("#mk-team-task").value,teamInitiator);
    else background.start();
  };
  q("#mk-rules").replaceChildren(...TEAM_RULES.map(rule => {
    const item = document.createElement("li"); item.textContent = rule; return item;
  }));
  q("#mk-knowledge-scope").onchange = showKnowledge;
  q("#mk-knowledge-form").onsubmit = event => {
    event.preventDefault();
    try {
      saveKnowledge(knowledgeScope(), q("#mk-knowledge-input").value);
      setText("mk-knowledge-status", "Gespeichert.");
    } catch {
      setText("mk-knowledge-status", "Der Browser konnte die Hinweise nicht speichern.");
    }
  };
  q("#mk-team-stop").onclick=()=>{if(currentWorkflow){currentWorkflow.cancelRequested=true;render();}};
  q("#mk-context").onchange=previewContext;
  q("#mk-use-notes").onchange=previewContext;
  const teamInput=q("#mk-team-task");
  function updateTask() {
    q("#mk-examples").hidden=!!teamInput.value.trim();
    previewContext();
  }
  teamInput.oninput=updateTask;
  for (const example of root.querySelectorAll("[data-template]")) example.onclick=()=>{
    teamInput.value=example.dataset.template;
    teamInput.focus();
    updateTask();
  };
  q("#mk-agent-team").onclick=()=>{
    const text=q("#mk-input").value.trim();
    if(!text)return q("#mk-input").focus();
    if (!teamInput.value.trim() || teamInput.value.trim()===text) {
      teamInput.value=text;
      teamInitiator=selected.id;
      setText("mk-team-initiator","über "+selected.name);
      q('[name="mk-execution"][value="team"]').checked=true;
      showExecution();
      updateTask();
    }
    openMission();
  };
  function openMission() {
    reveal(q(".mk-mission"));
    if (!matchMedia("(pointer: coarse)").matches) teamInput.focus({preventScroll:true});
  }
  q("#mk-open-mission").onclick=openMission;
  q("#mk-live-jump").onclick=()=>reveal(teamRunning() || q("#mk-team-result").hidden ? q(".mk-mission") : q("#mk-team-result"));
  q("#mk-open-jobs").onclick=()=>{
    const panel=q("#mk-background");
    panel.open=true;
    panel.querySelector("summary").focus({preventScroll:true});
    panel.scrollIntoView({block:"start"});
  };
  q("#mk-pair-help").onclick=()=>document.querySelector('.nav button[data-v="kalender"]')?.click();
  q("#mk-retry").onclick=()=>api.refresh?.();
  q("#mk-roster-back").onclick=()=>reveal(q('.mk-agent[aria-pressed="true"]'));
  q("#mk-refresh").onclick=()=>api.refresh?.();
  q("#mk-open-memory").onclick=()=>select(byId.mnemosyne,true);
  q("#mk-open-tasks").onclick=q("#mk-all-tasks").onclick=()=>document.querySelector('.nav button[data-v="listen"]')?.click();
  q("#mk-check").onclick=()=>{select(byId.waechter,true);run(byId.waechter,"website_status",{},"Website-Status");};
  select(selected);
  previewContext();
  return {hasWork:()=>teamRunning() || pending.size>0 || !!(q("#mk-input").value.trim() || q("#mk-team-task").value.trim() || projectPreview.value.trim() || [...agentDrafts.values()].some(draft=>draft.trim())),show(v){visible=v;background.show(v);if(visible)render();},update(s){state=s;updated=Date.now();connection="online";render();},setConnection(c){const previous=connection;connection=c;if(c==="unpaired"){if(previous!==c){clearProject();background.reset();if(previous==="online"||previous==="offline"){agentDrafts.clear();q("#mk-input").value="";teamInput.value="";updateTask();}brainFolder.value="";brainFiles=[];brainDocument.replaceChildren();q("#mk-brain-selection").hidden=true;}state=null;updated=0;localLogs.clear();if(currentWorkflow)currentWorkflow.cancelRequested=true;currentWorkflow=null;activeTasks.clear();}render();}};
}
