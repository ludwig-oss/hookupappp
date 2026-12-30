import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getFeed,
  getPost,
  getReels,
  postComment,
  postDecide,
  postReel,
  postReelClear,
  postReelInteract,
  postVideo,
  postWatch,
} from '../controllers/videoDiscoveryController.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/feed', getFeed);
router.post('/posts', postVideo);
router.get('/posts/:id', getPost);
router.post('/posts/:id/comments', postComment);
router.post('/posts/:id/watch', postWatch);
router.post('/posts/:id/decide', postDecide);
router.get('/reels', getReels);
router.post('/reels', postReel);
router.post('/reels/matches/:otherUserId/interact', postReelInteract);
router.post('/reels/matches/:otherUserId/clear', postReelClear);

export default router;
