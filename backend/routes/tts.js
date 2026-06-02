import { Router } from 'express';

const router = Router();

// Google TTS REST API — no requiere SDK, usa la API key de Gemini no sirve aquí.
// Usamos la API pública de Google TTS (v1) con API key opcional.
// Si no hay GOOGLE_TTS_KEY, devuelve null y el frontend usa Web Speech API.

router.post('/google', async (req, res) => {
  const { text, lang = 'es-US', voice = 'es-US-Neural2-B', speed = 1.0, key } = req.body;
  if (!text) return res.status(400).json({ error: 'text requerido' });

  const ttsKey = process.env.GOOGLE_TTS_KEY;
  if (!ttsKey) {
    // Sin key configurada → el cliente usa Web Speech API
    return res.json({ audio: null, fallback: 'webspeech' });
  }

  try {
    const body = {
      input: { text },
      voice: { languageCode: lang, name: voice },
      audioConfig: { audioEncoding: 'MP3', speakingRate: speed },
    };
    const r = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${ttsKey}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    );
    const data = await r.json();
    if (data.audioContent) {
      res.json({ audio: data.audioContent, encoding: 'mp3/base64' });
    } else {
      res.json({ audio: null, fallback: 'webspeech', error: data.error?.message });
    }
  } catch (e) {
    res.json({ audio: null, fallback: 'webspeech' });
  }
});

// Cartesia y Fish — placeholders para integración futura
router.post('/cartesia', (req, res) => res.json({ audio: null, fallback: 'webspeech' }));
router.post('/fish', (req, res) => res.json({ audio: null, fallback: 'webspeech' }));

export default router;
