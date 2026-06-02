import { Router } from 'express';
import { runSimple } from '../lib/providers.js';

const router = Router();

router.post('/', async (req, res) => {
  const { text, key, provider = 'gemini' } = req.body;
  if (!key || !text) return res.status(400).json({ error: 'key y text requeridos' });

  try {
    const prompt = `Extrae los datos más importantes del siguiente texto como tarjetas JSON.
Array de objetos { title: string, value: string, type: "stat"|"fact"|"quote"|"alert" }.
Máximo 6 tarjetas. Solo JSON puro, sin markdown.

Texto:
${text}`;

    const raw = await runSimple(provider, key, prompt, 512);
    let cards = [];
    try {
      cards = JSON.parse((raw || '[]').replace(/```json\n?|\n?```/g, '').trim());
    } catch {
      cards = [{ title: 'Resultado', value: text.slice(0, 200), type: 'fact' }];
    }
    res.json({ cards });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
