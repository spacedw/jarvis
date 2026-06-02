import { Router } from 'express';
import { validateKey, SUPPORTED_PROVIDERS } from '../lib/providers.js';

const router = Router();

router.post('/validate', async (req, res) => {
  const { key, provider = 'gemini' } = req.body;
  if (!key || typeof key !== 'string' || key.trim().length < 10) {
    return res.json({ valid: false, reason: 'rejected' });
  }
  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    return res.json({ valid: false, reason: 'unknown_provider' });
  }
  const result = await validateKey(provider, key.trim());
  res.json(result);
});

export default router;
