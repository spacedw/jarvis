# JARVIS — Plan de Migración a Arquitectura AI-Native

**Versión:** 1.0  
**Fecha:** 2026-06-03  
**Arquitectura destino:** Full AI-Native (Opción C)

---

## 📋 Resumen Ejecutivo

Migrar JARVIS desde un stack vanilla JS + Express hacia una arquitectura moderna orientada a agentes de IA, con:

- **Frontend:** Next.js 15 + Vercel AI SDK + TypeScript
- **Backend:** FastAPI + LangGraph + LiteLLM
- **Memoria:** PostgreSQL + Redis + Pinecone (vectorial)
- **Auth:** Clerk
- **Infra:** Docker Compose completo

**Tiempo estimado total:** 3 semanas (8 fases)

---

## 🔍 Estado Actual (Problemas Identificados)

### Bugs Críticos
1. **TTS roto** — `backend/routes/tts.js:26` tiene `***` hardcodeado en vez de interpolar la API key
2. **Generación de imágenes rota** — Endpoint `/api/jarvis/generate-image` no funciona (falta implementación o mapeo)
3. **Research sin grounding real** — OpenAI/Kimi hacen "research" vía chat simple sin búsqueda web
4. **Sin persistencia** — Historial en memoria, se pierde al recargar
5. **Sin manejo de errores de red** — Sin retry ni cola ante fallos de provider

### Deuda Técnica
- Vanilla JS monolítico (`app.js` 479 líneas)
- Sin TypeScript
- Sin tests
- Sin CI/CD
- Dockerfile sin multi-stage
- Sin health checks ni métricas

---

## 🏗️ Arquitectura Destino

```
┌─────────────────────────────────────────────────────────────┐
│                     Next.js 15 (App Router)                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Landing   │  │  JARVIS App │  │  Mission Control    │  │
│  │   (SSG)     │  │  (SSR/SPA)  │  │  (Dashboard Pro)    │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                                                              │
│  Vercel AI SDK — hooks streaming, gestión de mensajes       │
│  shadcn/ui — componentes consistentes                        │
│  Zustand — estado global                                     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              FastAPI (Python) — API Gateway                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Auth      │  │  Orquestador│  │   WebSocket/SSE     │  │
│  │  (Clerk)    │  │   de LLMs   │  │   (streaming)       │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                                                              │
│  LangChain / LangGraph — pipelines multi-agente              │
│  LiteLLM — proxy unificado (Gemini, OpenAI, Anthropic, etc)  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Infraestructura                                 │
│  PostgreSQL — usuarios, conversaciones, evidencias          │
│  Redis — cache, sesiones, rate limiting                     │
│  Pinecone/Weaviate — memoria vectorial (RAG)                │
│  MinIO/S3 — almacenamiento de imágenes                      │
│  Prometheus + Grafana — métricas                            │
└─────────────────────────────────────────────────────────────┘
```

---

## 📦 Stack Tecnológico

### Frontend
| Tecnología | Versión | Propósito |
|---|---|---|
| Next.js | 15.x | Framework React con App Router |
| TypeScript | 5.x | Tipado estático |
| Tailwind CSS | 3.x | Estilos utilitarios |
| shadcn/ui | latest | Componentes UI accesibles |
| Vercel AI SDK | 3.x | Hooks para streaming de IA |
| Zustand | 4.x | Estado global ligero |
| React Three Fiber | 8.x | Orb 3D cinematográfico |

### Backend
| Tecnología | Versión | Propósito |
|---|---|---|
| FastAPI | 0.115+ | API async Python |
| Python | 3.12 | Runtime |
| LangChain | 0.3+ | Orquestación LLMs |
| LangGraph | 0.2+ | Grafos de agentes |
| LiteLLM | 1.x | Proxy unificado de providers |
| SQLAlchemy | 2.x | ORM PostgreSQL |
| Alembic | 1.x | Migraciones DB |
| Pydantic | 2.x | Validación de datos |
| Uvicorn | 0.34+ | Servidor ASGI |

