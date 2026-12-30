import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import {
  createUser,
  findUserForGoogle,
  getAllUsers,
  getUserByEmail,
  getUserById,
  getUserByUsername,
  updateUserProfile,
  type User,
} from '../models/user.js';
import { isUsernameReserved, reserveUsername } from '../models/usernameRegistry.js';
import { ensureFounderAdmin, isFounderUser } from '../models/founder.js';

const JWT_EXPIRES_IN = '30d';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return secret || 'dev-only-secret-do-not-use-in-production';
}

function frontendBase(): string {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function isRenderHost(url: string): boolean {
  try {
    const host = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.toLowerCase();
    return host.includes('onrender.com');
  } catch {
    return false;
  }
}

function parseHttpOrigin(raw: string): string {
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return `${u.protocol}//${u.host}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function isAllowedOAuthOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host === 'hookupapp.dev' || host.endsWith('.hookupapp.dev')) return true;
    if (host.endsWith('.vercel.app')) return true;
    const frontend = parseHttpOrigin(process.env.FRONTEND_URL || '');
    if (frontend && origin === frontend) return true;
    const extra = parseHttpOrigin(process.env.OAUTH_CALLBACK_BASE || '');
    if (extra && origin === extra) return true;
    return false;
  } catch {
    return false;
  }
}

function safeAppOrigin(origin: string | undefined, fallback: string): string {
  const parsed = parseHttpOrigin(origin || '');
  if (parsed && isAllowedOAuthOrigin(parsed) && !isRenderHost(parsed)) return parsed;
  return fallback.replace(/\/+$/, '');
}

/** Public app URL — never send users to Render's cold-start splash for OAuth. */
function oauthCallbackBase(req: Request): string {
  const frontend = (process.env.FRONTEND_URL || '').replace(/\/+$/, '');
  if (frontend && !isRenderHost(frontend)) return frontend;

  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  const inferred = host ? `${proto}://${host}`.replace(/\/+$/, '') : '';
  if (inferred && !isRenderHost(inferred)) return inferred;

  const configured = (process.env.OAUTH_CALLBACK_BASE || '').replace(/\/+$/, '');
  if (configured && !isRenderHost(configured)) return configured;
  if (configured) return configured;

  return inferred || frontend || frontendBase();
}

function originFromRequest(req: Request): string {
  const candidates = [
    String(req.query.return_origin || ''),
    String(req.headers.origin || ''),
    String(req.headers.referer || ''),
  ];
  for (const c of candidates) {
    if (!c) continue;
    const origin = parseHttpOrigin(c);
    if (origin && isAllowedOAuthOrigin(origin) && !isRenderHost(origin)) return origin;
  }
  return oauthCallbackBase(req);
}

/** Public Web client ID — not a secret. Used when Render env is missing so phones can still sign in. */
const PUBLIC_GOOGLE_WEB_CLIENT_ID =
  '20879117427-ksgnef8b8dlnmv8h2d9a2403ihcrb18f.apps.googleusercontent.com';

/** Android client for package app.hookup.mobile. Public. ID tokens from this client may sign in. */
const PUBLIC_GOOGLE_ANDROID_CLIENT_ID =
  '20879117427-hd3mrt9m2uaam4vn9gc5k5pm4uvatu9b.apps.googleusercontent.com';

/** iOS client for bundle ID app.hookup.mobile. Public. ID tokens from this client may sign in. */
const PUBLIC_GOOGLE_IOS_CLIENT_ID =
  '20879117427-c0j7dsqd3i4nq8p0rui118536di5aqr5.apps.googleusercontent.com';

function googleWebClientId(): string {
  return process.env.GOOGLE_CLIENT_ID?.trim() || PUBLIC_GOOGLE_WEB_CLIENT_ID;
}

function googleIdTokenAudienceOk(aud: string | string[] | undefined): boolean {
  const values = (Array.isArray(aud) ? aud : aud ? [aud] : []).map((value) => String(value || '').trim()).filter(Boolean);
  const allowed = new Set(
    [
      googleWebClientId(),
      PUBLIC_GOOGLE_WEB_CLIENT_ID,
      PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      PUBLIC_GOOGLE_IOS_CLIENT_ID,
      process.env.GOOGLE_ANDROID_CLIENT_ID?.trim() || '',
      process.env.GOOGLE_IOS_CLIENT_ID?.trim() || '',
    ].filter(Boolean)
  );
  return values.some((value) => allowed.has(value));
}

function parseOAuthState(state: string): { o?: string; nonce?: string; i?: string } {
  try {
    return JSON.parse(Buffer.from(String(state || ''), 'base64url').toString('utf8')) as {
      o?: string;
      nonce?: string;
      i?: string;
    };
  } catch {
    return {};
  }
}

/** Expo Go can only receive the session on exp:// or the app scheme, never as Google's redirect. */
function safeMobileReturn(raw: string): string {
  const value = raw.trim();
  if (!value || value.length > 500) return '';
  try {
    const url = new URL(value);
    if (url.username || url.password) return '';
    const scheme = url.protocol.replace(/:$/, '').toLowerCase();
    if (scheme !== 'exp' && scheme !== 'exps' && scheme !== 'hookup' && scheme !== 'app.hookup.mobile') return '';
    return url.toString();
  } catch {
    return '';
  }
}

function encodeOAuthState(origin: string, nonce?: string, intent: OAuthIntent = 'signup', appReturn?: string): string {
  return Buffer.from(
    JSON.stringify({
      n: uuidv4(),
      o: origin,
      nonce: nonce || uuidv4(),
      i: intent,
      ...(appReturn ? { a: appReturn } : {}),
    }),
    'utf8'
  ).toString('base64url');
}

function intentFromRequest(req: Request): OAuthIntent {
  const fromState = parseOAuthState(String(req.query.state || req.body?.state || '')).i;
  if (fromState === 'login' || fromState === 'signup') return fromState;
  return oauthIntent(req.body?.intent || req.query.intent);
}

function originFromOAuthState(state: string, req: Request): string {
  return safeAppOrigin(parseOAuthState(state).o, originFromRequest(req));
}

/** OAuth providers redirect here (Vercel / localhost app) — bridge page wakes API then hits /api/auth/.../callback */
function oauthReturnRedirectUri(provider: 'google' | 'facebook' | 'apple', origin: string): string {
  return `${origin.replace(/\/+$/, '')}/auth/oauth-return/${provider}`;
}

function missingOAuthVarsMessage(label: string, vars: string[]): string {
  return `${label} is not configured yet. Set ${vars.join(' and ')} on the server, then try again.`;
}

type OAuthIntent = 'login' | 'signup';

function oauthIntent(value: unknown): OAuthIntent {
  return value === 'login' ? 'login' : 'signup';
}

function clientWantsJson(req: Request): boolean {
  if (String(req.query.format || '') === 'json') return true;
  return String(req.headers.accept || '').includes('application/json');
}

function isGoogleHostedPhoto(url: string | null | undefined): boolean {
  return /googleusercontent|ggpht\.com/i.test(String(url || ''));
}

function accountReady(user: User): boolean {
  if (user.profileSetupComplete) return true;
  const gender = String(user.gender || '').toLowerCase();
  const picture = String(user.profilePicture || '');
  const ownPhoto = Boolean(picture) && !isGoogleHostedPhoto(picture);
  if (!ownPhoto) return false;
  if (gender === 'female' || gender === 'male') return true;
  return Boolean(String(user.city || '').trim());
}

function toClientUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    username: user.username,
    profilePicture: user.profilePicture ?? null,
    profileSetupComplete: Boolean(user.profileSetupComplete),
    emailVerified: Boolean(user.emailVerified),
    improvementCategories: Array.isArray(user.improvementCategories) ? user.improvementCategories : [],
    phoneNumber: user.phoneNumber ?? null,
    age: user.age,
    country: user.country,
    city: user.city,
    hasBackupPassword: Boolean(user.backupPasswordHash),
    hasGoogleAuth: Boolean(user.googleId),
    role: isFounderUser(user) || user.role === 'ADMIN' ? 'ADMIN' : user.role === 'GUIDE' ? 'GUIDE' : 'USER',
    isAppGuide: isFounderUser(user) || user.role === 'GUIDE' || user.role === 'ADMIN',
  };
}

