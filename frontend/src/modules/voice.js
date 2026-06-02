let recognition = null;

export function startListening(onResult, onEnd) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onEnd?.('unsupported');
    return null;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'es-ES';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    onResult?.(text);
  };

  recognition.onerror = (e) => onEnd?.(e.error);
  recognition.onend = () => onEnd?.('end');
  recognition.start();

  return recognition;
}

export function stopListening() {
  recognition?.stop();
  recognition = null;
}
