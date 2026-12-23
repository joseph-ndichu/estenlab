// ---------------------------------------------------------------------------
// lab/habitPlan.ts - the Habits check-up: eight questions, a score and a plan.
//
// Answers are kept in this browser only (like the Games' scores) so a
// returning visitor sees their plan again. Nothing is sent to the server.
//
// To change a question, edit `habits` below. `weight` says how much the
// habit matters (3 = stops the most common attacks). Each answer scores
// 0 (exposed), 1 (partly covered) or 2 (covered), in that order.
// ---------------------------------------------------------------------------

export type Habit = {
  id: string;
  weight: 1 | 2 | 3;
  question: string;
  answers: [string, string, string]; // worst -> best
  risk: string; // what goes wrong, in one sentence
  steps: string[]; // what to do, today
};

export const habits: Habit[] = [
  {
    id: "passwords",
    weight: 3,
    question: "How do you choose passwords for your accounts?",
    answers: ["One or two that I reuse everywhere", "A few, with small changes for each site", "A different one for every account, kept in a password manager"],
    risk: "When one website is breached, criminals try the same email and password on your email, bank and social accounts within hours.",
    steps: [
      "Install a password manager (Bitwarden is free; your phone's built-in one is fine too).",
      "Change your email password first, then banking and mobile money, each to a unique one the manager creates.",
      "Let the manager replace the rest as you next sign in to each site.",
    ],
  },
  {
    id: "twofactor",
    weight: 3,
    question: "When you sign in to your main email on a new device, what does it ask for?",
    answers: ["Only my password", "My password and a code sent by SMS", "My password and an authenticator app, passkey or security key"],
    risk: "Your email can reset the password of every other account you own. With only a password in front of it, one leak or one convincing fake page is enough.",
    steps: [
      "Open your email account's security settings and turn on two-step verification.",
      "Choose an authenticator app or a passkey rather than SMS: SMS codes can be stolen through a SIM swap.",
      "Save the backup codes on paper, then do the same for banking, WhatsApp and social media.",
    ],
  },
  {
    id: "updates",
    weight: 2,
    question: "How do updates get installed on your phone and computer?",
    answers: ["I put them off, or the device no longer gets them", "I install them when I get round to it", "Automatically, usually within days"],
    risk: "Most attacks on devices use flaws that were already fixed. The update is the fix; a delayed update is an open door with instructions published.",
    steps: [
      "Turn on automatic updates for the system and for apps, on every device.",
      "Restart the browser when it asks: the update does not apply until you do.",
      "If a phone no longer receives security updates, stop using it for banking and plan to replace it.",
    ],
  },
  {
    id: "messages",
    weight: 2,
    question: "A message says your account is locked and gives a link to fix it. What do you do?",
    answers: ["Tap the link to sort it out quickly", "Look at it carefully, and tap if it seems real", "Ignore the link and open the app or type the address myself"],
    risk: "Fake pages are now near-perfect copies. Looking carefully is no longer enough; the only safe link is the one you did not get from the message.",
    steps: [
      "Never sign in through a link in a message, however real it looks. Open the app or type the address yourself.",
      "If someone calls about your account, hang up and call the number printed on your card or the official website.",
      "Practise on this site's Spot the Scam game.",
    ],
  },
  {
    id: "backups",
    weight: 1,
    question: "If your phone were stolen today, what would happen to your photos and documents?",
    answers: ["They would be gone", "I would lose the recent ones", "Nothing: they back up automatically"],
    risk: "Theft, a dropped phone or ransomware all end the same way without a backup.",
    steps: [
      "Turn on automatic cloud backup for photos and contacts (Google One, iCloud or OneDrive).",
      "Keep a second copy of irreplaceable files on an external drive that is usually unplugged.",
      "Once, try restoring a file, so you know the backup works.",
    ],
  },
  {
    id: "lock",
    weight: 1,
    question: "How is your phone locked?",
    answers: ["It is not, or with a simple swipe", "A pattern or a 4-digit PIN", "A 6-digit PIN or longer, with fingerprint or face unlock"],
    risk: "An unlocked phone is your email, your mobile money and every reset code, handed over together.",
    steps: [
      "Set a PIN of six digits or more and add fingerprint or face unlock for convenience.",
      "Set the screen to lock after 30 seconds.",
      "Turn on Find My Device (Android) or Find My (iPhone) so you can erase it remotely.",
    ],
  },
  {
    id: "sim",
    weight: 2,
    question: "How well protected is your phone line and mobile money?",
    answers: ["I have shared my PIN, or never thought about it", "My PIN is private, but the line has no extra protection", "PIN is private, and my SIM has its own PIN or my operator's SIM-swap lock"],
    risk: "In a SIM swap, a criminal moves your number to their own SIM, then receives your codes and empties mobile money and bank accounts.",
    steps: [
      "Set a SIM PIN in your phone's security settings, so a stolen SIM is useless in another phone.",
      "Ask your mobile operator to switch on its SIM-swap protection for your line.",
      "Never read a PIN or one-time code to a caller. Your operator and your bank will never ask for one.",
    ],
  },
  {
    id: "wifi",
    weight: 1,
    question: "On free Wi-Fi in a café, hotel or matatu, what do you do?",
    answers: ["Everything, including banking", "Browse, but avoid banking and shopping", "Use my mobile data or a VPN for anything private"],
    risk: "Whoever runs a free network, or imitates its name, sits between you and every site you open.",
    steps: [
      "Use mobile data for banking, mobile money and work accounts.",
      "Turn off “connect automatically” for public networks.",
      "If a Wi-Fi sign-in page asks for your email password, close it: that is a trap.",
    ],
  },
];

export type Answers = Record<string, number>; // habit id -> 0, 1 or 2

export function scoreHabits(answers: Answers): { score: number; answered: number; plan: Habit[] } {
  let earned = 0;
  let possible = 0;
  let answered = 0;
  for (const habit of habits) {
    const answer = answers[habit.id];
    if (answer === undefined) continue;
    answered++;
    earned += habit.weight * answer;
    possible += habit.weight * 2;
  }
  // The plan: what is not yet fully covered, most valuable fix first.
  const plan = habits
    .filter((habit) => answers[habit.id] !== undefined && answers[habit.id] < 2)
    .sort((first, second) => second.weight * (2 - answers[second.id]) - first.weight * (2 - answers[first.id]));
  return { score: possible ? Math.round((earned / possible) * 100) : 0, answered, plan };
}

const KEY = "tessen.lab.habits.v1";

export function readAnswers(): Answers {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown;
    if (!saved || typeof saved !== "object") return {};
    const clean: Answers = {};
    for (const habit of habits) {
      const value = (saved as Record<string, unknown>)[habit.id];
      if (value === 0 || value === 1 || value === 2) clean[habit.id] = value;
    }
    return clean;
  } catch {
    return {}; // optional storage (private mode)
  }
}

export function saveAnswers(answers: Answers): void {
  try {
    if (Object.keys(answers).length) localStorage.setItem(KEY, JSON.stringify(answers));
    else localStorage.removeItem(KEY);
  } catch {
    /* Optional storage. */
  }
}
