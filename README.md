# InstaPulse

Aplicación web que analiza la salud de **una** cuenta de Instagram Business/Creator que tú administras, usando la **Instagram Graph API de Meta**, y diagnostica si la cuenta está "quemada" (caída de alcance / posible shadowban).

> **Estado actual:** Pasos 1 y 2 del plan implementados (estructura + endpoint de salud). El resto se construye por fases.

---

## 🧱 Arquitectura

```
cuenta quemada/
├── server/        Backend Node.js + Express (proxy a la Graph API)
│   ├── src/
│   │   ├── index.js        Servidor + rutas
│   │   └── lib/graph.js    Cliente de la Graph API + manejo de errores
│   ├── .env.example        Plantilla de variables (cópiala a .env)
│   └── package.json
├── client/        Frontend React + Vite + Tailwind (en construcción)
├── .gitignore
└── README.md
```

- El **token JAMÁS** se expone al frontend ni se guarda en el servidor: viaja en cada pedido por headers (`X-IG-Access-Token`, `X-IG-User-Id`) y el navegador lo persiste solo en su propio `localStorage`.
- **Multi-cuenta:** no hay un `.env` con un token fijo. Cada persona que usa la app pega su propio Access Token en la pantalla de login y analiza SU cuenta; los datos de cada cuenta se guardan aislados en `server/.cache/accounts/{igUserId}/`.
- El `.env` está en `.gitignore`: nunca se sube a git. Solo guarda las claves compartidas de los servicios de IA (OpenAI, Deepgram), no tokens de Instagram.

---

## ✅ Requisitos previos

1. **Node.js 18 o superior** (se usa `fetch` nativo y `--watch`).
2. Cada usuario necesita una **cuenta de Instagram Business o Creator** vinculada a una **Página de Facebook**, y una **app creada en Meta for Developers** con un **access token de larga duración** (long-lived) con estos permisos (scopes):
   - `instagram_basic`
   - `instagram_manage_insights`
   - `instagram_manage_comments` (para el análisis de sentimiento de comentarios)
   - `pages_show_list`
   - `pages_read_engagement`

   La app ya incluye un tutorial paso a paso para conseguir este token dentro de la pantalla de login (sección "¿Cómo consigo mi Access Token?").

---

## 🔐 Configuración (.env)

El `.env` del servidor **ya no lleva credenciales de Instagram** (eso lo pega cada usuario en el login). Solo configura las claves compartidas:

1. Copia la plantilla:
   ```bash
   cd server
   cp .env.example .env
   ```
