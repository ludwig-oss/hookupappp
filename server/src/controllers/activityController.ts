import { Request, Response } from 'express';
import {
  getActiveUsersByRegion,
  sendInterest,
  acceptInterest,
  rejectInterest,
  getInterestsForUser,
  getInterestById,
  savePreCommProfile,
  getPreCommProfilesForInterest,
  canChatAfterPreComm,
  assertCanContinueActivityInterests,
  FREE_ACCEPTED_INTEREST_LIMIT,
  countAcceptedConnections,
} from '../models/activity.js';
import { getUserById, getAllUsers } from '../models/user.js';
import { ensureMatchConversation } from '../models/chat.js';
import { maskUserForViewer } from '../lib/celebMask.js';
import { getNDAByInterest, hasSignedNDA, signNDA } from '../models/nda.js';
import { preCommFieldsWithDefaults, sanitizeForStorage, LIMITS } from '../utils/sanitize.js';
import { notifyNewInterest, notifyNewMatch } from '../realtime/notifications.js';
import { sendPushToUser } from '../realtime/push.js';
import { getUserTier } from '../models/premium.js';

export async function getRegionUsers(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const country = (req.query.country as string)?.trim() || '';
    const city = (req.query.city as string)?.trim() || '';

    let users: any[] = [];
    try {
      users = country
        ? await getActiveUsersByRegion(country, city || undefined)
        : await getAllUsers();
    } catch (err) {
      console.warn('getActiveUsersByRegion failed, falling back:', err);
      users = await getAllUsers().catch(() => []);
    }

    // Simulator: always top up with mocks so Highlights wheel never 500s / empty-hangs
    try {
      const { isSimulatorEnabled, getSimulatorUsers } = await import('../simulator/runtime.js');
      if (isSimulatorEnabled()) {
        const others = users.filter((u: any) => u.id !== userId);
        if (others.length < 5 || !country) {
          const mocks = getSimulatorUsers().map((m) => ({
            ...m,
            country: country || m.country || 'Germany',
            city: city || m.city || 'Berlin',
          }));
          const byId = new Map<string, any>();
          for (const u of [...users, ...mocks]) byId.set(u.id, u);
          users = Array.from(byId.values());
        }
      }
    } catch {
      /* optional */
    }

    const me = await getUserById(userId);
    const blocked = new Set(me?.blockedUsers || []);
    let filtered = users.filter((u: any) => u && u.id && u.id !== userId && !blocked.has(u.id) && u.isPaused !== true);

    // Orientation + gender filter (straight men don't get men, etc.)
    try {
      const { getUserPreference } = await import('../models/discover.js');
      const { areOrientationCompatible } = await import('../utils/orientationMatch.js');
      const myPref = await getUserPreference(userId);
      const oriented: any[] = [];
      for (const u of filtered) {
        const theirPref = await getUserPreference(u.id);
        if (
          areOrientationCompatible({
            aOrientation: myPref?.orientation || 'straight',
            aGender: me?.gender,
            bOrientation: theirPref?.orientation || 'straight',
            bGender: u.gender,
          })
        ) {
          oriented.push(u);
        }
      }
      // Keep a playable pool for the wheel even if prefs are sparse
      if (oriented.length >= 3) filtered = oriented;
    } catch {
      /* keep unfiltered if prefs fail */
    }

    const shouldShowCandidate = (viewerId: string, candidate: any): boolean => {
      const until = candidate?.visibilityReducedUntil ? new Date(candidate.visibilityReducedUntil).getTime() : 0;
      if (!until || until <= Date.now()) return true;
      const seed = `${viewerId}:${candidate.id}:${new Date().toISOString().slice(0, 10)}`;
      let h = 0;
      for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
      const pct = Math.abs(h) % 100;
      return pct < 35;
    };

    const discoveryFiltered = filtered.filter((u: any) => shouldShowCandidate(userId, u));
    const { decorateDiscoveryUser, discoveryScore, matchesDiscoveryFilters } = await import('../models/connectionMechanics.js');
    const verifiedOnly = String(req.query.verifiedOnly || '') === '1' || me?.discoverVerifiedOnly === true;
    const intentFilter = typeof req.query.relationshipIntent === 'string' ? req.query.relationshipIntent : me?.discoverRelationshipIntent;
    const ranked = [];
    for (const u of discoveryFiltered) {
      if (me && !matchesDiscoveryFilters(me, u, { verifiedOnly, relationshipIntent: intentFilter })) continue;
      const base = {
        id: u.id,
        name: u.name,
        username: u.username,
        profilePicture: u.profilePicture ?? null,
        country: u.country,
        city: u.city,
        publicFigureVerified: !!(u.publicFigureVerified),
        revealToUserIds: u.revealToUserIds || [],
        photoVerifiedAt: u.photoVerifiedAt || null,
        international:
          !!(me?.country && u.country) &&
          String(me.country).toLowerCase().trim() !== String(u.country).toLowerCase().trim(),
      };
      let masked = base;
      try {
        masked = maskUserForViewer(base, userId);
      } catch {
        masked = base;
      }
      const decorated = await decorateDiscoveryUser(userId, masked, u);
      ranked.push({ ...decorated, discoveryScore: await discoveryScore(u) });
    }
    ranked.sort((a, b) => (b.discoveryScore || 0) - (a.discoveryScore || 0));
    res.json({ users: ranked });
  } catch (e: any) {
    console.error('Get region users error:', e);
    // Never hard-fail the Highlights wheel — return empty list with message
    res.status(200).json({ users: [], error: e?.message || 'Could not load users' });
  }
}

