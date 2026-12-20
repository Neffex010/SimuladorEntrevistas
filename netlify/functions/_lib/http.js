// ---------- netlify/functions/_lib/http.js ----------
// Utilidades compartidas: CORS, límite de peticiones y lectura del cuerpo.

const DEFAULT_ALLOWED_ORIGINS = [
  'https://simuladorentre.netlify.app',
  'https://neffex010.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];

const DEFAULT_RATE_LIMIT_MAX = 40;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60;
const MAX_BODY_BYTES = 24000;

// Respaldo en memoria cuando no hay Upstash configurado.
// Solo protege dentro de una instancia cálida; Upstash lo hace entre instancias.
const memoryHits = new Map();

function getHeader(event, name) {
  const headers = event.headers || {};
  const key = Object.keys(headers).find((header) => header.toLowerCase() === name);
  return key ? headers[key] : undefined;
}

function allowedOrigins() {
  const configured = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return configured.length ? configured : DEFAULT_ALLOWED_ORIGINS;
}

function isAllowedOrigin(origin) {
  // Las llamadas sin Origin (curl, server-to-server) pasan; el rate limit las cubre.
  if (!origin) return true;
  return allowedOrigins().includes(origin);
}

function corsHeaders(origin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin'
  };

  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }

  return headers;
}

function json(statusCode, body, origin, extraHeaders = {}) {
  return {
    statusCode,
    headers: { ...corsHeaders(origin), ...extraHeaders },
    body: JSON.stringify(body)
  };
}

function rateLimitConfig() {
  const max = Number(process.env.RATE_LIMIT_MAX);
  const windowSeconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS);
  return {
    max: Number.isFinite(max) && max > 0 ? max : DEFAULT_RATE_LIMIT_MAX,
    windowSeconds:
      Number.isFinite(windowSeconds) && windowSeconds > 0
        ? windowSeconds
        : DEFAULT_RATE_LIMIT_WINDOW_SECONDS
  };
}

function clientIp(event) {
  const direct =
    getHeader(event, 'x-nf-client-connection-ip') ||
    getHeader(event, 'client-ip') ||
    getHeader(event, 'x-real-ip');
  if (direct) return direct;

  const forwarded = getHeader(event, 'x-forwarded-for');
  return forwarded ? forwarded.split(',')[0].trim() : 'unknown';
}

async function checkRateLimit(ip, config) {
  const bucket = Math.floor(Date.now() / (config.windowSeconds * 1000));
  const key = `interview:${ip}:${bucket}`;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const response = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, config.windowSeconds]
        ]),
        signal: AbortSignal.timeout(2000)
      });

      if (response.ok) {
        const data = await response.json();
        const count = Number(data?.[0]?.result) || 0;
        return { allowed: count <= config.max, count };
      }
    } catch (err) {
      console.error('Rate limit con Upstash no disponible:', err.message);
    }
  }

  const now = Date.now();
  const entry = memoryHits.get(key);
  const resetAt = (bucket + 1) * config.windowSeconds * 1000;

  if (!entry || entry.resetAt <= now) {
    memoryHits.set(key, { count: 1, resetAt });
    if (memoryHits.size > 1000) {
      for (const [storedKey, stored] of memoryHits) {
        if (stored.resetAt <= now) memoryHits.delete(storedKey);
      }
    }
    return { allowed: 1 <= config.max, count: 1 };
  }

  entry.count += 1;
  return { allowed: entry.count <= config.max, count: entry.count };
}

// Devuelve el cuerpo JSON o lanza un error con status/code listos para responder.
function parseBody(event) {
  const raw = event.body;
  if (!raw) return {};

  const text = typeof raw === 'string' ? raw : '';
  if (typeof raw === 'string' && Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    const error = new Error('Cuerpo de la petición demasiado grande.');
    error.status = 413;
    error.code = 'body_too_large';
    throw error;
  }

  if (typeof raw !== 'string') return raw;

  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    const error = new Error('El cuerpo de la petición no es JSON válido.');
    error.status = 400;
    error.code = 'invalid_body';
    throw error;
  }
}

module.exports = {
  DEFAULT_RATE_LIMIT_MAX,
  getHeader,
  allowedOrigins,
  isAllowedOrigin,
  corsHeaders,
  json,
  rateLimitConfig,
  clientIp,
  checkRateLimit,
  parseBody
};
