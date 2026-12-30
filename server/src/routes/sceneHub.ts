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
import {
  getDanceState,
  postDanceAgree,
  postDanceEject,
  postDanceFollowup,
  postDanceMessage,
  postDanceMiss,
  postDanceMove,
  postDancePrompt,
  postDanceSmoke,
  postDanceStart,
  postDanceStyle,
  postDanceTalk,
} from '../controllers/dancePairController.js';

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
router.get('/dance', getDanceState);
router.post('/dance/start', postDanceStart);
router.post('/dance/:id/agree', postDanceAgree);
router.post('/dance/:id/style', postDanceStyle);
router.post('/dance/:id/move', postDanceMove);
router.post('/dance/:id/message', postDanceMessage);
router.post('/dance/:id/smoke', postDanceSmoke);
router.post('/dance/:id/talk', postDanceTalk);
router.post('/dance/:id/prompt', postDancePrompt);
router.post('/dance/:id/eject', postDanceEject);
router.post('/dance/:id/followup', postDanceFollowup);
router.post('/dance/:id/miss', postDanceMiss);
router.post('/campus', postCampusVerify);

router.post('/missed', postMissedVibe);
router.get('/missed', getMissedVibes);
router.post('/reaction', postProfileReaction);
router.get('/reaction/:userId', getProfileReactions);
router.get('/double-date', getDoubleDate);
router.post('/double-date', postDoubleDate);
router.post('/double-date/:id', postDoubleDateRespond);

export default router;
