import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getEmojiChallenges,
  getVoiceRadio,
  postVoiceClip,
  postVoiceDecide,
  postVoiceReveal,
  postVoiceSkip,
  postVoiceStart,
} from '../controllers/voiceSpeedDateController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/radio', getVoiceRadio);
router.get('/emoji-challenges', getEmojiChallenges);
router.post('/start', postVoiceStart);
router.post('/skip', postVoiceSkip);
router.post('/:id/clip', postVoiceClip);
router.post('/:id/decide', postVoiceDecide);
router.post('/:id/reveal', postVoiceReveal);

export default router;
