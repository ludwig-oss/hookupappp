import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getDoubleDate,
  getMissedVibes,
  getMomentumStatus,
  getProfileReactions,
  getSceneStatus,
  postCampusVerify,
  postDoubleDate,
  postDoubleDateRespond,
  postMissedVibe,
  postMomentumAction,
  postProfileReaction,
  postSceneChallenge,
  postSceneChallengeRespond,
  postSceneCheckIn,
  postSceneClear,
  postStreakFreeze,
} from '../controllers/sceneHubController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/momentum', getMomentumStatus);
router.post('/momentum', postMomentumAction);
router.post('/momentum/freeze', postStreakFreeze);

router.get('/scene', getSceneStatus);
router.post('/scene', postSceneCheckIn);
router.post('/scene/clear', postSceneClear);
router.post('/scene/challenge', postSceneChallenge);
router.post('/scene/challenge/:id', postSceneChallengeRespond);
router.post('/campus', postCampusVerify);

router.post('/missed', postMissedVibe);
router.get('/missed', getMissedVibes);
router.post('/reaction', postProfileReaction);
router.get('/reaction/:userId', getProfileReactions);
router.get('/double-date', getDoubleDate);
router.post('/double-date', postDoubleDate);
router.post('/double-date/:id', postDoubleDateRespond);

export default router;
