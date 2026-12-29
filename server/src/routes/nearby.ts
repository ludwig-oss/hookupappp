import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { updateLocation, getNearbyUsers, sendBuzz, getBuzzInbox, respondBuzz } from '../controllers/nearbyController.js';
import { requirePhotoUnlocked } from '../middleware/requirePhotoUnlocked.js';
import { discoveryLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

router.use(authenticateToken);

router.post('/location', updateLocation);
router.get('/users', discoveryLimiter, getNearbyUsers);

router.post('/buzz', requirePhotoUnlocked, sendBuzz);
router.get('/buzz', getBuzzInbox);
router.post('/buzz/respond', requirePhotoUnlocked, respondBuzz);

export default router;







