// ---------- netlify/functions/feedback.js ----------
// Alias de compatibilidad: /api/feedback mantiene la evaluación por defecto.
// La lógica vive en ./interview.js (acciones: plan, evaluate, report).

const { handler } = require('./interview');

exports.handler = handler;
