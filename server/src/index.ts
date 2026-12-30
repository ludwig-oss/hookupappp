import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import { getAllUsers } from './models/user.js';
import { seedRegistryFromUsers } from './models/usernameRegistry.js';

// Load .env – try multiple locations so we always find server/.env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPaths = [
  path.join(process.cwd(), '.env'),                    // same folder as "current directory" when you run npm
  path.join(__dirname, '..', '.env'),                   // server folder (when entry is server/src/index.ts)
  path.join(process.cwd(), 'server', '.env'),          // project root → server/.env
];
let loaded: { error?: Error } = { error: new Error('not tried') };
for (const envPath of envPaths) {
  loaded = dotenv.config({ path: envPath });
  if (!loaded.error) {
    console.log('✓ Loaded .env from', envPath);
    break;
  }
}
if (loaded.error) {
  console.warn('⚠ .env not found. Tried:', envPaths.join(' | '));
}
// Local-only: `npm run dev:sim` injects worldwide in-memory mocks (never written to disk).
if (process.env.npm_lifecycle_event === 'dev:sim' || process.env.npm_lifecycle_event === 'dev:server:sim') {
  process.env.SIMULATOR = '1';
}
import profileRoutes from './routes/profile.js';
import accountRoutes from './routes/account.js';
import chatRoutes from './routes/chat.js';
import matchRoutes from './routes/matches.js';
import improvementRoutes from './routes/improvement.js';
import nearbyRoutes from './routes/nearby.js';
import discoverRoutes from './routes/discover.js';
import safetyRoutes from './routes/safety.js';
import postsRoutes from './routes/posts.js';
import settingsRoutes from './routes/settings.js';
import gamificationRoutes from './routes/gamification.js';
import reportsRoutes from './routes/reports.js';
import verificationRoutes from './routes/verification.js';
import premiumRoutes from './routes/premium.js';
import compatibilityRoutes from './routes/compatibility.js';
import connectionsRoutes from './routes/connections.js';
import activityRoutes from './routes/activity.js';
import ratingsRoutes from './routes/ratings.js';
import reviewsRoutes from './routes/reviews.js';
import speedDateRoutes from './routes/speedDate.js';
import datingBattleRoutes from './routes/datingBattle.js';
import scoutRoutes from './routes/scout.js';
import chatEngagementRoutes from './routes/chatEngagement.js';
import healthResultsRoutes from './routes/health.js';
import eventsRoutes from './routes/events.js';
import relationshipRoutes from './routes/relationship.js';
import connectionJourneyRoutes from './routes/connectionJourney.js';
import aiGuideRoutes from './routes/aiGuides.js';
import notificationsRoutes from './routes/notifications.js';
import walkMatchRoutes from './routes/walkMatch.js';
import schoolRoutes from './routes/school.js';
import datingAdviceRoutes from './routes/datingAdvice.js';
import adminRoutes from './routes/admin.js';
import translateRoutes from './routes/translate.js';
import anonymousConfessionRoutes from './routes/anonymousConfession.js';
import textingHelpRoutes from './routes/textingHelp.js';
import dateMatchRoutes from './routes/dateMatch.js';
import fashionRoutes from './routes/fashion.js';
import appearanceRoutes from './routes/appearance.js';
import hairstyleRoutes from './routes/hairstyles.js';
import styleDropRoutes from './routes/styleDrops.js';
import intimacyRoutes from './routes/intimacy.js';
import guideHelpRoutes from './routes/guideHelp.js';
import stripeRoutes from './routes/stripe.js';
import recapRoutes from './routes/recap.js';
import mechanicsRoutes from './routes/mechanics.js';
import supportRoutes from './routes/support.js';
import vibeRoutes from './routes/vibe.js';
import pulseRoutes from './routes/pulse.js';
import configRoutes from './routes/config.js';
import staffRoutes from './routes/staff.js';
import sceneHubRoutes from './routes/sceneHub.js';
import securityRoutes from './routes/security.js';
import circleHubRoutes from './routes/circleHub.js';
import sharedStreaksRoutes from './routes/sharedStreaks.js';
import voiceSpeedDateRoutes from './routes/voiceSpeedDate.js';
import videoDiscoveryRoutes from './routes/videoDiscovery.js';
import matchHealthRoutes from './routes/matchHealth.js';
import studioMediaRoutes from './routes/studioMedia.js';
import socialSuiteRoutes from './features/social-suite/routes.js';
import { runSchema } from './db/index.js';
import { dbContext, getDbContext, runWithSystem } from './db/context.js';
import { apiLimiter } from './middleware/rateLimit.js';

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';
const frontendUrl = process.env.FRONTEND_URL?.trim() || '';

