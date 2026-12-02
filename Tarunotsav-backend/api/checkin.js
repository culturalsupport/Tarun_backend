const L = require('./_lib');
module.exports = L.h(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const a = await L.need(req, res); if (!a) return;
  const b = req.body || {}, code = L.str(b.code, 30).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const col = (await L.db()).collection('registrations'), r = await col.findOne({ code });
  if (!r) return res.status(404).json({ error: 'Ticket not found' });
  if (!L.can(a, r.eventId)) return res.status(403).json({ error: 'Not your event (' + r.eventTitle + ')' });
  const pub = x => ({ name: x.name, phone: x.phone, eventTitle: x.eventTitle, category: x.category, code: x.code, attendedAt: x.attendedAt, attendedBy: x.attendedBy });
  if (b.undo) { await col.updateOne({ code }, { $set: { attended: false }, $unset: { attendedAt: '', attendedBy: '' } }); return res.json({ ok: 1, undone: true, reg: pub(r) }); }
  if (r.attended) return res.json({ ok: 1, already: true, reg: pub(r) });
  const at = new Date(); await col.updateOne({ code }, { $set: { attended: true, attendedAt: at, attendedBy: a.name } });
  res.json({ ok: 1, reg: { ...pub(r), attendedAt: at, attendedBy: a.name } });
});
