import express, { type Response } from 'express';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';
import { getMonthDrop, submitDropPiece, tryDropPiece, unlockDrop } from '../services/styleDrops.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/', async (req: AuthRequest, res: Response) => {
  const userId = String(req.userId || '');
  res.json(await getMonthDrop(userId));
});

router.post('/try', async (req: AuthRequest, res: Response) => {
  const userId = String(req.userId || '');
  const result = await tryDropPiece(userId, String(req.body?.pieceId || ''));
  if (!result) return res.status(404).json({ error: 'That drop piece is not in this month.' });
  res.json(result);
});

router.post('/unlock', async (req: AuthRequest, res: Response) => {
  const userId = String(req.userId || '');
  res.json(await unlockDrop(userId));
});

router.post('/submit', async (req, res) => {
  const kind = req.body?.kind === 'outfit' ? 'outfit' : 'hair';
  const result = await submitDropPiece({
    kind,
    name: String(req.body?.name || ''),
    guideId: String(req.body?.guideId || ''),
    image: req.body?.image ? String(req.body.image) : undefined,
    note: req.body?.note ? String(req.body.note) : undefined,
  });
  if ('error' in result && result.error) return res.status(400).json(result);
  res.json(result);
});

export default router;
