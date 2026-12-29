import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getDueCheckins,
  getMyGreenFlags,
  getPublicVouch,
  getVibeQueue,
  getVibeStatus,
  postCheckin,
  postDealbreakers,
  postDjSet,
  postFreeTonight,
  postGreenFlagInvite,
  postMoreLikeThis,
  postPublicVouch,
} from '../controllers/vibeController.js';
import { discoveryLimiter, searchLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

router.get('/vouch/:token', getPublicVouch);
router.post('/vouch/:token', postPublicVouch);

router.use(authenticateToken);
router.get('/status', getVibeStatus);
router.get('/', discoveryLimiter, getVibeQueue);
router.get('/vibe', searchLimiter, getVibeQueue);
router.post('/more-like', postMoreLikeThis);
router.post('/dj', postDjSet);
router.post('/free-tonight', postFreeTonight);
router.post('/dealbreakers', postDealbreakers);
router.post('/green-flag-invite', postGreenFlagInvite);
router.get('/green-flags', getMyGreenFlags);
router.get('/date-checkins', getDueCheckins);
router.post('/date-checkins', postCheckin);

export default router;
