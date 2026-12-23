// ---------------------------------------------------------------------------
// games/cipherData.ts - the hidden messages for "Cipher Wheel": short pieces
// of security advice. Capital letters and spaces only.
// ---------------------------------------------------------------------------

export const cipherPhrases: Array<{ text: string; note: string }> = [
  { text: "NEVER SHARE YOUR PIN", note: "No bank, mobile-money service or employer will ever ask for it." },
  { text: "THINK BEFORE YOU CLICK", note: "Most break-ins start with one link in one message." },
  { text: "UPDATE YOUR PHONE TODAY", note: "Updates close the holes attackers already know about." },
  { text: "USE A PASSWORD MANAGER", note: "It remembers a different strong password for every site, so you do not have to." },
  { text: "TURN ON TWO STEP SIGN IN", note: "A stolen password is useless without the second step." },
  { text: "BACK UP WHAT YOU CANNOT LOSE", note: "A backup turns ransomware from a disaster into an inconvenience." },
  { text: "URGENT MEANS SLOW DOWN", note: "Pressure to act now is the scammer's favourite tool." },
  { text: "CHECK THE SENDER ADDRESS", note: "The name shown can say anything; the address is harder to fake." },
  { text: "PUBLIC WIFI IS NOT PRIVATE", note: "Avoid banking on open networks, or use mobile data." },
  { text: "LOCK YOUR SCREEN", note: "An unlocked phone is an open door to your money and messages." },
  { text: "ONE PASSWORD PER ACCOUNT", note: "When one site leaks, reused passwords open all the others." },
  { text: "CHANGE THE DEFAULT PASSWORD", note: "Default router and camera passwords are published online." },
  { text: "VERIFY BEFORE YOU PAY", note: "Call a number you already have before sending money to new details." },
  { text: "IF IN DOUBT ASK SOMEONE", note: "Scams rely on you deciding alone and in a hurry." },
];
