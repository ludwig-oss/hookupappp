import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { requirePhotoUnlocked } from '../middleware/requirePhotoUnlocked.js';
import {
  getCapacity,
  getConversationMechanics,
  getIcebreakerOptions,
  getMechanicsStatus,
  getReferral,
  postArchive,
  postBlindReveal,
  postDateInvite,
  postDateInviteRespond,
  postMechanicsSettings,
  postPoseVerification,
  postProfileBoost,
  postRedeemReferral,
  postRevive,
} from '../controllers/mechanicsController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/status', getMechanicsStatus);
router.get('/capacity', getCapacity);
router.get('/referral', getReferral);
router.post('/referral/redeem', postRedeemReferral);
router.post('/boost', postProfileBoost);
router.post('/settings', postMechanicsSettings);
router.post('/verify-pose', postPoseVerification);
router.post('/archive', postArchive);
router.post('/revive', postRevive);
router.post('/blind-reveal', postBlindReveal);
router.post('/date-invite', requirePhotoUnlocked, postDateInvite);
router.post('/date-invite/respond', requirePhotoUnlocked, postDateInviteRespond);
router.get('/icebreaker/:otherUserId', getIcebreakerOptions);
router.get('/conversation/:otherUserId', getConversationMechanics);

export default router;
