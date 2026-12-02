# Prompt to paste into Santai (Balanced model): one message

I uploaded a complete, tested Node app called "Ajar" (no dependencies,
Node 18+). Deploy it exactly as uploaded. Do NOT modify any file in
core/, server/ or public/ unless I ask.

- Start command: npm start (node server/index.js). It listens on
  process.env.PORT (default 3000).
- Environment: LLM_PROVIDER=mock for now. Do not set an API key yet.
- After deploying, open /api/health and confirm it returns
  {"ok":true,"provider":"mock",...}. Give me the live link.
- If the "Made with Santai" badge can be positioned, keep it bottom-left
  so it does not cover the Send button or the share card.

Then answer read-only, labelled confirmed/assumed: does Santai provide an
endpoint, SDK or environment variable that lets this server call Santai's
included models (OpenAI-compatible /chat/completions or otherwise)? If
yes, give the base URL, model names, and how credentials are provided.
