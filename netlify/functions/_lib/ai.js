// ---------- netlify/functions/_lib/ai.js ----------
// Llamada única a OpenAI con salida estructurada y errores tipados.

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const OPENAI_TIMEOUT_MS = 8000;
const DEFAULT_MODEL = 'gpt-4o-mini';

class AiError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.name = 'AiError';
    this.code = code;
    this.status = status;
  }
}

function modelName() {
  return String(process.env.OPENAI_MODEL || '').trim() || DEFAULT_MODEL;
}

// Devuelve el objeto JSON ya validado contra el esquema estricto.
async function requestJson({ system, user, schema, schemaName, maxTokens = 700, temperature = 0.3 }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AiError('missing_api_key', 'El servicio de análisis no está configurado.', 500);
  }

  let response;
  try {
    response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName(),
        temperature,
        max_tokens: maxTokens,
        response_format: {
          type: 'json_schema',
          json_schema: { name: schemaName, strict: true, schema }
        },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      }),
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS)
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AiError('timeout', 'El análisis tardó demasiado. Inténtalo de nuevo.', 504);
    }
    console.error('No se pudo contactar con OpenAI:', err?.message);
    throw new AiError('upstream_error', 'El servicio de análisis no está disponible.', 502);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('OpenAI respondió con error:', response.status, detail.slice(0, 500));
    throw new AiError('upstream_error', 'El servicio de análisis no respondió correctamente.', 502);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AiError('invalid_response', 'La respuesta del análisis no es válida.', 502);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new AiError('invalid_response', 'El análisis llegó vacío.', 502);
  }

  let parsed;
  try {
    parsed = JSON.parse(content.replace(/```json|```/g, '').trim());
  } catch {
    throw new AiError('invalid_response', 'No se pudo interpretar el análisis.', 502);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AiError('invalid_response', 'El análisis no tiene el formato esperado.', 502);
  }

  return parsed;
}

module.exports = { AiError, requestJson, modelName, OPENAI_TIMEOUT_MS };
