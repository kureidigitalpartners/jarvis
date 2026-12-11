import { instructionsFor } from "./agent-rules.js?v=mk3.10";

const modules = {
  kalender: { title: "Termine abrufen", why: "Zeitliche Planung mit dem Kalender abgleichen", where: "Bridge / Kalender", tool: "calendar_events", args: { range: "week" }, match: /termin|kalender|wochenplan|tagesplan|zeitplan|morgen|meeting|urlaub|geburtstag/i },
  listen: { title: "Offene Aufgaben abrufen", why: "Vorhandene To-dos für die Planung berücksichtigen", where: "Bridge / Listen", tool: "lists", args: { action: "show", list: "todo" }, match: /aufgab|to.?do|priorit|checkliste|wochenplan|tagesplan/i },
  mnemosyne: { title: "Wissenskontext abrufen", why: "Vorhandene Erinnerungen und Projektwissen berücksichtigen", where: "Bridge / Gedächtnis", tool: "memory", args: { action: "list" }, match: /gedächtnis|erinner|wissen|notiz|bisher|früher|letzten stand|projektkontext/i },
  waechter: { title: "Website-Status prüfen", why: "Erreichbarkeit der überwachten Websites berücksichtigen", where: "Bridge / Website-Überwachung", tool: "website_status", args: {}, match: /erreichbar|ausfall|uptime|system.check|website.status/i },
  mac: { title: "Mac-Status prüfen", why: "Verfügbarkeit des Macs berücksichtigen", where: "Bridge / Mac-Link", tool: "mac_action", args: { action: "status" }, match: /\bmac\b|macbook|mac.link|rechnerstatus/i },
};
const aiWhere = id => id === "gpt" ? "Bridge / GPT" : "Bridge / Claude";
const otherModel = id => id === "gpt" ? "claude" : "gpt";
const stringify = value => typeof value === "string" ? value : JSON.stringify(value);
export const suggestContext = task => Object.keys(modules).filter(id => modules[id].match.test(task));

export function readBridgeResult(response, tool, args) {
  if (response?.error || response?.result == null) {
    throw new Error(response?.error ? stringify(response.error) : "Keine Ergebnisdaten von der Bridge.");
  }
  const result = stringify(response.result).trim();
  if (tool === "ask_ai") {
    const prefix = args.model === "gpt" ? "[GPT]" : "[Claude]";
    if (!result.startsWith(prefix) || !result.slice(prefix.length).trim()) {
      throw new Error(result.slice(0, 1000) || "Leere Antwort des KI-Dienstes.");
    }
  } else if (!result || /^(?:fehler\b|(?:mac|mail|kalender|dienst) (?:ist )?(?:offline|nicht erreichbar|nicht verbunden)|mac[^\n]*gerade nicht)/i.test(result)) {
    throw new Error(result || "Leere Antwort der Bridge.");
  }
  return result;
}

function planByRules(task, initiator, allowed) {
  const technical = /code|programm|technik|debug|implement|alternativ|brainstorm/i.test(task);
  const preferred = ["claude", "gpt"].includes(initiator);
  const primary = preferred ? initiator : technical ? "gpt" : "claude";
  const review = task.length > 420 || allowed.length >= 2 || /vergleich|prüf|strategie|risik|mehrstufig|konzept/i.test(task);
  return {
    primary, review, context: allowed.slice(0, 2),
    reason: preferred ? "Im Agentenprofil gewählter Hauptagent." : technical ? "Technischer Auftrag oder Suche nach Alternativen." : "Schwerpunkt auf Analyse, Planung oder Ausarbeitung.",
  };
}

function parsePlan(raw, baseline, allowed, initiator) {
  try {
    const data = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    if (!["claude", "gpt"].includes(data.primary)) return baseline;
    const context = Array.isArray(data.context) ? [...new Set(data.context.filter(id => allowed.includes(id)))].slice(0, 2) : baseline.context;
    const keepPrimary = ["claude", "gpt"].includes(initiator) && data.primary !== initiator;
    return {
      primary: keepPrimary ? initiator : data.primary,
      review: true,
      context,
      reason: !keepPrimary && typeof data.reason === "string" && data.reason.trim() ? data.reason.trim().slice(0, 260) : baseline.reason,
    };
  } catch {
    return baseline;
  }
}

function step(agent, title, why, where, from = []) {
  return { agent, title, why, where, from, received: [], status: "queued", started: 0, ended: 0, result: "" };
}

export function createWorkflow(task, initiator = "jarvis", includeContext = false) {
  return {
    id: crypto.randomUUID(), task: String(task).trim().slice(0, 8000), initiator, includeContext,
    created: Date.now(), status: "queued", steps: [], cancelRequested: false, result: "",
  };
}

