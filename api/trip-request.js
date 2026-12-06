// trip-request: delivers every website form (Plan my Trip, contact, quiz, newsletter) by e-mail
// from our own address, so a request becomes a normal conversation with the customer.
//
// One submission sends up to three e-mails through Resend (https://resend.com):
//
//   1. Team copy     to bookings@, From "<Customer name> via Your Tanzania Trip", Reply-To = customer.
//                    Same subject and body as the confirmation the customer receives, so pressing
//                    "Reply" writes straight to the customer and quotes only what they already have.
//   2. Confirmation  to the customer, From "Your Tanzania Trip <bookings@...>", Reply-To = bookings@,
//                    with a summary of their own request.
//   3. Internal note to bookings@, subject "[Intern] ...": source page, form, time, delivery status.
//                    For our own administration; never needs forwarding.
//
// The newsletter form sends only 2 and 3.
//
// POST /api/trip-request   JSON: { form, title, page, fields: { "<label>": "<value>" }, hp, elapsed }
// Answers { success: true } once the request has reached our own inbox. Any other answer makes
// public/assets/js/forms.js fall back to the previous delivery (FormSubmit, then the e-mail app),
// so a request never gets lost, also while RESEND_API_KEY is not set yet.
//
// Environment variables (Vercel → Settings → Environment Variables):
//   RESEND_API_KEY  required. API key from Resend with "Sending access".
//   MAIL_FROM       optional, default bookings@yourtanzaniatrip.com (domain must be verified in Resend)
//   MAIL_TO         optional, default bookings@yourtanzaniatrip.com (where the team reads requests)
//   MAIL_WHATSAPP   optional, default +31 6 12729607 (shown in the signature)

const BRAND = "Your Tanzania Trip";
const DEFAULT_ADDRESS = "bookings@yourtanzaniatrip.com";
const DEFAULT_WHATSAPP = "+31 6 12729607";
const SITE = "www.yourtanzaniatrip.com";
const RESEND_URL = "https://api.resend.com/emails";

