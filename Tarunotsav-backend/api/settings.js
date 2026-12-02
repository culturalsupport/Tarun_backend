const L = require('./_lib');
const def = {
  lead: 'Step into the spotlight at Tarunotsav 2026. Four stages — pick your arena, bring your fire, and earn your place on the big night.',
  liveText: 'AUDITIONS NOW OPEN', venueName: 'N. G. ACHARYA & D. K. MARATHE COLLEGE',
  venueAddress: 'Shri Narayan Gajanan Acharya Marg, Shree Saraswati Society, Subhash Nagar, Chembur, Mumbai 400071', regOpen: true
};
module.exports = L.h(async (req, res) => {
  const col = (await L.db()).collection('settings');
  if (req.method === 'GET') { const d = await col.findOne({ _id: 'site' }) || {}; delete d._id; return res.json({ ...def, ...d }); }
  if (req.method === 'PUT') {
    if (!await L.need(req, res, true)) return; const b = req.body || {};
    const d = { lead: L.str(b.lead, 400), liveText: L.str(b.liveText, 40), venueName: L.str(b.venueName, 100), venueAddress: L.str(b.venueAddress, 250), regOpen: !!b.regOpen };
    await col.updateOne({ _id: 'site' }, { $set: d }, { upsert: true }); return res.json({ ok: 1 });
  }
  res.status(405).end();
});