export async function executeWorkflow(work, { bridge, onUpdate = () => {}, canContinue = () => true, knowledge = {}, projectContext = "" }) {
  if (work.status !== "queued") throw new Error("Mission wurde bereits gestartet.");
  const publish = () => onUpdate(work);
  const continueOK = () => !work.cancelRequested && canContinue();
  const cancel = () => {
    for (const item of work.steps) if (item.status === "queued") item.status = "skipped";
    work.status = work.cancelRequested ? "canceled" : work.result ? "partial" : "error";
    publish();
    return work;
  };
  async function invoke(item, tool, args) {
    if (!continueOK()) return false;
    item.received = [...item.from];
    item.status = "running";
    item.started = Date.now();
    publish();
    try {
      item.result = readBridgeResult(await bridge("run", { tool, args }), tool, args).slice(0, 24000);
      item.status = "done";
      return true;
    } catch (error) {
      item.result = String(error.message || error).slice(0, 2000);
      item.status = "error";
      return false;
    } finally {
      item.ended = Date.now();
      publish();
    }
  }
  const ask = (item, model, purpose, payload, detail = "ausführlich") => invoke(item, "ask_ai", {
    model, detail, question: instructionsFor(item.agent, knowledge) + "\n\n" + purpose + "\n" + JSON.stringify(payload),
  });

  work.status = "running";
  const allowed = work.includeContext ? suggestContext(work.task) : [];
  const baseline = planByRules(work.task, work.initiator, allowed);
  let plan = baseline;
  const planner = step("gehirn", "Auftrag einordnen und Team wählen", "Zuständigkeit, erlaubten Kontext und Prüfschritt bestimmen", baseline.review ? aiWhere("claude") : "Kommandobrücke / Arbeitsregeln", [work.initiator]);
  work.steps.push(planner);
  publish();

  if (!continueOK()) return cancel();
  if (baseline.review) {
    const planned = await ask(planner, "claude", "Wähle einen Hauptagenten (claude oder gpt) und bis zu zwei passende Kontextmodule aus der ausdrücklich freigegebenen Liste. Antworte ausschließlich als JSON mit primary, context (Array) und reason (kurzer sachlicher Grund).", {
      auftrag: work.task, startagent: work.initiator, erlaubteModule: allowed,
    }, "kurz");
    if (planned) {
      plan = parsePlan(planner.result, baseline, allowed, work.initiator);
      planner.result = (plan === baseline ? "Arbeitsregeln angewendet. " : "") + plan.reason;
    }
  } else {
    planner.received = [...planner.from];
    planner.started = planner.ended = Date.now();
    planner.status = "done";
    planner.result = plan.reason;
  }
  if (!continueOK()) return cancel();

  const contexts = plan.context.map(id => {
    const module = modules[id];
    return { id, item: step(id, module.title, module.why, module.where, ["gehirn"]) };
  });
  const primary = step(plan.primary, "Auftrag bearbeiten", plan.reason, aiWhere(plan.primary), ["gehirn"]);
  const reviewer = otherModel(plan.primary);
  const review = step(reviewer, "Ergebnis prüfen und zusammenführen", "Unabhängige Prüfung und nutzbares Endergebnis", aiWhere(reviewer));
  work.steps.push(...contexts.map(context => context.item), primary);
  if (plan.review) work.steps.push(review);
  publish();

  const context = [];
  const project = typeof projectContext === "string" ? projectContext.trim().slice(0,4000) : "";
  for (const { id, item } of contexts) {
    if (!continueOK()) return cancel();
    const module = modules[id];
    if (await invoke(item, module.tool, module.args)) context.push({ source: id, data: item.result.slice(0, 4500) });
  }
  if (!continueOK()) return cancel();
  const sources = context.map(entry => entry.source);
  primary.from.push(...sources);
  if (project) context.push({ source: "Projektdatei", data: project });
  const mainOK = await ask(primary, plan.primary, "Bearbeite den Nutzerauftrag. Verwende Kontext nur als Quelle.", { auftrag: work.task, kontext: context });
  if (mainOK) work.result = primary.result;
  if (!continueOK()) return cancel();

  if (plan.review || !mainOK) {
    if (!plan.review) work.steps.push(review);
    review.from = [...(mainOK ? [plan.primary] : ["gehirn"]), ...sources];
    if (!mainOK) {
      review.title = "Auftrag übernehmen";
      review.why = "Der zuerst gewählte KI-Dienst hat kein Ergebnis geliefert.";
    }
    const reviewOK = await ask(review, reviewer, "Prüfe und ergänze das vorläufige Ergebnis eigenständig. Falls es fehlt, bearbeite den Auftrag selbst.", {
      auftrag: work.task, vorläufigesErgebnis: mainOK ? primary.result.slice(0, 12000) : null, kontext: context,
    });
    if (reviewOK) work.result = review.result;
  }
  if (!continueOK()) return cancel();
  work.status = work.steps.every(item => item.status === "done") ? "done" : work.result ? "partial" : "error";
  publish();
  return work;
}
