/* =========================================================
   "Cere prețul" e-mails — runs on Vercel's server, never in the browser.
   When a bride asks for a price it sends two e-mails through Resend:
     1. to the bride: the dress price
     2. to the atelier: who asked, for which dress
   Settings (Vercel → Project → Settings → Environment Variables):
     RESEND_API_KEY  the key from resend.com (keep it "Sensitive")
     ATELIER_EMAIL   where the atelier notifications go
     EMAIL_FROM      sender, e.g. House of ANIA <atelier@yourdomain.ro>
                     (until the domain is verified in Resend, leave it out:
                      the test sender onboarding@resend.dev is used, and Resend
                      only delivers to the e-mail you signed up with)
   ========================================================= */
const PRICES = require('./_prices.js');

const PHONE = '0744 155 767';
const ADDRESS = 'Str. Bobâlnei 43, Cluj-Napoca';
const SITE = 'https://ania-zeta.vercel.app';

// Simple per-visitor limit so the form can't be used to flood inboxes.
// (Best effort: it resets whenever Vercel starts a fresh server copy.)
const hits = new Map();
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

function brideEmail({ name, dress, price }) {
  const priceLine = price
    ? `<p style="margin:24px 0;padding:18px 20px;background:#f6f3ee;text-align:center"><span style="font-size:12px;letter-spacing:.25em;color:#8a7f73">${esc(dress.toUpperCase())}</span><br><span style="font-size:24px">${esc(price)}</span></p>`
    : `<p>Prețul pentru <b>${esc(dress)}</b> ți-l trimitem personal, în cel mai scurt timp.</p>`;
  const html = layout(`<p>Dragă ${esc(name)},</p>
<p>Îți mulțumim că ai ales să descoperi colecția ANIA Bridal ’27.</p>
${priceLine}
<p>Cel mai bine îți dai seama dacă rochia e cea potrivită când o probezi. Te așteptăm în atelier, cu programare.</p>
<p style="text-align:center;margin:30px 0 8px"><a href="${SITE}/#programare" style="display:inline-block;padding:13px 28px;border:1px solid #2b2724;border-radius:40px;color:#2b2724;text-decoration:none;font-size:12px;letter-spacing:.25em">PROGRAMEAZĂ O PROBĂ</a></p>
<p style="margin-top:28px">Cu drag,<br>Echipa House of ANIA</p>`);
  const text = `Dragă ${name},\n\nÎți mulțumim că ai ales să descoperi colecția ANIA Bridal ’27.\n\n` +
    (price ? `${dress}: ${price}\n\n` : `Prețul pentru ${dress} ți-l trimitem personal, în cel mai scurt timp.\n\n`) +
    `Te așteptăm în atelier, cu programare: ${SITE}/#programare sau ${PHONE}.\n\nCu drag,\nEchipa House of ANIA\n${ADDRESS}`;
  return { subject: `Prețul rochiei ${dress} · House of ANIA`, html, text };
}

function atelierEmail({ name, email, dress, price, wedding }) {
  const row = (k, v) => `<tr><td style="padding:6px 16px 6px 0;color:#8a7f73;white-space:nowrap">${k}</td><td style="padding:6px 0">${v}</td></tr>`;
  const html = layout(`<p><b>Cerere de preț nouă</b> de pe site.</p>
<table role="presentation" style="font-size:15px">
${row('Nume', esc(name))}
${row('E-mail', `<a href="mailto:${esc(email)}">${esc(email)}</a>`)}
${row('Rochie', esc(dress))}
${row('Data nunții', esc(wedding || 'nespecificată'))}
${row('Preț trimis', esc(price || 'niciunul: prețul nu e completat, trimite-l personal'))}
</table>`);
  const text = `Cerere de preț nouă\n\nNume: ${name}\nE-mail: ${email}\nRochie: ${dress}\nData nunții: ${wedding || 'nespecificată'}\nPreț trimis: ${price || 'niciunul: trimite-l personal'}`;
  return { subject: `Cerere de preț: ${dress} · ${name}`, html, text };
}

async function send(key, msg) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(msg),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }

  const { RESEND_API_KEY, ATELIER_EMAIL } = process.env;
  const FROM = process.env.EMAIL_FROM || 'House of ANIA <onboarding@resend.dev>';
  if (!RESEND_API_KEY || !ATELIER_EMAIL) return res.status(503).json({ error: 'not_configured' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  // Hidden "website" field: people never see it, bots fill it in. Pretend success.
  if (b.website) return res.status(200).json({ ok: true });

  const name = clean(b.name, 80);
  const email = clean(b.email, 120);
  const dress = clean(b.dress, 40);
  const wedding = formatMonth(clean(b.wedding, 7));
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'invalid' });
  if (!Object.prototype.hasOwnProperty.call(PRICES, dress)) return res.status(400).json({ error: 'dress' });
  if (!b.consent) return res.status(400).json({ error: 'consent' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return res.status(429).json({ error: 'too_many' });

  const price = PRICES[dress];
  const bride = brideEmail({ name, dress, price });
  const atelier = atelierEmail({ name, email, dress, price, wedding });
  // Sent separately: if the bride's e-mail fails (e.g. Resend still in test mode,
  // or a typo in her address), the atelier still gets the request.
  const [b1, a1] = await Promise.allSettled([
    send(RESEND_API_KEY, { from: FROM, to: [email], reply_to: ATELIER_EMAIL, ...bride }),
    send(RESEND_API_KEY, { from: FROM, to: [ATELIER_EMAIL], reply_to: email, ...atelier }),
  ]);
  if (b1.status === 'rejected') console.error('bride e-mail:', b1.reason);
  if (a1.status === 'rejected') console.error('atelier e-mail:', a1.reason);
  if (b1.status === 'fulfilled') return res.status(200).json({ ok: true, bride: true });
  if (a1.status === 'fulfilled') return res.status(200).json({ ok: true, bride: false });
  return res.status(502).json({ error: 'send_failed' });
};
