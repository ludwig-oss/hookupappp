import { Request, Response } from 'express';
import { createMessage, getConversation, getUserConversations, markMessagesAsRead } from '../models/chat.js';
import { getAllUsers, getUserById, blockUser, muteUser, unmatchUser } from '../models/user.js';
import { isPlaceholderUserId } from '../models/placeholderUsers.js';
import { getActiveFocus, setFocus as setFocusRecord, clearFocus } from '../models/chatFocus.js';
import { checkContent } from '../utils/moderation.js';
import { notifyChatDisinterest, notifyNewMessage } from '../realtime/notifications.js';
import { sendPushToUser } from '../realtime/push.js';
import {
  analyzeDisinterest,
  markDisinterestWarned,
  shouldSendDisinterestWarning,
} from '../models/disinterest.js';
import { sanitizeMessageContent } from '../utils/sanitize.js';
import { enforceReplyDeadline, getReplyStatusForConversation } from '../models/chatReplyDeadline.js';
import { enforceMeetupWeek, getMeetupWeekStatus } from '../models/matchMeetupDeadline.js';
import { getChatIntents, setChatIntent, isChatIntent } from '../models/chatIntents.js';
import {
  ChatLimitError,
  assertCanOpenNewChat,
  checkScamSpam,
  conversationNeedsIcebreaker,
  parseIcebreaker,
  publicConversationMeta,
  recordMessageOnState,
} from '../models/connectionMechanics.js';
import { isThoughtfulOpener, recordMomentum } from '../models/dailyMomentum.js';
import { getConversationState } from '../models/conversationState.js';

function isBlocked(blocker: string[], blocked: string): boolean {
  return (blocker || []).includes(blocked);
}

async function maybeWarnDisinterest(userId: string, otherUserId: string): Promise<void> {
  const messages = await getConversation(userId, otherUserId);
  for (const viewerId of [userId, otherUserId]) {
    const otherId = viewerId === userId ? otherUserId : userId;
    const report = analyzeDisinterest(viewerId, otherId, messages);
    const should = await shouldSendDisinterestWarning(viewerId, otherId, report.score);
    if (!should) continue;
    report.warningSent = true;
    await markDisinterestWarned(viewerId, otherId, report.score);
    notifyChatDisinterest(viewerId, {
      otherUserId: otherId,
      score: report.score,
      statusLabel: report.statusLabel,
      report,
    });
    sendPushToUser(
      viewerId,
      {
        title: 'Hey, watch out',
        body: 'This is not a red flag — just a heads-up. Take time, gather your own evidence, then decide.',
        data: {
          type: 'chat_disinterest',
          otherUserId: otherId,
          score: String(report.score),
        },
      },
      'safety'
    ).catch(() => {});
  }
}