const ALLOWED_ORIGIN = /^https?:\/\/((www\.)?yourtanzaniatrip\.com|[a-z0-9-]+\.vercel\.app|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/i;
const MAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const MAX_FIELDS = 60;
const MAX_LABEL = 160;
const MAX_VALUE = 2000;
const MAX_TOTAL = 12000;
const MIN_ELAPSED_MS = 2500; // a person needs longer than this to fill in a form

const FORMS = {
  gform_2: { kind: "newsletter", subject: () => "Your newsletter sign-up", internal: "Nieuwsbriefaanmelding" },
  gform_3: { kind: "contact", subject: (n) => "Your message" + (n ? " (" + n + ")" : ""), internal: "Vraag via de website" },
  gform_6: { kind: "quiz", subject: (n) => "Your travel quiz result" + (n ? " (" + n + ")" : ""), internal: "Reisquiz" },
};
const PROPOSAL = { kind: "proposal", subject: (n) => "Your trip request" + (n ? " (" + n + ")" : ""), internal: "Reisaanvraag" };

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Header values (names, subjects) must stay on one line.
const oneLine = (s) => String(s == null ? "" : s).replace(/[\r\n\t\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function cleanFields(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new HttpError(400, "fields must be an object");
  const entries = Object.entries(raw);
  if (!entries.length) throw new HttpError(400, "fields is empty");
  if (entries.length > MAX_FIELDS) throw new HttpError(413, "too many fields");
  const out = [];
  let total = 0;
  for (const [k, v] of entries) {
    if (v == null || typeof v === "object") continue;
    const label = oneLine(k).slice(0, MAX_LABEL);
    const value = String(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, MAX_VALUE);
    if (!label || !value) continue;
    total += label.length + value.length;
    if (total > MAX_TOTAL) throw new HttpError(413, "request too long");
    out.push([label, value]);
  }
  if (!out.length) throw new HttpError(400, "fields is empty");
  return out;
}

function findEmail(fields) {
  const hit = fields.find(([k, v]) => /mail/i.test(k) && MAIL.test(v));
  return hit ? hit[1].toLowerCase() : "";
}

function findName(fields) {
  const get = (re) => { const f = fields.find(([k]) => re.test(k)); return f ? f[1] : ""; };
  const full = [get(/^first\s*name/i), get(/^last\s*name/i)].filter(Boolean).join(" ") || get(/^(full\s*)?name$/i) || get(/name/i);
  // Letters, spaces and common name punctuation only: this ends up in a From display name.
  return oneLine(full).replace(/[^\p{L}\p{M}\s.'’-]/gu, "").trim().slice(0, 60);
}

function intro(kind, firstName) {
  const hello = firstName ? "Hello " + firstName + "," : "Hello,";
  if (kind === "newsletter") return [hello, "Thank you for signing up for Tanzania tips from " + BRAND + ". A few times a year we send you travel ideas and practical advice about safaris, Kilimanjaro and Zanzibar. No spam, and you can unsubscribe at any time by replying to one of our e-mails."];
  if (kind === "contact") return [hello, "Thank you for your message to " + BRAND + ". We have received it and will get back to you personally as soon as possible.", "Would you like to add something in the meantime? Simply reply to this e-mail."];
  if (kind === "quiz") return [hello, "Thank you for doing our travel quiz. We have received your answers and will get back to you personally with ideas that fit them.", "Would you like to add something in the meantime? Simply reply to this e-mail."];
  return [
    hello,
    "Thank you for your trip request to " + BRAND + ". We have received your wishes and will look at them carefully.",
    "What happens next:\n1. We review your dates, travel style and wishes together with our local partner in Arusha, Baraka and his team.\n2. We contact you personally as soon as possible, with a few questions or a first proposal.\n3. Together we adjust the route, accommodation and price until it fits you. Only then do you decide.",
    "Your request is free and without obligation. Your details are used only to prepare your proposal and are never shared with third parties for marketing.",
    "Would you like to add something, such as flight times or special wishes? Simply reply to this e-mail.",
  ];
}

function signature(address, whatsapp) {
  return ["Kind regards,", "Tijs Krops & Edrian Waterman\n" + BRAND + "\n" + address + (whatsapp ? " | WhatsApp " + whatsapp : "") + "\n" + SITE];
}

const SUMMARY_TITLE = { newsletter: "", contact: "Your message", quiz: "Your answers", proposal: "Your request" };

// The customer-facing e-mail: also what the team receives as copy (so a reply quotes only this).
function customerMail(kind, fields, firstName, address, whatsapp) {
  const paragraphs = intro(kind, firstName);
  const sign = signature(address, whatsapp);
  const title = SUMMARY_TITLE[kind];
  const text = paragraphs.join("\n\n")
    + (title ? "\n\n" + title + "\n" + "-".repeat(title.length) + "\n" + fields.map(([k, v]) => k + ": " + v).join("\n") : "")
    + "\n\n" + sign.join("\n\n");

  const p = (s) => '<p style="margin:0 0 16px;">' + esc(s).replace(/\n/g, "<br>") + "</p>";
  const rows = fields.map(([k, v]) =>
    '<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #DCC496;color:#355248;font-size:13px;vertical-align:top;width:38%;">' + esc(k) + "</td>"
    + '<td style="padding:8px 0;border-top:1px solid #DCC496;vertical-align:top;">' + esc(v).replace(/\n/g, "<br>") + "</td></tr>").join("");
  const html = '<div style="font-family:Inter,Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#20281B;max-width:600px;">'
    + paragraphs.map(p).join("")
    + (title ? '<h2 style="margin:28px 0 8px;font-size:18px;font-weight:600;color:#20281B;">' + esc(title) + "</h2>"
      + '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:15px;line-height:1.5;margin:0 0 24px;border-bottom:1px solid #DCC496;">' + rows + "</table>" : "")
    + sign.map(p).join("")
    + "</div>";
  return { text, html };
}

function internalMail(meta, fields) {
  const lines = [
    "Interne notitie bij deze aanvraag. Niet doorsturen: beantwoord de klant via de mail \"" + meta.subject + "\".",
    "",
    "Formulier: " + meta.label + " (" + meta.form + ")",
    "Pagina: " + meta.page,
    "Ontvangen: " + meta.time + " (UTC)",
    "Klant: " + (meta.name || "(geen naam)") + (meta.customer ? " <" + meta.customer + ">" : " (geen geldig e-mailadres ingevuld)"),
    "Bevestiging aan klant: " + meta.confirmation,
    "",
    "Ingevulde gegevens",
    "------------------",
    ...fields.map(([k, v]) => k + ": " + v),
  ];
  return lines.join("\n");
}

async function resend(key, mail, attempt = 0) {
  const res = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(mail),
  });
  if (res.status === 429 && attempt < 2) {
    await new Promise((r) => setTimeout(r, 1100));
    return resend(key, mail, attempt + 1);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("Resend " + res.status + ": " + (data?.message || "unknown error"));
  return data;
}

async function handle(req) {
  if (req.method !== "POST") throw new HttpError(405, "Method " + req.method + " is not allowed");
  const origin = String(req.headers.origin || "");
  if (origin && !ALLOWED_ORIGIN.test(origin)) throw new HttpError(403, "origin not allowed");

  let body;
  try { body = req.body; } catch { throw new HttpError(400, "Request body must be valid JSON"); }
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { throw new HttpError(400, "Request body must be valid JSON"); } }
  if (!body || typeof body !== "object") throw new HttpError(400, "Request body must be valid JSON");

  // Bots: a filled honeypot gets a friendly answer and no e-mail. An instant submit is refused, so
  // a real visitor who was simply very quick still gets through via the fallback delivery.
  if (oneLine(body.hp)) return { success: true };
  if (Number.isFinite(Number(body.elapsed)) && Number(body.elapsed) < MIN_ELAPSED_MS) throw new HttpError(429, "submitted too quickly");

  const key = process.env.RESEND_API_KEY;
  if (!key) throw new HttpError(503, "E-mail delivery is not configured (RESEND_API_KEY)");
  const from = oneLine(process.env.MAIL_FROM) || DEFAULT_ADDRESS;
  const to = oneLine(process.env.MAIL_TO) || DEFAULT_ADDRESS;
  const whatsapp = process.env.MAIL_WHATSAPP === undefined ? DEFAULT_WHATSAPP : oneLine(process.env.MAIL_WHATSAPP);

  const fields = cleanFields(body.fields);
  const form = oneLine(body.form).slice(0, 40);
  const def = FORMS[form] || PROPOSAL;
  const customer = findEmail(fields);
  const name = findName(fields);
  const firstName = name.split(" ")[0] || "";
  const subject = def.subject(name) + " – " + BRAND;
  const page = /^https?:\/\//i.test(String(body.page || "")) ? oneLine(body.page).slice(0, 300) : "(onbekend)";
  const mail = customerMail(def.kind, fields, firstName, to, whatsapp);

  // 1. Team copy first: the request must reach us, whatever happens to the confirmation.
  if (def.kind !== "newsletter") {
    await resend(key, {
      from: (name || customer || "Website") + " via " + BRAND + " <" + from + ">",
      to: [to],
      reply_to: customer || undefined,
      subject,
      text: mail.text,
      html: mail.html,
    });
  }

  // 2. Confirmation to the customer.
  let confirmation = "niet verstuurd (geen geldig e-mailadres)";
  if (customer) {
    try {
      await resend(key, { from: BRAND + " <" + from + ">", to: [customer], reply_to: to, subject, text: mail.text, html: mail.html });
      confirmation = "verstuurd naar " + customer;
    } catch (e) {
      confirmation = "MISLUKT (" + e.message + "). Stuur de klant zelf een bericht.";
    }
  }

  // 3. Internal note. For the newsletter this is the only e-mail we get, so it has to arrive.
  const note = {
    from: "Website " + BRAND + " <" + from + ">",
    to: [to],
    subject: "[Intern] " + def.internal + (name ? " " + name : customer ? " " + customer : ""),
    text: internalMail({ subject, label: def.internal, form: form || "onbekend", page, time: new Date().toISOString().replace("T", " ").slice(0, 16), name, customer, confirmation }, fields),
  };
  if (def.kind === "newsletter") await resend(key, note);
  else await resend(key, note).catch((e) => console.error("trip-request: internal note failed:", e.message));

  return { success: true };
}

export default async function handler(req, res) {
  const origin = String(req.headers.origin || "");
  if (origin && ALLOWED_ORIGIN.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }

  let status = 200;
  let data;
  try {
    data = await handle(req);
  } catch (e) {
    status = e instanceof HttpError ? e.status : 502;
    if (!(e instanceof HttpError)) console.error("trip-request:", e.message);
    data = { success: false, error: e instanceof HttpError ? e.message : "The request could not be sent" };
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}