### Infraestructura
| Servicio | Puerto | Propósito |
|---|---|---|
| PostgreSQL | 5432 | Datos persistentes |
| Redis | 6379 | Cache, sesiones, rate limit |
| Pinecone | — | Vector DB para RAG |
| MinIO | 9000 | Almacenamiento de imágenes |
| Prometheus | 9090 | Métricas |
| Grafana | 3000 | Dashboards |

---

## 🚀 Fases de Implementación

---

### Fase 1: Setup del Monorepo (Días 1-3)

**Objetivo:** Estructura base con Turborepo, Next.js y FastAPI funcionando.

#### 1.1 Estructura de carpetas
```
/data/apps/jarvis-v2/
├── apps/
│   ├── web/                    # Next.js 15 frontend
│   │   ├── app/
│   │   │   ├── (landing)/      # Landing page (SSG)
│   │   │   ├── jarvis/         # App principal
│   │   │   ├── mission-control/# Dashboard Pro
│   │   │   └── api/            # API routes (proxy a FastAPI)
│   │   ├── components/
│   │   ├── lib/
│   │   ├── stores/
│   │   └── package.json
│   └── api/                    # FastAPI backend
│       ├── app/
│       │   ├── main.py
│       │   ├── routers/
│       │   ├── agents/
│       │   ├── models/
│       │   └── services/
│       ├── alembic/
│       ├── tests/
│       └── requirements.txt
├── packages/
│   ├── shared/                 # Tipos y utilidades compartidas
│   └── ui/                     # Componentes shadcn/ui compartidos
├── docker/
│   ├── docker-compose.yml
│   ├── Dockerfile.web
│   └── Dockerfile.api
├── turbo.json
└── package.json
```

#### 1.2 Tareas
- [ ] Inicializar Turborepo
- [ ] Setup Next.js 15 con App Router, TypeScript, Tailwind
- [ ] Setup FastAPI con Uvicorn, Pydantic v2
- [ ] Configurar Docker Compose (PostgreSQL, Redis, MinIO)
- [ ] Setup shadcn/ui en el frontend
- [ ] Health check endpoint (`GET /health`)
- [ ] Conexión básica frontend → backend

#### 1.3 Criterios de aceptación
- [ ] `docker compose up` levanta todos los servicios
- [ ] `GET /health` responde `{"status":"ok"}`
- [ ] Frontend muestra "JARVIS v2" conectado al backend
- [ ] Hot reload funciona en dev (frontend y backend)

---

### Fase 2: Auth + PostgreSQL (Días 4-5)

**Objetivo:** Sistema de autenticación con Clerk y schema de base de datos.

#### 2.1 Schema PostgreSQL
```sql
-- users (gestionado por Clerk, solo metadatos locales)
CREATE TABLE users (
    id UUID PRIMARY KEY,
    clerk_id TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    plan TEXT DEFAULT 'free', -- free, pro
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- conversations
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title TEXT,
    model TEXT DEFAULT 'gemini-2.0-flash',
    provider TEXT DEFAULT 'gemini',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- messages
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL, -- user, assistant, system
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- evidence_cards (tablero de evidencias)
CREATE TABLE evidence_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- stat, fact, quote, alert
    title TEXT NOT NULL,
    value TEXT NOT NULL,
    source_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- user_settings (BYOK keys, preferencias)
CREATE TABLE user_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    provider_keys JSONB DEFAULT '{}', -- {gemini: "...", openai: "..."}
    default_provider TEXT DEFAULT 'gemini',
    voice_enabled BOOLEAN DEFAULT true,
    voice_provider TEXT DEFAULT 'webspeech',
    theme TEXT DEFAULT 'dark'
);
```

#### 2.2 Tareas
- [ ] Integrar Clerk en Next.js (middleware, hooks)
- [ ] Setup SQLAlchemy + Alembic
- [ ] Crear modelos Pydantic para todas las entidades
- [ ] Endpoints de gestión de conversaciones (CRUD)
- [ ] Sincronización Clerk ↔ PostgreSQL (webhook)
- [ ] Middleware de autenticación en FastAPI

#### 2.3 Criterios de aceptación
- [ ] Login/logout con Clerk funciona
- [ ] Usuario se crea en PostgreSQL al primer login
- [ ] Conversaciones persisten entre sesiones
- [ ] Solo el dueño puede ver sus conversaciones

---

