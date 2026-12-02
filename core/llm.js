// Gemini call with retry + fallback. ALWAYS resolves to a plain object:
// {ok:true, data:{reply, labels, coach}, model} or {ok:false, error, retryable}.
// Never throws, never returns HTML.

const ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function parseModelJson(text) {
  if (typeof text !== "string") return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    if (typeof obj.reply !== "string" || !obj.reply.trim()) return null;
    const labels = {};
    for (const k of ["blame", "pressure", "open_question", "empathy", "offers_verification"])
      labels[k] = obj.labels?.[k] === true;
    return { reply: obj.reply.trim(), labels, coach: typeof obj.coach === "string" ? obj.coach.trim() : "" };
  } catch {
    return null;
  }
}

async function callOnce({ apiKey, model, system, contents, fetchImpl, timeoutMs }) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(ENDPOINT(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { responseMimeType: "application/json", temperature: 0.8, maxOutputTokens: 400 },
      }),
      signal: ctrl.signal,
    });
    const raw = await res.text(); // read as text first: error pages may be HTML
    if (!res.ok) return { ok: false, status: res.status, retryable: res.status === 429 || res.status >= 500 };
    let body;
    try { body = JSON.parse(raw); } catch { return { ok: false, status: res.status, retryable: true }; }
    const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ?? "";
    const data = parseModelJson(text);
    if (!data) return { ok: false, status: 200, retryable: true, badJson: true };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, status: 0, retryable: true, timeout: e?.name === "AbortError" };
  } finally {
    clearTimeout(t);
  }
}

export async function generateTurn({
  apiKey, system, contents,
  primaryModel = "gemini-2.5-flash",
  fallbackModel = "gemini-2.5-flash-lite",
  fetchImpl = globalThis.fetch,
  delays = [1000, 3000],
  timeoutMs = 12000,
}) {
  if (!apiKey) return { ok: false, error: "Server is missing its API key.", retryable: false };
  const attempts = [primaryModel, ...delays.map(() => primaryModel), fallbackModel];
  let last;
  for (let i = 0; i < attempts.length; i++) {
    if (i > 0 && i <= delays.length) await sleep(delays[i - 1]);
    last = await callOnce({ apiKey, model: attempts[i], system, contents, fetchImpl, timeoutMs });
    if (last.ok) return { ok: true, data: last.data, model: attempts[i] };
    if (!last.retryable) break;
  }
  const busy = last?.status === 503 || last?.status === 429;
  return {
    ok: false,
    retryable: true,
    error: busy
      ? "The AI service is busy right now. Please try again in a few seconds."
      : "Something went wrong reaching the AI service. Please try again.",
  };
}
