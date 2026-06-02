/**
 * Provider abstraction layer para JARVIS.
 * Soporta: gemini, openai, kimi (OpenAI-compatible)
 *
 * Cada provider expone:
 *   chat(key, messages, systemPrompt)  → AsyncGenerator de chunks texto
 *   validate(key)                      → { valid, reason }
 *   intent(key, message)               → string (categoría)
 *   research(key, query)               → { result, sources }
 *   generateImage(key, prompt)         → { image, mimeType } | null
 *   analyzeImage(key, base64, mime, p) → { result }
 */

// ── Gemini ────────────────────────────────────────────────────────────────
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
const INVALID_KEY_SIGNALS = ['API_KEY_INVALID', 'API key not valid', 'INVALID_API_KEY'];

async function geminiValidate(key) {
  try {
    const r = await fetch(
      `${GEMINI_BASE}/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'hi' }] }] }),
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await r.json();
    if (data.error) {
      const msg = data.error.message || '';
      const isInvalid = INVALID_KEY_SIGNALS.some(s => msg.toLowerCase().includes(s.toLowerCase()));
      return isInvalid ? { valid: false, reason: 'rejected' } : { valid: true };
    }
    return { valid: true };
  } catch {
    return { valid: true }; // timeout/network → asumir válida
  }
}

async function* geminiChat(key, messages, systemPrompt) {
  const body = {
    contents: messages,
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: { maxOutputTokens: 1024 },
  };

  let quotaHit = false;
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `${GEMINI_BASE}/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(60000),
        }
      );
      if (r.status === 429) { quotaHit = true; continue; }
      if (!r.ok) { continue; }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let yielded = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw || raw === '[DONE]') continue;
          try {
            const parsed = JSON.parse(raw);
            const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) { yielded = true; yield text; }
          } catch { /* skip */ }
        }
      }
      if (yielded) return;
    } catch { /* try next */ }
  }
  // Todos fallaron
  yield quotaHit
    ? 'Su cuota de Gemini está agotada por hoy, señor. Puede intentar mañana o activar la facturación en Google Cloud.'
    : 'No fue posible conectar con Gemini en este momento, señor.';
}

async function geminiSimple(key, prompt, maxTokens = 512) {
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      if (!r.ok) continue;
      const data = await r.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text;
    } catch { /* try next */ }
  }
  return null;
}

async function geminiResearch(key, query) {
  try {
    const r = await fetch(
      `${GEMINI_BASE}/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Investiga en detalle: "${query}"\n\n1. Resumen ejecutivo (2-3 oraciones)\n2. Datos clave (5-7 puntos)\n3. Contexto relevante` }] }],
          tools: [{ googleSearch: {} }],
          generationConfig: { maxOutputTokens: 1024 },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );
    if (!r.ok) return null;
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = chunks.filter(c => c.web).map(c => ({ title: c.web.title, url: c.web.uri })).slice(0, 5);
    return { result: text, sources };
  } catch { return null; }
}

async function geminiGenerateImage(key, prompt) {
  try {
    const r = await fetch(
      `${GEMINI_BASE}/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ['Text', 'Image'] },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );
    if (!r.ok) return null;
    const data = await r.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find(p => p.inlineData);
    if (!imgPart) return null;
    return { image: imgPart.inlineData.data, mimeType: imgPart.inlineData.mimeType || 'image/png' };
  } catch { return null; }
}

async function geminiAnalyzeImage(key, base64, mimeType, prompt) {
  const r = await fetch(
    `${GEMINI_BASE}/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: base64 } },
            { text: prompt || 'Describe detalladamente lo que ves.' },
          ],
        }],
        generationConfig: { maxOutputTokens: 512 },
      }),
      signal: AbortSignal.timeout(20000),
    }
  );
  const data = await r.json();
  return { result: data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Sin descripción.' };
}

// ── OpenAI-compatible (OpenAI, Kimi, etc.) ────────────────────────────────
const OAI_CONFIGS = {
  openai: { base: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o'], imgModel: 'dall-e-3' },
  kimi:   { base: 'https://api.moonshot.cn/v1', models: ['moonshot-v1-8k', 'moonshot-v1-32k'], imgModel: null },
};

function oaiMessages(messages, systemPrompt) {
  // Convertir formato Gemini → OpenAI
  const sys = systemPrompt ? [{ role: 'system', content: systemPrompt }] : [];
  const hist = messages.map(m => ({
    role: m.role === 'model' ? 'assistant' : m.role,
    content: m.parts?.[0]?.text ?? m.content ?? '',
  }));
  return [...sys, ...hist];
}

async function oaiValidate(key, provider) {
  const { base } = OAI_CONFIGS[provider];
  try {
    // Usar /models — no consume cuota, solo verifica autenticación
    const r = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 401 || r.status === 403) return { valid: false, reason: 'rejected' };
    return { valid: true };
  } catch {
    return { valid: true };
  }
}

