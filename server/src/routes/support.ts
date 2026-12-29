import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getReviewGateStatus,
  getSupportHistory,
  postAppFeedback,
  postReviewMilestone,
  postReviewSentiment,
  postStoreReviewDone,
  postSupportChat,
  postSupportTicket,
} from '../controllers/supportController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/review-gate', getReviewGateStatus);
router.post('/review-gate/milestone', postReviewMilestone);
router.post('/review-gate/sentiment', postReviewSentiment);
router.post('/review-gate/store-done', postStoreReviewDone);
router.post('/feedback', postAppFeedback);
router.get('/support-chat', getSupportHistory);
router.post('/support-chat', postSupportChat);
router.post('/support-ticket', postSupportTicket);

export default router;