async function issueTokenAndRedirect(req: Request, res: Response, user: User, origin?: string) {
  const sessionUser = await ensureFounderAdmin(user);
  const token = jwt.sign({ userId: sessionUser.id, email: sessionUser.email, tokenVersion: sessionUser.tokenVersion || 0 }, getJwtSecret(), {
    expiresIn: JWT_EXPIRES_IN,
  });
  const setup = accountReady(sessionUser) ? '1' : '0';
  if (clientWantsJson(req)) {
    return res.json({ token, setup, user: toClientUser({ ...sessionUser, profileSetupComplete: setup === '1' }) });
  }
  const base = safeAppOrigin(origin, frontendBase());
  const dest = `${base}/auth/callback?token=${encodeURIComponent(token)}&setup=${setup}`;
  res.redirect(302, dest);
}

function redirectError(req: Request, res: Response, message: string, origin?: string) {
  if (clientWantsJson(req)) {
    return res.status(400).json({ error: message });
  }
  const base = safeAppOrigin(origin, frontendBase());
  res.redirect(302, `${base}/login?mode=login&oauth_error=${encodeURIComponent(message)}`);
}

async function reopenGoogleUser(user: User): Promise<User> {
  if (accountReady(user) && !user.profileSetupComplete) {
    await updateUserProfile(user.id, { profileSetupComplete: true });
    return (await getUserById(user.id)) || { ...user, profileSetupComplete: true };
  }
  return user;
}

