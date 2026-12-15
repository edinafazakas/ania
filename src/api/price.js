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

const { PHONE, ADDRESS, SITE, tooMany, esc, clean, formatMonth, layout, send, body, ipOf, FROM: from, EMAIL_RE } = require('./_mail.js');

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

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }

  const { RESEND_API_KEY, ATELIER_EMAIL } = process.env;
  const FROM = from();
  if (!RESEND_API_KEY || !ATELIER_EMAIL) return res.status(503).json({ error: 'not_configured' });

  const b = body(req);

  // Hidden "website" field: people never see it, bots fill it in. Pretend success.
  if (b.website) return res.status(200).json({ ok: true });

  const name = clean(b.name, 80);
  const email = clean(b.email, 120);
  const dress = clean(b.dress, 40);
  const wedding = formatMonth(clean(b.wedding, 7));
  if (!name || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'invalid' });
  if (!Object.prototype.hasOwnProperty.call(PRICES, dress)) return res.status(400).json({ error: 'dress' });
  if (!b.consent) return res.status(400).json({ error: 'consent' });

  if (tooMany(ipOf(req))) return res.status(429).json({ error: 'too_many' });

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
