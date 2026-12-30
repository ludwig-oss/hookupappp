import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getDashboard,
  getPlay,
  getRecommend,
  postAcceptStreak,
  postDeclineStreak,
  postFreeze,
  postPlay,
  postRequestStreak,
  postSuggest,
} from '../controllers/sharedStreaksController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/', getDashboard);
router.get('/recommend', getRecommend);
router.post('/request', postRequestStreak);
router.post('/suggest', postSuggest);
router.post('/:id/accept', postAcceptStreak);
router.post('/:id/decline', postDeclineStreak);
router.post('/:id/freeze', postFreeze);
router.get('/:id/play', getPlay);
router.post('/:id/play', postPlay);

export default router;