async function findByFacebookId(facebookId: string): Promise<User | null> {
  const users = await getAllUsers();
  const hit = users.find((u) => (u as any).facebookId === facebookId);
  return hit ? ((await getUserById(hit.id)) as User) : null;
}

async function findByAppleId(appleId: string): Promise<User | null> {
  const users = await getAllUsers();
  const hit = users.find((u) => (u as any).appleId === appleId);
  return hit ? ((await getUserById(hit.id)) as User) : null;
}

async function uniqueUsername(base: string): Promise<string> {
  let clean = base.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16) || 'user';
  if (clean.length < 3) clean = `user${clean}`;
  let candidate = clean;
  let i = 0;
  while ((await getUserByUsername(candidate)) || (await isUsernameReserved(candidate))) {
    i += 1;
    candidate = `${clean.slice(0, 12)}${i}`;
  }
  return candidate;
}

function displayFirstName(raw: string): string {
  const first = raw.trim().split(/\s+/)[0] || '';
  return first.slice(0, 6);
}

async function linkExistingGoogle(user: User, providerId: string, picture?: string | null, googleName?: string): Promise<User> {
  const patch: Partial<User> = {};
  if (!user.googleId) patch.googleId = providerId;
  // Web, iPhone, and Android each issue a different Google subject for the same mailbox.
  const known = new Set(
    [...(Array.isArray(user.googleIds) ? user.googleIds : []), user.googleId || '']
      .map((id) => String(id || '').trim())
      .filter(Boolean)
  );
  if (providerId && !known.has(providerId)) {
    known.add(providerId);
    patch.googleIds = [...known].slice(-8);
  }
  if (picture && !user.profilePicture) patch.profilePicture = picture;
  const current = user.name || googleName || '';
  if (current.includes(' ') || current.length > 6) {
    const short = displayFirstName(current);
    if (short && short !== user.name) patch.name = short;
  }
  const saved = Object.keys(patch).length ? (await updateUserProfile(user.id, patch)) || user : user;
  return reopenGoogleUser(saved);
}

