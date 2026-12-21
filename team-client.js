// Same local search on all three clients. Only published records enter this list.
const normal=s=>String(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/ß/g,"ss");
const stop=new Set("und oder auf bei mit fur was wie die der das ein eine von zum zur sind ist wird kann wir ich mir den dem bei".split(" "));
export function findTeam(rows,query=""){
  const terms=[...new Set((normal(query.slice(0,320)).match(/[\p{L}\d]{2,}/gu)||[]).filter(s=>!stop.has(s)).map(s=>s.length>6?s.replace(/(en|er|es|em|e|n|s)$/,""):s))].slice(0,10);
  return rows.map(item=>{
    const title=normal(item.title),content=normal(item.body);
    let score=0,first=-1;
    for(const word of terms){
      const offset=content.indexOf(word);
      if(offset!==-1&&first===-1)first=offset;
      if(title.includes(word))score+=5;
      if(offset!==-1)score+=3;
    }
    const start=Math.max(0,first-78);
    return {item,score,excerpt:(start?"… ":"")+item.body.slice(start,start+215).replace(/\s+/g," ").trim()+(item.body.length>start+215?" …":"")};
  }).filter(x=>!terms.length||x.score).sort((a,b)=>b.score-a.score||a.item.id.localeCompare(b.item.id,"de"));
}
export function mountTeam({role,transport,vault,anchors}){
  const portal=role==="portal",mac=role==="mac",byId=id=>document.getElementById(id);
  const el=(name,value,cls)=>{const a=document.createElement(name);if(value)a.textContent=value;if(cls)a.className=cls;return a;};
  const btn=(name,action,cls)=>{const b=el("button",name,cls);b.type="button";b.onclick=action;return b;};
  const modal=el("dialog",null,"kb-dialog"),head=el("div",null,"kb-flex"),say=el("p","Noch keine Verbindung.","kb-status");
  modal.setAttribute("aria-label","Teamwissen");say.setAttribute("role","status");
  head.append(el("h2","Teamwissen"),btn("Schließen",()=>modal.close(),"kb-light"));
  const info=el("p",portal?"Für das gesamte Team freigegeben. Du kannst einen Mac oder JARVIS mit deinem Konto verbinden.":"Deine Suche bleibt auf diesem Gerät. Nur freigegebene Teamnotizen werden abgerufen. Ordner und Chats bleiben getrennt.");
  const access=el("section"),box=el("div"),search=el("input"),results=el("div"),count=el("p"),msg=el("p");
  search.type="search";search.maxLength=320;search.placeholder="Teamwissen durchsuchen";search.autocomplete="off";
  search.setAttribute("aria-label",search.placeholder);msg.setAttribute("role","alert");
  box.hidden=true;box.append(search,count,results);
  modal.append(head,info,say,access,msg,box);document.body.append(modal);
  let rows=[],version="",token="",pending=false,locked=false,generation=0,busy=false,timer,deadline,devices="",profile="",loaded=false;
  const launch=[];
  function render(){
    results.replaceChildren();
    const matches=findTeam(rows,search.value);
    count.textContent=matches.length+" von "+rows.length+" Notizen";
    for(const {item,excerpt} of matches){
      const card=el("details"),sum=el("summary",item.title),metadata=el("small",item.source+" · "+item.agent+" · Version "+item.revision+" · "+new Date(1000*item.stamp).toLocaleDateString("de-DE"));
      if(search.value.trim())sum.append(el("span",excerpt));
      card.append(sum,metadata,el("div",item.body,"kb-body"));
      results.append(card);
    }
  }
  search.oninput=render;
  const resetData=()=>{
    rows=[];version="";loaded=false;box.hidden=true;results.replaceChildren();count.textContent="";
    clearTimeout(deadline);for(const b of launch)b.textContent=portal?"Teamwissen · Geräte verbinden":"Teamwissen";
  };
  function schedule(){
    clearTimeout(timer);
    if(!locked&&!document.hidden&&(portal?modal.open:token))timer=setTimeout(()=>run("read"),pending?4500:45000);
  }
  const time=ms=>new Date(ms).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"});
  function controls(list){
    const key=JSON.stringify(list);
    if(devices===key)return;
    devices=key;access.replaceChildren();
    const bar=el("div",null,"kb-flex");
    bar.append(btn("Jetzt aktualisieren",()=>run("read"),"kb-light"));
    if(!portal)bar.append(btn("Trennen",()=>{if(confirm("Verbindung zum Teamwissen auf diesem Gerät beenden?"))run("disconnect");},"kb-light"));
    access.append(bar);
    if(portal){
      const details=el("details"),select=el("select"),code=el("input");
      select.setAttribute("aria-label","Gerät");
      for(const [key,text] of [["mac","KAI auf dem Mac · 30 Tage"],["hud","JARVIS im Browser · bis zu 12 Stunden"]]){
        const opt=el("option",text);opt.value=key;select.append(opt);
      }
      code.placeholder="Code vom eigenen Gerät";code.setAttribute("aria-label",code.placeholder);code.maxLength=16;code.autocomplete="off";
      details.append(el("summary","Gerät verbinden oder trennen ("+list.length+")"),el("p","Auf deinem eigenen Gerät „Teamwissen“ öffnen und „Code anzeigen“ wählen. Gib nur den dort angezeigten Code ein."),select,code,btn("Zugriff bestätigen",()=>{
        const value=code.value.toUpperCase().replace(/[- ]/g,"");
        if(!/^[A-F0-9]{12}$/.test(value)){msg.textContent="Bitte den 12-stelligen Code eingeben.";return;}
        if(confirm(select.value==="mac"?"Diesem Mac für 30 Tage Zugriff auf Teamwissen geben? Er darf freigegebene Notizen lesen und manuell neue Team-Entwürfe anlegen.":"Diesem JARVIS-Fenster für bis zu 12 Stunden Lesezugriff auf freigegebenes Teamwissen geben?"))run("grant",{code:value,platform:select.value});
      }));
      for(const d of list)details.append(el("p",(d.platform==="mac"?"KAI Mac":"JARVIS")+" · Verbunden seit "+time(d.created)+" · Zugang bis "+time(d.expires)),btn("Gerät trennen",()=>run("revoke",{id:d.id}),"kb-light"));
      access.append(details);
    }else if(mac){
      const edit=el("details"),title=el("input"),body=el("textarea");
      title.placeholder="Titel";title.maxLength=140;body.placeholder="Eigener Text ohne private Angaben";body.maxLength=7000;body.rows=5;
      for(const a of [title,body])a.setAttribute("aria-label",a.placeholder);
      let id="";
      title.oninput=body.oninput=()=>{id="";};
      edit.append(el("summary","Neue Teamnotiz schreiben"),el("p","Der Entwurf ist für das ganze Team lesbar. Erst nach Freigabe im KAI-Portal erscheint er in der gemeinsamen Suche."),title,body,btn("Als Team-Entwurf senden",async()=>{
        if(!title.value.trim()||!body.value.trim()){msg.textContent="Titel und Text ergänzen.";return;}
        if(!confirm("Diesen Text als Entwurf für das ganze Team speichern? Keine Kunden- oder Personendaten eintragen."))return;
        if(await run("draft",{id:id||=crypto.randomUUID(),title:title.value,body:body.value})){
          title.value=body.value=id="";edit.open=false;
        }
      }));
      access.append(edit);
    }
  }
  function idle(){
    resetData();devices="";access.replaceChildren();pending=false;profile="";
    if(!portal)access.append(el("p","Öffne KAI mobil und wähle unter „Teamwissen“ den Punkt „Gerät verbinden“. Der Code gilt fünf Minuten."),btn("Code anzeigen",()=>run("start")));
  }
  function clear(){
    generation++;busy=false;clearTimeout(timer);token="";idle();msg.textContent=say.textContent=search.value="";
  }
  async function run(action,fields={}){
    if(locked||busy||document.hidden||(!portal&&!token&&action!=="start"))return false;
    busy=true;clearTimeout(timer);
    const ticket=generation;
    try{
      if(action!=="read")msg.textContent="";
      if(action==="start")token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,"-").replace(/\//g,"_").slice(0,43);
      const {status,data}=await transport(token,{action,...fields,...(version&&["read","grant","revoke"].includes(action)?{version}:{})});
      if(ticket!==generation)return false;
      if(status===401||status===403||action==="disconnect"&&status===200){
        clear();if(!portal)await vault.save("");
        say.textContent=status===200?"Gerät getrennt.":"Zugang beendet. Bitte neu verbinden.";return false;
      }
      if(status!==200){
        if(action==="start")token="";
        if(action==="read"||status>=500)throw Error();
        msg.textContent=data.error||"Bitte erneut versuchen.";return false;
      }
      if(action==="start"){
        pending=true;
        const code=el("strong",data.code.match(/.{4}/g).join(" – "),"kb-code");
        access.replaceChildren(code,btn("Abbrechen",()=>run("disconnect"),"kb-light"));
        say.textContent=(mac?"KAI Mac":"JARVIS")+" · gültig bis "+time(data.expiry);return true;
      }
      if(data.pending)return false;
      if(action==="draft"){msg.textContent="Entwurf gespeichert. Bitte im KAI-Portal unter Gehirn prüfen und freigeben.";return true;}
      if(pending){await vault.save(token);if(ticket!==generation)return false;pending=false;}
      if(profile&&profile!==data.name){clear();say.textContent="Konto gewechselt. Bitte neu öffnen.";return false;}
      profile=data.name;
      if(data.items){
        rows=data.items;version=data.version;loaded=true;box.hidden=false;
        if(modal.open)render();
      }
      if(!loaded||version!==data.version)throw Error();
      const last=new Date().toLocaleTimeString("de-DE");
      say.textContent=profile+" · "+rows.length+" freigegeben · geprüft um "+last+(data.expires?" · bis "+time(data.expires):"");
      controls(data.devices||[]);
      for(const b of launch)b.textContent="Teamwissen · "+rows.length+(portal?" · Geräte":"");
      if(action==="grant"||action==="revoke")msg.textContent=action==="grant"?"Gerät verbunden.":"Zugriff beendet.";
      clearTimeout(deadline);
      if(data.expires)deadline=setTimeout(()=>{clear();say.textContent="Zugang abgelaufen. Bitte neu verbinden.";},Math.max(0,Math.min(2147483647,data.expires-Date.now())));
      return true;
    }catch{
      if(ticket!==generation)return false;
      if(action==="start")token="";
      resetData();say.textContent="Kein aktueller Abruf. Verbindung prüfen.";
      if(action==="draft")msg.textContent="Versand ungeklärt. Vor erneutem Versuch im Portal prüfen.";
      if(pending)msg.textContent="Prüfe die Verbindung oder starte die Kopplung erneut.";
      return false;
    }finally{if(ticket===generation){busy=false;schedule();}}
  }
  function open(q=""){
    if(locked)return;
    if(!modal.open)modal.showModal();
    search.value=q;if(loaded){render();search.focus();}
    if(!pending)run("read");
  }
  function lock(){locked=true;clear();modal.close();}
  async function resume(){
    locked=false;
    const ticket=++generation;
    if(portal)return;
    try{
      const value=await vault.read();
      if(ticket!==generation)return;
      token=value||"";
      if(token)run("read");else {idle();say.textContent="Noch nicht verbunden.";}
    }catch{idle();say.textContent="Kein lokaler Zugang verfügbar.";}
  }
  function command(input){const m=/^teamwissen(?:\s+|:\s*|$)(.*)$/is.exec(input.trim());if(!m||locked)return false;open(m[1]);return true;}
  for(const id of anchors){
    const target=byId(id);if(!target)continue;
    const button=btn(portal?"Teamwissen · Geräte verbinden":"Teamwissen",()=>open(),"kb-open");
    button.setAttribute("aria-haspopup","dialog");launch.push(button);target.before(button);
  }
  modal.onclose=()=>{search.value="";results.replaceChildren();if(portal)clear();};
  document.addEventListener("visibilitychange",()=>{
    if(locked)return;
    if(document.hidden){generation++;busy=false;resetData();clearTimeout(timer);}
    else if(!portal||modal.open)run("read");
  });
  window.addEventListener("offline",()=>{generation++;busy=false;resetData();say.textContent="Offline · keine Teamnotizen angezeigt.";schedule();});
  window.addEventListener("online",()=>{if(!portal||modal.open)run("read");});
  window.addEventListener("pagehide",lock);
  window.addEventListener("pageshow",e=>{if(e.persisted&&!mac)resume();});
  resume();
  return {open,lock,resume,command};
}
