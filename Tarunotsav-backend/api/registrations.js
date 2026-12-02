const L = require('./_lib'), c = require('crypto');
const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const gen = () => Array.from({ length: 8 }, () => AL[c.randomInt(AL.length)]).join('');
const okUrl = (v, t) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && (t !== 'drive' || /(^|\.)(drive|docs)\.google\.com$/.test(u.hostname)); } catch { return false; } };
module.exports = L.h(async (req, res) => {
  const d = await L.db(), col = d.collection('registrations'), id = req.query.id;
  if (req.method === 'POST') {
    const b = req.body || {}; if (b.website) return res.json({ ok: 1 }); // honeypot
    const s = await d.collection('settings').findOne({ _id: 'site' });
    if (s && s.regOpen === false) return res.status(403).json({ error: 'Registrations are closed' });
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10), name = L.str(b.name, 80);
    if (name.length < 2 || phone.length !== 10) return res.status(400).json({ error: 'Enter a valid name and 10-digit mobile number' });
    let ev; try { ev = await d.collection('events').findOne({ _id: new L.ObjectId(String(b.eventId)), visible: true }); } catch {}
    if (!ev) return res.status(400).json({ error: 'Choose an event' });
    const category = L.str(b.category, 30); if ((ev.chips || []).length && !ev.chips.includes(category)) return res.status(400).json({ error: 'Choose a category' });
    const ex = Array.isArray(b.extra) ? b.extra : [], extra = [];
    for (const [i, f] of (ev.fields || []).entries()) {
      const v = L.str(ex[i], 300);
      if (!v) { if (f.required) return res.status(400).json({ error: f.label + ' is required' }); continue; }
      if (f.type !== 'text' && !okUrl(v, f.type)) return res.status(400).json({ error: f.label + ' must be a valid ' + (f.type === 'drive' ? 'Google Drive ' : '') + 'link' });
      extra.push({ label: f.label, value: v });
    }
    if (await col.findOne({ phone, eventId: ev._id })) return res.status(409).json({ error: 'You are already registered for this event' });
    await col.createIndex({ code: 1 }, { unique: true });
    for (let t = 0; t < 6; t++) {
      const code = gen();
      try {
        await col.insertOne({ code, name, phone, cls: L.str(b.cls, 30), eventId: ev._id, eventTitle: ev.title, category, extra, status: 'new', attended: false, at: new Date() });
        return res.json({ ok: 1, code, groupLink: ev.groupLink || '' });
      } catch (e) { if (e.code !== 11000) throw e; }
    }
    return res.status(500).json({ error: 'Try again' });
  }
  const a = await L.need(req, res); if (!a) return;
  if (req.method === 'GET') {
    let q = {};
    if (a.role === 'staff') q.eventId = { $in: a.events.map(x => new L.ObjectId(x)) };
    if (req.query.eventId && L.can(a, req.query.eventId)) q.eventId = new L.ObjectId(req.query.eventId);
    return res.json(await col.find(q).sort({ at: -1 }).limit(5000).toArray());
  }
  const r = await col.findOne({ _id: new L.ObjectId(id) }); if (!r) return res.status(404).json({ error: 'Not found' });
  if (!L.can(a, r.eventId)) return res.status(403).json({ error: 'Not your event' });
  if (req.method === 'PUT') {
    const st = L.str((req.body || {}).status, 20); if (!['new', 'shortlisted', 'rejected'].includes(st)) return res.status(400).json({ error: 'Bad status' });
    await col.updateOne({ _id: r._id }, { $set: { status: st } }); return res.json({ ok: 1 });
  }
  if (req.method === 'DELETE') { if (a.role !== 'main') return res.status(403).json({ error: 'Main admin only' }); await col.deleteOne({ _id: r._id }); return res.json({ ok: 1 }); }
  res.status(405).end();
});
