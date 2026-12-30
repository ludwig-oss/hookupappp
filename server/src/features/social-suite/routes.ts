import express from 'express';
import { authenticateToken, type AuthRequest } from '../../middleware/auth.js';
import { listActivities } from './activitiesCatalog.js';
import { askSocialGuide } from './aiGuide.js';
import {
  pingRadarLocation,
  readRadarProfile,
  scanRadar,
  simulateRadarNearby,
  updateRadarProfile,
} from './radarService.js';
import {
  addGlowupSuggestions,
  buildMakeoverGuide,
  completeGlowupDate,
  createGlowupChallenge,
  listGlowupForUser,
  listSavedActivityPlans,
  respondGlowup,
  saveIdeaPlan,
  voteGlowup,
} from './glowupService.js';

const router = express.Router();
router.use(authenticateToken);

router.get('/radar', async (req: AuthRequest, res) => {
  try {
    res.json(await readRadarProfile(req.userId!));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load radar profile.' });
  }
});

router.post('/radar', async (req: AuthRequest, res) => {
  try {
    res.json(await updateRadarProfile(req.userId!, req.body || {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not save radar profile.' });
  }
});

router.post('/radar/location', async (req: AuthRequest, res) => {
  try {
    res.json(await pingRadarLocation(req.userId!, req.body?.lat, req.body?.lon));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update radar location.' });
  }
});

router.get('/radar/scan', async (req: AuthRequest, res) => {
  try {
    res.json(await scanRadar(req.userId!));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not scan radar.' });
  }
});

router.post('/radar/simulate-nearby', async (req: AuthRequest, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Not available.' });
      return;
    }
    res.json(await simulateRadarNearby(req.userId!));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not simulate radar.' });
  }
});

router.get('/activities', (req, res) => {
  res.json({
    ideas: listActivities({
      category: typeof req.query.category === 'string' ? req.query.category : '',
      budget: typeof req.query.budget === 'string' ? req.query.budget : '',
    }),
  });
});

router.get('/activity-plans', async (req: AuthRequest, res) => {
  try {
    res.json({ plans: await listSavedActivityPlans(req.userId!) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load saved plans.' });
  }
});

router.post('/activity-plans', async (req: AuthRequest, res) => {
  try {
    res.json(await saveIdeaPlan(req.userId!, String(req.body?.ideaId || '')));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not save this plan.' });
  }
});

router.get('/glowup', async (req: AuthRequest, res) => {
  try {
    res.json({ challenges: await listGlowupForUser(req.userId!) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load glow-up dates.' });
  }
});

router.post('/glowup', async (req: AuthRequest, res) => {
  try {
    res.json(await createGlowupChallenge(req.userId!, String(req.body?.toUserId || ''), req.body?.suggestions));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not send the glow-up invite.' });
  }
});

router.post('/glowup/:id/respond', async (req: AuthRequest, res) => {
  try {
    res.json(await respondGlowup(req.userId!, req.params.id, Boolean(req.body?.accept)));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not respond.' });
  }
});

router.post('/glowup/:id/suggestions', async (req: AuthRequest, res) => {
  try {
    res.json(await addGlowupSuggestions(req.userId!, req.params.id, req.body?.suggestions));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not save suggestions.' });
  }
});

router.post('/glowup/:id/guide', async (req: AuthRequest, res) => {
  try {
    res.json(await buildMakeoverGuide(req.userId!, req.params.id));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not build the makeover guide.' });
  }
});

router.post('/glowup/:id/complete', async (req: AuthRequest, res) => {
  try {
    res.json(await completeGlowupDate(req.userId!, req.params.id));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not finish the date.' });
  }
});

router.post('/glowup/:id/verdict', async (req: AuthRequest, res) => {
  try {
    res.json(await voteGlowup(req.userId!, req.params.id, req.body?.vote));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not save the verdict.' });
  }
});

router.post('/guide/chat', async (req: AuthRequest, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    const scan = await scanRadar(req.userId!);
    const result = await askSocialGuide({
      message: message.slice(0, 2000),
      history: history
        .filter((item: { role?: string; content?: string }) => item?.role === 'user' || item?.role === 'assistant')
        .map((item: { role: 'user' | 'assistant'; content: string }) => ({
          role: item.role,
          content: String(item.content || '').slice(0, 2000),
        })),
      radarNearby: Boolean(scan.nearby?.nearby),
    });
    res.json({ ...result, radarNearby: Boolean(scan.nearby?.nearby) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Guide is unavailable.' });
  }
});

export default router;
