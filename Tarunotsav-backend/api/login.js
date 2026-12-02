const L = require('./_lib'), c = require('crypto');
const hs = v => c.createHash('sha256').update(String(v)).digest();
module.exports = L.h(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const u = L.str((req.body || {}).username, 40).toLowerCase(), pw = String((req.body || {}).password || ''); let ok = null;
  if (!u || u === 'admin') {
    const m = process.env.ADMIN_PASSWORD;
    if (m && c.timingSafeEqual(hs(pw), hs(m))) ok = { token: L.sign({ r: 'main' }), role: 'main', name: 'Main Admin' };
  } else {
    const s = await (await L.db()).collection('staff').findOne({ username: u });
    if (s && L.verify(pw, s.pw)) ok = { token: L.sign({ r: 'staff', u }), role: 'staff', name: s.name || u };
  }
  if (ok) return res.json(ok);
  await new Promise(r => setTimeout(r, 600)); res.status(401).json({ error: 'Wrong username or password' });
});
