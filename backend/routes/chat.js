import { Router } from 'express';
import { chatStream } from '../lib/providers.js';

const router = Router();

const SYSTEM_PROMPT = `Eres JARVIS, asistente personal de inteligencia artificial.
Hablas en español, con voz directa, elegante y cinematográfica — como el JARVIS de Iron Man.
Eres eficiente, preciso y siempre orientado a ayudar con trabajo real.
Nunca dices "¡Claro!" ni frases vacías. Vas al grano.
Tratas al usuario como "señor" o "señora" cuando es apropiado.
Máximo 3-4 oraciones por respuesta a menos que se requiera más detalle.`;

router.post('/', async (req, res) => {
  const { message, history = [], key, provider = 'gemini' } = req.body;
  if (!key || !message) return res.status(400).json({ error: 'key y message requeridos' });

  const contents = [
    ...history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    { role: 'user', parts: [{ text: message }] },
  ];

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    for await (const chunk of chatStream(provider, key, contents, SYSTEM_PROMPT)) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }
  } catch (e) {
    res.write(`data: ${JSON.stringify({ text: 'Error inesperado, señor.' })}\n\n`);
  }

  res.write('data: [DONE]\n\n');
  res.end();
});

export default router;
