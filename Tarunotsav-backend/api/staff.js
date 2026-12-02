const L = require('./_lib');
const evs = a => (Array.isArray(a) ? a : []).filter(x => /^[a-f0-9]{24}$/.test(x)).map(x => new L.ObjectId(x));
module.exports = L.h(async (req, res) => {
  if (!await L.need(req, res, true)) return;
  const col = (await L.db()).collection('staff'), id = req.query.id, b = req.body || {};
  if (req.method === 'GET') return res.json((await col.find().sort({ username: 1 }).toArray()).map(({ pw, ...s }) => s));
  if (req.method === 'POST') {
    const u = L.str(b.username, 30).toLowerCase(); if (!/^[a-z0-9_.-]{3,30}$/.test(u) || u === 'admin') return res.status(400).json({ error: 'Username: 3-30 letters/numbers (not "admin")' });
    if (String(b.password || '').length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    await col.createIndex({ username: 1 }, { unique: true });
    try { await col.insertOne({ username: u, name: L.str(b.name, 60), pw: L.hash(String(b.password)), events: evs(b.events), at: new Date() }); } catch (e) { if (e.code === 11000) return res.status(409).json({ error: 'Username already exists' }); throw e; }
    return res.json({ ok: 1 });
  }
  if (req.method === 'PUT') {
    const set = { name: L.str(b.name, 60), events: evs(b.events) }; if (b.password) { if (String(b.password).length < 6) return res.status(400).json({ error: 'Password too short' }); set.pw = L.hash(String(b.password)); }
    await col.updateOne({ _id: new L.ObjectId(id) }, { $set: set }); return res.json({ ok: 1 });
  }
  if (req.method === 'DELETE') { await col.deleteOne({ _id: new L.ObjectId(id) }); return res.json({ ok: 1 }); }
  res.status(405).end();
});
