import express from 'express';
import {
  getAllCities,
  searchByCity,
  showInterest,
  getMyInterests,
  getMatches,
  respondInterest,
  setPreference,
  getMyPreference,
  searchPlaces,
  getPlaceUsers,
} from '../controllers/discoverController.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePhotoUnlocked } from '../middleware/requirePhotoUnlocked.js';
import { discoveryLimiter, searchLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// Public routes
router.get('/cities', discoveryLimiter, getAllCities);
router.get('/city', discoveryLimiter, searchByCity);
router.get('/places', searchLimiter, searchPlaces);

// Authenticated routes (signup onboarding can set preferences before email/phone verification)
router.use(authenticateToken);
router.post('/preference', setPreference);
router.get('/preference', getMyPreference);

router.get('/matches', getMatches);
router.post('/interest', requirePhotoUnlocked, showInterest);
router.get('/interests', getMyInterests);
router.post('/interest/respond', requirePhotoUnlocked, respondInterest);
router.get('/places/:placeId/users', discoveryLimiter, getPlaceUsers);

export default router;