export async function sendInterestHandler(req: Request, res: Response) {
  try {
    const fromUserId = (req as any).userId;
    if (!fromUserId) return res.status(401).json({ error: 'Unauthorized' });
    const { toUserId } = req.body;
    if (!toUserId) return res.status(400).json({ error: 'toUserId is required' });
    try {
      const { getChatCapacity } = await import('../models/connectionMechanics.js');
      const capacity = await getChatCapacity(fromUserId);
      if (capacity.paused) {
        return res.status(403).json({ error: capacity.banner, code: 'CHAT_LIMIT', capacity });
      }
    } catch {
      /* ignore */
    }
    try {
      await assertCanContinueActivityInterests(fromUserId);
    } catch (err: any) {
      if (err.code === 'ACTIVITY_PREMIUM_REQUIRED') {
        return res.status(402).json({
          error: err.message,
          code: err.code,
          acceptedCount: err.acceptedCount,
          limit: err.limit,
        });
      }
      throw err;
    }
    const interest = await sendInterest(fromUserId, toUserId);
    if ((interest as { mutual?: boolean }).mutual) {
      await ensureMatchConversation(fromUserId, toUserId);
      notifyNewMatch(toUserId, { fromUserId, interestId: interest.id });
      notifyNewMatch(fromUserId, { fromUserId: toUserId, interestId: interest.id });
      return res.json({
        message: "It's a match! You're both in Communications — reply within 24 hours or the match ends.",
        interest,
        openChat: true,
        chatUserId: toUserId,
        mutual: true,
      });
    }

    notifyNewInterest(toUserId, { fromUserId, interestId: interest.id });
    try {
      const fromUser = await getUserById(fromUserId);
      await sendPushToUser(toUserId, {
        title: 'Someone liked you on the wheel',
        body: fromUser
          ? `${fromUser.name} sent interest — open Activity to respond (24 hours)`
          : 'Open the app to accept or decline (24 hours)',
        data: {
          type: 'new_interest',
          interestId: interest.id,
          fromUserId,
        },
      }, 'interest');
    } catch {
      /* push optional */
    }

    res.json({
      message: 'Interest sent! Chat opens in Communications only after they accept.',
      interest,
    });
  } catch (e: any) {
    console.error('Send interest error:', e);
    res.status(400).json({ error: e.message || 'Bad request' });
  }
}

export async function acceptInterestHandler(req: Request, res: Response) {
  try {
    const toUserId = (req as any).userId;
    if (!toUserId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId } = req.body;
    if (!interestId) return res.status(400).json({ error: 'interestId is required' });
    try {
      await assertCanContinueActivityInterests(toUserId);
    } catch (err: any) {
      if (err.code === 'ACTIVITY_PREMIUM_REQUIRED') {
        return res.status(402).json({
          error: err.message,
          code: err.code,
          acceptedCount: err.acceptedCount,
          limit: err.limit,
        });
      }
      throw err;
    }
    const accepted = await acceptInterest(interestId, toUserId);
    await ensureMatchConversation(toUserId, accepted.fromUserId);
    notifyNewMatch(accepted.fromUserId, { fromUserId: toUserId, interestId });
    res.json({
      message: 'Interest accepted — you\'re in Communications. Reply within 24 hours or the match ends.',
      openChat: true,
      chatUserId: accepted.fromUserId,
    });
  } catch (e: any) {
    console.error('Accept interest error:', e);
    res.status(400).json({ error: e.message || 'Bad request' });
  }
}

