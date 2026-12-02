# Ajar: practice the conversation that keeps the door open

Practice the conversation with a loved one who may be in a scam: a simulated
relative who reacts like a real person, a deterministic resistance meter,
coach feedback, a red-flag checklist and a bank-first action plan (USD, global).

## Folder
```
ajar/
├── core/                 # tested logic. DO NOT MODIFY.
│   ├── scenarios.js      # 3 scenarios, USD
│   ├── rules.js          # scoring, crisis guard, red flags, action plan
│   ├── prompts.js        # per-turn prompt (persona + coach labels)
│   ├── llm.js            # retry 1s/3s + fallback, JSON only
│   └── engine.js         # newSession(), playTurn()
├── server/
│   ├── index.js          # HTTP server, /api/* routes, all JSON
│   └── providers.js      # gemini | openai-compatible | mock adapter
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── test/
│   ├── unit.test.js      # 13 deterministic tests (no key)
│   └── run-evals.js      # live evals with your own key (outside Santai)
├── .env.example
├── package.json
├── FLOW.md               # request flow diagram
└── SANTAI_PROMPT.md      # what to paste into Santai
```

## Run locally
```
npm test                                  # 13 tests, no key
LLM_PROVIDER=mock npm start               # http://localhost:3000, zero AI cost
LLM_PROVIDER=gemini LLM_API_KEY=... PRIMARY_MODEL=gemini-3.5-flash-lite npm start
```

## Environment
| Variable | Values | Notes |
| --- | --- | --- |
| LLM_PROVIDER | mock, gemini, openai | mock = no AI calls |
| LLM_API_KEY | secret | never in code or chat |
| LLM_BASE_URL | URL | only for openai-compatible providers |
| PRIMARY_MODEL | model name | default gemini-3.5-flash-lite |
| FALLBACK_MODEL | model name | defaults to PRIMARY_MODEL |
| PORT | number | default 3000 |

## API
GET /api/health · GET /api/config · POST /api/session · POST /api/turn · POST /api/check
