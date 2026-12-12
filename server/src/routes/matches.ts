import express from 'express';
import rateLimit from 'express-rate-limit';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';
import { createIcebreaker, getIcebreaker } from '../controllers/icebreakerController.js';

const router = express.Router();

const icebreakerLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'The Button needs a breather. Try again in a few minutes.' },
  keyGenerator: (req) => {
    const userId = (req as AuthRequest).userId || req.ip || 'anon';
    return `ice:${userId}:${String(req.params.matchId || '')}`;
  },
});

router.use(authenticateToken);
router.get('/:matchId/icebreaker', getIcebreaker);
router.post('/:matchId/icebreaker', icebreakerLimiter, createIcebreaker);

export default router;