async function upsertOAuthUser(opts: {
  provider: 'google' | 'facebook' | 'apple';
  providerId: string;
  email: string;
  name: string;
  picture?: string | null;
  /** Google always creates a missing account. Other providers can refuse a first login. */
  createIfMissing?: boolean;
}): Promise<User | null> {
  const { provider, providerId, email, name, picture } = opts;
  const createIfMissing = opts.createIfMissing !== false;
  if (provider === 'google') {
    const existing = await findUserForGoogle(providerId, email.toLowerCase());
    if (existing) return linkExistingGoogle(existing, providerId, picture, name);
  }

  const existingByProvider =
    provider === 'facebook'
      ? await findByFacebookId(providerId)
      : provider === 'apple'
        ? await findByAppleId(providerId)
        : null;
  if (existingByProvider) {
    if (picture && !existingByProvider.profilePicture) {
      await updateUserProfile(existingByProvider.id, { profilePicture: picture });
    }
    return (await getUserById(existingByProvider.id)) || existingByProvider;
  }

  if (email) {
    const byEmail = await getUserByEmail(email.toLowerCase());
    if (byEmail && provider === 'google') return linkExistingGoogle(byEmail, providerId, picture, name);
    if (byEmail && provider !== 'google') {
      const patch: Partial<User> = {
        emailVerified: true,
        ...(picture && !byEmail.profilePicture ? { profilePicture: picture } : {}),
      };
      const idKey = provider === 'facebook' ? 'facebookId' : 'appleId';
      (patch as any)[idKey] = providerId;
      await updateUserProfile(byEmail.id, patch);
      return (await getUserById(byEmail.id)) || byEmail;
    }
  }

  if (!createIfMissing) return null;

  const username = await uniqueUsername((email || name || 'user').split('@')[0]);
  const randomPass = await bcrypt.hash(uuidv4() + providerId, 10);
  try {
    const user = await createUser({
      email: email || `${provider}_${providerId}@oauth.local`,
      password: randomPass,
      name: displayFirstName(name) || username.slice(0, 6),
      username,
      improvementCategories: ['dating-apps'],
      passwordHint1: 'oauth',
      passwordHint2: 'oauth',
      passwordHint3: 'oauth',
    });
    await reserveUsername(username, user.id);
    const idPatch =
      provider === 'google'
        ? ({ googleId: providerId } as any)
        : provider === 'facebook'
          ? ({ facebookId: providerId } as any)
          : ({ appleId: providerId } as any);
    await updateUserProfile(user.id, {
      emailVerified: true,
      pinAuth: false,
      profileSetupComplete: false,
      profilePicture: picture || null,
      ...idPatch,
    });
    return (await getUserById(user.id)) || user;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg !== 'USERNAME_TAKEN' && !/duplicate|unique/i.test(msg)) throw err;
    const again = email ? await getUserByEmail(email.toLowerCase()) : null;
    if (again && provider === 'google') return linkExistingGoogle(again, providerId, picture, name);
    if (again) return again;
    throw err;
  }
}

export function oauthStatus(_req: Request, res: Response) {
  res.json({
    google: Boolean(googleWebClientId()),
    facebook: Boolean(process.env.FACEBOOK_APP_ID?.trim() && process.env.FACEBOOK_APP_SECRET?.trim()),
    apple: Boolean(process.env.APPLE_CLIENT_ID?.trim() && process.env.APPLE_TEAM_ID?.trim()),
  });
}

export function startGoogle(req: Request, res: Response) {
  const origin = originFromRequest(req);
  const clientId = googleWebClientId();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId) {
    return redirectError(req, res, 'Google sign-in is unavailable. Try username + PIN.', origin);
  }
  const redirectUri = oauthReturnRedirectUri('google', origin);
  const nonce = uuidv4();
  const appReturn = safeMobileReturn(String(req.query.app_return || ''));
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', encodeOAuthState(origin, nonce, oauthIntent(req.query.intent), appReturn));
  if (secret) {
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('access_type', 'online');
    url.searchParams.set('include_granted_scopes', 'true');
  } else {
    // No client secret on the host. A URL hash is dropped by phone browsers, so production
    // posts the token. Local Vite still uses the hash because it has no POST handler.
    url.searchParams.set('response_type', 'id_token');
    url.searchParams.set('nonce', nonce);
    const local = /localhost|127\.0\.0\.1/.test(origin);
    url.searchParams.set('response_mode', local ? 'fragment' : 'form_post');
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  if (clientWantsJson(req)) return res.json({ url: url.toString() });
  res.redirect(302, url.toString());
}

