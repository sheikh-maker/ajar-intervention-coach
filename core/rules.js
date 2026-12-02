// Deterministic rules: resistance scoring, red-flag risk check, safety guard,
// and the action plan. No LLM involved, so these are unit-testable.

export const RESISTANCE_RULES = {
  blame: +15,
  pressure: +10,
  open_question: -10,
  empathy: -10,
  offers_verification: -15,
};
export const SUCCESS_THRESHOLD = 20;

const BLAME_WORDS = /\b(stupid|gullible|naive|idiot|you('| a)?re being (scammed|fooled|tricked)|how could you|what were you thinking|it'?s (obviously )?a scam|you fell for)\b/i;

// labels: object from the model; text: the user's raw message (backup check)
export function scoreTurn(prev, labels = {}, text = "") {
  const l = { ...labels };
  if (BLAME_WORDS.test(text)) l.blame = true; // deterministic backstop
  let delta = 0;
  for (const [k, v] of Object.entries(RESISTANCE_RULES)) if (l[k] === true) delta += v;
  const next = Math.max(0, Math.min(100, prev + delta));
  return { resistance: next, delta, labels: l, success: next <= SUCCESS_THRESHOLD };
}

// Crisis guard: bypass role-play entirely.
const CRISIS = /\b(suicid\w*|kill (him|her|them|my)self|end (his|her|their|my) life|self[- ]?harm|hurt (him|her|them|my)self|doesn'?t want to live)\b/i;
export function crisisCheck(text = "") {
  return CRISIS.test(text);
}
export const CRISIS_MESSAGE =
  "Let's pause the practice. If someone may be in danger, contact your local emergency number now. " +
  "Losing money to a scam can be overwhelming, and the person's safety comes before the money. " +
  "You can also reach a crisis line in your country; staying close to them and not blaming them helps.";

// Red-flag checklist for the real-case mode (answers are booleans).
export const RED_FLAGS = [
  { id: "stranger_contact", label: "Contact started from a stranger or unexpected message", weight: 2 },
  { id: "guaranteed_returns", label: "Guaranteed or unusually high returns", weight: 3 },
  { id: "pay_to_withdraw", label: "Must pay a fee, tax or deposit to withdraw money", weight: 4 },
  { id: "urgency", label: "Deadline or pressure to act quickly", weight: 2 },
  { id: "secrecy", label: "Told to keep it secret from family or the bank", weight: 4 },
  { id: "unusual_payment", label: "Asked to pay by crypto, gift cards, wire to a person, or a 'safe account'", weight: 4 },
  { id: "authority_threat", label: "Threats of arrest or legal trouble from an 'official'", weight: 4 },
  { id: "moved_platform", label: "Moved to WhatsApp, Telegram or a private app", weight: 1 },
  { id: "app_from_link", label: "Installed an investing app from a link, not an official store listing", weight: 3 },
];

export function assessRisk(answers = {}) {
  const hits = RED_FLAGS.filter((f) => answers[f.id] === true);
  const score = hits.reduce((s, f) => s + f.weight, 0);
  // Wording is deliberately not a verdict.
  const level = score >= 8 ? "high" : score >= 4 ? "elevated" : hits.length ? "some" : "none";
  const summary = {
    high: "Several strong warning signs that match common scam patterns.",
    elevated: "Warning signs that match common scam patterns. Worth checking before any more money moves.",
    some: "A few warning signs. Verify independently before trusting it.",
    none: "No warning signs from your answers. That does not prove it is safe.",
  }[level];
  return { score, level, summary, signs: hits.map((f) => f.label) };
}

export function actionPlan({ moneySentRecently = false, scamType = "investment" } = {}) {
  const steps = [];
  if (moneySentRecently)
    steps.push("Call the bank or payment provider now, using the number on the card or official app, and ask them to stop or recall the payment. Speed matters.");
  steps.push("Stop any new payments until the claim is verified independently.");
  if (scamType === "investment")
    steps.push("Check the company and app against your country's financial regulator warning list (IOSCO's I-SCAN aggregates many regulators' warnings).");
  if (scamType === "impersonation")
    steps.push("Call the agency back on a number from its official website, never the number the caller gave.");
  if (scamType === "job")
    steps.push("Search the company name with the words 'scam' or 'review', and never pay to receive wages.");
  steps.push("Save screenshots, chat history, account numbers and receipts.");
  steps.push("Report it to your national fraud-reporting service and the platform where contact started.");
  steps.push("Beware of 'recovery' services that promise to get the money back for a fee: these are often a second scam.");
  return steps;
}
