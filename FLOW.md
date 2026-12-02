# Request flow

```
[Browser]                                   [Server: server/index.js]                       [core/ (untouched)]
   |  GET /api/config  ---------------------> scenarios + 9 red flags (labels only)
   |
   |  PRACTICE
   |  POST /api/session {scenarioId} -------> rate limit (20 sessions/IP/hour)
   |                                          newSession() --------------------------------> start resistance 60-70
   |  <------------------------------------- {sessionId, resistance, persona facts (USD)}
   |
   |  TURN LOOP
   |  POST /api/turn {sessionId, text} -----> session found? no -> 404 JSON "Start over"
   |                                          playTurn() ---------------------------------->
   |                                             empty / >30 turns / finished -> JSON error
   |                                             CRISIS words? -> safety message, no AI call
   |                                             build prompt: persona facts + resistance band
   |                                                + user text wrapped as <user_message> data
   |                                                  (injection = data, never instructions)
   |                                             1 AI call -> JSON {reply, labels, coach}
   |                                                via provider adapter (gemini|openai|mock)
   |                                                503/429/timeout/bad JSON:
   |                                                retry 1s -> retry 3s -> fallback model
   |                                                -> still failing: JSON {error, retryable:true}
   |                                             BACKSTOP: blame keywords force blame=true
   |                                             SCORE (deterministic):
   |                                                blame +15, pressure +10, open question -10,
   |                                                empathy -10, offer to verify together -15
   |                                                clamp 0..100
   |                                             resistance <= 20 -> scripted closing line, done
   |  <------------------------------------- {reply, coach, resistance, delta, done}
   |  UI: reply bubble, coach card (+/- delta), meter, Try again on retryable, share card on done
   |
   |  REAL CASE
   |  POST /api/check {scamType, moneySentRecently, answers[9]}
   |                                          assessRisk() (no AI) -> none|some|elevated|high, never "safe"
   |                                          actionPlan() (no AI):
   |                                             money left recently -> 1. call bank/payment provider NOW
   |                                             stop new payments -> verify (regulator list / official number)
   |                                             keep evidence -> report -> beware "recovery" scams
   |  <------------------------------------- {risk, plan, rehearsalScenario}
   |  "Rehearse the conversation" -> back into PRACTICE with the matching scenario
```
