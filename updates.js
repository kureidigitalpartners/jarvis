export async function enableUpdates(button, { release, hasWork }) {
  if (!("serviceWorker" in navigator) || !isSecureContext) return;

  const workers = navigator.serviceWorker;
  let nextRelease;
  function checkController() {
    const controller = workers.controller;
    if (!controller) return;
    const channel = new MessageChannel();
    const timeout = setTimeout(() => channel.port1.close(), 3000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timeout);
      channel.port1.close();
      if (workers.controller !== controller || typeof data !== "string") return;
      nextRelease = data;
      button.hidden = nextRelease === release;
    };
    controller.postMessage("jarvis:release", [channel.port2]);
  }

  workers.addEventListener("controllerchange", checkController);
  button.addEventListener("click", () => {
    if (!nextRelease || (hasWork() && !confirm("Beim Neuladen gehen offene Entwürfe verloren und laufende Aufträge können unterbrochen werden. Jetzt aktualisieren?"))) return;
    const url = new URL(location.href);
    url.searchParams.set("release", nextRelease);
    location.replace(url);
  });
  checkController();

  try {
    // Keep the worker URL stable so existing installations find its replacement.
    const registration = await workers.register("./sw.js", { updateViaCache: "none" });
    let lastCheck = 0;
    function checkForUpdate() {
      if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - lastCheck < 60_000) return;
      lastCheck = Date.now();
      registration.update().catch(() => {});
    }
    document.addEventListener("visibilitychange", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    setInterval(checkForUpdate, 5 * 60_000);
    checkForUpdate();
  } catch (error) {
    console.warn("Jarvis-Updateprüfung derzeit nicht verfügbar.", error);
  }
}