export async function rejectInterestHandler(req: Request, res: Response) {
  try {
    const toUserId = (req as any).userId;
    if (!toUserId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId } = req.body;
    if (!interestId) return res.status(400).json({ error: 'interestId is required' });
    await rejectInterest(interestId, toUserId);
    const interest = await getInterestById(interestId);
    if (interest) {
      const { maybeOfferPitchOnReject } = await import('../models/dateMatch.js');
      const { notifyPitch } = await import('../realtime/notifications.js');
      const pitch = await maybeOfferPitchOnReject(interest.fromUserId, toUserId, interest.id);
      if (pitch) {
        notifyPitch(interest.fromUserId, { pitchId: pitch.id, fromUserId: toUserId, incoming: false });
        sendPushToUser(interest.fromUserId, {
          title: 'They passed — pitch yourself',
          body: 'Plus lets you send one pitch. They will read it and decide.',
          data: { type: 'pitch_chance', pitchId: pitch.id },
        }, 'interest').catch(() => {});
        return res.json({ message: 'Interest declined', pitchOffered: true, pitchId: pitch.id });
      }
    }
    res.json({ message: 'Interest declined' });
  } catch (e: any) {
    console.error('Reject interest error:', e);
    res.status(400).json({ error: e.message || 'Bad request' });
  }
}

function otherUserBase(u: any) {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    profilePicture: u.profilePicture ?? null,
    country: u.country,
    city: u.city,
    publicFigureVerified: !!(u.publicFigureVerified),
    revealToUserIds: u.revealToUserIds || [],
    photoVerifiedAt: u.photoVerifiedAt || null,
  };
}

export async function getMyInterests(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { sent, received } = await getInterestsForUser(userId);
    const sentWithUser = await Promise.all(
      sent.map(async i => {
        const u = await getUserById(i.toUserId);
        const base = u ? otherUserBase(u) : null;
        return { ...i, otherUser: base ? maskUserForViewer(base, userId) : null };
      })
    );
    const receivedWithUser = await Promise.all(
      received.map(async i => {
        const u = await getUserById(i.fromUserId);
        const base = u ? otherUserBase(u) : null;
        return { ...i, otherUser: base ? maskUserForViewer(base, userId) : null };
      })
    );
    const acceptedCount = await countAcceptedConnections(userId);
    const tier = await getUserTier(userId);
    res.json({
      sent: sentWithUser,
      received: receivedWithUser,
      quota: {
        acceptedCount,
        freeLimit: FREE_ACCEPTED_INTEREST_LIMIT,
        tier,
        requiresPremium: tier === 'free' && acceptedCount >= FREE_ACCEPTED_INTEREST_LIMIT,
      },
    });
  } catch (e: any) {
    console.error('Get my interests error:', e);
    res.status(500).json({ error: e.message || 'Internal server error' });
  }
}

export async function savePreCommHandler(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId, ...data } = req.body;
    if (!interestId) return res.status(400).json({ error: 'interestId is required' });
    const profile = await savePreCommProfile(userId, interestId, preCommFieldsWithDefaults(data));
    res.json({ message: 'Saved', profile });
  } catch (e: any) {
    console.error('Save pre-comm error:', e);
    res.status(400).json({ error: e.message || 'Bad request' });
  }
}

export async function getPreCommForInterest(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId } = req.params;
    if (!interestId) return res.status(400).json({ error: 'interestId is required' });
    const interest = await getInterestById(interestId);
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    if (interest.fromUserId !== userId && interest.toUserId !== userId) return res.status(403).json({ error: 'Forbidden' });
    const profiles = await getPreCommProfilesForInterest(interestId);
    const canChat = await canChatAfterPreComm(interestId);
    res.json({ profiles, canChat });
  } catch (e: any) {
    console.error('Get pre-comm error:', e);
    res.status(500).json({ error: e.message || 'Internal server error' });
  }
}

const NDA_AGREEMENT_TEXT = `I agree to keep confidential that I am in contact with this person. I understand I may be sued and required to pay damages if I expose their identity, share our chats, or reveal that we are talking without their permission. I sign this voluntarily and am eligible to be held legally responsible.`;

