import { Router } from 'express';
import { runResearch } from '../lib/providers.js';

const router = Router();

router.post('/', async (req, res) => {
  const { query, key, provider = 'gemini' } = req.body;
  if (!key || !query) return res.status(400).json({ error: 'key y query requeridos' });

  try {
    const data = await runResearch(provider, key, query);
    if (!data) return res.status(500).json({ error: 'Sin resultados' });
    res.json({ result: data.result, sources: data.sources || [], query });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
