# EntrevistaLab — Simulador de entrevistas laborales para cualquier área

Practica entrevistas reales de tu profesión, recibe retroalimentación inmediata
por respuesta y revisa un informe con tu desempeño. Sin registro, sin bases de
datos: tus datos viven solo en tu navegador.

## Sitio en vivo

- Frontend (GitHub Pages): <https://neffex010.github.io/SimuladorEntrevistas/>
- Frontend + backend (Netlify): <https://simuladorentre.netlify.app>

## Características

- **15 perfiles de práctica en 9 sectores**: tecnología, negocios y administración, salud, educación, derecho, diseño, ingeniería, recursos humanos y un perfil general para cualquier otra área.
- **Dos modos de práctica**: rápida (6 preguntas) o completa (12 preguntas).
- **3 etapas por sesión**: presentación/trayectoria, habilidades del área y habilidades blandas.
- **Entrevista generada por IA**: OpenAI arma el guion según área, nivel (junior/medio/senior), modo y una descripción de puesto opcional. Si falla, se usa el banco local de 82 preguntas como respaldo.
- **Evaluación con rúbrica**: relevancia, estructura, evidencia, comunicación y autoconocimiento (1–5), además de fortalezas, mejoras, consejo y puntuación por respuesta.
- **Repreguntas**: si una respuesta es vaga o incompleta, la IA puede pedir una aclaración concreta (hasta 2 por sesión, una por pregunta).
- **Informe holístico**: resumen de la sesión, recomendación (contratar / con reservas / no contratar), puntuación sobre 100 y puntos transversales.
- **Tiempo por pregunta configurable** (30 s a 120 s) con cronómetro en pantalla, dentro de "Ajustes de la sesión".
- **Respuestas por escritura o dictado por voz** (Web Speech API).
- **Atajos de teclado**: `Ctrl/Cmd + Enter` envía la respuesta; `Enter` crea una línea nueva.
- **Diseño responsive** para escritorio, tablet y celular.
- **Tema claro/oscuro** persistente.

## Tecnologías

- HTML, CSS y JavaScript vanilla (ES modules) — sin frameworks.
- Backend serverless en Netlify Functions.
- OpenAI API (`gpt-4o-mini` por defecto, configurable con `OPENAI_MODEL`) con salidas estructuradas (`json_schema`).

## Estructura del proyecto

```
├── index.html                 # Landing con datos de la sesión
├── simulador.html             # Configuración, entrevista, feedback y resultado
├── css/
│   └── styles.css             # Sistema brutalista (tokens en :root)
├── js/
│   ├── index.js               # Arranque del simulador
│   ├── landing.js             # Landing: roles, validación y guardado en localStorage
│   ├── config.js              # Roles, banco de preguntas, niveles, modos y URLs
│   ├── dataManager.js         # Lectura/escritura de datos locales
│   ├── interviewSimulator.js  # Orquestador: plan, preguntas, feedback e informe
│   ├── timer.js               # Cronómetro por pregunta
│   ├── speechController.js    # Reconocimiento de voz (dictado)
│   ├── previewModal.js        # Informe en modal (seguro ante XSS)
│   └── theme.js               # Tema claro/oscuro
├── netlify/
│   └── functions/
│       ├── interview.js       # Backend: plan, evaluación y informe con OpenAI
│       ├── feedback.js        # Alias de compatibilidad de /api/feedback
│       └── _lib/
│           ├── ai.js          # Llamada a OpenAI con salida estructurada
│           └── http.js        # CORS, rate limit y parseo del cuerpo
├── image/
│   └── favicon.png
├── netlify.toml               # Configuración de despliegue en Netlify
└── .gitignore
```

## Cómo usarlo

1. Ingresa tu nombre, apellidos y el área a la que aplicas.
2. Elige el perfil y el modo de práctica (rápida o completa). Si lo necesitas, abre
   "Ajustes de la sesión" para cambiar tiempo, nivel, dictado o pegar la descripción del puesto.
3. Pulsa "Comenzar la práctica": la IA prepara el guion de preguntas.
4. Responde cada pregunta por teclado o dictando. Cuando termine el tiempo, la
   respuesta se envía sola.
5. Revisa el feedback de cada respuesta y pulsa "Continuar".
6. Al terminar verás tu promedio por etapa, la recomendación de la sesión y
   el informe completo en pantalla.

> El reconocimiento de voz requiere un navegador compatible (Chrome/Edge) y
> funciona sobre HTTPS o `localhost` (no desde `file://`).

## Desarrollo local

El frontend es 100% estático. Sirve la carpeta con cualquier servidor local
(los ES modules no funcionan abriendo el archivo directamente):

```bash
# Cualquier servidor estático
python -m http.server 8080
```

Para las pruebas del backend local con Netlify:

```bash
npm install -g netlify-cli
netlify dev
```

Sin `netlify dev`, el frontend intenta `/api/interview` en el mismo origen; si
no existe, usa el backend desplegado en `APP_SETTINGS.apiPrimary`.

## Despliegue del backend en Netlify

1. Crea un sitio en Netlify conectado a este repositorio (`netlify.toml`
   configura `publish = "."` y el directorio de funciones).
2. Agrega la variable de entorno `OPENAI_API_KEY` con tu clave de OpenAI en
   *Site settings → Environment variables*.
3. Ajusta `ALLOWED_ORIGINS` con los dominios desde los que se usará la app.
   Si no se define, se permiten el sitio de Netlify y `localhost:8080`.
4. Si el nombre del sitio difiere de `simuladorentre`, actualiza
   `APP_SETTINGS.apiPrimary` en `js/config.js`.

