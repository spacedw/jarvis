import './style/app.css';
import { initCore } from './core/orb.js';
import { sendMessage, detectIntent, research, generateImage, analyzeImage } from './modules/chat.js';
import { speak, stop as stopTTS } from './modules/tts.js';
import { startListening, stopListening } from './modules/voice.js';
import { buildEvidence, renderEvidence } from './modules/evidence.js';

// ── State ─────────────────────────────────────────────────────────────────
const PROVIDER_LABELS = { gemini: 'Gemini', kimi: 'Kimi', openai: 'GPT' };
const PROVIDER_LINKS = {
  gemini: 'https://aistudio.google.com/apikey',
  kimi:   'https://platform.moonshot.cn/console/api-keys',
  openai: 'https://platform.openai.com/api-keys',
};
const PROVIDER_LINK_LABELS = {
  gemini: 'Abrir Google AI Studio →',
  kimi:   'Abrir Moonshot Platform →',
  openai: 'Abrir OpenAI Platform →',
};

function loadConfig() {
  try {
    const raw = localStorage.getItem('jarvis_config');
    if (raw) return JSON.parse(raw);
    // Migración desde formato antiguo
    const legacyKey = localStorage.getItem('jarvis_key');
    if (legacyKey) return { provider: 'gemini', key: legacyKey };
  } catch {}
  return null;
}

function saveConfig(provider, key) {
  localStorage.setItem('jarvis_config', JSON.stringify({ provider, key }));
  localStorage.removeItem('jarvis_key'); // limpiar formato antiguo
}

let config = loadConfig();
let history = [];
let isProcessing = false;
let isListening = false;
let cameraStream = null;
let selectedProvider = 'gemini';

// ── DOM refs ──────────────────────────────────────────────────────────────
const byokModal    = document.getElementById('byok-modal');
const byokInput    = document.getElementById('byok-input');
const byokSubmit   = document.getElementById('byok-submit');
const byokError    = document.getElementById('byok-error');
const byokTutBtn   = document.getElementById('byok-tutorial-toggle');
const byokTut      = document.getElementById('byok-tutorial');
const byokLink     = document.getElementById('byok-link');
const providerTabs = document.getElementById('byok-provider-tabs');
const stateText    = document.getElementById('state-text');
const userMsg      = document.getElementById('user-message');
const jarvisResp   = document.getElementById('jarvis-response');
const chatInput    = document.getElementById('chat-input');
const sendBtn      = document.getElementById('send-btn');
const micBtn       = document.getElementById('mic-btn');
const micHint      = document.getElementById('mic-hint');
const skillBar     = document.getElementById('skill-bar');
const phaseLog     = document.getElementById('markii-phase-log');
const evidBoard    = document.getElementById('evidence-board');
const evidList     = document.getElementById('evidence-board-list');
const canvasCont   = document.getElementById('canvas-container');
const camToggle    = document.getElementById('camera-toggle');
const camLabel     = document.getElementById('camera-state-label');
const camBgWrap    = document.getElementById('camera-bg-wrap');
const camBg        = document.getElementById('camera-bg');

// ── Init 3D orb ───────────────────────────────────────────────────────────
function bootOrb() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  canvasCont.appendChild(canvas);
  try { initCore(canvas); } catch { canvas.style.display = 'none'; }
}

// ── Provider badge (esquina inferior derecha) ─────────────────────────────
function renderProviderBadge() {
  let badge = document.getElementById('provider-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'provider-badge';
    document.body.appendChild(badge);
    badge.addEventListener('click', () => {
      // Reabrir modal para cambiar provider
      document.body.appendChild(byokModal || createByokModal());
      byokModal.style.opacity = '1';
      byokModal.style.display = 'flex';
    });
  }
  const label = config ? PROVIDER_LABELS[config.provider] || config.provider : '';
  badge.textContent = label ? `⚡ ${label}` : '';
}

