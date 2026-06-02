import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import chatRoute from './routes/chat.js';
import byokRoute from './routes/byok.js';
import intentRoute from './routes/intent.js';
import researchRoute from './routes/research.js';
import evidenceRoute from './routes/evidence.js';
import ttsRoute from './routes/tts.js';
import imageRoute from './routes/image.js';
import visionRoute from './routes/vision.js';

const app = express();
const PORT = process.env.PORT || 3007;

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

app.use('/api/byok', byokRoute);
app.use('/api/chat', chatRoute);
app.use('/api/jarvis/intent', intentRoute);
app.use('/api/jarvis/research', researchRoute);
app.use('/api/jarvis/evidence-from-text', evidenceRoute);
app.use('/api/jarvis/generate-image', imageRoute);
app.use('/api/jarvis/see-screen', visionRoute);
app.use('/api/jarvis/see-user', visionRoute);
app.use('/api/jarvis/identify-object', visionRoute);
app.use('/api/tts', ttsRoute);

app.get('/api/usage/stats', (req, res) => res.json({ ok: true, plan: 'pro' }));
app.post('/api/auth/verify-pro', (req, res) => res.json({ pro: true }));
app.post('/api/auth/unbind-device', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`JARVIS backend · puerto ${PORT}`));
