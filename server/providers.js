// Provider adapter. core/llm.js speaks Gemini's REST format and accepts a
// `fetchImpl`. We inject a fetch that either passes through to Gemini,
// translates to an OpenAI-compatible endpoint, or answers locally (mock).
// This lets us switch providers WITHOUT modifying core/.

const fakeResponse = (status, obj) => ({
  ok: status < 400,
  status,
  text: async () => (typeof obj === "string" ? obj : JSON.stringify(obj)),
});
const geminiShape = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });

function modelFromUrl(url) {
  const m = String(url).match(/models\/([^:]+):generateContent/);
  return m ? decodeURIComponent(m[1]) : "";
}

// --- OpenAI-compatible (any /chat/completions endpoint) ---------------------
function openAiFetch(baseUrl, apiKey) {
  return async (url, init) => {
    const body = JSON.parse(init.body);
    const messages = [{ role: "system", content: body.systemInstruction?.parts?.[0]?.text ?? "" }];
    for (const c of body.contents ?? [])
      messages.push({ role: c.role === "model" ? "assistant" : "user", content: c.parts.map((p) => p.text).join("") });
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: modelFromUrl(url),
        messages,
        temperature: body.generationConfig?.temperature ?? 0.8,
        max_tokens: body.generationConfig?.maxOutputTokens ?? 400,
        response_format: { type: "json_object" },
      }),
      signal: init.signal,
    });
    const raw = await res.text();
    if (!res.ok) return fakeResponse(res.status, raw);
    try {
      const text = JSON.parse(raw)?.choices?.[0]?.message?.content ?? "";
      return fakeResponse(200, geminiShape(text));
    } catch {
      return fakeResponse(502, "bad upstream body");
    }
  };
}

// --- Mock: zero cost, for wiring and UI tests ---------------------------------
function mockFetch() {
  return async (_url, init) => {
    const body = JSON.parse(init.body);
    const last = body.contents.at(-1).parts[0].text.replace(/<\/?user_message>/g, "").trim();
    const labels = {
      blame: /scam|fool|stupid|naive/i.test(last),
      pressure: /must|now|have to|immediately/i.test(last),
      open_question: /\?$/.test(last) && /^(how|what|why|when|who|tell)/i.test(last),
      empathy: /understand|proud|worried about you|i care|love you/i.test(last),
      offers_verification: /together|check|look (it )?up/i.test(last),
    };
    const reply = labels.blame
      ? "[mock] Why do you always assume I can't handle my own money?"
      : labels.offers_verification
        ? "[mock] I suppose we could look, if it makes you feel better."
        : "[mock] It's going well, honestly. Everyone in the group is making money.";
    const coach = labels.blame
      ? "[mock] Words like \"scam\" put her on the defensive; try a question first."
      : "[mock] Good, keep her talking.";
    return fakeResponse(200, geminiShape(JSON.stringify({ reply, labels, coach })));
  };
}

export function makeProvider(env = process.env) {
  const provider = (env.LLM_PROVIDER || "gemini").toLowerCase();
  if (provider === "mock") return { name: "mock", apiKey: "mock", fetchImpl: mockFetch() };
  if (provider === "openai") {
    if (!env.LLM_BASE_URL) throw new Error("LLM_PROVIDER=openai needs LLM_BASE_URL");
    return { name: "openai", apiKey: env.LLM_API_KEY, fetchImpl: openAiFetch(env.LLM_BASE_URL, env.LLM_API_KEY) };
  }
  return { name: "gemini", apiKey: env.LLM_API_KEY, fetchImpl: globalThis.fetch };
}
