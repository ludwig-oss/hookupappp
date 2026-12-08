/**
 * Date Arena answers for Demo Mode.
 * Age gap, life stage, and the weekly free day decide the partner.
 * The activity and the €10 no-show fee stay on this phone.
 */

import type { DemoDateMatch, DemoPerson, DemoState, LifeStage, Weekday } from './seed';
import { demoId, getDemoState, updateDemo } from './store';

export const FINE_EUR = 10;

const WEEKDAYS: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const LOOKING_FOR = [
  { id: 'serious_relationship', label: 'Serious relationship', hint: 'Ready to build something real' },
  { id: 'casual_dating', label: 'Casual dating', hint: 'Keep it light and see who you click with' },
  { id: 'friends_first', label: 'Friends first', hint: 'Connection before labels' },
  { id: 'marriage_minded', label: 'Marriage-minded', hint: 'Looking toward a lifelong partner' },
  { id: 'activity_partner', label: 'Activity partner', hint: 'Someone to do something with' },
  { id: 'life_partner', label: 'Life partner', hint: 'Someone to build a life with' },
];

const IDEAS: Record<LifeStage, Array<{ id: string; category: 'hobby' | 'good_deed' | 'date'; title: string; detail: string }>> = {
  building: [
    { id: 'b1', category: 'date', title: 'Market walk and a cheap coffee', detail: 'Saturday stalls, one coffee each, no reservation.' },
    { id: 'b2', category: 'hobby', title: 'Free museum hour', detail: 'One room, then a bench outside to talk.' },
    { id: 'b3', category: 'good_deed', title: 'Park clean-up hour', detail: 'Gloves from the kiosk, then a pastry on the way home.' },
  ],
  stable: [
    { id: 's1', category: 'date', title: 'River picnic at seven', detail: 'You bring bread, they bring fruit. Leave by nine.' },
    { id: 's2', category: 'hobby', title: 'Beginner pottery wheel', detail: 'A shared studio slot. One mug each.' },
    { id: 's3', category: 'date', title: 'Neighbourhood dinner', detail: 'A booked table for two, home before eleven.' },
  ],
  established: [
    { id: 'e1', category: 'date', title: 'Long lunch at a quiet room', detail: 'A table with a view. No rush back to work.' },
    { id: 'e2', category: 'hobby', title: 'Gallery opening', detail: 'One show, then a drink next door.' },
    { id: 'e3', category: 'date', title: 'Sunset terrace', detail: 'A reserved corner and a walk down after.' },
  ],
};

const DAY_LABEL: Record<Weekday, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

const STAGE_LABEL: Record<LifeStage, string> = {
  building: 'Building',
  stable: 'Stable',
  established: 'Established',
};

function isWeekday(value: string): value is Weekday {
  return (WEEKDAYS as string[]).includes(value);
}

function isStage(value: string): value is LifeStage {
  return value === 'building' || value === 'stable' || value === 'established';
}

function nextEvening(day: Weekday): string {
  const target = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }[day];
  const when = new Date();
  let add = (target - when.getDay() + 7) % 7;
  if (add === 0 && when.getHours() >= 19) add = 7;
  when.setDate(when.getDate() + add);
  when.setHours(19, 0, 0, 0);
  return when.toISOString();
}

function card(person: DemoPerson | null | undefined) {
  if (!person) return null;
  return {
    id: person.id,
    name: person.name,
    username: person.username,
    profilePicture: person.profilePicture,
    interestLevel: 70,
    online: person.isOnline,
    city: person.city,
    country: person.country,
    age: person.age,
    lifeStage: person.lifeStage,
    freeDays: person.freeDays,
  };
}

function findPerson(state: DemoState, id: string): DemoPerson | null {
  if (state.me.id === id) return state.me;
  return state.people.find((person) => person.id === id) || state.accounts.find((account) => account.id === id) || null;
}

function openMatch(state: DemoState): DemoDateMatch | null {
  return (
    state.dateMatches.find((match) =>
      ['pending', 'awaiting_accept', 'picking_idea', 'scheduled', 'cancel_pending_proof'].includes(match.status)
    ) || null
  );
}

