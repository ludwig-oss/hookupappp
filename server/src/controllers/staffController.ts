import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getAllUsers, getUserById, updateUserProfile } from '../models/user.js';
import { normalizeRole, resolveRole, type AppRole } from '../models/roles.js';
import { isFounderUser } from '../models/founder.js';
import { listFeatureFeedback, updateFeatureFeedback, type FeedbackStatus } from '../models/featureFeedback.js';
import { getAllReports, updateReportStatus } from '../models/reports.js';
import { listSupportTickets } from '../models/supportConcierge.js';

function userIdOf(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

export async function getMyRole(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const role = await resolveRole(userId);
  res.json({ role, isAdmin: role === 'ADMIN', isGuide: role === 'GUIDE' || role === 'ADMIN' });
}

export async function searchUsersForRoles(req: Request, res: Response) {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const users = await getAllUsers();
    const matches = users
      .filter((user) => {
        if (!q) return true;
        return [user.name, user.email, user.username, user.id].some((value) => String(value || '').toLowerCase().includes(q));
      })
      .slice(0, 25)
      .map((user) => ({
        id: String(user.id),
        name: user.name,
        email: user.email,
        username: user.username,
        role: isFounderUser(user) ? 'ADMIN' : normalizeRole(user.role),
      }));
    res.json({ users: matches });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not search users' });
  }
}

export async function setUserRole(req: Request, res: Response) {
  try {
    const targetId = String(req.body?.targetUserId || '');
    const role = normalizeRole(req.body?.role);
    if (!targetId) return res.status(400).json({ error: 'Pick a user' });
    if (role === 'ADMIN') return res.status(400).json({ error: 'Admin role is reserved for the founder account list.' });
    const target = await getUserById(targetId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (normalizeRole(target.role) === 'ADMIN' || isFounderUser(target)) {
      return res.status(400).json({ error: 'Founder admin accounts cannot be changed here.' });
    }
    const updated = await updateUserProfile(targetId, { role: role === 'GUIDE' ? 'GUIDE' : 'USER' });
    res.json({ id: targetId, role: normalizeRole(updated?.role) });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not update role' });
  }
}

export async function listFeedbackAdmin(req: Request, res: Response) {
  try {
    const rows = await listFeatureFeedback({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
    });
    res.json({ feedback: rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load feedback' });
  }
}

export async function patchFeedbackAdmin(req: Request, res: Response) {
  try {
    const status = req.body?.status as FeedbackStatus | undefined;
    if (status && !['new', 'planned', 'shipped'].includes(status)) {
      return res.status(400).json({ error: 'Unknown status' });
    }
    const updated = await updateFeatureFeedback(String(req.params.id || ''), {
      status,
      categoryTag: req.body?.categoryTag,
      flaggedUrgent: typeof req.body?.flaggedUrgent === 'boolean' ? req.body.flaggedUrgent : undefined,
    });
    if (!updated) return res.status(404).json({ error: 'Feedback not found' });
    res.json({ feedback: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not update feedback' });
  }
}

export async function listSafetyQueue(_req: Request, res: Response) {
  try {
    const [reports, tickets] = await Promise.all([getAllReports(), listSupportTickets()]);
    res.json({
      reports: reports.slice().reverse().slice(0, 100),
      tickets: tickets.filter((ticket) => ticket.status === 'open').slice(0, 100),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load safety queue' });
  }
}

export async function patchReportStaff(req: Request, res: Response) {
  try {
    const status = String(req.body?.status || '');
    const allowed = ['pending', 'reviewing', 'reviewed', 'action_taken', 'resolved', 'dismissed', 'escalated'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Unknown status' });
    const role = await resolveRole(userIdOf(req));
    if (role === 'GUIDE' && !['reviewing', 'escalated'].includes(status)) {
      return res.status(403).json({ error: 'Guides can review or escalate. Admins close reports.' });
    }
    const report = await updateReportStatus(
      String(req.params.id || ''),
      status as any,
      userIdOf(req),
      typeof req.body?.resolution === 'string' ? req.body.resolution : undefined
    );
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json({ report });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not update report' });
  }
}

export async function listGuideInbox(_req: Request, res: Response) {
  try {
    const [feedback, reports, tickets] = await Promise.all([
      listFeatureFeedback(),
      getAllReports(),
      listSupportTickets(),
    ]);
    res.json({
      feedback: feedback.filter((row) => row.status === 'new').slice(0, 50),
      reports: reports.filter((row) => row.status === 'pending' || row.status === 'reviewing' || row.status === 'escalated').slice(0, 50),
      tickets: tickets.filter((ticket) => ticket.status === 'open').slice(0, 50),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load guide inbox' });
  }
}

export type { AppRole };