async function googleProfileFromIdToken(idToken: string, expectedNonce?: string) {
  const tokenRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  const payload = (await tokenRes.json()) as {
    error?: string;
    aud?: string | string[];
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    picture?: string;
    nonce?: string;
  };
  if (!tokenRes.ok || payload.error || !payload.sub) {
    throw new Error('Google sign-in expired. Tap Sign in with Google again.');
  }
  if (!googleIdTokenAudienceOk(payload.aud)) {
    throw new Error('Google sign-in did not match this app.');
  }
  const iss = String(payload.iss || '');
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') {
    throw new Error('Google sign-in did not match this app.');
  }
  if (expectedNonce && payload.nonce && payload.nonce !== expectedNonce) {
    throw new Error('Google sign-in expired. Tap Sign in with Google again.');
  }
  const verified = payload.email_verified === true || payload.email_verified === 'true';
  if (!payload.email || !verified) {
    throw new Error('Google did not share a verified Gmail. Allow email access and try again.');
  }
  return {
    id: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || 'Google User',
    picture: payload.picture || null,
  };
}

export async function googleIdToken(req: Request, res: Response) {
  try {
    const idToken = String(req.body?.idToken || req.body?.credential || req.query.id_token || '').trim();
    if (!idToken) {
      return res.status(400).json({ error: 'Google did not return a sign-in token.' });
    }
    const nonce = parseOAuthState(String(req.body?.state || req.query.state || '')).nonce;
    const profile = await googleProfileFromIdToken(idToken, nonce);
    const createIfMissing = intentFromRequest(req) !== 'login';
    const user = await upsertOAuthUser({
      provider: 'google',
      providerId: profile.id,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
      createIfMissing,
    });
    if (!user) {
      return res.status(400).json({
        error: createIfMissing
          ? 'Could not create your Hook Up account. Try Google again.'
          : 'This Google account is not linked to your Hook Up profile. Sign in with the username or email you used when you signed up.',
      });
    }
    const sessionUser = await ensureFounderAdmin(user);
    const ready = accountReady(sessionUser);
    const token = jwt.sign({ userId: sessionUser.id, email: sessionUser.email, tokenVersion: sessionUser.tokenVersion || 0 }, getJwtSecret(), {
      expiresIn: JWT_EXPIRES_IN,
    });
    return res.json({
      token,
      setup: ready ? '1' : '0',
      user: toClientUser({ ...sessionUser, profileSetupComplete: ready }),
    });
  } catch (e: any) {
    console.error('Google ID token error:', e);
    return res.status(400).json({ error: e.message || 'Google sign-in failed' });
  }
}

