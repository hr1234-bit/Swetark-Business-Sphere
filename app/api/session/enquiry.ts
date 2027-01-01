import { hosted } from "./hosted";
import { sendEnquiryLink } from "./email-link";

// Questions from the site are emailed to this mailbox, from the same mailbox.
const mailbox = process.env.SPHERE_ENQUIRY_EMAIL || "hr@swetark.com";
type Enquiry = { name: string; email: string; text: string };

// The mail service sends one message a minute to an address. Questions wait
// their turn here. Every question is already saved in the admin Inbox, so a
// restart or a full queue never loses one.
const gap = 65_000;
const hourly = 12;
const waiting: { enquiry: Enquiry; tries: number }[] = [];
let sent: number[] = [];
let sending = false;

export function emailEnquiry(enquiry: Enquiry, origin: string) {
  if (!hosted) return;
  if (waiting.length >= 20 || Buffer.byteLength(enquiry.email) > 89) {
    console.warn("Enquiry email skipped. It is in the admin Inbox.");
    return;
  }
  waiting.push({ enquiry, tries: 0 });
  void deliver(origin);
}

async function deliver(origin: string) {
  if (sending) return;
  sending = true;
  while (waiting.length) {
    const now = Date.now();
    sent = sent.filter((time) => time > now - 3_600_000);
    const wait = Math.max(
      (sent.at(-1) ?? 0) + gap - now,
      sent.length >= hourly ? sent[0] + 3_600_000 - now : 0,
    );
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    const item = waiting[0];
    sent.push(now);
    const ok = await sendEnquiryLink(mailbox, origin, item.enquiry)
      .then((response) => response.ok)
      .catch(() => false);
    if (!ok && ++item.tries < 5) continue;
    if (!ok) console.warn("Enquiry email failed. It is in the admin Inbox.");
    waiting.shift();
  }
  sending = false;
}
