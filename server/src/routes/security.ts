import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getSignedMedia, revokeSessions } from '../controllers/securityController.js';

const router = express.Router();
router.get('/media/signed', getSignedMedia);
router.post('/security/revoke-sessions', authenticateToken, revokeSessions);

export default router;
