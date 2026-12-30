import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getHealth,
  postAck,
  postOff,
  postPrefs,
  postSimulateIdle,
  postSnooze,
} from '../controllers/matchHealthController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/', getHealth);
router.post('/prefs', postPrefs);
router.post('/snooze', postSnooze);
router.post('/off', postOff);
router.post('/ack', postAck);
router.post('/simulate-idle', postSimulateIdle);

export default router;
