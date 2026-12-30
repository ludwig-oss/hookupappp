import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  listPendingSafetyReviews,
  getSafetyReviewDetail,
  decideSafetyReview,
  checkAdminAccess,
} from '../controllers/adminSafetyController.js';
import {
  listCoachApplications,
  approveCoachApplicationAdmin,
  rejectCoachApplicationAdmin,
} from '../controllers/adminCoachController.js';
import { listWithdrawalsAdmin, completeWithdrawalAdmin } from '../controllers/guideWalletController.js';
import { putAdminConfig } from '../controllers/configController.js';
import {
  listFeedbackAdmin,
  listSafetyQueue,
  patchFeedbackAdmin,
  patchReportStaff,
  searchUsersForRoles,
  setUserRole,
} from '../controllers/staffController.js';
import { getPendingAdmin, postDecideAdmin } from '../controllers/sharedStreaksController.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/access', checkAdminAccess);
router.get('/safety-reviews', listPendingSafetyReviews);
router.get('/safety-reviews/:planId', getSafetyReviewDetail);
router.post('/safety-reviews/:planId/decide', decideSafetyReview);

router.get('/coach-applications', listCoachApplications);
router.post('/coach-applications/approve', approveCoachApplicationAdmin);
router.post('/coach-applications/reject', rejectCoachApplicationAdmin);

router.get('/guide-withdrawals', listWithdrawalsAdmin);
router.post('/guide-withdrawals/complete', completeWithdrawalAdmin);

router.get('/users', searchUsersForRoles);
router.post('/roles', setUserRole);
router.get('/feedback', listFeedbackAdmin);
router.patch('/feedback/:id', patchFeedbackAdmin);
router.put('/config', putAdminConfig);
router.get('/safety-queue', listSafetyQueue);
router.patch('/reports/:id', patchReportStaff);
router.get('/streak-activities/pending', getPendingAdmin);
router.post('/streak-activities/:id/decide', postDecideAdmin);

export default router;
