import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { requireStudioPublisher } from '../middleware/requireStudioPublisher.js';
import {
  getStudioFeed,
  getStudioPublisherStatus,
  patchStudioMedia,
  publishStudioMedia,
  removeStudioMedia,
  uploadStudioFile,
  useStudioMedia,
} from '../controllers/studioMediaController.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/publisher', getStudioPublisherStatus);
router.get('/media', getStudioFeed);
router.post('/media/:id/use', useStudioMedia);

router.post(
  '/upload-file',
  requireStudioPublisher,
  express.raw({ type: '*/*', limit: '100mb' }),
  uploadStudioFile
);
router.post('/media', requireStudioPublisher, publishStudioMedia);
router.patch('/media/:id', requireStudioPublisher, patchStudioMedia);
router.delete('/media/:id', requireStudioPublisher, removeStudioMedia);

export default router;