// ── Provider tabs logic ───────────────────────────────────────────────────
function updateProviderUI(provider) {
  selectedProvider = provider;
  // Actualizar tabs
  providerTabs.querySelectorAll('.byok-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.provider === provider);
  });
  // Actualizar tutorial visible
  ['gemini', 'kimi', 'openai'].forEach(p => {
    const el = document.getElementById(`byok-tutorial-${p}`);
    if (el) el.style.display = p === provider ? 'block' : 'none';
  });
  // Actualizar link
  if (byokLink) {
    byokLink.href = PROVIDER_LINKS[provider] || '#';
    byokLink.textContent = PROVIDER_LINK_LABELS[provider] || 'Abrir plataforma →';
  }
  // Placeholder del input
  const placeholders = {
    gemini: 'Pegue su llave de Google AI Studio',
    kimi:   'Pegue su llave de Moonshot Platform',
    openai: 'Pegue su llave de OpenAI (sk-...)',
  };
  byokInput.placeholder = placeholders[provider] || 'Pegue aquí su llave';
}

providerTabs?.querySelectorAll('.byok-tab').forEach(tab => {
  tab.addEventListener('click', () => updateProviderUI(tab.dataset.provider));
});

// ── Skill bar ─────────────────────────────────────────────────────────────
const SKILLS = [
  { id: 'search', icon: '🔍', label: 'BUSCAR' },
  { id: 'web',    icon: '🌐', label: 'WEBS' },
  { id: 'music',  icon: '🎵', label: 'MÚSICA' },
  { id: 'image',  icon: '🎨', label: 'CREAR' },
  { id: 'see',    icon: '👁️', label: 'VER' },
];

function buildSkillBar() {
  skillBar.innerHTML = '';
  SKILLS.forEach(s => {
    const chip = document.createElement('button');
    chip.className = 'skill-chip';
    chip.innerHTML = `${s.icon} ${s.label}`;
    chip.addEventListener('click', () => {
      const examples = {
        search: 'JARVIS, investiga el precio del bitcoin',
        web: 'Abre la Wikipedia de inteligencia artificial',
        music: 'Pon algo de Hans Zimmer',
        image: 'Crea una imagen de una ciudad futurista',
        see: 'Analiza lo que tienes frente a ti',
      };
      chatInput.value = examples[s.id] || '';
      chatInput.focus();
    });
    skillBar.appendChild(chip);
  });
}

// ── State display ─────────────────────────────────────────────────────────
function setState(s) {
  const labels = {
    calmado:    'JARVIS · CALMADO',
    processing: 'JARVIS · PROCESANDO',
    speaking:   'JARVIS · HABLANDO',
    listening:  'JARVIS · ESCUCHANDO',
  };
  stateText.textContent = labels[s] || `JARVIS · ${s.toUpperCase()}`;
}

function setPhase(msg) {
  if (msg) { phaseLog.textContent = msg; phaseLog.classList.add('visible'); }
  else phaseLog.classList.remove('visible');
}

// ── Message display ───────────────────────────────────────────────────────
function showUser(text) {
  userMsg.textContent = text;
  userMsg.classList.remove('hidden');
  jarvisResp.textContent = '';
  jarvisResp.classList.add('hidden');
}

function showJarvis(text, streaming = false) {
  if (streaming) jarvisResp.textContent = text;
  else jarvisResp.innerHTML = text.replace(/\n/g, '<br>');
  jarvisResp.classList.remove('hidden');
}