2. Abre `server/.env` y rellena (todas opcionales, la app degrada con gracia si faltan):
   - `GRAPH_API_VERSION` → por defecto `v21.0`. Verifica la versión vigente en el [changelog](https://developers.facebook.com/docs/graph-api/changelog).
   - `PORT` → por defecto `3001`.
   - `OPENAI_API_KEY` → para categorización, ideas, resúmenes y el chat de estrategia.
   - `DEEPGRAM_API_KEY` → para transcribir el audio de los Reels.

---

## 🆔 Cómo funciona el login multi-cuenta

1. Al abrir la app sin sesión guardada, aparece la pantalla de login: se pega el Access Token.
2. El backend llama a `GET /api/find-ig-user-id` (con el token en el header `X-IG-Access-Token`) para listar las páginas de Facebook vinculadas y su cuenta de Instagram Business asociada.
3. Si hay una sola, se auto-selecciona; si hay varias, el usuario elige.
4. Se confirma con `GET /api/health` (username, seguidores) y, al aceptar, el navegador guarda `{accessToken, igUserId, username}` en `localStorage`. De ahí en más, cada pedido al backend manda esos dos headers.

Para depurar a mano:
```bash
curl "http://localhost:3001/api/find-ig-user-id" -H "X-IG-Access-Token: TU_TOKEN"
curl "http://localhost:3001/api/health" -H "X-IG-Access-Token: TU_TOKEN" -H "X-IG-User-Id: TU_IG_USER_ID"
```

---

## ▶️ Cómo correr el backend (paso 2: prueba de salud)

```bash
cd server
npm install
npm run dev      # o: npm start
```

Deberías ver algo como:

```
 InstaPulse - backend en marcha
 Escuchando en: http://localhost:3001
 Prueba salud:  http://localhost:3001/api/health
```

### Probar el endpoint de salud

```bash
curl "http://localhost:3001/api/health" -H "X-IG-Access-Token: TU_TOKEN" -H "X-IG-User-Id: TU_IG_USER_ID"
```

**Respuesta esperada (éxito):**
```json
{
  "ok": true,
  "apiVersion": "v21.0",
  "account": {
    "igUserId": "1784140000...",
    "username": "tu_usuario",
    "followersCount": 1234,
    "mediaCount": 87
  },
  "raw": { "...": "respuesta cruda de la API" }
}
```

La **respuesta cruda** de la Graph API también se imprime en la consola del backend, para validar antes de seguir.

**Si algo falla**, la respuesta tendrá `"ok": false` con un error claro, por ejemplo:
```json
{
  "ok": false,
  "error": {
    "type": "token_invalido",
    "message": "El access token expiró o es inválido.",
    "hint": "Genera un nuevo token de larga duración..."
  }
}
```

Tipos de error que distingue el backend: `token_invalido`, `permisos_faltantes`, `metrica_no_soportada`, `rate_limit`, `id_incorrecto`, `config_faltante`, `red`.

### Otros endpoints del backend
- `GET /api/account` — perfil + insights de cuenta (alcance, vistas, etc.).
- `GET /api/media?limit=50` — últimos posts con sus insights.
- `GET /api/report?limit=50` — **todo junto + el análisis** (índice de quemado, colores, problemas, plan). Es lo que consume el frontend.
- `GET /api/find-ig-user-id` — encuentra tu `ig-user-id` automáticamente.
- `POST /api/transcribe` — transcribe el audio de tus Reels con Deepgram (cachea en disco; la primera vez tarda 1-3 min).
- Cualquiera acepta `?refresh=1` para saltarse la caché (5 min).

### Transcripción de Reels (Deepgram)
Para analizar **lo que dices** en los videos (no solo el caption), la app usa [Deepgram](https://deepgram.com):
- Consigue una API key gratis (con $200 de crédito) en <https://console.deepgram.com/signup> y ponla en `server/.env` como `DEEPGRAM_API_KEY`.
- En el dashboard, pulsa **«🎙️ Transcribir videos»**. Cada Reel se transcribe una sola vez y se cachea en `server/.cache/transcripts/`.
- Manda la URL del video directo a Deepgram (no descarga ni requiere `ffmpeg`). Idioma español, modelo `nova-2`.
- Si dejas la key vacía, todo funciona igual pero los temas se basan solo en los captions.

---

## 🖥️ Cómo correr el frontend

Con el **backend ya corriendo** en el puerto 3001, en otra terminal:

```bash
cd client
npm install
npm run dev
```

Abre <http://localhost:5173>. Vite hace proxy de `/api` al backend (sin problemas de CORS).

El dashboard incluye:
- **Termómetro** grande (0-100) con zonas verde/amarillo/rojo y diagnóstico.
- **Stats** rápidas (alcance medio, reach rate, formato más fuerte).
- **Gráfica** de evolución del alcance (recharts).
- **Desglose** del diagnóstico regla por regla.
- **Problemas detectados** ordenados por gravedad.
- **Plan de rehabilitación** derivado de tus datos reales.
- **Grilla de posts** codificada por color (hover/tap explica el porqué).
- Botones **Actualizar datos** (refresco forzado) y **Exportar PDF** (imprimir).
- **Modo demo**: toggle que carga datos de ejemplo sin token (útil para probar la UI o si la API falla).

Para producción: `npm run build` genera `client/dist/`.

---

## 🛠️ Arreglar Node en macOS 13.0

Tu Node actual no corre. Elige **una** opción:

**Opción 1 — Instalar nvm (recomendada, sin permisos de admin):**
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
# cierra y reabre la terminal, luego:
nvm install 20
nvm use 20
node --version
```

**Opción 2 — Descargar un Node compatible con macOS 13.0:**
Baja el instalador `.pkg` de Node 20 LTS desde <https://nodejs.org/en/download> (los builds oficiales son compatibles con macOS 11+).

**Opción 3 — Actualizar macOS** a 13.5 o superior (Ajustes → General → Actualización de software).

Verifica con `node --version` que muestre `v18.x` o `v20.x` antes de continuar.

---

## 📋 Plan de trabajo

- [x] **Paso 1** — Estructura, `.env.example`, `.gitignore`, README.
- [x] **Paso 2** — Endpoint `GET /api/health`.
- [x] **Paso 3** — `/api/account`, `/api/media`, caché y `/api/find-ig-user-id`.
- [x] **Paso 4** — Módulo de análisis (`/api/report`: índice de quemado + colores).
- [x] **Paso 5** — Frontend (termómetro, grilla, problemas, plan, modo demo, PDF).
- [ ] **Paso 6** — Pulido visual y revisión final.
