import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getRecap, getStatus } from '../controllers/recapController.js';

const router = express.Router();

router.use(authenticateToken);
router.get('/status', getStatus);
router.get('/', getRecap);

export default router;