export const sendMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.body.fromUserId;
    const { toUserId } = req.body;
    const content = sanitizeMessageContent(req.body.content);

    if (!toUserId || !content) {
      return res.status(400).json({ error: 'Recipient and message content are required' });
    }

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const fromUser = await getUserById(userId);
    const toUser = await getUserById(toUserId);
    if (!fromUser || !toUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (isBlocked(fromUser.blockedUsers || [], toUserId) || isBlocked(toUser.blockedUsers || [], userId)) {
      return res.status(403).json({ error: 'You cannot message this user.' });
    }

    {
      const { getHoldBetween } = await import('../models/singleAgain.js');
      const hold = await getHoldBetween(userId, toUserId);
      if (hold.isRoulette && hold.held && hold.ownerUserId && hold.ownerUserId !== userId) {
        return res.status(403).json({
          error: hold.healNote
            ? `They asked for time to heal. They said: “${hold.healNote}”`
            : 'They asked for time to heal. You cannot chat until they tap I’m ready.',
          rouletteHold: true,
          healNote: hold.healNote,
        });
      }
    }

    const moderation = checkContent(content);
    if (!moderation.allowed) {
      return res.status(400).json({ error: moderation.reason || 'Message not allowed.' });
    }
    const scam = checkScamSpam(content);
    if (scam.blocked) {
      return res.status(400).json({ error: scam.reason, code: 'SCAM_GUARD' });
    }

    try {
      await assertCanOpenNewChat(userId, toUserId);
    } catch (err) {
      if (err instanceof ChatLimitError) {
        return res.status(403).json({ error: err.message, code: err.code, capacity: err.capacity });
      }
      throw err;
    }

    const convoState = await getConversationState(userId, toUserId);
    if (convoState.archivedAt) {
      return res.status(403).json({
        error: 'This chat is archived. Both of you can agree to revive it once.',
        archived: true,
        code: 'CHAT_ARCHIVED',
      });
    }

    const icebreaker = parseIcebreaker(req.body.icebreaker);
    if (await conversationNeedsIcebreaker(userId, toUserId)) {
      if (!icebreaker) {
        return res.status(400).json({
          error: 'Reply to a photo or prompt on their profile to start the chat.',
          code: 'ICEBREAKER_REQUIRED',
        });
      }
    }

    if (!icebreaker) {
      try {
        const { assertEmojiChallengeAllows } = await import('../models/emojiChallenge.js');
        await assertEmojiChallengeAllows(userId, toUserId, content);
      } catch (err) {
        return res.status(400).json({ error: err instanceof Error ? err.message : 'Emoji-Only Challenge is on.', code: 'EMOJI_ONLY' });
      }
    }

    const dateLock = await (await import('../models/dateMatch.js')).getDateChatLock(userId, toUserId);
    if (dateLock.locked) {
      return res.status(403).json({
        error: dateLock.reason || 'Chat unlocks on the day of your date.',
        dateLock,
      });
    }

    const meetupWeekCheck = await enforceMeetupWeek(userId, toUserId);
    if (meetupWeekCheck.unmatched) {
      return res.status(403).json({
        error: meetupWeekCheck.reason,
        unmatched: true,
        meetupWeek: meetupWeekCheck.status,
      });
    }

    const deadlineCheck = await enforceReplyDeadline(userId, toUserId);
    if (deadlineCheck.unmatched) {
      return res.status(403).json({
        error: deadlineCheck.reason,
        unmatched: true,
        replyDeadline: deadlineCheck.status,
      });
    }
    if (
      deadlineCheck.status.active &&
      deadlineCheck.status.expired &&
      deadlineCheck.status.owesReplyUserId === userId
    ) {
      return res.status(403).json({
        error: 'You did not reply within 24 hours. This match has ended.',
        unmatched: true,
        replyDeadline: deadlineCheck.status,
      });
    }

    const prior = await getConversation(userId, toUserId);
    const otherSpoke = prior.some((row) => String(row.fromUserId) === String(toUserId));
    const message = await createMessage({
      fromUserId: userId,
      toUserId,
      content,
      kind: icebreaker ? 'icebreaker' : 'text',
      payload: icebreaker ? { icebreaker } : null,
    });
    if (otherSpoke) {
      void recordMomentum(userId, 'reply').catch(() => undefined);
    } else if (icebreaker || isThoughtfulOpener(content)) {
      void recordMomentum(userId, 'opener').catch(() => undefined);
    }
    void import('../models/circlePrivacy.js').then(({ recordInteraction }) => recordInteraction(userId, toUserId, 'chat')).catch(() => undefined);
    await recordMessageOnState(userId, toUserId, message, icebreaker);
    const { noteEmojiChallengeMessage } = await import('../models/emojiChallenge.js');
    const emojiChallenge = await noteEmojiChallengeMessage(userId, toUserId, content, message.kind);

    notifyNewMessage(toUserId, { fromUserId: userId, conversationId: userId, messageId: message.id });
    sendPushToUser(toUserId, {
      title: `New message from ${fromUser.name}`,
      body: typeof content === 'string' ? content.slice(0, 100) : '',
      data: { type: 'new_message', fromUserId: userId, conversationId: userId, messageId: message.id },
    }, 'messages').catch(() => {});

    void maybeWarnDisinterest(userId, toUserId).catch((err) => console.error('Disinterest analysis:', err));

    const replyDeadline = await getReplyStatusForConversation(userId, toUserId);
    res.json({ message, replyDeadline, emojiChallenge });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getConversationMessages = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.query.userId as string;
    const { otherUserId } = req.params;

    if (!userId || !otherUserId) {
      return res.status(400).json({ error: 'User IDs are required' });
    }

    const me = await getUserById(userId);
    const other = await getUserById(otherUserId);
    if (me && other && (isBlocked(me.blockedUsers || [], otherUserId) || isBlocked(other.blockedUsers || [], userId))) {
      return res.json({ messages: [] });
    }

    const meetupEnforcement = await enforceMeetupWeek(userId, otherUserId);
    if (meetupEnforcement.unmatched) {
      return res.json({
        messages: [],
        replyDeadline: (await getReplyStatusForConversation(userId, otherUserId)),
        meetupWeek: meetupEnforcement.status,
        unmatched: true,
        unmatchedReason: meetupEnforcement.reason,
      });
    }

    const enforcement = await enforceReplyDeadline(userId, otherUserId);
    if (enforcement.unmatched) {
      return res.json({
        messages: [],
        replyDeadline: enforcement.status,
        meetupWeek: meetupEnforcement.status,
        unmatched: true,
        unmatchedReason: enforcement.reason,
      });
    }

    const dateLock = await (await import('../models/dateMatch.js')).getDateChatLock(userId, otherUserId);
    const messages = await getConversation(userId, otherUserId);
    const replyDeadline = enforcement.status;
    const meetupWeek = meetupEnforcement.status;
    const { getHoldBetween } = await import('../models/singleAgain.js');
    const hold = await getHoldBetween(userId, otherUserId);
    const mechanics = await publicConversationMeta(userId, otherUserId);
    const { getEmojiChallenge } = await import('../models/emojiChallenge.js');
    const emojiChallenge = await getEmojiChallenge(userId, otherUserId);
    const maskedMessages = mechanics.blind.active
      ? messages
      : messages;
    res.json({
      messages: maskedMessages,
      replyDeadline,
      meetupWeek,
      dateLock,
      rouletteChat: hold.isRoulette,
      rouletteHold: hold.held,
      rouletteHealNote: hold.healNote,
      rouletteOwner: hold.isRoulette && hold.ownerUserId === userId,
      roulettePostId: hold.record?.postId || null,
      mechanics,
      emojiChallenge,
    });
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getConversationsList = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const currentUser = await getUserById(userId);
    const blockedSet = new Set(currentUser?.blockedUsers || []);
    const unmatchedSet = new Set(currentUser?.unmatchedUsers || []);

    const raw = await getUserConversations(userId);
    const filtered = raw.filter((c) => !blockedSet.has(c.userId) && !unmatchedSet.has(c.userId) && !isPlaceholderUserId(c.userId));
    const intents = await getChatIntents(userId);
    const conversations = (
      await Promise.all(
        filtered.map(async (c) => {
          const meetupEnforcement = await enforceMeetupWeek(userId, c.userId);
          if (meetupEnforcement.unmatched) return null;
          const enforcement = await enforceReplyDeadline(userId, c.userId);
          if (enforcement.unmatched) return null;
          const other = await getUserById(c.userId);
          const { getHoldBetween } = await import('../models/singleAgain.js');
          const hold = await getHoldBetween(userId, c.userId);
          const dateLock = await (await import('../models/dateMatch.js')).getDateChatLock(userId, c.userId);
          const mechanics = await publicConversationMeta(userId, c.userId);
          const hidePhoto = mechanics.blind.active;
          return {
            ...c,
            name: hidePhoto ? 'Blind vibe check' : (other?.name ?? 'Unknown'),
            profilePicture: hidePhoto ? null : (other?.profilePicture ?? null),
            replyDeadline: enforcement.status,
            meetupWeek: meetupEnforcement.status,
            intent: intents[c.userId] || null,
            dateLock,
            rouletteChat: hold.isRoulette,
            rouletteHold: hold.held,
            rouletteHealNote: hold.healNote,
            rouletteOwner: hold.isRoulette && hold.ownerUserId === userId,
            roulettePostId: hold.record?.postId || null,
            mechanics,
            archived: mechanics.archived,
          };
        })
      )
    ).filter((c): c is NonNullable<typeof c> => c !== null);
    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAvailableUsers = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.query.userId as string;
    const currentUser = await getUserById(userId);
    if (!currentUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const users = await getAllUsers();
    // Filter out blocked, muted, unmatched users, and self
    const filteredUsers = users.filter(u => 
      u.id !== userId && 
      !currentUser.blockedUsers?.includes(u.id) &&
      !currentUser.unmatchedUsers?.includes(u.id)
    );
    res.json({ users: filteredUsers });
  } catch (error) {
    console.error('Get available users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const searchUsersByUsername = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.query.userId as string;
    const q = ((req.query.q as string) || '').trim().toLowerCase();
    if (!q) {
      return res.json({ users: [] });
    }
    void import('../services/celebrityVerification.js').then(({ recordProfileSearchQuery }) => {
      recordProfileSearchQuery(q);
    });
    const currentUser = await getUserById(userId);
    if (!currentUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    const users = await getAllUsers();
    const filtered = users.filter(u =>
      u.id !== userId &&
      !currentUser.blockedUsers?.includes(u.id) &&
      !currentUser.unmatchedUsers?.includes(u.id) &&
      (u.username || '').toLowerCase().includes(q)
    );
    res.json({
      users: filtered.map(u => ({
        id: u.id,
        name: u.name,
        username: u.username,
        profilePicture: u.profilePicture,
      })),
    });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const markAsRead = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.body.userId;
    const { otherUserId } = req.body;

    if (!userId || !otherUserId) {
      return res.status(400).json({ error: 'User IDs are required' });
    }

    await markMessagesAsRead(otherUserId, userId);
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const blockChatUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { blockedUserId } = req.body;

    if (!blockedUserId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    await blockUser(userId, blockedUserId);
    res.json({ message: 'User blocked' });
  } catch (error) {
    console.error('Block user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const muteChatUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { mutedUserId } = req.body;

    if (!mutedUserId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    await muteUser(userId, mutedUserId);
    res.json({ message: 'User muted' });
  } catch (error) {
    console.error('Mute user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const unmatchChatUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { unmatchedUserId } = req.body;

    if (!unmatchedUserId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    try {
      const { getActiveRelationship, getPartnerId, confirmEndRelationship } = await import('../models/relationship.js');
      const rel = await getActiveRelationship(userId);
      if (rel && rel.status === 'active' && getPartnerId(rel, userId) === unmatchedUserId) {
        await confirmEndRelationship(userId, unmatchedUserId, {
          reason: typeof req.body?.reason === 'string' ? req.body.reason : '',
          reasonPrivate: Boolean(req.body?.reasonPrivate) || !String(req.body?.reason || '').trim(),
        });
      }
    } catch (relErr) {
      console.error('Unmatch relationship end:', relErr);
    }

    await unmatchUser(userId, unmatchedUserId);
    res.json({ message: 'User unmatched' });
  } catch (error) {
    console.error('Unmatch user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// --- Focus (5-day commitment) ---
export const getFocus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const focus = await getActiveFocus(userId);
    if (!focus) return res.json({ focus: null });
    const partner = await getUserById(focus.focusedUserId);
    const endsAt = new Date(focus.endsAt);
    const now = new Date();
    const daysLeft = Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    res.json({
      focus: {
        partnerUserId: focus.focusedUserId,
        partnerName: partner?.name ?? null,
        startedAt: focus.startedAt,
        endsAt: focus.endsAt,
        daysLeft,
      },
    });
  } catch (error) {
    console.error('Get focus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const startFocus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { partnerUserId } = req.body;
    if (!userId || !partnerUserId) {
      return res.status(400).json({ error: 'partnerUserId is required' });
    }
    const focus = await setFocusRecord(userId, partnerUserId);
    const partner = await getUserById(focus.focusedUserId);
    const endsAt = new Date(focus.endsAt);
    const daysLeft = 5;
    res.json({
      focus: {
        partnerUserId: focus.focusedUserId,
        partnerName: partner?.name ?? null,
        startedAt: focus.startedAt,
        endsAt: focus.endsAt,
        daysLeft,
      },
    });
  } catch (error) {
    console.error('Start focus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const endFocus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    await clearFocus(userId);
    res.json({ focus: null, message: 'Focus ended. You can chat with anyone now.' });
  } catch (error) {
    console.error('End focus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getChatIntentsHandler = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string;
    const intents = await getChatIntents(userId);
    res.json({ intents });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const setChatIntentHandler = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string;
    const otherUserId = String(req.params.otherUserId || '');
    const intent = req.body?.intent;
    if (!otherUserId) return res.status(400).json({ error: 'otherUserId required' });
    if (intent !== null && !isChatIntent(intent)) {
      return res.status(400).json({ error: 'intent must be serious, casual, or friends' });
    }
    const intents = await setChatIntent(userId, otherUserId, intent === null ? null : intent);
    res.json({ intents, intent: intent || null });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
};