export async function googleCallback(req: Request, res: Response) {
  const origin = originFromOAuthState(String(req.query.state || ''), req);
  try {
    const idToken = String(req.query.id_token || '').trim();
    if (idToken) {
      const nonce = parseOAuthState(String(req.query.state || '')).nonce;
      const profile = await googleProfileFromIdToken(idToken, nonce);
      const createIfMissing = intentFromRequest(req) !== 'login';
      const user = await upsertOAuthUser({
        provider: 'google',
        providerId: profile.id,
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
        createIfMissing,
      });
      if (!user) {
        return redirectError(
          req,
          res,
          createIfMissing
            ? 'Could not create your Hook Up account. Try Google again.'
            : 'This Google account is not linked to your Hook Up profile. Sign in with the username or email you used when you signed up.',
          origin
        );
      }
      return await issueTokenAndRedirect(req, res, user, origin);
    }

    const clientId = googleWebClientId();
    const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId) {
      return redirectError(req, res, 'Google sign-in is unavailable. Try username + PIN.', origin);
    }
    if (!secret) {
      return redirectError(req, res, 'Google sign-in needs another tap. Use Sign in with Google again.', origin);
    }
    const code = String(req.query.code || '');
    const err = String(req.query.error || '');
    if (err) return redirectError(req, res, err, origin);
    if (!code) return redirectError(req, res, 'Google did not return a code.', origin);

    const redirectUri = oauthReturnRedirectUri('google', origin);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: secret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return redirectError(req, res, tokenJson.error || 'Google token exchange failed', origin);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await profileRes.json()) as {
      id?: string;
      email?: string;
      name?: string;
      picture?: string;
      verified_email?: boolean;
    };
    if (!profile.id) return redirectError(req, res, 'Could not read Google profile', origin);

    if (!profile.email) {
      return redirectError(req, res, 'Google did not share your Gmail. Allow email access and try again.', origin);
    }

    const createIfMissing = intentFromRequest(req) !== 'login';
    const user = await upsertOAuthUser({
      provider: 'google',
      providerId: profile.id,
      email: profile.email.toLowerCase(),
      name: profile.name || 'Google User',
      picture: profile.picture || null,
      createIfMissing,
    });
    if (!user) {
      return redirectError(
        req,
        res,
        createIfMissing
          ? 'Could not create your Hook Up account. Try Google again.'
          : 'This Google account is not linked to your Hook Up profile. Sign in with the username or email you used when you signed up.',
        origin
      );
    }
    await issueTokenAndRedirect(req, res, user, origin);
  } catch (e: any) {
    console.error('Google OAuth error:', e);
    redirectError(req, res, e.message || 'Google sign-in failed', origin);
  }
}

