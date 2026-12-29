import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  deleteInnerCircle,
  getCircleStatus,
  getGrowthAllies,
  getNearbyHint,
  getOverlapPrompt,
  patchCirclePrefs,
  postHashedContacts,
  postInnerCircle,
  postOverlapDecision,
  postVibeWave,
} from '../controllers/circleHubController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/status', getCircleStatus);
router.patch('/prefs', patchCirclePrefs);
router.post('/contacts', postHashedContacts);
router.post('/inner-circle', postInnerCircle);
router.delete('/inner-circle/:friendUserId', deleteInnerCircle);
router.get('/overlap/:userId', getOverlapPrompt);
router.post('/overlap', postOverlapDecision);
router.get('/hint', getNearbyHint);
router.post('/wave', postVibeWave);
router.get('/growth', getGrowthAllies);

export default router;