### Fase 3: Chat Core + Streaming (Días 6-8)

**Objetivo:** Chat funcional con streaming SSE, múltiples providers, persistencia.

#### 3.1 Arquitectura del chat
```
Frontend (useChat de Vercel AI SDK)
    │
    ▼ POST /api/chat
Next.js API Route (proxy)
    │
    ▼ POST /v1/chat/completions
FastAPI + LiteLLM Proxy
    │
    ▼
Gemini / OpenAI / Kimi / Anthropic
```

#### 3.2 Tareas
- [ ] Instalar y configurar LiteLLM proxy
- [ ] Implementar endpoint `/v1/chat/completions` compatible OpenAI
- [ ] Integrar Vercel AI SDK `useChat` en frontend
- [ ] Streaming SSE desde FastAPI
- [ ] Guardar mensajes en PostgreSQL durante el stream
- [ ] Sistema de historial (últimos 20 mensajes por conversación)
- [ ] Selector de provider en UI (Gemini, OpenAI, Kimi, Anthropic)
- [ ] BYOK: validación de keys y almacenamiento cifrado

#### 3.3 Criterios de aceptación
- [ ] Chat streaming funciona con Gemini
- [ ] Chat streaming funciona con OpenAI
- [ ] Mensajes se guardan en PostgreSQL
- [ ] Historial se recupera al cargar conversación
- [ ] Cambio de provider en tiempo real
- [ ] Keys BYOK validadas antes de usar

---

### Fase 4: Agentes Especializados (Días 9-12)

**Objetivo:** Sistema multi-agente con LangGraph para skills especializadas.

#### 4.1 Grafo de agentes (LangGraph)
```python
# Estado compartido
class AgentState(TypedDict):
    messages: List[BaseMessage]
    intent: str  # chat, search, image, vision, music, web
    context: dict
    evidence: List[EvidenceCard]

# Nodos
graph = StateGraph(AgentState)
graph.add_node("classifier", classify_intent)
graph.add_node("chat", chat_agent)
graph.add_node("research", research_agent)  # Google Search + LLM
graph.add_node("image_gen", image_agent)    # DALL-E 3 / Stable Diffusion
graph.add_node("vision", vision_agent)      # Análisis de imágenes
graph.add_node("music", music_agent)        # YouTube Music integration
graph.add_node("web", web_agent)            # Navegación / scraping

# Routing condicional
def router(state: AgentState) -> str:
    return state["intent"]

graph.add_conditional_edges("classifier", router)
```

#### 4.2 Agentes

**Research Agent**
- Google Search API (Serper.dev o Tavily)
- Síntesis de resultados con LLM
- Extracción de evidencias estructuradas
- Fuentes citadas

**Image Agent**
- DALL-E 3 (OpenAI)
- Stable Diffusion XL (Replicate/Together)
- Almacenamiento en MinIO/S3
- Fallback a Gemini image generation

**Vision Agent**
- Análisis de screenshots / cámara
- GPT-4V / Gemini Pro Vision
- Detección de objetos
- OCR para texto en imágenes

**Music Agent**
- Integración YouTube Music API
- Búsqueda por query
- Reproducción vía embed

#### 4.3 Tareas
- [ ] Setup LangGraph con grafo base
- [ ] Implementar classifier de intenciones
- [ ] Implementar research agent con grounding real
- [ ] Implementar image agent con DALL-E 3
- [ ] Implementar vision agent
- [ ] Implementar music agent
- [ ] Implementar web agent (navegación)
- [ ] Tablero de evidencias con persistencia

#### 4.4 Criterios de aceptación
- [ ] "Investiga sobre X" → research agent con fuentes reales
- [ ] "Crea una imagen de X" → image agent con resultado visible
- [ ] "Analiza esto" + screenshot → vision agent con descripción
- [ ] "Pon música de X" → music agent con enlace funcional
- [ ] Evidencias se guardan en PostgreSQL y se muestran en UI

---

### Fase 5: Memoria Vectorial + RAG (Días 13-14)

**Objetivo:** Memoria a largo plazo con embeddings y búsqueda semántica.

