const API_BASE = () => window.JARVIS_API_BASE || '';

export async function sendMessage(message, history, key, provider = 'gemini', onChunk) {
  const res = await fetch(`${API_BASE()}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, key, provider }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    for (const line of chunk.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') return fullText;
      try {
        const { text } = JSON.parse(data);
        if (text) { fullText += text; onChunk?.(text, fullText); }
      } catch { /* skip */ }
    }
  }
  return fullText;
}

export async function detectIntent(message, key, provider = 'gemini') {
  try {
    const res = await fetch(`${API_BASE()}/api/jarvis/intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, key, provider }),
    });
    const data = await res.json();
    return data.intent || 'chat';
  } catch { return 'chat'; }
}

export async function research(query, key, provider = 'gemini') {
  const res = await fetch(`${API_BASE()}/api/jarvis/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, key, provider }),
  });
  return res.json();
}

export async function generateImage(prompt, key, provider = 'gemini') {
  const res = await fetch(`${API_BASE()}/api/jarvis/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, key, provider }),
  });
  return res.json();
}

export async function analyzeImage(imageBase64, prompt, key, provider = 'gemini') {
  const res = await fetch(`${API_BASE()}/api/jarvis/see-screen`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, prompt, key, provider }),
  });
  return res.json();
}
