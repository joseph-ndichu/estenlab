// ---------------------------------------------------------------------------
// games/scamData.ts - the messages for "Spot the Scam".
//
// Every message is invented for teaching: the names, numbers, codes and
// addresses are made up (web addresses use the reserved ".example" ending,
// so none can lead anywhere). The scams copy the shape of real ones seen in
// Kenya; the genuine ones copy the shape of real, legitimate messages.
// To add one: add an entry. `clues` are what a careful reader would notice.
// ---------------------------------------------------------------------------

export type ScamMessage = {
  id: string;
  channel: "SMS" | "WhatsApp" | "Email" | "Phone call";
  from: string;
  text: string;
  scam: boolean;
  clues: string[];
};

export const scamMessages: ScamMessage[] = [
  {
    id: "reversal",
    channel: "SMS",
    from: "0711 XXX 482",
    text: "SKD7X2M9QP Confirmed. You have received Ksh4,500.00 from PETER MWANGI 0722XXX118 on 3/11/26 at 2:14 PM. New M-PESA balance is Ksh4,612.00.",
    scam: true,
    clues: [
      "It came from an ordinary phone number. Real M-PESA messages come from the sender name MPESA.",
      "The 'sender' usually calls next, asking you to send the money back. Check your real balance first.",
    ],
  },
  {
    id: "mpesa-real",
    channel: "SMS",
    from: "MPESA",
    text: "SKD3R8T1LW Confirmed. Ksh1,200.00 sent to MAMA MBOGA GROCERS for account 4471 on 3/11/26 at 6:02 PM. New M-PESA balance is Ksh2,318.00. Transaction cost, Ksh13.00.",
    scam: false,
    clues: [
      "It comes from the sender name MPESA and reports a payment you would remember making.",
      "It asks you to do nothing: no link, no call back, no code to share.",
    ],
  },
  {
    id: "customer-care",
    channel: "Phone call",
    from: "0100 XXX 771",
    text: "\"Hello, this is Safaricom customer care. Your line will be blocked today because of a registration problem. To keep it active, please dial the code I am about to read you, then tell me the PIN it asks for.\"",
    scam: true,
    clues: [
      "Nobody genuine ever needs your PIN. Asking for it is the whole scam.",
      "The urgency ('blocked today') is there to stop you thinking. Hang up and call the official line yourself.",
    ],
  },
  {
    id: "kra-refund",
    channel: "SMS",
    from: "KRA-REFUND",
    text: "KRA: You are eligible for a tax refund of Ksh18,750. Claim within 24hrs or it is forfeited: https://kra-refunds.example/claim",
    scam: true,
    clues: [
      "Tax refunds are not handed out by text with a 24-hour deadline.",
      "The link is not the tax authority's own website. Type the official address yourself instead.",
    ],
  },
  {
    id: "otp-real",
    channel: "SMS",
    from: "MyBank",
    text: "Your one-time code is 482 913. It expires in 5 minutes. We will never call or text to ask for this code.",
    scam: false,
    clues: [
      "It arrived because YOU just tried to sign in, and it asks you to share nothing.",
      "It becomes a scam only if someone then contacts you asking for that code. Never read it out.",
    ],
  },
  {
    id: "otp-forward",
    channel: "WhatsApp",
    from: "Aunty Rose (saved contact)",
    text: "Hi dear, sorry to bother you. I sent a 6 digit code to your number by mistake, can you please send it to me quickly? It's urgent",
    scam: true,
    clues: [
      "That 6-digit code is the key to YOUR WhatsApp account. Sending it hands the account over.",
      "The message comes from a real contact because their account was already taken the same way. Call them to check.",
    ],
  },
  {
    id: "job-offer",
    channel: "WhatsApp",
    from: "+44 7XXX XXX 310",
    text: "Good day! We are hiring part-time online assistants in Kenya. Earn Ksh3,000-9,000 daily liking videos. No experience. Pay Ksh500 registration to activate your account and start today.",
    scam: true,
    clues: [
      "A real employer pays you; it never charges a fee to start work.",
      "Unrealistic pay for trivial work, from a foreign number you never applied to.",
    ],
  },
  {
    id: "delivery-real",
    channel: "SMS",
    from: "RiderExpress",
    text: "Your order #48213 from Duka Online is out for delivery today between 2pm and 5pm. Rider: James, 07XX XXX 204. Pay on delivery: Ksh0 (already paid).",
    scam: false,
    clues: [
      "It matches an order you placed, names the shop and the order number, and asks for no payment or link.",
      "If you had ordered nothing, the same message would deserve suspicion.",
    ],
  },
  {
    id: "delivery-fee",
    channel: "SMS",
    from: "PostaKE-Info",
    text: "Your parcel is held at our depot due to unpaid customs fee of Ksh85. Pay now to avoid return to sender: https://posta-parcel.example/pay",
    scam: true,
    clues: [
      "A tiny fee is the bait: the page is there to collect your card or M-PESA details.",
      "You were not expecting a parcel, and the link is not the courier's own website.",
    ],
  },
  {
    id: "boss-email",
    channel: "Email",
    from: "Managing Director <md.office@gmail.example>",
    text: "Are you at your desk? I am in a meeting and cannot talk. I need you to pay a supplier urgently, Ksh248,000, I will send the account details. Keep this between us until it is done.",
    scam: true,
    clues: [
      "The director is writing from a free personal address, not the company's.",
      "Urgency plus secrecy plus 'cannot talk' is the classic fake-boss pattern. Confirm by phone before paying anyone.",
    ],
  },
  {
    id: "password-reset-real",
    channel: "Email",
    from: "Accounts <no-reply@yourcompany.example>",
    text: "You asked to reset your password a moment ago. Use the button below within 30 minutes. If you did not ask for this, you can ignore this email and your password will stay the same.",
    scam: false,
    clues: [
      "You had just asked for it, and it says ignoring it is safe.",
      "A reset email you did NOT ask for is the one to distrust. Never click it; go to the site directly.",
    ],
  },
  {
    id: "account-locked",
    channel: "Email",
    from: "Microsoft Security <alert@micros0ft-support.example>",
    text: "Unusual sign-in detected. Your mailbox will be suspended in 12 hours. Verify your identity now to keep access: [Verify account]",
    scam: true,
    clues: [
      "Look closely at the sender: 'micros0ft' with a zero is not Microsoft.",
      "A countdown and a 'verify' button lead to a fake sign-in page that steals your password.",
    ],
  },
  {
    id: "loan",
    channel: "SMS",
    from: "QuickPesa",
    text: "Congratulations! You are pre-approved for a loan of Ksh50,000 with no CRB check. Send Ksh350 processing fee to Till 5XXXX1 to receive your funds in 5 minutes.",
    scam: true,
    clues: [
      "A lender takes its fee out of the loan. Paying first to receive money is advance-fee fraud.",
      "'No checks, money in 5 minutes' is too good to be true.",
    ],
  },
  {
    id: "school-fees",
    channel: "SMS",
    from: "0733 XXX 905",
    text: "Dear parent, the school bank account has changed. Kindly pay this term's fees to the new M-PESA number 0733XXX905 by Friday. Bursar.",
    scam: true,
    clues: [
      "A school announces new payment details on official letterhead, not from a personal number.",
      "The 'new account' is the same number that sent the text. Call the school office on a number you already have.",
    ],
  },
  {
    id: "bank-alert-real",
    channel: "SMS",
    from: "MyBank",
    text: "MyBank: Ksh2,500.00 withdrawn at ATM Moi Avenue on 03-Nov at 10:42. Balance Ksh14,870.55. Not you? Call the number on the back of your card.",
    scam: false,
    clues: [
      "It reports a transaction and tells you to use the number already printed on your card.",
      "A scam version would include its own phone number or a link to 'reverse' the transaction.",
    ],
  },
  {
    id: "prize",
    channel: "WhatsApp",
    from: "Supermarket Anniversary Promo",
    text: "🎉 You have been selected to win a Ksh20,000 shopping voucher! Answer 3 questions and share this message with 10 friends to claim: https://voucher-ke.example/win",
    scam: true,
    clues: [
      "You cannot win a competition you never entered.",
      "'Share with 10 friends' is how the scam spreads itself; the page then asks for personal details.",
    ],
  },
  {
    id: "emergency",
    channel: "WhatsApp",
    from: "+254 7XX XXX 664 (new number)",
    text: "Mum it's me, I lost my phone, this is my new number. I'm stuck and need Ksh3,000 for fare urgently. Please send to this number, I'll explain later.",
    scam: true,
    clues: [
      "A new number plus an emergency plus a request for money. Call the old number first.",
      "Ask something only the real person would know before sending anything.",
    ],
  },
  {
    id: "ecitizen",
    channel: "SMS",
    from: "eCITIZEN",
    text: "Your eCitizen account has an outstanding penalty of Ksh1,000. Settle today to avoid suspension of services: https://ecitizen-pay.example/penalty",
    scam: true,
    clues: [
      "Sender names can be faked, so the name alone proves nothing.",
      "Sign in to the official portal by typing its address yourself; a real penalty would show there.",
    ],
  },
  {
    id: "appointment-real",
    channel: "SMS",
    from: "CityClinic",
    text: "Reminder: your appointment with Dr. Achieng is tomorrow, Wed 4 Nov at 9:30 AM. Reply C to confirm or call the clinic reception to reschedule.",
    scam: false,
    clues: [
      "It matches an appointment you booked and asks for no money, password or link.",
      "The only action is a harmless confirmation.",
    ],
  },
  {
    id: "investment",
    channel: "WhatsApp",
    from: "Crypto Wealth Kenya 💰",
    text: "Turn Ksh5,000 into Ksh50,000 in 48 hours! Our AI trading bot guarantees 10x returns. 214 members already paid today. Send your deposit to join the next round.",
    scam: true,
    clues: [
      "No investment can guarantee returns, let alone ten times in two days.",
      "Screenshots of 'members paid' are fabricated to make you rush.",
    ],
  },
  {
    id: "tech-support",
    channel: "Phone call",
    from: "Unknown number",
    text: "\"This is the technical department. We have detected a virus on your computer sending errors to our servers. Please install the remote support program I will guide you to, so I can fix it.\"",
    scam: true,
    clues: [
      "Nobody can see a virus on your computer from outside and phone you about it.",
      "Remote-access software gives the caller full control of your machine and your banking.",
    ],
  },
  {
    id: "wifi-real",
    channel: "Email",
    from: "IT Helpdesk <helpdesk@yourcompany.example>",
    text: "Planned maintenance: the office Wi-Fi will be offline on Saturday from 8 AM to 10 AM. No action is needed. Questions? Walk over to IT or call extension 114.",
    scam: false,
    clues: [
      "It comes from the company's own address and asks you to do nothing.",
      "It offers ways to check that do not depend on the email itself.",
    ],
  },
];
