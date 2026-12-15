/* Shared e-mail helpers for the forms (files starting with _ are not public). */
const PHONE = '0744 155 767';
const ADDRESS = 'Str. Bobâlnei 43, Cluj-Napoca';
const SITE = 'https://ania-zeta.vercel.app';

// Simple per-visitor limit so the form can't be used to flood inboxes.
// (Best effort: it resets whenever Vercel starts a fresh server copy.)
const hits = new Map();   // (shared by all forms)
const LIMIT = 5, WINDOW_MS = 60 * 60 * 1000;
function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  list.push(now); hits.set(ip, list);
  return list.length > LIMIT;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, max) => String(s || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

const MONTHS = ['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
function formatMonth(v) {               // '2027-06' → 'iunie 2027'
  const m = /^(\d{4})-(\d{2})$/.exec(v || '');
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${MONTHS[+m[2] - 1]} ${m[1]}` : '';
}

function layout(inner) {
  return `<!DOCTYPE html><html lang="ro"><body style="margin:0;background:#f6f3ee;padding:32px 16px;font-family:Georgia,'Times New Roman',serif;color:#2b2724">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#fffdfa;border:1px solid #e6dfd5" cellspacing="0" cellpadding="0">
<tr><td style="padding:36px 40px 8px;text-align:center;letter-spacing:.35em;font-size:12px;color:#8a7f73">HOUSE <i>of</i></td></tr>
<tr><td style="padding:0 40px 28px;text-align:center;font-size:30px;letter-spacing:.12em">ΛNIΛ</td></tr>
<tr><td style="padding:0 40px 36px;font-size:16px;line-height:1.65">${inner}</td></tr>
<tr><td style="padding:20px 40px;border-top:1px solid #e6dfd5;font-size:12px;line-height:1.6;color:#8a7f73;text-align:center">
House of ANIA · Couture bridal atelier<br>${ADDRESS} · doar cu programare · ${PHONE}</td></tr>
</table></td></tr></table></body></html>`;
}

async function send(key, msg) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(msg),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}


// Reads the JSON body Vercel gives us (object or string)
function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b || {};
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
const FROM = () => process.env.EMAIL_FROM || 'House of ANIA <onboarding@resend.dev>';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = { PHONE, ADDRESS, SITE, tooMany, esc, clean, MONTHS, formatMonth, layout, send, body, ipOf, FROM, EMAIL_RE };