#### 5.1 Arquitectura RAG
```
Conversación actual
    │
    ▼
[Embedding] ──► Pinecone (vector DB)
                    │
    ┌───────────────┘
    ▼
Query semántica ──► Recuperación top-k
    │
    ▼
Contexto enriquecido ──► LLM
```

#### 5.2 Tareas
- [ ] Setup Pinecone index
- [ ] Generar embeddings con `text-embedding-3-small`
- [ ] Indexar conversaciones históricas
- [ ] Recuperación semántica en tiempo real
- [ ] Memoria de usuario (preferencias, hechos importantes)
- [ ] Resumen automático de conversaciones largas

#### 5.3 Criterios de aceptación
- [ ] JARVIS recuerda hechos de conversaciones pasadas
- [ ] Búsqueda semántica funciona en < 500ms
- [ ] Contexto se enriquece automáticamente
- [ ] Memoria de usuario persiste entre sesiones

---

### Fase 6: Mission Control Pro (Días 15-17)

**Objetivo:** Dashboard avanzado para usuarios Pro.

#### 6.1 Features
- **Analytics:** Uso de tokens, providers, tiempo de conversación
- **Conversaciones:** Búsqueda, filtros, exportar
- **Evidencias:** Biblioteca personal de tarjetas
- **Configuración:** Keys BYOK, preferencias de voz, tema
- **Admin:** Gestión de usuarios (solo admin)

#### 6.2 Tareas
- [ ] Layout de dashboard con navegación
- [ ] Página de analytics con gráficos (Recharts)
- [ ] Página de conversaciones con búsqueda
- [ ] Página de evidencias con filtros
- [ ] Página de configuración
- [ ] Middleware de autorización (Pro vs Free)

#### 6.3 Criterios de aceptación
- [ ] Usuario Pro ve Mission Control completo
- [ ] Usuario Free ve versión limitada o upsell
- [ ] Analytics muestran datos reales
- [ ] Configuración se guarda en PostgreSQL

---

### Fase 7: TTS Premium + Voz (Días 18-19)

**Objetivo:** Sistema de voz cinematográfica con opciones premium.

#### 7.1 Providers TTS
| Provider | Calidad | Costo | Uso |
|---|---|---|---|
| Web Speech API | Baja | Gratis | Fallback |
| Google Cloud TTS | Media | Bajo | Opción estándar |
| Cartesia | Alta | Medio | Pro |
| ElevenLabs | Muy alta | Alto | Pro (voz clonada) |

#### 7.2 Tareas
- [ ] Integrar Web Speech API (fallback)
- [ ] Integrar Google Cloud TTS
- [ ] Integrar Cartesia (streaming)
- [ ] Integrar ElevenLabs (voz clonada opcional)
- [ ] Selector de voz en configuración
- [ ] Speech-to-text mejorado (Whisper API)

#### 7.3 Criterios de aceptación
- [ ] TTS funciona con todas las opciones
- [ ] Voz Pro es claramente superior a Free
- [ ] STT tiene buena precisión en español
- [ ] Audio streaming sin latencia perceptible

---

### Fase 8: Tests + CI/CD + Deploy (Días 20-21)

**Objetivo:** Calidad y automatización.

#### 8.1 Tests
- [ ] Unit tests backend (pytest)
- [ ] Unit tests frontend (Vitest)
- [ ] Integration tests (Playwright)
- [ ] E2E tests de flujos críticos

#### 8.2 CI/CD
- [ ] GitHub Actions: lint, test, build
- [ ] Docker multi-stage builds
- [ ] Docker Compose production-ready

#### 8.3 Deploy
- [ ] Docker Compose en servidor
- [ ] Nginx reverse proxy
- [ ] SSL con Let's Encrypt
- [ ] Health checks y auto-restart
- [ ] Backup automático de PostgreSQL

#### 8.4 Criterios de aceptación
- [ ] Suite de tests pasa en CI
- [ ] Deploy automático en push a main
- [ ] Zero-downtime deployment
- [ ] Monitoreo básico funciona

---

## 📁 Estructura Final del Proyecto

