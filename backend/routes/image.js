import { Router } from 'express';
import { runGenerateImage } from '../lib/providers.js';

const router = Router();

router.post('/', async (req, res) => {
  const { prompt, key, provider = 'gemini' } = req.body;
  if (!key || !prompt) return res.status(400).json({ error: 'key y prompt requeridos' });

  try {
    const result = await runGenerateImage(provider, key, prompt);
    if (result) {
      res.json(result);
    } else {
      res.status(400).json({ error: `Generación de imágenes no disponible para el proveedor "${provider}".` });
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
