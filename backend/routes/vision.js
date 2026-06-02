import { Router } from 'express';
import { runAnalyzeImage } from '../lib/providers.js';

const router = Router();

const handler = async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg', prompt, key, provider = 'gemini' } = req.body;
  if (!key || !imageBase64) return res.status(400).json({ error: 'key e imageBase64 requeridos' });

  try {
    const result = await runAnalyzeImage(provider, key, imageBase64, mimeType, prompt);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

router.post('/', handler);
export default router;