/** Render / reverse proxy + Vercel API proxy forward X-Forwarded-For. Without this, rate limits see one IP and block signups. */
if (isProduction) {
  app.set('trust proxy', true);
}

if (isProduction && !process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET must be set in production. Set it in server/.env');
  process.exit(1);
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!isProduction) {
        callback(null, true);
        return;
      }
      if (!origin) {
        callback(null, true);
        return;
      }
      try {
        const host = new URL(origin).hostname;
        // Render-only single-service deploy: if FRONTEND_URL isn't set, allow browser origins
        // (same-origin on Render + custom domains). This avoids blocking signup/login due to CORS.
        if (!frontendUrl) {
          callback(null, true);
          return;
        }
        if (frontendUrl && origin === frontendUrl) {
          callback(null, true);
          return;
        }
        if (host === 'localhost' || host.endsWith('.vercel.app')) {
          callback(null, true);
          return;
        }
        if (host === 'hookupapp.dev' || host.endsWith('.hookupapp.dev')) {
          callback(null, true);
          return;
        }
        if (frontendUrl) {
          try {
            const allowedHost = new URL(frontendUrl).hostname.toLowerCase();
            if (host === allowedHost || host.endsWith(`.${allowedHost}`)) {
              callback(null, true);
              return;
            }
          } catch {
            /* ignore */
          }
        }
        callback(new Error('Not allowed by CORS'));
      } catch {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

/** Anonymous requests may read public rows only. Signed-in and admin middleware replace this context. */
app.use((_req, _res, next) => {
  if (getDbContext()) return next();
  dbContext.run({ mode: 'public' }, () => next());
});

/** Auth first so signup/login are not starved by the general /api bucket during onboarding. */
app.use('/api/auth', authRoutes);
app.use('/api', apiLimiter);
app.use('/api/profile', profileRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/improvement', improvementRoutes);
app.use('/api/nearby', nearbyRoutes);
app.use('/api/discover', discoverRoutes);
app.use('/api/safety', safetyRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/compatibility', compatibilityRoutes);
app.use('/api/connections', connectionsRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/ratings', ratingsRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/speed-date', speedDateRoutes);
app.use('/api/dating-battle', datingBattleRoutes);
app.use('/api/scout', scoutRoutes);
app.use('/api/chat-engagement', chatEngagementRoutes);
app.use('/api/health-results', healthResultsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/relationship', relationshipRoutes);
app.use('/api/connection-journey', connectionJourneyRoutes);
app.use('/api/ai-guides', aiGuideRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/walk-match', walkMatchRoutes);
app.use('/api/school', schoolRoutes);
app.use('/api/advice', datingAdviceRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/confession', anonymousConfessionRoutes);
app.use('/api/texting-help', textingHelpRoutes);
app.use('/api/date-match', dateMatchRoutes);
app.use('/api/fashion', fashionRoutes);
app.use('/api/appearance', appearanceRoutes);
app.use('/api/hairstyles', hairstyleRoutes);
app.use('/api/style-drops', styleDropRoutes);
app.use('/api/intimacy', intimacyRoutes);
app.use('/api/guide-help', guideHelpRoutes);
app.use('/api/stripe', stripeRoutes);
app.use('/api/recap', recapRoutes);
app.use('/api/mechanics', mechanicsRoutes);
app.use('/api/vibe', vibeRoutes);
app.use('/api/pulse', pulseRoutes);
app.use('/api/config', configRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/hub', sceneHubRoutes);
app.use('/api/circle', circleHubRoutes);
app.use('/api/streaks', sharedStreaksRoutes);
app.use('/api/voice-speed', voiceSpeedDateRoutes);
app.use('/api/video-discovery', videoDiscoveryRoutes);
app.use('/api/match-health', matchHealthRoutes);
app.use('/api/studio', studioMediaRoutes);
app.use('/api/social-suite', socialSuiteRoutes);
app.use('/api', securityRoutes);
app.use('/api', supportRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

if (isProduction) {
  const clientDistCandidates = [
    path.join(process.cwd(), 'client', 'dist'),
    path.join(process.cwd(), '..', 'client', 'dist'),
    path.join(__dirname, '..', '..', 'client', 'dist'),
  ];
  const clientDist = clientDistCandidates.find(p => existsSync(p));
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    console.warn('client/dist not found – run "npm run build" from project root to serve the app from this server');
  }
}

// So you can confirm SMTP/Twilio are loaded (no secrets returned)
app.get('/api/email-status', (req, res) => {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER?.trim();
  const smtpKeys = Object.keys(process.env).filter(k => k.startsWith('SMTP_'));
  res.json({
    smtp: !!(smtpUser && smtpPass),
    smtpUser: smtpUser ? smtpUser.replace(/(.).*(@.*)/, '$1***$2') : null,
    smtpKeysFound: smtpKeys,
    hint: !smtpUser && !smtpPass && smtpKeys.length === 0
      ? 'No SMTP_* env vars. Add SMTP_USER and SMTP_PASS to server/.env (exact names, no spaces around =) and restart.'
      : !smtpUser || !smtpPass
        ? 'SMTP_USER and SMTP_PASS must both be set. Check for typos or spaces in server/.env'
        : null,
    twilio: !!(twilioSid && twilioToken && twilioPhone),
  });
});

/** Sign-in only builds a provider URL. Do not wait on the database before accepting that request. */
async function bootAfterListen() {
  if (process.env.DATABASE_URL) {
    try {
      await runWithSystem(() => runSchema());
      console.log('✓ PostgreSQL schema + RLS policies ensured');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('⚠ PostgreSQL not reachable — using JSON files for now.');
      console.warn('  Start DB: docker compose up -d   (see docker-compose.yml)');
      console.warn('  Error:', msg);
      delete process.env.DATABASE_URL;
    }
  }
  try {
    await runWithSystem(async () => {
      const users = await getAllUsers();
      const n = await seedRegistryFromUsers(users);
      if (n > 0) console.log(`✓ Locked ${n} existing usernames (never re-used)`);
    });
  } catch {
    /* non-fatal */
  }
  try {
    const { ensureSimulatorStarted, isSimulatorEnabled } = await import('./simulator/runtime.js');
    if (isSimulatorEnabled()) {
      ensureSimulatorStarted();
    } else {
      const { purgeSimulatorInteractions } = await import('./simulator/interactions.js');
      await purgeSimulatorInteractions();
    }
  } catch {
    /* non-fatal */
  }
  void import('./models/sharedStreaks.js').then(({ expireOverdueStreaks, rotateMonthlyActivities }) => {
    const tick = () => {
      void runWithSystem(() => rotateMonthlyActivities()).catch((err) => console.error('Streak month rotate:', err));
      void runWithSystem(() => expireOverdueStreaks()).catch((err) => console.error('Streak expiry:', err));
    };
    tick();
    setInterval(tick, 15 * 60 * 1000);
  }).catch(() => {});
  void import('./models/dateMatch.js').then(({ settleGuideLawyerCuts, closeExpiredLawyerRooms }) => {
    const settle = () => {
      void runWithSystem(() => closeExpiredLawyerRooms()).catch(() => {});
      void runWithSystem(() => settleGuideLawyerCuts()).catch((err) => console.error('Lawyer cut settle:', err));
    };
    settle();
    setInterval(settle, 6 * 60 * 60 * 1000);
  }).catch(() => {});
  void import('./models/matchHealth.js').then(({ tickMatchHealthAlarms }) => {
    const tick = () => {
      void runWithSystem(() => tickMatchHealthAlarms()).catch((err) => console.error('Match health alarms:', err));
    };
    tick();
    setInterval(tick, 5 * 60 * 1000);
  }).catch(() => {});
}

function start() {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    console.log('  SMTP_USER:', smtpUser ? smtpUser.replace(/(.).*(@.*)/, '$1***$2') + ' (len ' + smtpUser.length + ')' : 'NOT SET');
    console.log('  SMTP_PASS:', smtpPass ? '*** (len ' + smtpPass.length + ')' : 'NOT SET');
    if (smtpUser && smtpPass) {
      console.log('✓ SMTP configured – emails will be sent to users');
    } else {
      console.log('⚠ SMTP NOT configured – put SMTP_USER and SMTP_PASS in server/.env (no spaces around =) and restart');
    }
    const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    if (twilioSid && process.env.TWILIO_AUTH_TOKEN?.trim() && process.env.TWILIO_PHONE_NUMBER?.trim()) {
      console.log('✓ Twilio configured – SMS will be sent to phones');
    } else {
      console.log('⚠ Twilio not configured – verification codes by phone only in server console');
    }
    if (process.env.DATABASE_URL) console.log('✓ PostgreSQL (DATABASE_URL) – users, posts, chat use DB');
    console.log('  Check config: http://localhost:' + PORT + '/api/email-status');
  });
  void bootAfterListen();
}
start();