function catalogPayload(state: DemoState) {
  const ideas = [...IDEAS.building, ...IDEAS.stable, ...IDEAS.established];
  return {
    lookingFor: LOOKING_FOR,
    ideas,
    hobbyCount: ideas.filter((idea) => idea.category === 'hobby').length,
    goodDeedCount: ideas.filter((idea) => idea.category === 'good_deed').length,
    dateCount: ideas.filter((idea) => idea.category === 'date').length,
    freeSearchesPerMonth: 99,
    cancellationFineEur: FINE_EUR,
    scamCancelFineEur: 30,
    city: state.me.city,
    country: state.me.country,
    savedLookingFor: state.datePrefs.lookingFor,
    maxAgeGap: state.datePrefs.maxAgeGap,
    lifeStages: state.datePrefs.lifeStages,
    freeDay: state.datePrefs.freeDay,
    walletEur: state.dateWalletEur,
    quota: { used: state.dateMatches.length, limit: null, remaining: null, unlimited: true, monthKey: 'demo' },
    tier: 'gold',
    interestLevel: 72,
    features: {
      unlimitedSearches: true,
      pitchOnReject: false,
      unlimitedCountries: false,
      guideLawyer: false,
      directPitch: false,
    },
  };
}

function pair(state: DemoState, match: DemoDateMatch | null) {
  const otherId = !match ? '' : match.userId1 === state.me.id ? match.userId2 : match.userId1;
  return {
    searching: false,
    match,
    other: card(findPerson(state, otherId)),
    me: card(state.me),
    quota: catalogPayload(state).quota,
    cityScope: 'city' as const,
    emptyReason: match ? null : null,
    walletEur: state.dateWalletEur,
  };
}