async function* oaiChat(key, messages, systemPrompt, provider) {
  const { base, models } = OAI_CONFIGS[provider];
  const providerLabel = provider === 'kimi' ? 'Kimi' : 'OpenAI';
  let quotaHit = false;

  for (const model of models) {
    try {
      const r = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: oaiMessages(messages, systemPrompt),
          stream: true,
          max_tokens: 1024,
        }),
        signal: AbortSignal.timeout(60000),
      });

      if (r.status === 401 || r.status === 403) {
        yield `Llave inválida, señor. Verifique sus credenciales de ${providerLabel}.`;
        return;
      }
      if (r.status === 429) { quotaHit = true; continue; }
      if (!r.ok) continue;

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let yielded = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') continue;
          try {
            const parsed = JSON.parse(raw);
            const text = parsed?.choices?.[0]?.delta?.content;
            if (text) { yielded = true; yield text; }
          } catch { /* skip */ }
        }
      }
      if (yielded) return;
    } catch { /* try next model */ }
  }
  yield quotaHit
    ? `Su cuota de ${providerLabel} está agotada, señor. Active la facturación en su cuenta para continuar.`
    : `No fue posible conectar con ${providerLabel} en este momento, señor.`;
}

async function oaiSimple(key, prompt, provider, maxTokens = 512) {
  const { base, models } = OAI_CONFIGS[provider];
  for (const model of models) {
    try {
      const r = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) continue;
      const data = await r.json();
      return data?.choices?.[0]?.message?.content || null;
    } catch { /* try next */ }
  }
  return null;
}

// ── Public API ────────────────────────────────────────────────────────────
export const SUPPORTED_PROVIDERS = ['gemini', 'openai', 'kimi'];

export function getProviderLabel(provider) {
  return { gemini: 'Google Gemini', openai: 'OpenAI GPT', kimi: 'Kimi (Moonshot)' }[provider] || provider;
}

export async function validateKey(provider, key) {
  if (provider === 'gemini') return geminiValidate(key);
  if (provider === 'openai' || provider === 'kimi') return oaiValidate(key, provider);
  return { valid: false, reason: 'unknown_provider' };
}

export async function* chatStream(provider, key, messages, systemPrompt) {
  if (provider === 'gemini') yield* geminiChat(key, messages, systemPrompt);
  else if (provider === 'openai' || provider === 'kimi') yield* oaiChat(key, messages, systemPrompt, provider);
  else yield 'Proveedor no soportado, señor.';
}

export async function runSimple(provider, key, prompt, maxTokens = 512) {
  if (provider === 'gemini') return geminiSimple(key, prompt, maxTokens);
  if (provider === 'openai' || provider === 'kimi') return oaiSimple(key, prompt, provider, maxTokens);
  return null;
}

export async function runResearch(provider, key, query) {
  if (provider === 'gemini') return geminiResearch(key, query);
  // Para proveedores sin grounding nativo, usar chat simple
  const text = await oaiSimple(key,
    `Investiga en detalle: "${query}"\n\n1. Resumen ejecutivo (2-3 oraciones)\n2. Datos clave (5-7 puntos)\n3. Contexto relevante\n\nSé preciso.`,
    provider, 1024
  );
  return text ? { result: text, sources: [] } : null;
}

export async function runGenerateImage(provider, key, prompt) {
  if (provider === 'gemini') return geminiGenerateImage(key, prompt);
  if (provider === 'openai') {
    // DALL-E 3
    try {
      const { base } = OAI_CONFIGS.openai;
      const r = await fetch(`${base}/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: 'dall-e-3', prompt, n: 1, size: '1024x1024', response_format: 'b64_json' }),
        signal: AbortSignal.timeout(60000),
      });
      if (!r.ok) return null;
      const data = await r.json();
      const b64 = data?.data?.[0]?.b64_json;
      return b64 ? { image: b64, mimeType: 'image/png' } : null;
    } catch { return null; }
  }
  return null; // kimi no soporta generación de imágenes
}

export async function runAnalyzeImage(provider, key, base64, mimeType, prompt) {
  if (provider === 'gemini') return geminiAnalyzeImage(key, base64, mimeType, prompt);
  // Kimi y OpenAI soportan visión en formato OpenAI
  if (provider === 'openai' || provider === 'kimi') {
    const { base, models } = OAI_CONFIGS[provider];
    try {
      const r = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: provider === 'kimi' ? 'moonshot-v1-8k-vision-preview' : 'gpt-4o-mini',
          messages: [{
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
              { type: 'text', text: prompt || 'Describe detalladamente lo que ves.' },
            ],
          }],
          max_tokens: 512,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) return { result: 'No fue posible analizar la imagen.' };
      const data = await r.json();
      return { result: data?.choices?.[0]?.message?.content || 'Sin descripción.' };
    } catch (e) {
      return { result: 'Error al analizar la imagen.' };
    }
  }
  return { result: 'Proveedor no soportado para visión.' };
}
