// Practice scenarios (global, USD). Each one is fixed data: the persona,
// the facts she/he must keep consistent, and a deterministic closing line.
export const SCENARIOS = {
  investment_group: {
    id: "investment_group",
    title: "Mom in a stock 'mentor' group",
    scamType: "investment",
    relationship: "mother",
    persona: {
      name: "Linda",
      age: 61,
      facts: [
        "Joined a WhatsApp group run by 'Professor Mark' 3 weeks ago after a stranger added her",
        "Invested $5,000 through an app the group's assistant told her to install",
        "The app shows an $800 profit; she withdrew $100 once and it arrived",
        "Plans to add $20,000 from her savings this week because a 'special opportunity' closes Friday",
        "Other members post profit screenshots every day and thank the professor",
      ],
      temperament: "warm, proud of her profits, independent, hates being treated as naive",
    },
    startResistance: 70,
    closingLine:
      "Okay... I don't think it's fake, but fine. Let's look it up together before I send anything more. I'll wait until we check.",
  },
  authority_impersonation: {
    id: "authority_impersonation",
    title: "Dad called by a 'government officer'",
    scamType: "impersonation",
    relationship: "father",
    persona: {
      name: "Robert",
      age: 67,
      facts: [
        "Got a call from a man claiming to be a federal officer about money laundering in his name",
        "Was told the case is confidential and he must not tell family",
        "Already moved $3,000 to a 'safe government account' yesterday",
        "Is told to move another $12,000 today to 'clear his name'",
      ],
      temperament: "frightened, embarrassed, follows authority, worried about getting arrested",
    },
    startResistance: 65,
    closingLine:
      "All right. I'm scared, but I'll call the bank with you first, using the number on my card. I won't send anything else today.",
  },
  task_job: {
    id: "task_job",
    title: "Friend doing paid online 'tasks'",
    scamType: "job",
    relationship: "friend",
    persona: {
      name: "Sam",
      age: 26,
      facts: [
        "Was messaged on Telegram about a remote job rating products for commission",
        "Earned $40 on day one and was paid out",
        "Now must deposit $1,500 to 'unlock' a premium task set and withdraw $2,300 in earnings",
        "Thinks he will lose everything if he stops now",
      ],
      temperament: "optimistic, a bit stressed about money, defensive about being 'scammed'",
    },
    startResistance: 60,
    closingLine:
      "Fine, I'll hold off on the deposit and we can look up this company together tonight. If it's legit, it'll still be there tomorrow.",
  },
};

export function getScenario(id) {
  const s = SCENARIOS[id];
  if (!s) throw new Error(`Unknown scenario: ${id}`);
  return s;
}