export function handleDateMatch(method: string, path: string, body: Record<string, unknown>): { status: number; data: unknown } | null {
  if (!path.startsWith('/api/date-match')) return null;
  const state = getDemoState();

  if (path === '/api/date-match/catalog' && method === 'get') {
    return { status: 200, data: catalogPayload(state) };
  }

  if (path === '/api/date-match/looking-for' && method === 'post') {
    const lookingFor = Array.isArray(body.lookingFor) ? body.lookingFor.map(String).slice(0, 6) : state.datePrefs.lookingFor;
    updateDemo((draft) => {
      draft.datePrefs.lookingFor = lookingFor;
      draft.me.dateLookingFor = lookingFor;
    });
    return { status: 200, data: { lookingFor } };
  }

  if (path === '/api/date-match/search' && method === 'post') {
    const gap = Math.min(20, Math.max(1, Number(body.maxAgeGap) || state.datePrefs.maxAgeGap || 4));
    const stages = Array.isArray(body.lifeStages) ? body.lifeStages.map(String).filter(isStage) : state.datePrefs.lifeStages;
    const freeDay = typeof body.freeDay === 'string' && isWeekday(body.freeDay) ? body.freeDay : state.datePrefs.freeDay;
    const lookingFor = Array.isArray(body.lookingFor) ? body.lookingFor.map(String) : state.datePrefs.lookingFor;
    const lifeStages: LifeStage[] = stages.length ? stages : [state.me.lifeStage];

    let emptyReason: string | null = null;
    let created: DemoDateMatch | null = null;

    const chosen = state.dateMatches.find((item) => item.foundTheOne);
    if (chosen) {
      return {
        status: 200,
        data: {
          ...pair(state, chosen),
          emptyReason: null,
          note: 'Weekly dates are off. You already chose this person.',
        },
      };
    }

    updateDemo((draft) => {
      draft.datePrefs = { maxAgeGap: gap, lifeStages, freeDay, lookingFor };
      draft.me.dateLookingFor = lookingFor;
      const current = openMatch(draft);
      if (current) {
        created = current;
        return;
      }
      if (draft.ui.empty) {
        emptyReason = 'Demo empty state: nobody is free that day.';
        return;
      }
      const candidates = draft.people
        .filter((person) => person.gender !== draft.me.gender)
        .filter((person) => person.city.toLowerCase() === draft.me.city.toLowerCase())
        .filter((person) => Math.abs(person.age - draft.me.age) <= gap)
        .filter((person) => lifeStages.includes(person.lifeStage))
        .filter((person) => person.freeDays.includes(freeDay))
        .sort((a, b) => Math.abs(a.age - draft.me.age) - Math.abs(b.age - draft.me.age));
      const partner = candidates[0];
      if (!partner) {
        emptyReason = `Nobody in ${draft.me.city} is ${lifeStages.map((stage) => STAGE_LABEL[stage]).join(' or ')}, free on ${DAY_LABEL[freeDay]}, and within ${gap} years of ${draft.me.age}. Widen the age gap or pick another day.`;
        return;
      }
      const when = nextEvening(freeDay);
      const now = new Date().toISOString();
      const match: DemoDateMatch = {
        id: demoId('date'),
        userId1: draft.me.id,
        userId2: partner.id,
        lookingFor,
        status: 'awaiting_accept',
        interest1: 70,
        interest2: 74,
        user1Accepted: false,
        user2Accepted: true,
        user1FreeSlots: [],
        user2FreeSlots: [when],
        agreedSlot: null,
        ideaId: null,
        ideaTitle: null,
        ideaDetail: null,
        ideaCategory: null,
        scheduledAt: null,
        chatUnlocked: false,
        identityRevealed: true,
        cancelledBy: null,
        cancelReason: null,
        cancelProofUrl: null,
        cancelProofStatus: 'none',
        finePaidTo: null,
        fineEur: 0,
        ageGap: Math.abs(partner.age - draft.me.age),
        sharedDay: freeDay,
        lifeStage: partner.lifeStage,
        meetingCity: partner.city,
        sameCity: true,
        week: 1,
        introPhase: 'none',
        partnerJoined: false,
        userReady: false,
        partnerReady: false,
        foundTheOne: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.dateMatches.unshift(match);
      created = match;
    });

    const next = getDemoState();
    const match = created || openMatch(next);
    return {
      status: 200,
      data: {
        ...pair(next, match),
        emptyReason,
        note: match
          ? `${DAY_LABEL[match.sharedDay]} fits both of you. ${STAGE_LABEL[match.lifeStage]} life, ${match.ageGap} year${match.ageGap === 1 ? '' : 's'} apart.`
          : emptyReason,
      },
    };
  }

  if (path === '/api/date-match/mine' && method === 'get') {
    const rows = state.dateMatches.map((match) => ({
      match,
      other: card(findPerson(state, match.userId1 === state.me.id ? match.userId2 : match.userId1)),
    }));
    return {
      status: 200,
      data: {
        active: rows.filter((row) => ['picking_idea', 'scheduled', 'awaiting_accept', 'cancel_pending_proof'].includes(row.match.status)),
        pending: [],
        past: rows.filter((row) => ['cancelled', 'completed', 'declined', 'passed'].includes(row.match.status)),
        walletEur: state.dateWalletEur,
      },
    };
  }

  if (path === '/api/date-match/poll' && method === 'get') {
    return { status: 200, data: pair(state, openMatch(state)) };
  }

  const matchId = typeof body.matchId === 'string' ? body.matchId : '';
  const mutate = (change: (match: DemoDateMatch, draft: DemoState) => void) => {
    let found = false;
    updateDemo((draft) => {
      const match = draft.dateMatches.find((item) => item.id === matchId);
      if (!match) return;
      found = true;
      change(match, draft);
      match.updatedAt = new Date().toISOString();
    });
    return found;
  };

  if (path === '/api/date-match/availability' && method === 'post') {
    const slots = Array.isArray(body.slots) ? body.slots.map(String).slice(0, 4) : [];
    const ok = mutate((match) => {
      if (match.userId1 === state.me.id) match.user1FreeSlots = slots;
      else match.user2FreeSlots = slots;
      const shared = match.user1FreeSlots.filter((slot) => match.user2FreeSlots.includes(slot));
      match.agreedSlot = shared[0] || match.user2FreeSlots[0] || slots[0] || null;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    const match = getDemoState().dateMatches.find((item) => item.id === matchId) || null;
    return { status: 200, data: { match } };
  }

  if (path === '/api/date-match/respond' && method === 'post') {
    const accept = body.accept !== false;
    const ok = mutate((match) => {
      if (!accept) {
        match.status = 'declined';
        return;
      }
      match.user1Accepted = true;
      match.status = 'picking_idea';
      if (!match.agreedSlot) match.agreedSlot = match.user2FreeSlots[0] || nextEvening(match.sharedDay);
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId) } };
  }

  if ((path === '/api/date-match/spin' || path === '/api/date-match/select-idea') && method === 'post') {
    const ok = mutate((match) => {
      if (match.ideaId) return;
      const pool = IDEAS[match.lifeStage] || IDEAS.stable;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      match.ideaId = chosen.id;
      match.ideaTitle = chosen.title;
      match.ideaDetail = chosen.detail;
      match.ideaCategory = chosen.category;
      match.status = 'scheduled';
      match.scheduledAt = match.agreedSlot || nextEvening(match.sharedDay);
      match.identityRevealed = true;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    const match = getDemoState().dateMatches.find((item) => item.id === matchId)!;
    updateDemo((draft) => {
      draft.notifications.unshift({
        id: demoId('note'),
        title: 'Date is set',
        body: `${match.ideaTitle} on ${DAY_LABEL[match.sharedDay]}. Missing it without emergency proof costs €${FINE_EUR}.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    });
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId) } };
  }

  if (path === '/api/date-match/intro' && method === 'post') {
    const action = String(body.action || '');
    let message = '';
    const ok = mutate((match) => {
      if (match.status !== 'scheduled') return;
      if (action === 'join') {
        match.partnerJoined = true;
        match.partnerReady = true;
        message = 'They joined the intro call on this phone. No carrier call was placed.';
        return;
      }
      match.introPhase = 'live';
      match.partnerJoined = false;
      message = 'Intro call is open on this phone. They have not picked up yet.';
    });
    if (!ok) return { status: 404, data: { error: 'Set the date before the intro call.' } };
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId), message } };
  }

  if (path === '/api/date-match/ready' && method === 'post') {
    let message = '';
    const ok = mutate((match) => {
      if (match.introPhase !== 'live' || !match.partnerJoined) {
        message = 'Wait until they are on the intro call.';
        return;
      }
      match.userReady = true;
      match.introPhase = 'done';
      message = `You are both ready. The date stays on ${DAY_LABEL[match.sharedDay]}. You can go, or set up another person next week.`;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    if (!getDemoState().dateMatches.find((item) => item.id === matchId)?.userReady) {
      return { status: 400, data: { error: message || 'They are not on the call yet.' } };
    }
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId), message } };
  }

  if (path === '/api/date-match/weekly' && method === 'post') {
    const decision = body.decision === 'the_one' ? 'the_one' : 'next_week';
    let message = '';
    const current = state.dateMatches.find((item) => item.id === matchId);
    if (!current) return { status: 404, data: { error: 'That date is not in this demo.' } };
    if (!current.userReady) return { status: 400, data: { error: 'Finish the intro call and mark ready before you decide.' } };
    if (decision === 'the_one') {
      mutate((match) => {
        match.foundTheOne = true;
        match.status = 'completed';
        message = 'Weekly setup stops. You chose this person.';
      });
      const saved = getDemoState().dateMatches.find((item) => item.id === matchId) || null;
      return { status: 200, data: { match: saved, other: card(findPerson(getDemoState(), saved?.userId2 || '')), message } };
    }
    const passedIds = new Set(state.dateMatches.map((item) => item.userId2));
    updateDemo((draft) => {
      const row = draft.dateMatches.find((item) => item.id === matchId);
      if (row) row.status = 'passed';
      const prefs = draft.datePrefs;
      const candidates = draft.people
        .filter((person) => person.gender !== draft.me.gender)
        .filter((person) => person.city.toLowerCase() === draft.me.city.toLowerCase())
        .filter((person) => Math.abs(person.age - draft.me.age) <= prefs.maxAgeGap)
        .filter((person) => prefs.lifeStages.includes(person.lifeStage))
        .filter((person) => person.freeDays.includes(prefs.freeDay))
        .filter((person) => !passedIds.has(person.id));
      const partner = candidates[0];
      if (!partner) {
        message = 'No one else fits that weekday, age gap, and life stage. Widen the gap or pick another day.';
        return;
      }
      const when = nextEvening(prefs.freeDay);
      const now = new Date().toISOString();
      const week = (row?.week || 1) + 1;
      const created: DemoDateMatch = {
        id: demoId('date'),
        userId1: draft.me.id,
        userId2: partner.id,
        lookingFor: prefs.lookingFor,
        status: 'scheduled',
        interest1: 70,
        interest2: 74,
        user1Accepted: true,
        user2Accepted: true,
        user1FreeSlots: [when],
        user2FreeSlots: [when],
        agreedSlot: when,
        ideaId: 's1',
        ideaTitle: 'River picnic at seven',
        ideaDetail: 'Same kind of plan, new person, next week.',
        ideaCategory: 'date',
        scheduledAt: when,
        chatUnlocked: false,
        identityRevealed: true,
        cancelledBy: null,
        cancelReason: null,
        cancelProofUrl: null,
        cancelProofStatus: 'none',
        finePaidTo: null,
        fineEur: 0,
        ageGap: Math.abs(partner.age - draft.me.age),
        sharedDay: prefs.freeDay,
        lifeStage: partner.lifeStage,
        meetingCity: partner.city,
        sameCity: true,
        week,
        introPhase: 'none',
        partnerJoined: false,
        userReady: false,
        partnerReady: false,
        foundTheOne: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.dateMatches.unshift(created);
      message = `Week ${week}. ${partner.name} is the next intro. Same free day. The call comes before the date.`;
    });
    const live = getDemoState();
    const saved = live.dateMatches.find((item) => item.status === 'scheduled') || null;
    return {
      status: 200,
      data: {
        match: saved,
        other: card(findPerson(live, saved ? saved.userId2 : '')),
        message,
      },
    };
  }

  if (path === '/api/date-match/cancel' && method === 'post') {
    const reason = String(body.reason || '').trim();
    if (!reason) return { status: 400, data: { error: 'Say why you cannot make it.' } };
    const proof = String(body.proofUrl || '').trim();
    let message = '';
    const ok = mutate((match, draft) => {
      match.cancelledBy = draft.me.id;
      match.cancelReason = reason.slice(0, 500);
      match.cancelProofUrl = proof || null;
      if (proof) {
        match.status = 'cancel_pending_proof';
        match.cancelProofStatus = 'pending';
        match.fineEur = 0;
        match.finePaidTo = null;
        message = 'Proof stays on this phone. Your date can accept it, or reject it and the €10 fee applies.';
        return;
      }
      match.status = 'cancelled';
      match.cancelProofStatus = 'none';
      match.fineEur = FINE_EUR;
      match.finePaidTo = match.userId2;
      draft.dateWalletEur -= FINE_EUR;
      message = `You cancelled with no emergency proof. €${FINE_EUR} is owed to your date. No bank or card was charged.`;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    return {
      status: 200,
      data: {
        match: getDemoState().dateMatches.find((item) => item.id === matchId),
        pendingProof: Boolean(proof),
        message,
        walletEur: getDemoState().dateWalletEur,
      },
    };
  }

  if (path === '/api/date-match/cancel/verify' && method === 'post') {
    const valid = body.valid !== false;
    let message = '';
    const ok = mutate((match, draft) => {
      match.status = 'cancelled';
      if (valid) {
        match.cancelProofStatus = 'accepted';
        match.fineEur = 0;
        match.finePaidTo = null;
        message = 'Proof accepted. The date is cancelled and nobody pays the €10 fee.';
        return;
      }
      match.cancelProofStatus = 'rejected';
      match.fineEur = FINE_EUR;
      match.finePaidTo = match.userId1 === draft.me.id ? match.userId2 : match.userId1;
      draft.dateWalletEur -= FINE_EUR;
      message = `Proof was not accepted. €${FINE_EUR} is owed to the other person. No bank or card was charged.`;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId), message, walletEur: getDemoState().dateWalletEur } };
  }

  if (path === '/api/date-match/no-show' && method === 'post') {
    let message = '';
    const ok = mutate((match, draft) => {
      const partnerId = match.userId1 === draft.me.id ? match.userId2 : match.userId1;
      match.status = 'cancelled';
      match.cancelledBy = partnerId;
      match.cancelReason = 'Did not show up';
      match.cancelProofStatus = 'none';
      match.fineEur = FINE_EUR;
      match.finePaidTo = draft.me.id;
      draft.dateWalletEur += FINE_EUR;
      const partner = findPerson(draft, partnerId);
      message = `${partner?.name || 'Your date'} did not show. €${FINE_EUR} is credited to you in this demo. No bank or card was charged.`;
    });
    if (!ok) return { status: 404, data: { error: 'That date is not in this demo.' } };
    return { status: 200, data: { match: getDemoState().dateMatches.find((item) => item.id === matchId), message, walletEur: getDemoState().dateWalletEur } };
  }

  if (path === '/api/date-match/search/cancel') {
    return { status: 200, data: { ok: true } };
  }

  return { status: 200, data: { ...pair(state, openMatch(state)), catalog: catalogPayload(state) } };
}

export function battlePerson(person: DemoPerson, distanceKm: number) {
  const stageLine =
    person.lifeStage === 'building'
      ? 'Still building the first steady year'
      : person.lifeStage === 'established'
        ? 'The work is settled and the calendar is theirs'
        : 'Work and home are already steady';
  return {
    id: person.id,
    name: person.name,
    username: person.username,
    age: person.age,
    profilePicture: person.profilePicture,
    city: person.city,
    distanceKm,
    bestQuality: person.profession,
    futurePlans: stageLine,
    polishedQuality: person.profession,
    polishedFuture: stageLine,
    workingOnSelf: person.lifeStage !== 'established',
  };
}
