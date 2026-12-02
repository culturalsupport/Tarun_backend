const L = require('./_lib');
module.exports = L.h(async (req, res) => {
  let db = false; try { await (await L.db()).command({ ping: 1 }); db = true; } catch {}
  res.json({ ok: true, db });
});
