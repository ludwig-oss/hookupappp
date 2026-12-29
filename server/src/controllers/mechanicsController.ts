import { Request, Response } from 'express';
import { getUserById, updateUserProfile } from '../models/user.js';
import { createMessage, getConversation } from '../models/chat.js';
import { userHasFeature } from '../models/premium.js';
import { getOrCreateReferralCode, redeemReferralCode } from '../models/referrals.js';
import {
  DATE_PRESETS,
  RELATIONSHIP_INTENT_LABELS,
  RELATIONSHIP_INTENTS,
  archiveConversation,
  getChatCapacity,
  humanMessageCount,
  isVerifiedUser,
  normalizeRelationshipIntent,
  parseIcebreaker,
  publicConversationMeta,
  requestRevive,
  setBlindReveal,
} from '../models/connectionMechanics.js';
import { getConversationState, saveConversationState } from '../models/conversationState.js';
import { sanitizeMessageContent } from '../utils/sanitize.js';
import { notifyNewMessage } from '../realtime/notifications.js';

function userIdOf(req: Request): string | null {
  return ((req as any).userId as string) || null;
}

export async function getCapacity(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    res.json(await getChatCapacity(userId));
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function getReferral(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const code = await getOrCreateReferralCode(userId);
    const user = await getUserById(userId);
    res.json({
      code: code.code,
      boostUntil: user?.visibilityBoostUntil ?? null,
      referredBy: user?.referredBy ?? null,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postRedeemReferral(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const code = String(req.body?.code || '');
    const result = await redeemReferralCode(userId, code);
    res.json({ message: 'Referral applied. You both get a visibility boost for 72 hours.', ...result });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Could not redeem code' });
  }
}

export async function postProfileBoost(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!(await userHasFeature(userId, 'profile_boost'))) {
      return res.status(402).json({ error: 'Profile boosts are a Plus perk.', code: 'PREMIUM_REQUIRED' });
    }
    const boostUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await updateUserProfile(userId, { visibilityBoostUntil: boostUntil });
    res.json({ boostUntil, message: 'Your profile is boosted for 24 hours.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postArchive(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.body?.otherUserId || '');
    const reason = req.body?.reason === 'off_app' ? 'off_app' : 'user_archive';
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!otherUserId) return res.status(400).json({ error: 'otherUserId is required' });
    const state = await archiveConversation(userId, otherUserId, reason);
    res.json({ state, capacity: await getChatCapacity(userId) });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postRevive(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.body?.otherUserId || '');
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!otherUserId) return res.status(400).json({ error: 'otherUserId is required' });
    const state = await requestRevive(userId, otherUserId);
    res.json({
      state,
      revived: !state.archivedAt,
      waitingForOther: Boolean(state.archivedAt && state.reviveRequestedBy === userId),
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Could not revive chat' });
  }
}

export async function postBlindReveal(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.body?.otherUserId || '');
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!otherUserId) return res.status(400).json({ error: 'otherUserId is required' });
    await setBlindReveal(userId, otherUserId);
    res.json(await publicConversationMeta(userId, otherUserId));
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Could not reveal photos' });
  }
}

