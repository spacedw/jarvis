# JARVIS — Deployment & Operación

**URL pública:** https://jarvis.uiai.dev  
**Fecha deploy:** 2026-06-02  
**Versión:** MARK 5 (reconstrucción desde ingeniería inversa)

---

## Arquitectura desplegada

```
Internet → Cloudflare Tunnel → localhost:3006 (nginx) → /api/* → localhost:3007 (Node.js)
```

| Componente | Contenedor | Puerto | Descripción |
|---|---|---|---|
| Frontend (nginx) | `jarvis-frontend` | 3006 | Sirve el build de Vite |
| Backend (Express) | `jarvis-backend` | 3007 | API + proxy Gemini |

---

## Comandos de operación

```bash
# Ver estado
cd /data/apps/jarvis && docker compose ps

# Ver logs
docker logs jarvis-backend -f
docker logs jarvis-frontend -f

# Reiniciar
docker compose restart

# Rebuild completo (tras cambios en código)
cd frontend && npx vite build
cd ..
docker compose up -d --build

# Parar todo
docker compose down
```

---

## Rebuild workflow (para actualizaciones)

```bash
cd /data/apps/jarvis

# 1. Modificar código en frontend/src/ o backend/
# 2. Si cambió el frontend:
cd frontend && npx vite build && cd ..
# 3. Reiniciar contenedores
docker compose up -d --build
```

---

## Variables de entorno

| Variable | Descripción | Requerida |
|---|---|---|
| `GOOGLE_TTS_KEY` | Google Cloud TTS API key para voces premium | No (fallback a Web Speech API) |

Para configurar TTS premium:
```bash
echo "GOOGLE_TTS_KEY=tu_key_aqui" > /data/apps/jarvis/.env
docker compose up -d --build
```

---

## Estructura del proyecto

```
/data/apps/jarvis/
├── frontend/
│   ├── src/
│   │   ├── app.js          — Lógica principal de la app JARVIS
│   │   ├── landing.js      — Entrada de la landing (orb + starfield)
│   │   ├── core/
│   │   │   ├── orb.js      — Núcleo 3D Three.js (partículas Perlin noise)
│   │   │   └── starfield.js — Campo de estrellas Three.js
│   │   ├── modules/
│   │   │   ├── chat.js     — Cliente API chat/intent/research/image
│   │   │   ├── tts.js      — Text-to-speech (Google TTS + Web Speech fallback)
│   │   │   ├── voice.js    — Speech Recognition (micrófono)
│   │   │   └── evidence.js — Tablero de evidencias
│   │   └── style/
│   │       ├── landing.css — Estilos landing
│   │       └── app.css     — Estilos app
│   ├── jarvis/index.html   — App principal
│   ├── index.html          — Landing page
│   └── dist/               — Build de producción (generado)
├── backend/
│   ├── server.js           — Express app principal
│   ├── Dockerfile
│   └── routes/
│       ├── chat.js         — POST /api/chat (streaming SSE, Gemini)
│       ├── byok.js         — POST /api/byok/validate
│       ├── intent.js       — POST /api/jarvis/intent
│       ├── research.js     — POST /api/jarvis/research (Gemini + Google Search)
│       ├── evidence.js     — POST /api/jarvis/evidence-from-text
│       ├── image.js        — POST /api/jarvis/generate-image
│       ├── vision.js       — POST /api/jarvis/see-screen|see-user|identify-object
│       └── tts.js          — POST /api/tts/google|cartesia|fish
├── docker-compose.yml
└── nginx.conf
```

---

## Proveedores de IA soportados

| Provider | Chat | Research | Imágenes | Visión | Cómo obtener key |
|---|---|---|---|---|---|
| `gemini` | ✅ | ✅ (Google Search grounding) | ✅ (gemini-image-gen) | ✅ | aistudio.google.com/apikey |
| `kimi` | ✅ | ✅ (sin grounding nativo) | ❌ | ✅ (vision-preview) | platform.moonshot.cn |
| `openai` | ✅ | ✅ (sin grounding nativo) | ✅ (DALL-E 3) | ✅ | platform.openai.com/api-keys |

El provider se almacena en `localStorage` como `jarvis_config: {provider, key}`.
Para cambiar de provider: click en el badge ⚡ abajo-derecha → reabrir modal.

## APIs implementadas

| Endpoint | Modelo Gemini | Descripción |
|---|---|---|
| `POST /api/byok/validate` | gemini-2.0-flash | Valida API key |
| `POST /api/chat` | gemini-2.0-flash | Chat con streaming SSE |
| `POST /api/jarvis/intent` | gemini-2.0-flash | Clasifica intención del mensaje |
| `POST /api/jarvis/research` | gemini-2.0-flash + Google Search | Investiga con grounding |
| `POST /api/jarvis/evidence-from-text` | gemini-2.0-flash | Extrae tarjetas de evidencia |
| `POST /api/jarvis/generate-image` | gemini-2.0-flash-exp-image-generation | Genera imágenes |
| `POST /api/jarvis/see-screen` | gemini-2.0-flash (vision) | Analiza screenshots |
| `POST /api/jarvis/see-user` | gemini-2.0-flash (vision) | Analiza imagen de cámara |
| `POST /api/tts/google` | Google Cloud TTS | Síntesis de voz premium |

---

## Test suite ejecutado (2026-06-02)

- ✓ 0 errores JS en frontend
- ✓ Todos los 12 elementos UI presentes
- ✓ Tutorial accordion funcional
- ✓ BYOK modal renderiza correctamente
- ✓ Skill bar (5 chips) renderizado
- ✓ Backend responde en todos los endpoints
- ✓ BYOK validation rechaza keys inválidas
- ✓ TTS fallback a Web Speech cuando no hay Google TTS key
- ✓ `https://jarvis.uiai.dev` → HTTP 200
- ✓ `https://jarvis.uiai.dev/api/usage/stats` → `{"ok":true,"plan":"pro"}`
