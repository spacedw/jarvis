import { Router } from 'express';
import { runSimple } from '../lib/providers.js';

const router = Router();

const PROMPT = `Clasifica el siguiente mensaje en UNA categoría:
chat, search, image, music, web, see
Responde SOLO la categoría, sin más texto.`;

router.post('/', async (req, res) => {
  const { message, key, provider = 'gemini' } = req.body;
  if (!key || !message) return res.status(400).json({ error: 'key y message requeridos' });

  try {
    const raw = await runSimple(provider, key, `${PROMPT}\n\nMensaje: "${message}"`, 10);
    const intent = (raw || 'chat').trim().toLowerCase().replace(/[^a-z]/g, '');
    const valid = ['chat', 'search', 'image', 'music', 'web', 'see'];
    res.json({ intent: valid.includes(intent) ? intent : 'chat' });
  } catch {
    res.json({ intent: 'chat' });
  }
});

export default router;
