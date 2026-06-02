# JARVIS — Flujo UX (explorado con Playwright)

**Fecha de prueba:** 2026-06-02  
**URL base:** https://dannyelarquitecto.com/jarvis/

---

## Flujo de entrada

### 1. Landing → App
- Botón **"Empezar gratis"** en el landing redirige a `/jarvis/`
- No abre pestaña nueva — navegación en la misma ventana

### 2. Pantalla de onboarding (modal de activación)
Al entrar a `/jarvis/` aparece un modal centrado sobre la interfaz principal:

**Título:** "Bienvenido, señor."

**Copy:** *"Antes de ponerme a su entero servicio, debo enlazar mi inteligencia. JARVIS razona a través de Google Gemini — permítame conectar la llave de acceso a su cuenta."*

**Nota de privacidad:** *"Su llave se guarda únicamente en este navegador. Nunca la vemos ni la almacenamos — su cuenta permanece enteramente bajo su control."*

**Elementos del modal:**
- Accordion: "¿Es la primera vez? Vea el tutorial completo ▾"
- Botón: "Abrir Google AI Studio →" (enlace externo a aistudio.google.com)
- Input: "Pegue aquí su llave"
- Botón primario: **"Activar JARVIS"** (azul cyan)

### 3. Tutorial (accordion)
Al expandir el tutorial muestra:
- Video embed (📹)
- **5 pasos para obtener API key de Google Gemini:**
  1. Tener cuenta de Google (Gmail válido)
  2. Abrir Google AI Studio en `aistudio.google.com/apikey`
  3. Iniciar sesión con Google
  4. Pulsar "Create API key" (botón azul arriba a la derecha)
  5. Copiar la llave generada (formato: `AIza...` o `AQ...`)

### 4. Comportamiento con key inválida
- El modal permanece abierto (no redirige)
- No muestra mensaje de error visible en el DOM inmediatamente
- La key queda en el input field
- Comportamiento esperado: validación contra la API de Gemini antes de activar

---

## Interfaz principal (detrás del modal)

La UI principal ya está renderizada pero con funciones bloqueadas hasta activar:

### Módulos visibles (plan Free)
| Módulo | Estado | Ícono |
|--------|--------|-------|
| BUSCAR | Activo | 🔍 |
| WEBS | Bloqueado 🔒 | 🌐 |
| MÚSICA | Bloqueado 🔒 | 🎵 |
| CREAR | Bloqueado 🔒 | 🎨 |
| VER | Bloqueado 🔒 | 👁️ |
| NÚCLEO | Disponible | ⚛️ |

### Elementos de la UI principal
- **MISSION CONTROL ►** — panel lateral colapsable
- **TABLERO DE EVIDENCIAS** — área de resultados ("aquí aparecen tus investigaciones")
- **Estado del agente:** JARVIS · CALMADO
- **Input de voz:** "PULSE PARA HABLAR"
- **Input texto:** campo + botón ENVIAR
- **CÁMARA · APAGADA** — módulo de visión (Pro)

### Badge de plan
Muestra "GRATIS" en la interfaz para usuarios Free.

---

## Screenshots capturados
- `screenshots/jarvis_home.png` — home del landing
- `screenshots/jarvis_tutorial.png` — tutorial expandido
- `screenshots/jarvis_key_error.png` — estado tras intentar key inválida

---

## Observaciones técnicas
- App SPA (Single Page Application) — no recarga al navegar
- Estado del agente visible en tiempo real ("CALMADO")
- Módulos Pro bloqueados con 🔒 — upgrade wall integrado en la UI
- La key de Gemini se guarda en `localStorage` del navegador (BYOK local)
- No hay backend propio para almacenar credenciales