export function startFacebook(req: Request, res: Response) {
  const origin = originFromRequest(req);
  const appId = process.env.FACEBOOK_APP_ID?.trim();
  const secret = process.env.FACEBOOK_APP_SECRET?.trim();
  if (!appId || !secret) {
    return redirectError(req, res, missingOAuthVarsMessage('Facebook sign-in', ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET']), origin);
  }
  const redirectUri = oauthReturnRedirectUri('facebook', origin);
  const url = new URL('https://www.facebook.com/v19.0/dialog/oauth');
  url.searchParams.set('client_id', appId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', encodeOAuthState(origin, undefined, oauthIntent(req.query.intent)));
  url.searchParams.set('scope', 'email,public_profile');
  if (clientWantsJson(req)) return res.json({ url: url.toString() });
  res.redirect(302, url.toString());
}

export async function facebookCallback(req: Request, res: Response) {
  const origin = originFromOAuthState(String(req.query.state || ''), req);
  try {
    const appId = process.env.FACEBOOK_APP_ID?.trim();
    const secret = process.env.FACEBOOK_APP_SECRET?.trim();
    if (!appId || !secret) {
      return redirectError(req, res, 'Facebook sign-in is not configured.', origin);
    }
    const code = String(req.query.code || '');
    const err = String(req.query.error_description || req.query.error || '');
    if (err) return redirectError(req, res, err, origin);
    if (!code) return redirectError(req, res, 'Facebook did not return a code.', origin);

    const redirectUri = oauthReturnRedirectUri('facebook', origin);
    const tokenUrl = new URL('https://graph.facebook.com/v19.0/oauth/access_token');
    tokenUrl.searchParams.set('client_id', appId);
    tokenUrl.searchParams.set('client_secret', secret);
    tokenUrl.searchParams.set('redirect_uri', redirectUri);
    tokenUrl.searchParams.set('code', code);
    const tokenRes = await fetch(tokenUrl.toString());
    const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: { message?: string } };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return redirectError(req, res, tokenJson.error?.message || 'Facebook token exchange failed', origin);
    }

    const profileUrl = new URL('https://graph.facebook.com/me');
    profileUrl.searchParams.set('fields', 'id,name,email,picture.type(large)');
    profileUrl.searchParams.set('access_token', tokenJson.access_token);
    const profileRes = await fetch(profileUrl.toString());
    const profile = (await profileRes.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };
    if (!profile.id) return redirectError(req, res, 'Could not read Facebook profile', origin);

    const user = await upsertOAuthUser({
      provider: 'facebook',
      providerId: profile.id,
      email: (profile.email || '').toLowerCase(),
      name: profile.name || 'Facebook User',
      picture: profile.picture?.data?.url || null,
      createIfMissing: intentFromRequest(req) !== 'login',
    });
    if (!user) {
      return redirectError(req, res, 'No Hook Up account for this sign-in. Tap Sign up — Sign in does not create a new one.', origin);
    }
    await issueTokenAndRedirect(req, res, user, origin);
  } catch (e: any) {
    console.error('Facebook OAuth error:', e);
    redirectError(req, res, e.message || 'Facebook sign-in failed', origin);
  }
}

export function startApple(req: Request, res: Response) {
  const origin = originFromRequest(req);
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  if (!clientId || !teamId) {
    return redirectError(req, res, missingOAuthVarsMessage('Apple Sign-In', ['APPLE_CLIENT_ID', 'APPLE_TEAM_ID']), origin);
  }
  const redirectUri = oauthReturnRedirectUri('apple', origin);
  const url = new URL('https://appleid.apple.com/auth/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('response_mode', 'query');
  url.searchParams.set('scope', 'name email');
  url.searchParams.set('state', encodeOAuthState(origin, undefined, oauthIntent(req.query.intent)));
  if (clientWantsJson(req)) return res.json({ url: url.toString() });
  res.redirect(302, url.toString());
}

export async function appleCallback(req: Request, res: Response) {
  const origin = originFromOAuthState(String(req.query.state || ''), req);
  try {
    const clientId = process.env.APPLE_CLIENT_ID?.trim();
    if (!clientId) {
      return redirectError(req, res, 'Apple Sign-In is not configured.', origin);
    }
    const code = String(req.query.code || '');
    const err = String(req.query.error || '');
    if (err) return redirectError(req, res, err, origin);
    if (!code) return redirectError(req, res, 'Apple did not return a code.', origin);

    // Production Apple token exchange requires a signed client_secret JWT (ES256).
    // When APPLE_KEY_ID + APPLE_PRIVATE_KEY are set, exchange the code; otherwise guide setup.
    const keyId = process.env.APPLE_KEY_ID?.trim();
    const privateKey = process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (!keyId || !privateKey) {
      return redirectError(req, res, 'Apple Sign-In needs APPLE_KEY_ID and APPLE_PRIVATE_KEY on the server. See OAUTH-SETUP.md.', origin);
    }

    const redirectUri = oauthReturnRedirectUri('apple', origin);
    const clientSecret = jwt.sign({}, privateKey, {
      algorithm: 'ES256',
      expiresIn: '5m',
      audience: 'https://appleid.apple.com',
      issuer: process.env.APPLE_TEAM_ID!.trim(),
      subject: clientId,
      keyid: keyId,
    });

    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = (await tokenRes.json()) as { id_token?: string; error?: string };
    if (!tokenRes.ok || !tokenJson.id_token) {
      return redirectError(req, res, tokenJson.error || 'Apple token exchange failed', origin);
    }

    const payload = jwt.decode(tokenJson.id_token) as { sub?: string; email?: string } | null;
    if (!payload?.sub) return redirectError(req, res, 'Could not read Apple profile', origin);

    const user = await upsertOAuthUser({
      provider: 'apple',
      providerId: payload.sub,
      email: (payload.email || '').toLowerCase(),
      name: 'Apple User',
      picture: null,
      createIfMissing: intentFromRequest(req) !== 'login',
    });
    if (!user) {
      return redirectError(req, res, 'No Hook Up account for this sign-in. Tap Sign up — Sign in does not create a new one.', origin);
    }
    await issueTokenAndRedirect(req, res, user, origin);
  } catch (e: any) {
    console.error('Apple OAuth error:', e);
    redirectError(req, res, e.message || 'Apple sign-in failed', origin);
  }
}