// ── BYOK flow ─────────────────────────────────────────────────────────────
async function validateAndActivate(key, provider) {
  byokSubmit.disabled = true;
  byokSubmit.textContent = 'Verificando…';
  byokError.classList.remove('visible');

  try {
    const res = await fetch(`${window.JARVIS_API_BASE}/api/byok/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, provider }),
    });
    const data = await res.json();

    if (data.valid) {
      saveConfig(provider, key);
      config = { provider, key };
      byokSubmit.textContent = 'JARVIS a su servicio';
      await new Promise(r => setTimeout(r, 700));
      byokModal.style.transition = 'opacity .5s ease';
      byokModal.style.opacity = '0';
      setTimeout(() => { byokModal.remove(); renderProviderBadge(); }, 520);
      greet();
    } else {
      byokError.textContent = data.reason === 'unknown_provider'
        ? 'Proveedor no reconocido.'
        : `${PROVIDER_LABELS[provider] || provider} rechazó esa llave, señor. Revísela e inténtelo de nuevo.`;
      byokError.classList.add('visible');
      byokSubmit.disabled = false;
      byokSubmit.textContent = 'Activar JARVIS';
    }
  } catch {
    byokError.textContent = 'Error de conexión. Verifique su red.';
    byokError.classList.add('visible');
    byokSubmit.disabled = false;
    byokSubmit.textContent = 'Activar JARVIS';
  }
}

// ── Greeting ──────────────────────────────────────────────────────────────
async function greet() {
  setState('speaking');
  const providerName = config ? PROVIDER_LABELS[config.provider] || config.provider : 'IA';
  const greeting = `Sistemas en línea con ${providerName}, señor. ¿En qué puedo asistirle?`;
  showJarvis(greeting);
  await speak(greeting, config?.key);
  setState('calmado');
}

// ── Send message ──────────────────────────────────────────────────────────
async function handleSend(text) {
  if (!text.trim() || isProcessing || !config) return;
  isProcessing = true;
  stopTTS();

  const message = text.trim();
  chatInput.value = '';
  showUser(message);
  setState('processing');
  setPhase('Procesando…');

  try {
    const intent = await detectIntent(message, config.key, config.provider);

    if (intent === 'search') {
      await handleResearch(message);
    } else if (intent === 'image') {
      await handleImage(message);
    } else if (intent === 'see') {
      await handleSee(message);
    } else if (intent === 'web') {
      await handleWeb(message);
    } else if (intent === 'music') {
      await handleMusic(message);
    } else {
      setPhase(null);
      setState('speaking');
      let fullResp = '';

      await sendMessage(message, history, config.key, config.provider, (chunk, full) => {
        fullResp = full;
        showJarvis(full, true);
      });

      history.push({ role: 'user', text: message });
      history.push({ role: 'model', text: fullResp });
      if (history.length > 20) history = history.slice(-20);

      showJarvis(fullResp);
      await speak(fullResp, config.key);
    }
  } catch (e) {
    showJarvis(`Error: ${e.message}`);
  } finally {
    isProcessing = false;
    setState('calmado');
    setPhase(null);
  }
}

async function handleResearch(query) {
  setPhase('Investigando…');
  evidBoard.classList.remove('empty');
  const data = await research(query, config.key, config.provider);
  showJarvis(data.result || 'Investigación completada.');
  if (data.result) {
    const { cards } = await buildEvidence(data.result, config.key, config.provider);
    if (cards?.length) {
      evidList.innerHTML = '';
      evidBoard.querySelector('.evidence-board-empty')?.remove();
      renderEvidence(cards, evidList);
    }
    setState('speaking');
    await speak(data.result.split('.').slice(0, 2).join('.') + '.', config.key);
  }
}

async function handleImage(prompt) {
  setPhase('Generando imagen…');
  const data = await generateImage(prompt, config.key, config.provider);
  if (data.image) {
    const img = document.createElement('img');
    img.src = `data:${data.mimeType};base64,${data.image}`;
    img.style.cssText = 'max-width:300px;border-radius:8px;margin-top:8px;';
    const wrapper = document.createElement('div');
    wrapper.textContent = 'Aquí tiene, señor.';
    wrapper.appendChild(document.createElement('br'));
    wrapper.appendChild(img);
    jarvisResp.innerHTML = '';
    jarvisResp.appendChild(wrapper);
    jarvisResp.classList.remove('hidden');
    await speak('Aquí tiene, señor.', config.key);
  } else {
    const msg = data.error || 'No pude generar la imagen, señor.';
    showJarvis(msg);
    await speak(msg, config.key);
  }
}

// ── Camera ────────────────────────────────────────────────────────────────
async function toggleCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
    camBg.srcObject = null;
    camBgWrap.classList.remove('active');
    camToggle.classList.add('is-off');
    camToggle.classList.remove('is-on');
    camLabel.textContent = 'APAGADA';
  } else {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
      camBg.srcObject = cameraStream;
      camBgWrap.classList.add('active');
      camToggle.classList.remove('is-off');
      camToggle.classList.add('is-on');
      camLabel.textContent = 'ACTIVA';
    } catch {
      showJarvis('No se pudo acceder a la cámara, señor.');
    }
  }
}

// ── Voice input ───────────────────────────────────────────────────────────
function toggleMic() {
  if (isListening) {
    stopListening();
    isListening = false;
    micBtn.classList.remove('listening');
    micHint.textContent = 'PULSE PARA HABLAR';
    setState('calmado');
    return;
  }
  isListening = true;
  micBtn.classList.add('listening');
  micHint.textContent = 'ESCUCHANDO…';
  setState('listening');
  stopTTS();
  startListening(
    (text) => {
      isListening = false;
      micBtn.classList.remove('listening');
      micHint.textContent = 'PULSE PARA HABLAR';
      handleSend(text);
    },
    (reason) => {
      isListening = false;
      micBtn.classList.remove('listening');
      micHint.textContent = reason === 'unsupported' ? 'VOZ NO SOPORTADA' : 'PULSE PARA HABLAR';
      setState('calmado');
    }
  );
}

// ── Events ────────────────────────────────────────────────────────────────
byokTutBtn.addEventListener('click', () => byokTut.classList.toggle('open'));
byokSubmit.addEventListener('click', () => validateAndActivate(byokInput.value.trim(), selectedProvider));
byokInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') validateAndActivate(byokInput.value.trim(), selectedProvider);
});
sendBtn.addEventListener('click', () => handleSend(chatInput.value));
chatInput.addEventListener('keydown', e => e.key === 'Enter' && !e.shiftKey && handleSend(chatInput.value));
micBtn.addEventListener('click', toggleMic);
camToggle.addEventListener('click', toggleCamera);

// ── Camera vision ─────────────────────────────────────────────────────────
async function handleSee(query) {
  if (!cameraStream) {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
      camBg.srcObject = cameraStream;
      camBgWrap.classList.add('active');
      camToggle.classList.remove('is-off');
      camToggle.classList.add('is-on');
      camLabel.textContent = 'ACTIVA';
      await new Promise(r => setTimeout(r, 600));
    } catch {
      const msg = 'No pude acceder a su cámara, señor. Verifique los permisos del navegador.';
      showJarvis(msg);
      setState('speaking');
      await speak(msg, config.key);
      return;
    }
  }
  setPhase('Analizando imagen…');
  const canvas = document.createElement('canvas');
  canvas.width = camBg.videoWidth || 640;
  canvas.height = camBg.videoHeight || 480;
  canvas.getContext('2d').drawImage(camBg, 0, 0);
  const imageBase64 = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  const data = await analyzeImage(imageBase64, query || 'Describe detalladamente lo que ves.', config.key, config.provider);
  const result = data.result || 'No pude analizar la imagen, señor.';
  showJarvis(result);
  setState('speaking');
  await speak(result.split('.').slice(0, 3).join('.') + '.', config.key);
}

// ── Web browsing ───────────────────────────────────────────────────────────
async function handleWeb(message) {
  setPhase('Procesando…');
  const urlMatch = message.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    const url = urlMatch[0];
    window.open(url, '_blank', 'noopener');
    const msg = `Abriendo ${url}, señor.`;
    showJarvis(msg); setState('speaking');
    await speak(msg, config.key);
    setPhase(null);
    return;
  }
  const siteMatch = message.match(/(?:abre?|ve a|visita|entra a|navega a)\s+(.+)/i);
  if (siteMatch) {
    let target = siteMatch[1].trim().toLowerCase().replace(/\s+/g, '');
    if (!target.includes('.')) target += '.com';
    const url = `https://${target}`;
    window.open(url, '_blank', 'noopener');
    const msg = `Abriendo ${url}, señor.`;
    showJarvis(msg); setState('speaking');
    await speak(msg, config.key);
    setPhase(null);
    return;
  }
  await handleResearch(message);
}

// ── Music ─────────────────────────────────────────────────────────────────
async function handleMusic(message) {
  setPhase('Buscando música…');
  const query = message
    .replace(/^(pon|reproduce|busca|toca|quiero escuchar|ponme|escucha?|play)\s+/i, '')
    .trim() || message;
  const url = `https://music.youtube.com/search?q=${encodeURIComponent(query)}`;
  window.open(url, '_blank', 'noopener');
  const msg = `Buscando "${query}" en YouTube Music, señor.`;
  showJarvis(msg); setState('speaking');
  await speak(msg, config.key);
  setPhase(null);
}

// ── Boot ──────────────────────────────────────────────────────────────────
bootOrb();
buildSkillBar();
document.body.classList.add('edition-pro');

if (config) {
  // Ya tiene config — pre-seleccionar provider en el modal (por si se reabre)
  updateProviderUI(config.provider);
  byokModal.remove();
  renderProviderBadge();
  greet();
} else {
  updateProviderUI('gemini');
  setTimeout(() => byokInput.focus(), 200);
}
