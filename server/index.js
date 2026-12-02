// HTTP server. No dependencies (Node 18+). Every response is JSON except static files.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { SCENARIOS } from "../core/scenarios.js";
import { RED_FLAGS, assessRisk, actionPlan } from "../core/rules.js";
import { newSession, playTurn } from "../core/engine.js";
import { makeProvider } from "./providers.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const PORT = Number(process.env.PORT) || 3000;
const provider = makeProvider();
const MODEL_OPTS = {
  apiKey: provider.apiKey,
  fetchImpl: provider.fetchImpl,
  primaryModel: process.env.PRIMARY_MODEL || "gemini-3.5-flash-lite",
  fallbackModel: process.env.FALLBACK_MODEL || process.env.PRIMARY_MODEL || "gemini-3.5-flash-lite",
};

const SESSION_TTL = 2 * 60 * 60 * 1000;
const sessions = new Map(); // id -> {state, at}
const ipHits = new Map(); // ip -> [timestamps]
const SESSIONS_PER_IP_PER_HOUR = 20;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of sessions) if (now - v.at > SESSION_TTL) sessions.delete(k);
  for (const [k, v] of ipHits) { const keep = v.filter((t) => now - t < 3600e3); keep.length ? ipHits.set(k, keep) : ipHits.delete(k); }
}, 10 * 60 * 1000).unref();

const send = (res, status, obj) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
};

async function readJson(req) {
  let size = 0, data = "";
  for await (const chunk of req) { size += chunk.length; if (size > 10_000) throw new Error("too_large"); data += chunk; }
  try { return data ? JSON.parse(data) : {}; } catch { throw new Error("bad_json"); }
}

const clientIp = (req) => (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "?";

const publicScenarios = () =>
  Object.values(SCENARIOS).map((s) => ({
    id: s.id, title: s.title, scamType: s.scamType, relationship: s.relationship,
    personaName: s.persona.name, personaAge: s.persona.age, facts: s.persona.facts,
    startResistance: s.startResistance,
  }));

const SCAM_TO_SCENARIO = { investment: "investment_group", impersonation: "authority_impersonation", job: "task_job" };

const routes = {
  "GET /api/health": async () => [200, { ok: true, provider: provider.name, model: MODEL_OPTS.primaryModel }],
  "GET /api/config": async () => [200, { ok: true, scenarios: publicScenarios(), redFlags: RED_FLAGS.map(({ id, label }) => ({ id, label })) }],

  "POST /api/session": async (req) => {
    const { scenarioId } = await readJson(req);
    if (!SCENARIOS[scenarioId]) return [400, { ok: false, error: "Unknown scenario.", retryable: false }];
    const ip = clientIp(req), now = Date.now();
    const hits = (ipHits.get(ip) || []).filter((t) => now - t < 3600e3);
    if (hits.length >= SESSIONS_PER_IP_PER_HOUR) return [429, { ok: false, error: "Too many new sessions. Try again later.", retryable: false }];
    ipHits.set(ip, [...hits, now]);
    const id = randomUUID();
    const state = newSession(scenarioId);
    sessions.set(id, { state, at: now });
    return [200, { ok: true, sessionId: id, resistance: state.resistance, scenario: publicScenarios().find((s) => s.id === scenarioId) }];
  },

  "POST /api/turn": async (req) => {
    const { sessionId, text } = await readJson(req);
    const entry = sessions.get(sessionId);
    if (!entry) return [404, { ok: false, error: "Session expired. Start over.", retryable: false }];
    const r = await playTurn(entry.state, text, MODEL_OPTS);
    if (r.state) { entry.state = r.state; entry.at = Date.now(); }
    const { state, ...out } = r;
    return [200, { ...out, turns: r.state?.turns ?? entry.state.turns }];
  },

  "POST /api/check": async (req) => {
    const { scamType, answers = {}, moneySentRecently = false } = await readJson(req);
    if (!SCAM_TO_SCENARIO[scamType]) return [400, { ok: false, error: "Choose a scam type.", retryable: false }];
    const clean = Object.fromEntries(RED_FLAGS.map((f) => [f.id, answers[f.id] === true]));
    return [200, {
      ok: true,
      risk: assessRisk(clean),
      plan: actionPlan({ moneySentRecently: moneySentRecently === true, scamType }),
      rehearsalScenario: SCAM_TO_SCENARIO[scamType],
    }];
  },
};

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };

async function serveStatic(req, res) {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = normalize(join(ROOT, path === "/" ? "index.html" : path));
  if (!file.startsWith(ROOT)) return send(res, 404, { ok: false, error: "Not found." });
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    send(res, 404, { ok: false, error: "Not found." });
  }
}

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  const handler = routes[`${req.method} ${path}`];
  try {
    if (handler) { const [status, body] = await handler(req); return send(res, status, body); }
    if (path.startsWith("/api/")) return send(res, 404, { ok: false, error: "Not found." });
    if (req.method !== "GET") return send(res, 405, { ok: false, error: "Method not allowed." });
    return serveStatic(req, res);
  } catch (e) {
    const known = { too_large: [413, "Message too long."], bad_json: [400, "Bad request."] }[e.message];
    if (!known) console.error(e);
    return send(res, known?.[0] ?? 500, { ok: false, error: known?.[1] ?? "Server error. Please try again.", retryable: !known });
  }
});

server.listen(PORT, () => console.log(`listening on ${PORT} (provider: ${provider.name}, model: ${MODEL_OPTS.primaryModel})`));
