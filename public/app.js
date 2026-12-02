// Front end. All text is inserted with textContent (no HTML injection).
const $ = (id) => document.getElementById(id);
let config = null, session = null, lastText = null, busy = false;

async function api(method, path, body) {
  try {
    const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) return { ok: false, error: "Unexpected server response. Please try again.", retryable: true };
    return await res.json();
  } catch {
    return { ok: false, error: "Network problem. Check your connection and try again.", retryable: true };
  }
}

function show(view) {
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== `view-${view}`));
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => { const go = e.target.closest("[data-go]")?.dataset.go; if (go) show(go); });

function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

// UI shows "openness" = 100 - resistance (core stays in resistance units).
function setMeter(resistance) {
  const open = 100 - resistance;
  $("meter-value").textContent = `${open}%`;
  $("meter-fill").style.width = `${open}%`;
  const edge = 38 - (open / 100) * 24; // door swings from x=38 (closed) toward x=14
  $("door-panel").setAttribute("points", `9,7 ${edge},${7 + open * 0.06} ${edge},${57 - open * 0.06} 9,57`);
  $("door-light").setAttribute("points", `${edge},7 39,7 39,57 ${edge},57`);
}

async function init() {
  config = await api("GET", "/api/config");
  if (!config.ok) { document.querySelector("main").prepend(el("p", "error", "Could not load the app. Refresh to try again.")); return; }
  const list = $("scenario-list");
  for (const s of config.scenarios) {
    const b = el("button", "card"); b.append(el("strong", null, s.title), el("span", null, `${s.personaName}, ${s.personaAge}, your ${s.relationship}. Starts ${100 - s.startResistance}% open.`));
    b.addEventListener("click", () => startSession(s.id)); list.append(b);
  }
  for (const f of config.redFlags) {
    const l = el("label"); const i = document.createElement("input"); i.type = "checkbox"; i.name = f.id; l.append(i, el("span", null, f.label)); $("flags").append(l);
  }
}

async function startSession(id) {
  const r = await api("POST", "/api/session", { scenarioId: id });
  if (!r.ok) { alert(r.error); return; }
  session = { id: r.sessionId, scenario: r.scenario };
  $("chat-title").textContent = `Talking to ${r.scenario.personaName}, your ${r.scenario.relationship}`;
  $("chat-facts").replaceChildren(...r.scenario.facts.map((f) => el("li", null, f)));
  $("messages").replaceChildren(); $("done-box").hidden = true; $("composer").hidden = false; $("error-box").hidden = true;
  setMeter(r.resistance); show("chat"); $("input").focus();
}

async function sendTurn(text) {
  if (busy || !session) return;
  busy = true; $("send-btn").disabled = true; $("error-box").hidden = true;
  if (text !== lastText || !$("messages").lastElementChild?.classList.contains("user")) $("messages").append(el("li", "msg user", text));
  lastText = text;
  const typing = el("li", "msg model typing", `${session.scenario.personaName} is typing…`); $("messages").append(typing);
  const r = await api("POST", "/api/turn", { sessionId: session.id, text });
  typing.remove(); busy = false; $("send-btn").disabled = false;
  if (!r.ok) {
    $("error-text").textContent = r.error || "Something went wrong.";
    $("retry-btn").hidden = !r.retryable; $("error-box").hidden = false; return;
  }
  lastText = null;
  if (r.crisis) { $("messages").append(el("li", "msg model crisis", r.reply)); return; }
  $("messages").append(el("li", "msg model", r.reply));
  if (r.coach || r.delta) {
    const c = el("li", "coach");
    c.append(el("span", "coach-tag", "Coach"));
    if (r.delta) c.append(el("span", `delta ${r.delta > 0 ? "close" : "open"}`, r.delta > 0 ? `Door closed ${r.delta}` : `Door opened ${-r.delta}`));
    c.append(el("span", null, r.coach || ""));
    $("messages").append(c);
  }
  setMeter(r.resistance);
  if (r.done) finish(r.turns, r.resistance);
  $("messages").lastElementChild.scrollIntoView({ behavior: "smooth", block: "end" });
}

function finish(turns, resistance) {
  $("composer").hidden = true; $("done-box").hidden = false;
  $("done-text").textContent = `${session.scenario.personaName} agreed to check before sending more money. It took you ${turns} messages.`;
  $("share-stats").textContent = `I got ${session.scenario.personaName} to pause and check, in ${turns} messages.`;
  $("share-url").textContent = location.host;
}

$("composer").addEventListener("submit", (e) => { e.preventDefault(); const t = $("input").value.trim(); if (!t) return; $("input").value = ""; sendTurn(t); });
$("input").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("composer").requestSubmit(); } });
$("retry-btn").addEventListener("click", () => lastText && sendTurn(lastText));
$("restart-btn").addEventListener("click", () => session && startSession(session.scenario.id));
$("again-btn").addEventListener("click", () => show("scenarios"));
$("copy-btn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.origin); $("copy-btn").textContent = "Link copied"; } catch { $("copy-btn").textContent = location.origin; }
});

let rehearsal = null;
$("check-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const answers = Object.fromEntries(config.redFlags.map((f) => [f.id, fd.get(f.id) === "on"]));
  const r = await api("POST", "/api/check", { scamType: fd.get("scamType"), moneySentRecently: fd.get("recent") === "yes", answers });
  if (!r.ok) { alert(r.error); return; }
  $("risk-box").className = `risk ${r.risk.level}`;
  $("risk-summary").textContent = r.risk.summary;
  $("risk-signs").replaceChildren(...r.risk.signs.map((s) => el("li", null, s)));
  $("plan").replaceChildren(...r.plan.map((s) => el("li", null, s)));
  rehearsal = r.rehearsalScenario; $("check-result").hidden = false;
  $("check-result").scrollIntoView({ behavior: "smooth" });
});
$("rehearse-btn").addEventListener("click", () => rehearsal && startSession(rehearsal));

init();