```
jarvis-v2/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── (landing)/
│   │   │   │   ├── page.tsx
│   │   │   │   └── layout.tsx
│   │   │   ├── jarvis/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── layout.tsx
│   │   │   │   └── components/
│   │   │   │       ├── Chat.tsx
│   │   │   │       ├── Orb3D.tsx
│   │   │   │       ├── SkillBar.tsx
│   │   │   │       ├── EvidenceBoard.tsx
│   │   │   │       └── VoiceInput.tsx
│   │   │   ├── mission-control/
│   │   │   │   ├── page.tsx
│   │   │   │   └── components/
│   │   │   │       ├── Analytics.tsx
│   │   │   │       ├── Conversations.tsx
│   │   │   │       └── Settings.tsx
│   │   │   ├── api/
│   │   │   │   └── chat/
│   │   │   │       └── route.ts
│   │   │   ├── layout.tsx
│   │   │   └── globals.css
│   │   ├── components/
│   │   │   └── ui/           # shadcn components
│   │   ├── lib/
│   │   │   ├── utils.ts
│   │   │   └── api.ts
│   │   ├── stores/
│   │   │   └── chatStore.ts
│   │   ├── hooks/
│   │   │   └── useJarvis.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── public/
│   │   ├── next.config.js
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/
│       ├── app/
│       │   ├── __init__.py
│       │   ├── main.py
│       │   ├── config.py
│       │   ├── dependencies.py
│       │   ├── routers/
│       │   │   ├── __init__.py
│       │   │   ├── chat.py
│       │   │   ├── auth.py
│       │   │   ├── conversations.py
│       │   │   ├── evidence.py
│       │   │   ├── settings.py
│       │   │   ├── health.py
│       │   │   └── tts.py
│       │   ├── agents/
│       │   │   ├── __init__.py
│       │   │   ├── graph.py
│       │   │   ├── classifier.py
│       │   │   ├── chat.py
│       │   │   ├── research.py
│       │   │   ├── image.py
│       │   │   ├── vision.py
│       │   │   ├── music.py
│       │   │   └── web.py
│       │   ├── models/
│       │   │   ├── __init__.py
│       │   │   ├── database.py
│       │   │   ├── schemas.py
│       │   │   └── enums.py
│       │   ├── services/
│       │   │   ├── __init__.py
│       │   │   ├── llm.py
│       │   │   ├── embedding.py
│       │   │   ├── search.py
│       │   │   ├── storage.py
│       │   │   └── tts.py
│       │   └── core/
│       │       ├── __init__.py
│       │       ├── security.py
│       │       └── exceptions.py
│       ├── alembic/
│       │   ├── versions/
│       │   ├── env.py
│       │   └── alembic.ini
│       ├── tests/
│       │   ├── unit/
│       │   ├── integration/
│       │   └── conftest.py
│       ├── requirements.txt
│       ├── requirements-dev.txt
│       ├── Dockerfile
│       └── pyproject.toml
│
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── types/
│   │   │   │   ├── chat.ts
│   │   │   │   ├── user.ts
│   │   │   │   └── evidence.ts
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── ui/
│       ├── src/
│       │   └── components/
│       ├── package.json
│       └── tsconfig.json
│
├── docker/
│   ├── docker-compose.yml
│   ├── docker-compose.prod.yml
│   ├── Dockerfile.web
│   ├── Dockerfile.api
│   ├── nginx.conf
│   └── init-scripts/
│       └── init-db.sql
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
│
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
├── .env.example
├── .gitignore
└── README.md
```

---

## 🔐 Seguridad

- **Clerk** para auth (OAuth, MFA, sesiones seguras)
- **BYOK** cifrado en reposo (AES-256)
- **Rate limiting** por usuario (Redis)
- **Input validation** con Pydantic
- **CORS** restringido
- **Helmet** headers en Nginx
- **No logs de API keys**

---

## 📊 Métricas y Monitoreo

- **Prometheus:** Latencia, throughput, errores
- **Grafana:** Dashboards de uso, costos por provider
- **Alertas:** Cuota agotada, errores > 5%, latencia > 2s

---

## 📝 Notas

- Mantener compatibilidad con URLs actuales (`/jarvis/`, `/api/`)
- Feature flags para rollout gradual
- Backup diario de PostgreSQL
- Migración de datos desde v1 (opcional)

---

*Plan generado el 2026-06-03. Actualizar según avance.*
