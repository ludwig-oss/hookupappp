import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { requireStaffRole } from '../middleware/requireRole.js';
import {
  getMyRole,
  listFeedbackAdmin,
  listGuideInbox,
  patchFeedbackAdmin,
  patchReportStaff,
} from '../controllers/staffController.js';

const router = express.Router();
router.use(authenticateToken);
router.get('/me', getMyRole);
router.use(requireStaffRole);
router.get('/inbox', listGuideInbox);
router.get('/feedback', listFeedbackAdmin);
router.patch('/feedback/:id', patchFeedbackAdmin);
router.patch('/reports/:id', patchReportStaff);

export default router;
