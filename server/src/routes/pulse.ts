import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getPulseStatus, postFeatureFeedback, postPulseDismiss, postSessionPing } from '../controllers/pulseController.js';

const router = express.Router();
router.use(authenticateToken);
router.post('/session', postSessionPing);
router.get('/status', getPulseStatus);
router.post('/feedback', postFeatureFeedback);
router.post('/dismiss', postPulseDismiss);

export default router;
