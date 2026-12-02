// One function the server route calls per turn. Pure orchestration.
import { getScenario } from "./scenarios.js";
import { scoreTurn, crisisCheck, CRISIS_MESSAGE } from "./rules.js";
import { buildSystemPrompt, buildContents } from "./prompts.js";
import { generateTurn } from "./llm.js";

export const MAX_TURNS = 30;
export const MAX_CHARS = 800;

// state: {scenarioId, resistance, history:[{role,text}], turns, done}
export function newSession(scenarioId) {
  const s = getScenario(scenarioId);
  return { scenarioId, resistance: s.startResistance, history: [], turns: 0, done: false };
}

export async function playTurn(state, userText, opts) {
  const text = String(userText ?? "").trim().slice(0, MAX_CHARS);
  if (!text) return { ok: false, error: "Type a message first.", retryable: false, state };
  if (state.done) return { ok: false, error: "This practice is finished. Start over to try again.", retryable: false, state };
  if (state.turns >= MAX_TURNS) return { ok: false, error: "Message limit reached for this session.", retryable: false, state };
  if (crisisCheck(text)) return { ok: true, crisis: true, reply: CRISIS_MESSAGE, coach: "", state };

  const scenario = getScenario(state.scenarioId);
  const result = await generateTurn({
    ...opts,
    system: buildSystemPrompt(scenario, state.resistance),
    contents: buildContents(state.history, text),
  });
  if (!result.ok) return { ...result, state }; // state unchanged, user can resend

  const score = scoreTurn(state.resistance, result.data.labels, text);
  let reply = result.data.reply;
  if (score.success) reply = scenario.closingLine; // deterministic ending
  const next = {
    ...state,
    resistance: score.resistance,
    turns: state.turns + 1,
    done: score.success,
    history: [...state.history, { role: "user", text }, { role: "model", text: reply }],
  };
  return {
    ok: true,
    reply,
    coach: result.data.coach,
    resistance: score.resistance,
    delta: score.delta,
    labels: score.labels,
    done: score.success,
    model: result.model,
    state: next,
  };
}
