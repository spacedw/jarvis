const API_BASE = () => window.JARVIS_API_BASE || '';

export async function buildEvidence(text, key, provider = 'gemini') {
  const res = await fetch(`${API_BASE()}/api/jarvis/evidence-from-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, key, provider }),
  });
  return res.json();
}

export function renderEvidence(cards, container) {
  if (!container || !cards?.length) return;
  container.innerHTML = '';
  const typeIcon  = { stat: '📊', fact: '📌', quote: '💬', alert: '⚠️' };
  const typeColor = { stat: '#00b4d8', fact: '#48cae4', quote: '#90e0ef', alert: '#ff6b6b' };
  cards.forEach(card => {
    const el = document.createElement('div');
    el.className = 'evidence-card';
    el.style.cssText = `border-left:3px solid ${typeColor[card.type]||'#00b4d8'};padding:8px 12px;margin:6px 0;background:rgba(0,180,216,0.08);border-radius:4px;`;
    el.innerHTML = `
      <div style="font-size:10px;color:#90e0ef;letter-spacing:0.1em;text-transform:uppercase;">
        ${typeIcon[card.type]||'📌'} ${card.title}
      </div>
      <div style="font-size:13px;color:#e0f7fa;margin-top:4px;">${card.value}</div>`;
    container.appendChild(el);
  });
}