### Variables de entorno

Todas son opcionales salvo `OPENAI_API_KEY`. Puedes partir de
`.env.example` para desarrollo local con `netlify dev`.

| Variable | Uso | Valor por defecto |
| --- | --- | --- |
| `OPENAI_API_KEY` | Clave para generar preguntas, evaluar respuestas y redactar el informe. | — (obligatoria) |
| `OPENAI_MODEL` | Modelo de OpenAI. Cámbialo si el actual se deprecia. | `gpt-4o-mini` |
| `ALLOWED_ORIGINS` | Orígenes permitidos por CORS, separados por coma. | `https://simuladorentre.netlify.app`, `https://neffex010.github.io`, `http://localhost:8080`, `http://127.0.0.1:8080` |
| `RATE_LIMIT_MAX` | Solicitudes permitidas por IP en cada ventana. Una sesión completa usa ~14. | `40` |
| `RATE_LIMIT_WINDOW_SECONDS` | Duración de la ventana del límite, en segundos. | `60` |
| `UPSTASH_REDIS_REST_URL` | URL de Upstash para compartir el límite entre instancias. | — (respaldo en memoria) |
| `UPSTASH_REDIS_REST_TOKEN` | Token de Upstash. | — |

> Sin Upstash, el límite se guarda en memoria y solo protege dentro de una
> instancia cálida. Con Upstash se comparte entre todas las instancias.

El endpoint ya no usa CORS abierto: solo responde a los orígenes de
`ALLOWED_ORIGINS`. Si publicas el frontend en GitHub Pages, agrega ese dominio
a la variable.

## API

`POST /api/interview` con `action` en el cuerpo:

| `action` | Para qué | Respuesta |
| --- | --- | --- |
| `plan` | Genera el guion de la sesión. | `{ questions: [{ phase, text }] }` |
| `evaluate` (por defecto) | Evalúa una respuesta. | `{ fortalezas, mejoras, tip, repregunta, score, dimensiones, recomendacion }` |
| `report` | Redacta el informe final de la sesión. | `{ resumen, recomendacion, puntuacion, fortalezas, mejoras }` |

Ejemplo de `evaluate`:

```json
{
  "action": "evaluate",
  "role": { "label": "Desarrollo Frontend", "desc": "Interfaces, web y UX", "examples": ["..."] },
  "level": "medio",
  "jobDescription": "Opcional",
  "phase": "tecnicas",
  "question": "¿Cómo harías una página accesible y responsive?",
  "answer": "Tu respuesta"
}
```

`phase` acepta `intro`, `tecnicas` o `blandas`. `level` acepta `junior`,
`medio` o `senior`. `role.examples` se usa solo como referencia de tono.
`alreadyFollowedUp: true` o `followupCount >= 2` desactivan la repregunta, que
además solo se devuelve si la nota es 3 o menos y termina en `?`.

`POST /api/feedback` sigue disponible como alias de `evaluate` sin `action`.

Límites: `answer` 2000 caracteres, `question` 300, `jobDescription` 1200,
`examples` máximo 5, cuerpo de la petición 24 KB y 16 respuestas en `report`.
OpenAI se llama con timeout de 8 segundos y las salidas se validan antes de
responder.

Códigos de error:

| HTTP | `code` | Significado |
| --- | --- | --- |
| `400` | `missing_answer` | La respuesta está vacía. |
| `400` | `answer_too_long` | Supera los 2000 caracteres. |
| `400` | `invalid_body` | El cuerpo no es JSON válido. |
| `400` | `missing_items` | El informe se pidió sin respuestas. |
| `400` | `invalid_action` | Acción distinta de `plan`, `evaluate` o `report`. |
| `403` | — | Origen no incluido en `ALLOWED_ORIGINS`. |
| `405` | — | Método distinto de `POST`. |
| `413` | `body_too_large` | El cuerpo supera 24 KB. |
| `429` | `rate_limited` | Se superó el límite por IP; incluye `Retry-After`. |
| `500` | `missing_api_key` | Falta `OPENAI_API_KEY`. |
| `502` | `upstream_error` | OpenAI respondió con error o no está disponible. |
| `502` | `invalid_response` | OpenAI devolvió algo que no es JSON utilizable. |
| `502` | `invalid_plan` | El guion generado no cumple cantidad o distribución. |
| `502` | `empty_feedback` | La evaluación llegó sin fortalezas ni mejoras. |
| `502` | `empty_report` | El informe llegó vacío. |
| `504` | `timeout` | OpenAI superó los 8 segundos. |
| `500` | `internal_error` | Fallo inesperado del handler. |

## Notas

- No hay registro central: los datos se guardan en `localStorage` del
  navegador. Para generar el guion, evaluar cada respuesta y redactar el
  informe se envían a OpenAI solo el área, nivel, descripción del puesto
  (opcional), las preguntas y las respuestas.
- El banco local de 82 preguntas en `js/config.js` queda como respaldo si la
  generación falla; no se pierde la sesión.
- La IA usa la cuenta de OpenAI del autor del proyecto. Si se agota el saldo
  de la API, no se renueva la API key o el servicio falla, la landing y la
  configuración muestran el aviso de demo académico: las preguntas salen del
  banco local y la evaluación en línea puede no estar disponible temporalmente.
- Las preguntas generadas tienen prohibido indagar en edad, estado civil,
  hijos, salud, religión, orientación sexual, nacionalidad o afiliación.
- Diseño brutalista propio: 6 tokens de color, escala tipográfica compacta,
  una sola sombra dura, sin gradientes ni animaciones de entrada.