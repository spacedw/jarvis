const API_BASE = window.JARVIS_API_BASE || 'http://localhost:3007';

let currentAudio = null;
let synth = window.speechSynthesis;

export async function speak(text, key) {
  stop();
  if (!text) return;

  try {
    const res = await fetch(`${API_BASE}/api/tts/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, key }),
    });
    const data = await res.json();

    if (data.audio) {
      const bytes = atob(data.audio);
      const buf = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) buf[i] = bytes.charCodeAt(i);
      const blob = new Blob([buf], { type: 'audio/mp3' });
      currentAudio = new Audio(URL.createObjectURL(blob));
      currentAudio.play();
      return;
    }
  } catch {
    // fallback
  }

  // Fallback: Web Speech API
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-US';
  utterance.rate = 1.05;
  utterance.pitch = 0.9;

  // Intentar voz en español
  const voices = synth.getVoices();
  const esVoice = voices.find(v => v.lang.startsWith('es')) || voices[0];
  if (esVoice) utterance.voice = esVoice;

  synth.speak(utterance);
}

export function stop() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (synth?.speaking) synth.cancel();
}
