/* =========================================================
   "Programează o probă" — runs on Vercel's server.
   Sends ONE e-mail, to the atelier only (ATELIER_EMAIL), with the bride's
   request. The bride gets no automatic e-mail: reply to the notification
   (it goes straight to her) or call her to confirm the appointment.
   Uses the same settings as price.js (RESEND_API_KEY, ATELIER_EMAIL, EMAIL_FROM).
   ========================================================= */
const { tooMany, esc, clean, MONTHS, layout, send, body, ipOf, FROM, EMAIL_RE } = require('./_mail.js');

const DAYS = ['duminică','luni','marți','miercuri','joi','vineri','sâmbătă'];
function formatDay(v) {                 // '2027-03-10' → 'miercuri, 10 martie 2027'
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1) return '';   // e.g. 31 February
  return `${DAYS[d.getUTCDay()]}, ${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }

  const { RESEND_API_KEY, ATELIER_EMAIL } = process.env;
  if (!RESEND_API_KEY || !ATELIER_EMAIL) return res.status(503).json({ error: 'not_configured' });

  const b = body(req);
  if (b.website) return res.status(200).json({ ok: true });     // hidden spam trap was filled in

  const name = clean(b.name, 80);
  const email = clean(b.email, 120);
  const fitting = formatDay(clean(b.fitting, 10));
  const wedding = formatDay(clean(b.wedding, 10));
  if (!name || !EMAIL_RE.test(email) || !fitting) return res.status(400).json({ error: 'invalid' });

  if (tooMany(ipOf(req))) return res.status(429).json({ error: 'too_many' });

  const row = (k, v) => `<tr><td style="padding:6px 16px 6px 0;color:#8a7f73;white-space:nowrap">${k}</td><td style="padding:6px 0">${v}</td></tr>`;
  const html = layout(`<p><b>Cerere de programare nouă</b> de pe site.</p>
<table role="presentation" style="font-size:15px">
${row('Nume', esc(name))}
${row('E-mail', `<a href="mailto:${esc(email)}">${esc(email)}</a>`)}
${row('Data probei', esc(fitting))}
${row('Data nunții', esc(wedding || 'nespecificată'))}
</table>
<p style="margin-top:22px;color:#8a7f73;font-size:14px">Răspunde la acest e-mail ca să-i scrii direct miresei și să confirmi programarea.</p>`);
  const text = `Cerere de programare nouă\n\nNume: ${name}\nE-mail: ${email}\nData probei: ${fitting}\nData nunții: ${wedding || 'nespecificată'}\n\nRăspunde la acest e-mail ca să-i scrii direct miresei.`;

  try {
    await send(RESEND_API_KEY, { from: FROM(), to: [ATELIER_EMAIL], reply_to: email,
      subject: `Programare: ${name} · ${fitting}`, html, text });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'send_failed' });
  }
};
