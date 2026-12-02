const L = require('./_lib');
const seed = [
  { seq: 1, icon: '💃', title: 'DANCE COMPETITION', tagline: 'Move the crowd. Own the floor.', chips: ['Solo', 'Duet', 'Group'], visible: true, groupLink: '', fields: [{ label: 'Music (Google Drive link)', type: 'drive', required: true }] },
  { seq: 2, icon: '🎤', title: 'SINGING', tagline: 'Raise your voice. Rule the mic.', chips: ['Solo', 'Duet', 'Rap'], visible: true, groupLink: '', fields: [] },
  { seq: 3, icon: '👗', title: 'FASHION SHOW', tagline: 'Strut with style. Walk the flame.', chips: ['Students'], visible: true, groupLink: '', fields: [] },
  { seq: 4, icon: '👑', title: 'PERSONALITY CONTEST', tagline: 'Charm, confidence, character.', chips: ['Mr. Acharya', 'Mrs. Acharya'], visible: true, groupLink: '', fields: [] }
];
const link = v => { v = L.str(v, 300); try { return /^https?:$/.test(new URL(v).protocol) ? v : ''; } catch { return ''; } };
const clean = b => ({
  seq: Math.max(0, +b.seq || 0), icon: L.str(b.icon, 8) || '🔥', title: L.str(b.title, 60), tagline: L.str(b.tagline, 120),
  chips: (Array.isArray(b.chips) ? b.chips : String(b.chips || '').split(',')).map(x => L.str(x, 30)).filter(Boolean).slice(0, 8),
  visible: b.visible !== false, groupLink: link(b.groupLink),
  fields: (Array.isArray(b.fields) ? b.fields : []).slice(0, 6).map(f => ({ label: L.str(f.label, 60), type: ['text', 'url', 'drive'].includes(f.type) ? f.type : 'text', required: !!f.required })).filter(f => f.label)
});
module.exports = L.h(async (req, res) => {
  const col = (await L.db()).collection('events'), id = req.query.id;
  if (req.method === 'GET') {
    if (!await col.countDocuments()) await col.insertMany(seed.map(s => ({ ...s })));
    const a = await L.auth(req); let q = { visible: true };
    if (a) q = a.role === 'main' ? {} : { _id: { $in: a.events.map(x => new L.ObjectId(x)) } };
    const list = await col.find(q).sort({ seq: 1 }).toArray();
    return res.json(a ? list : list.map(({ groupLink, ...e }) => e)); // group link is only revealed after registering
  }
  if (!await L.need(req, res, true)) return;
  if (req.method === 'POST') { const d = clean(req.body || {}); if (!d.title) return res.status(400).json({ error: 'Title required' }); const r = await col.insertOne(d); return res.json({ ...d, _id: r.insertedId }); }
  if (req.method === 'PUT') { await col.updateOne({ _id: new L.ObjectId(id) }, { $set: clean(req.body || {}) }); return res.json({ ok: 1 }); }
  if (req.method === 'DELETE') { await col.deleteOne({ _id: new L.ObjectId(id) }); return res.json({ ok: 1 }); }
  res.status(405).end();
});
