import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getPublicConfig } from '../controllers/configController.js';

const router = express.Router();
router.get('/', authenticateToken, getPublicConfig);

export default router;
