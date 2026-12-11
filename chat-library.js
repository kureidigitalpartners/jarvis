// Each message has its own record so simultaneous tabs cannot overwrite a transcript.
export function initChatLibrary({ showChat, canSwitch, contextChanged }) {
  const get = id => document.getElementById(id);
  const prefix = 'jarvis.hud.library.v1.';
  const activeKey = prefix + 'current';
  const createId = () => crypto.randomUUID();
  let current = sessionStorage.getItem(activeKey) || createId();
  sessionStorage.setItem(activeKey, current);
  const panel = get('library'), drawer = get('library-drawer');
  const records = new Map();
  function receive(key, value) {
    if (!key?.startsWith(prefix)) return;
    if (value === null) records.delete(key);
    else {
      try { records.set(key, JSON.parse(value)); } catch {}
    }
  }
  for (let n = 0; n < localStorage.length; n++) {
    const key = localStorage.key(n);
    if (key?.startsWith(prefix)) receive(key, localStorage.getItem(key));
  }
  function save(record) {
    const key = prefix + record.id;
    try { localStorage.setItem(key, JSON.stringify(record)); }
    catch { get('say-feedback').textContent = 'Der Browserspeicher ist voll oder gesperrt. Dieser Eintrag bleibt nur bis zum Schließen erhalten.'; }
    records.set(key, record);
  }
  const lookup = id => records.get(prefix + id);
  const all = type => [...records.values()].filter(item => item?.type === type);
  const messages = () => all('message').filter(m => m.chat === current).sort((a,b) => a.time-b.time);
  function close() { if (drawer.open) drawer.close(); }
  function button(label, click) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = click;
    return b;
  }
  function chat(project = '') {
    return { type:'chat', id:createId(), project, title:'Neuer Chat', time:Date.now() };
  }
  async function select(record, newProject) {
    if (record.id === current) { close(); document.querySelector('.nav [data-v="hud"]').click(); return; }
    if (!await canSwitch()) return;
    if (newProject) save(newProject);
    if (!lookup(record.id)) save(record);
    current = record.id;
    sessionStorage.setItem(activeKey, current);
    close();
    document.querySelector('.nav [data-v="hud"]').click();
    contextChanged(messages());
    render();
    get('sayIn').focus();
  }
  function render() {
    const tree = get('library-tree');
    const opened = new Set([...tree.querySelectorAll('details[open]')].map(d => d.dataset.id));
    tree.replaceChildren();
    const projects = all('project').sort((a,b) => a.title.localeCompare(b.title,'de'));
    const chats = all('chat');
    const latest = new Map(chats.map(c => [c.id,c.time]));
    for (const m of all('message')) latest.set(m.chat,Math.max(latest.get(m.chat)||0,m.time));
    chats.sort((a,b) => latest.get(b.id)-latest.get(a.id));
    const selected = lookup(current);
    function rows(parent, project) {
      for (const c of chats.filter(c => c.project === project)) {
        const b = button(c.title, () => select(c));
        if (c.id === current) b.setAttribute('aria-current','page');
        parent.append(b);
      }
    }
    for (const p of projects) {
      const d = document.createElement('details'), s = document.createElement('summary');
      s.textContent = '▱  ' + p.title; d.dataset.id = p.id;
      d.open = opened.has(p.id) || selected?.project === p.id;
      d.append(s,button('+ Chat im Projekt', () => select(chat(p.id))));
      rows(d,p.id); tree.append(d);
    }
    const label = document.createElement('h4'); label.textContent = 'Einzelne Chats'; tree.append(label);
    rows(tree,'');
    const move = get('library-move');
    move.replaceChildren(new Option('Ohne Projekt',''));
    for (const p of projects) move.add(new Option(p.title,p.id));
    move.value = selected?.project || '';
    move.parentElement.hidden = !selected || !projects.length;
    get('channel-title').textContent = selected?.title || 'KOMM-KANAL';
  }
  function append(role,text) {
    let c = lookup(current);
    if (!c) { c = {...chat(),id:current}; save(c); }
    if (role === 'user' && c.title === 'Neuer Chat') save({...c,title:text.slice(0,64)});
    save({type:'message',id:createId(),chat:current,time:Date.now(),role,text});
    render();
  }
  get('library-move').onchange = e => { const c = lookup(current); if(c) save({...c,project:e.target.value}); render(); };
  get('library-new').onclick = () => select(chat());
  get('project-form').onsubmit = async e => {
    e.preventDefault();
    const input = get('project-name'), title = input.value.trim();
    if (!title) return;
    const project = {type:'project',id:createId(),title};
    const record = chat(project.id);
    await select(record, project);
    if (current === record.id) { input.value = ''; input.closest('details').open = false; }
  };
  function dock() { get('library-dock').append(panel); }
  drawer.onclose = dock;
  get('library-hide').onclick = close;
  get('library-open').onclick = () => { drawer.append(panel); drawer.showModal(); };
  window.addEventListener('storage', e => {
    if (e.storageArea !== localStorage || !e.key?.startsWith(prefix)) return;
    receive(e.key,e.newValue); render();
    const m = lookup(e.key.slice(prefix.length));
    if (m?.type === 'message' && m.chat === current) showChat(messages());
  });
  render(); showChat(messages());
  return {append, messages, current:() => current};
}
