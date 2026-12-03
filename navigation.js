(() => {
  const pages = {hud:'Sprach-HUD', gespraech:'Gespräch', ergebnisse:'Ergebnisse', heute:'Tagesübersicht', aufgaben:'Aufgaben', termine:'Termine', mail:'Mail', erinnerungen:'Erinnerungen', geburtstage:'Geburtstage'};
  const routes = Object.keys(pages);
  const app = document.getElementById('app');
  const drawer = document.getElementById('drawer');
  const button = document.getElementById('navButton');
  const frame = document.getElementById('dayFrame');
  function active() {
    const key = location.hash.slice(1);
    if (key === 'dashboard') return 'heute';
    return routes.includes(key) ? key : 'hud';
  }
  function update() {
    const route = active();
    const planning = routes.indexOf(route) >= 3;
    app.dataset.route = route;
    app.classList.toggle('desk', route !== 'hud');
    app.classList.toggle('planning', planning);
    frame.hidden = !planning;
    if (planning) frame.src = './tagesdashboard.html#' + route;
    button.querySelector('span').textContent = route === 'hud' ? 'Menü' : pages[route];
    for (const link of drawer.querySelectorAll('a')) {
      if (link.hash === '#' + route) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
  }
  for (const route of routes) {
    const link = document.createElement('a');
    link.href = '#' + route;
    link.textContent = pages[route];
    link.onclick = () => drawer.close();
    document.getElementById('routeLinks').append(link);
  }
  button.onclick = () => drawer.showModal();
  document.getElementById('closeNav').onclick = () => drawer.close();
  drawer.addEventListener('click', event => {
    if (event.target === drawer && event.clientX > drawer.getBoundingClientRect().right) drawer.close();
  });
  function enableSwipe(doc) {
    let start;
    doc.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && !event.target.closest('input,textarea,button,a,dialog,select') ? event.touches[0] : null;
    }, {passive:true});
    doc.addEventListener('touchend', event => {
      if (!start || drawer.open || document.getElementById('boot') || doc.getSelection()?.toString()) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < 85 || Math.abs(dx) < Math.abs(dy)*2) return;
      const next = routes[routes.indexOf(active()) + (dx < 0 ? 1 : -1)];
      if (next) location.hash = next;
    }, {passive:true});
    doc.addEventListener('touchcancel', () => {start = null});
  }
  enableSwipe(document);
  frame.addEventListener('load', () => {if(frame.contentDocument) enableSwipe(frame.contentDocument)});
  window.addEventListener('message', event => {
    if (event.source === frame.contentWindow && event.origin === location.origin && routes.includes(event.data?.jarvisRoute)) location.hash = event.data.jarvisRoute;
  });
  window.addEventListener('hashchange',update);
  update();
})();