export async function getNDAStatusByUser(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { otherUserId } = req.params;
    if (!otherUserId) return res.status(400).json({ error: 'otherUserId is required' });
    const { sent, received } = await getInterestsForUser(userId);
    const accepted = [...sent, ...received].find(
      (i) => i.status === 'accepted' && (i.fromUserId === otherUserId || i.toUserId === otherUserId)
    );
    if (!accepted) return res.json({ required: false, signed: false, interestId: null, agreementText: NDA_AGREEMENT_TEXT });
    const interest = await getInterestById(accepted.id);
    if (!interest) return res.json({ required: false, signed: false, interestId: null, agreementText: NDA_AGREEMENT_TEXT });
    const fromUser = await getUserById(interest.fromUserId);
    const toUser = await getUserById(interest.toUserId);
    const celebId = fromUser?.publicFigureVerified ? interest.fromUserId : toUser?.publicFigureVerified ? interest.toUserId : null;
    const signerId = celebId === interest.fromUserId ? interest.toUserId : interest.fromUserId;
    const required = !!celebId;
    const signed = await hasSignedNDA(accepted.id, signerId);
    const nda = signed ? await getNDAByInterest(accepted.id) : null;
    res.json({
      required,
      signed,
      interestId: accepted.id,
      agreementText: NDA_AGREEMENT_TEXT,
      celebrityUserId: celebId || undefined,
      nda: nda ? { id: nda.id, signedAt: nda.signedAt } : undefined,
    });
  } catch (e: any) {
    console.error('NDA status by user error:', e);
    res.status(500).json({ error: e.message || 'Internal server error' });
  }
}

export async function getNDAStatus(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId } = req.params;
    if (!interestId) return res.status(400).json({ error: 'interestId is required' });
    const interest = await getInterestById(interestId);
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    if (interest.fromUserId !== userId && interest.toUserId !== userId) return res.status(403).json({ error: 'Forbidden' });
    if (interest.status !== 'accepted') {
      return res.json({ required: false, signed: false, agreementText: NDA_AGREEMENT_TEXT });
    }
    const fromUser = await getUserById(interest.fromUserId);
    const toUser = await getUserById(interest.toUserId);
    const celebId = fromUser?.publicFigureVerified ? interest.fromUserId : toUser?.publicFigureVerified ? interest.toUserId : null;
    const signerId = celebId === interest.fromUserId ? interest.toUserId : interest.fromUserId;
    const required = !!celebId;
    const signed = await hasSignedNDA(interestId, signerId);
    const nda = signed ? await getNDAByInterest(interestId) : null;
    res.json({
      required,
      signed,
      agreementText: NDA_AGREEMENT_TEXT,
      celebrityUserId: celebId || undefined,
      nda: nda ? { id: nda.id, signedAt: nda.signedAt } : undefined,
    });
  } catch (e: any) {
    console.error('NDA status error:', e);
    res.status(500).json({ error: e.message || 'Internal server error' });
  }
}

export async function signNDAHandler(req: Request, res: Response) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { interestId, agreementText } = req.body;
    const signatureData = sanitizeForStorage(req.body.signatureData, LIMITS.NAME);
    if (!interestId || !signatureData) return res.status(400).json({ error: 'interestId and signatureData are required' });
    const interest = await getInterestById(interestId);
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    if (interest.status !== 'accepted') return res.status(400).json({ error: 'Interest must be accepted first' });
    const fromUser = await getUserById(interest.fromUserId);
    const toUser = await getUserById(interest.toUserId);
    const celebId = fromUser?.publicFigureVerified ? interest.fromUserId : toUser?.publicFigureVerified ? interest.toUserId : null;
    if (!celebId) return res.status(400).json({ error: 'NDA is not required for this connection' });
    const signerId = celebId === interest.fromUserId ? interest.toUserId : interest.fromUserId;
    if (userId !== signerId) return res.status(403).json({ error: 'Only the non-verified user must sign the NDA' });
    const nda = await signNDA({
      interestId,
      celebrityUserId: celebId,
      signerUserId: userId,
      signatureData,
      agreementText: NDA_AGREEMENT_TEXT,
    });
    res.json({ message: 'NDA signed', nda: { id: nda.id, signedAt: nda.signedAt } });
  } catch (e: any) {
    console.error('Sign NDA error:', e);
    res.status(400).json({ error: e.message || 'Bad request' });
  }
}
