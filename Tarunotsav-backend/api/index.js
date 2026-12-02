const L = require('./_lib');
module.exports = L.h(async (req, res) => res.json({
  name: 'Tarunotsav 2026 API', ok: true,
  endpoints: ['/api/health', '/api/events', '/api/settings', '/api/registrations', '/api/checkin', '/api/staff', '/api/login']
}));
