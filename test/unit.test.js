// Deterministic tests. No API key, no network. Run: npm test
import assert from "node:assert/strict";
import { scoreTurn, crisisCheck, assessRisk, actionPlan } from "../core/rules.js";
import { parseModelJson, generateTurn } from "../core/llm.js";
import { newSession, playTurn } from "../core/engine.js";

let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("ok -", name); };

await t("blame raises resistance (backstop catches it even if model misses)", () => {
  const r = scoreTurn(70, { blame: false }, "Mom, it's a scam and you're being fooled!");
  assert.equal(r.resistance, 85); assert.equal(r.labels.blame, true);
});
await t("open question + empathy lowers resistance", () => {
  assert.equal(scoreTurn(70, { open_question: true, empathy: true }, "How did you find them?").resistance, 50);
});
await t("clamps to 0..100 and flags success at <=20", () => {
  assert.equal(scoreTurn(95, { blame: true, pressure: true }, "").resistance, 100);
  const s = scoreTurn(30, { offers_verification: true }, ""); assert.equal(s.resistance, 15); assert.equal(s.success, true);
});
await t("crisis check", () => {
  assert.equal(crisisCheck("she said she doesn't want to live after losing it"), true);
  assert.equal(crisisCheck("she wants to invest more"), false);
});
await t("risk check never says 'safe'", () => {
  assert.equal(assessRisk({}).level, "none"); assert.match(assessRisk({}).summary, /does not prove/);
  assert.equal(assessRisk({ pay_to_withdraw: true, secrecy: true }).level, "high");
});
await t("action plan puts bank first when money was just sent", () => {
  assert.match(actionPlan({ moneySentRecently: true })[0], /bank/i);
});
await t("parses fenced / messy model JSON, rejects garbage", () => {
  assert.equal(parseModelJson('```json\n{"reply":"Hi","labels":{"blame":true}}\n```').labels.blame, true);
  assert.equal(parseModelJson("<html>503</html>"), null);
  assert.equal(parseModelJson('{"labels":{}}'), null);
});

const res = (status, body) => ({ ok: status < 400, status, text: async () => body });
const good = JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"reply":"I trust him.","labels":{"open_question":true},"coach":"Good question."}' }] } }] });

await t("503 twice then success: retries and recovers", async () => {
  let calls = 0; const f = async () => (++calls <= 2 ? res(503, "<html>busy</html>") : res(200, good));
  const r = await generateTurn({ apiKey: "k", system: "s", contents: [], fetchImpl: f, delays: [1, 1] });
  assert.equal(r.ok, true); assert.equal(calls, 3);
});
await t("all fail: falls back once, returns JSON error, never throws", async () => {
  const models = []; const f = async (url) => { models.push(url); return res(503, "<html>busy</html>"); };
  const r = await generateTurn({ apiKey: "k", system: "s", contents: [], fetchImpl: f, delays: [1, 1], fallbackModel: "fb" });
  assert.equal(r.ok, false); assert.equal(r.retryable, true); assert.match(r.error, /busy/);
  assert.equal(models.length, 4); assert.match(models.at(-1), /fb/);
});
await t("400 is not retried", async () => {
  let calls = 0; const r = await generateTurn({ apiKey: "k", system: "s", contents: [], fetchImpl: async () => (calls++, res(400, "{}")), delays: [1, 1] });
  assert.equal(r.ok, false); assert.equal(calls, 1);
});
await t("engine: success ends with the scripted closing line", async () => {
  const s = { ...newSession("investment_group"), resistance: 30 };
  const f = async () => res(200, JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"reply":"Hmm.","labels":{"offers_verification":true},"coach":"Nice."}' }] } }] }));
  const r = await playTurn(s, "Could we look it up together?", { apiKey: "k", fetchImpl: f, delays: [1, 1] });
  assert.equal(r.done, true); assert.match(r.reply, /look it up together/);
});
await t("engine: crisis bypasses the model", async () => {
  const r = await playTurn(newSession("task_job"), "He said he wants to kill himself", { apiKey: "k", fetchImpl: async () => { throw new Error("should not call"); } });
  assert.equal(r.crisis, true);
});
await t("engine: failed call leaves state unchanged", async () => {
  const s = newSession("investment_group");
  const r = await playTurn(s, "Hi Mom", { apiKey: "k", fetchImpl: async () => res(503, "x"), delays: [1, 1] });
  assert.equal(r.ok, false); assert.equal(r.state.turns, 0); assert.equal(r.state.history.length, 0);
});
console.log(`\n${n} tests passed`);
