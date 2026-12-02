const { MongoClient, ObjectId } = require('mongodb'), c = require('crypto');
let p;
exports.ObjectId = ObjectId;
exports.db = async () => (await (p ||= new MongoClient(process.env.MONGODB_URI).connect())).db(process.env.MONGODB_DB || 'tarunotsav');
exports.str = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const h = s => c.createHmac('sha256', process.env.ADMIN_SECRET).update(s).digest('base64url');
exports.sign = o => { const b = Buffer.from(JSON.stringify({ ...o, e: Date.now() + 432e5 })).toString('base64url'); return b + '.' + h(b); };
const parse = req => { try {
  const [t, s] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  const a = Buffer.from(h(t)), b = Buffer.from(s || '');
  if (a.length !== b.length || !c.timingSafeEqual(a, b)) return;
  const o = JSON.parse(Buffer.from(t, 'base64url')); return o.e > Date.now() ? o : undefined;
} catch {} };
// Returns {role:'main'|'staff', name, events:[ids]|null} or null. Staff are re-read from DB each call, so changes apply instantly.
exports.auth = async req => {
  const o = parse(req); if (!o) return null;
  if (o.r === 'main') return { role: 'main', name: 'Main Admin', events: null };
  const s = await (await exports.db()).collection('staff').findOne({ username: o.u });
  return s ? { role: 'staff', name: s.name || s.username, events: (s.events || []).map(String) } : null;
};
exports.need = async (req, res, mainOnly) => {
  const a = await exports.auth(req);
  if (!a || (mainOnly && a.role !== 'main')) { res.status(a ? 403 : 401).json({ error: a ? 'Not allowed' : 'Unauthorized' }); return null; }
  return a;
};
exports.can = (a, eid) => a.role === 'main' || a.events.includes(String(eid));
exports.hash = pw => { const s = c.randomBytes(16).toString('hex'); return s + ':' + c.scryptSync(pw, s, 32).toString('hex'); };
exports.verify = (pw, st) => { try { const [s, k] = st.split(':'); return c.timingSafeEqual(c.scryptSync(pw, s, 32), Buffer.from(k, 'hex')); } catch { return false; } };
exports.h = fn => async (req, res) => {
  const list = (process.env.ALLOWED_ORIGINS || '*').split(',').map(x => x.trim()), o = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', list[0] === '*' ? '*' : (list.includes(o) ? o : list[0]));
  res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try { await fn(req, res); } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
};