export async function postDateInvite(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.body?.toUserId || '');
    const activity = String(req.body?.activity || '');
    const windowLabel = sanitizeMessageContent(String(req.body?.windowLabel || ''), 80);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!otherUserId) return res.status(400).json({ error: 'toUserId is required' });
    if (!(DATE_PRESETS as readonly string[]).includes(activity)) {
      return res.status(400).json({ error: 'Pick Coffee, Walk, Drinks, or Museum.' });
    }
    if (!windowLabel) return res.status(400).json({ error: 'Pick a day and time window.' });
    const count = await humanMessageCount(userId, otherUserId);
    if (count < 6) {
      return res.status(400).json({ error: 'Suggest a Date unlocks after 6 messages.' });
    }
    const payload = {
      activity,
      windowLabel,
      status: 'pending',
      fromUserId: userId,
    };
    const message = await createMessage({
      fromUserId: userId,
      toUserId: otherUserId,
      content: `Date invite: ${activity} · ${windowLabel}`,
      kind: 'date_invite',
      payload,
    });
    const { recordMessageOnState } = await import('../models/connectionMechanics.js');
    await recordMessageOnState(userId, otherUserId, message);
    notifyNewMessage(otherUserId, { fromUserId: userId, conversationId: userId, messageId: message.id });
    res.json({ message });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postDateInviteRespond(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.body?.otherUserId || '');
    const messageId = String(req.body?.messageId || '');
    const action = req.body?.action === 'suggest_another' ? 'suggest_another' : 'accept';
    const windowLabel = sanitizeMessageContent(String(req.body?.windowLabel || ''), 80);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!otherUserId || !messageId) return res.status(400).json({ error: 'otherUserId and messageId are required' });
    const messages = await getConversation(userId, otherUserId);
    const invite = messages.find((m) => m.id === messageId && m.kind === 'date_invite');
    if (!invite) return res.status(404).json({ error: 'Date invite not found' });
    const payload: Record<string, unknown> = { ...(invite.payload || {}), status: action === 'accept' ? 'accepted' : 'countered', respondedBy: userId };
    if (action === 'suggest_another' && windowLabel) payload.windowLabel = windowLabel;
    const reply = await createMessage({
      fromUserId: userId,
      toUserId: otherUserId,
      content:
        action === 'accept'
          ? `Accepted the date: ${payload.activity} · ${payload.windowLabel}`
          : `Suggested another time: ${windowLabel || 'another window'}`,
      kind: 'date_invite',
      payload: { ...payload, replyTo: messageId, action },
    });
    const { recordMessageOnState } = await import('../models/connectionMechanics.js');
    await recordMessageOnState(userId, otherUserId, reply);
    if (action === 'accept') {
      const { recordAcceptedDate } = await import('../models/productExtras.js');
      await recordAcceptedDate(messageId, userId, otherUserId).catch(() => undefined);
    }
    notifyNewMessage(otherUserId, { fromUserId: userId, conversationId: userId, messageId: reply.id });
    res.json({ message: reply });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function getIcebreakerOptions(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.params.otherUserId || '');
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const other = await getUserById(otherUserId);
    if (!other) return res.status(404).json({ error: 'User not found' });
    const photos = [
      other.profilePicture
        ? { kind: 'photo' as const, ref: 'profile', label: `${other.name}'s profile photo`, mediaUrl: other.profilePicture }
        : null,
      ...((other.highlights || []).flatMap((h) =>
        (h.items || []).slice(0, 3).map((item, idx) => ({
          kind: 'photo' as const,
          ref: item.id || `${h.id}-${idx}`,
          label: h.title || 'Profile photo',
          mediaUrl: item.imageUrl,
        }))
      )),
    ].filter(Boolean);
    const prompts = [
      other.bio ? { kind: 'prompt' as const, ref: 'bio', label: other.bio.slice(0, 140), mediaUrl: null } : null,
      other.voicePrompt?.promptText
        ? { kind: 'prompt' as const, ref: 'voice', label: other.voicePrompt.promptText, mediaUrl: other.voicePrompt.url }
        : null,
      other.relationshipIntent
        ? {
            kind: 'prompt' as const,
            ref: 'intent',
            label: RELATIONSHIP_INTENT_LABELS[normalizeRelationshipIntent(other.relationshipIntent)!] || 'Relationship intention',
            mediaUrl: null,
          }
        : null,
      { kind: 'prompt' as const, ref: 'weekend', label: 'What does a good weekend look like for you?', mediaUrl: null },
    ].filter(Boolean);
    res.json({ photos, prompts, needsIcebreaker: (await publicConversationMeta(userId, otherUserId)).needsIcebreaker });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postMechanicsSettings(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const updates: Record<string, unknown> = {};
    if (req.body.relationshipIntent !== undefined) {
      const intent = normalizeRelationshipIntent(req.body.relationshipIntent);
      if (!intent) return res.status(400).json({ error: 'Pick a relationship intention.' });
      updates.relationshipIntent = intent;
    }
    if (typeof req.body.discoverVerifiedOnly === 'boolean') updates.discoverVerifiedOnly = req.body.discoverVerifiedOnly;
    if (req.body.discoverRelationshipIntent !== undefined) {
      updates.discoverRelationshipIntent = req.body.discoverRelationshipIntent
        ? normalizeRelationshipIntent(req.body.discoverRelationshipIntent)
        : null;
    }
    if (typeof req.body.blindVibeEnabled === 'boolean') updates.blindVibeEnabled = req.body.blindVibeEnabled;
    if (req.body.voicePrompt !== undefined) {
      const vp = req.body.voicePrompt;
      if (vp === null) updates.voicePrompt = null;
      else if (vp && typeof vp.url === 'string') {
        const durationSec = Math.min(15, Math.max(1, Number(vp.durationSec) || 15));
        updates.voicePrompt = {
          url: vp.url,
          durationSec,
          promptText: sanitizeMessageContent(String(vp.promptText || 'Voice prompt'), 120),
        };
      }
    }
    const user = await updateUserProfile(userId, updates);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { password, resetToken, resetTokenExpiry, backupPasswordHash, ...safe } = user;
    res.json({ user: safe });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function postPoseVerification(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const pose = String(req.body?.pose || '').trim();
    const media = req.body?.media;
    if (!pose) return res.status(400).json({ error: 'Pose prompt is required.' });
    if (!media || typeof media !== 'string') {
      return res.status(400).json({ error: 'Capture a quick selfie video matching the pose.' });
    }
    const now = new Date().toISOString();
    const user = await updateUserProfile(userId, {
      isVerified: true,
      photoVerifiedAt: now,
    });
    res.json({
      message: 'Verified. Your profile now shows a Verified badge.',
      isVerified: true,
      photoVerifiedAt: user?.photoVerifiedAt || now,
      pose,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function getMechanicsStatus(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    const capacity = await getChatCapacity(userId);
    res.json({
      capacity,
      isVerified: user ? isVerifiedUser(user) : false,
      relationshipIntent: user?.relationshipIntent ?? null,
      intents: RELATIONSHIP_INTENTS.map((id) => ({ id, label: RELATIONSHIP_INTENT_LABELS[id] })),
      voicePrompt: user?.voicePrompt ?? null,
      blindVibeEnabled: Boolean(user?.blindVibeEnabled),
      discoverVerifiedOnly: Boolean(user?.discoverVerifiedOnly),
      discoverRelationshipIntent: user?.discoverRelationshipIntent ?? null,
      visibilityBoostUntil: user?.visibilityBoostUntil ?? null,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function getConversationMechanics(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    const otherUserId = String(req.params.otherUserId || '');
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    res.json(await publicConversationMeta(userId, otherUserId));
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export { parseIcebreaker, getConversationState, saveConversationState };
