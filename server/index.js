import bcrypt from 'bcryptjs';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { getSupabase, requireSupabaseConfig } from './supabase.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const JWT_SECRET = process.env.JWT_SECRET ?? 'greenhand-production-secret';
const PROOF_BUCKET = 'winner-proofs';

app.use(cors());
app.use(express.json());

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}

function toClientUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    selectedCharityId: row.selected_charity_id,
    charityPercentage: row.charity_percentage,
  };
}

function toClientCharity(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: row.category,
    location: row.location,
    image: row.image,
    featured: row.featured,
    eventTitle: row.event_title,
    eventDate: row.event_date,
    totalReceivedCents: row.total_received_cents,
    active: row.active,
  };
}

function toClientScore(row) {
  return {
    id: row.id,
    score: row.score,
    scoreDate: row.score_date,
    createdAt: row.created_at,
  };
}

async function getUserById(userId) {
  const { data, error } = await getSupabase().from('users').select('*').eq('id', userId).single();
  if (error) throw error;
  return data;
}

async function getUserByEmail(email) {
  const { data, error } = await getSupabase().from('users').select('*').eq('email', email).maybeSingle();
  if (error) throw error;
  return data;
}

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Authentication required.' });
    return;
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
    req.user = await getUserById(payload.userId);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid token.' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Admin access required.' });
    return;
  }
  next();
}

async function listCharities() {
  const { data, error } = await getSupabase()
    .from('charities')
    .select('*')
    .eq('active', true)
    .order('featured', { ascending: false })
    .order('name', { ascending: true });
  if (error) throw error;
  return data.map(toClientCharity);
}

async function getScoresByUserId(userId) {
  const { data, error } = await getSupabase()
    .from('scores')
    .select('*')
    .eq('user_id', userId)
    .order('score_date', { ascending: false });
  if (error) throw error;
  return data.map(toClientScore);
}

async function getSubscriptionByUserId(userId) {
  const { data, error } = await getSupabase()
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .order('id', { ascending: false })
    .limit(1)
    .single();
  if (error) throw error;
  return data;
}

async function addNotification(userId, type, subject, body) {
  const { error } = await getSupabase().from('notifications').insert({
    user_id: userId,
    type,
    subject,
    body,
    created_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function getNotificationsByUserId(userId) {
  const { data, error } = await getSupabase()
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('id', { ascending: false })
    .limit(8);
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    subject: row.subject,
    body: row.body,
    type: row.type,
    createdAt: row.created_at,
  }));
}

async function getWinningsByUserId(userId) {
  const { data, error } = await getSupabase()
    .from('winners')
    .select('*, draws!inner(month_label)')
    .eq('user_id', userId)
    .order('id', { ascending: false });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    drawId: row.draw_id,
    drawMonth: row.draws.month_label,
    matchCount: row.match_count,
    prizeCents: row.prize_cents,
    status: row.status,
    paymentState: row.payment_state,
    proofImage: row.proof_image,
    reviewNote: row.review_note,
  }));
}

async function computePrizePool() {
  const { data, error } = await getSupabase().from('subscriptions').select('amount_cents').eq('status', 'active');
  if (error) throw error;
  const totalRevenue = data.reduce((sum, row) => sum + row.amount_cents, 0);
  return {
    activeSubscribers: data.length,
    prizePoolCents: Math.round(totalRevenue * 0.2),
  };
}

async function computeCharityContributionTotal() {
  const { data: subscriptions, error: subscriptionError } = await getSupabase()
    .from('subscriptions')
    .select('amount_cents, user_id')
    .eq('status', 'active');
  if (subscriptionError) throw subscriptionError;

  const userIds = [...new Set(subscriptions.map((row) => row.user_id))];
  if (userIds.length === 0) return 0;
  const { data: users, error: usersError } = await getSupabase()
    .from('users')
    .select('id, charity_percentage')
    .in('id', userIds);
  if (usersError) throw usersError;

  const userMap = new Map(users.map((user) => [user.id, user.charity_percentage]));
  return subscriptions.reduce((sum, row) => {
    const percentage = userMap.get(row.user_id) ?? 10;
    return sum + Math.round(row.amount_cents * (percentage / 100));
  }, 0);
}

function getNextDrawDate() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString();
}

function nextMonthLabel(date = new Date()) {
  return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

function pickRandomNumbers() {
  const numbers = new Set();
  while (numbers.size < 5) numbers.add(Math.floor(Math.random() * 45) + 1);
  return [...numbers].sort((a, b) => a - b);
}

async function pickWeightedNumbers() {
  const { data, error } = await getSupabase().from('scores').select('score');
  if (error) throw error;
  const frequency = new Map();
  data.forEach((row) => frequency.set(row.score, (frequency.get(row.score) ?? 0) + 1));
  const ordered = [...Array.from({ length: 45 }, (_, index) => index + 1)].sort((a, b) => {
    const freqA = frequency.get(a) ?? 0;
    const freqB = frequency.get(b) ?? 0;
    if (freqA === freqB) return a - b;
    return freqA - freqB;
  });
  const pool = [...ordered.slice(0, 20), ...ordered.slice(-10)];
  const picked = new Set();
  while (picked.size < 5) picked.add(pool[Math.floor(Math.random() * pool.length)]);
  return [...picked].sort((a, b) => a - b);
}

async function getCurrentJackpot() {
  const { data, error } = await getSupabase()
    .from('draws')
    .select('jackpot_cents')
    .eq('status', 'published')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.jackpot_cents ?? 0;
}

async function calculateDraw(logicMode) {
  const numbers = logicMode === 'weighted' ? await pickWeightedNumbers() : pickRandomNumbers();
  const { activeSubscribers, prizePoolCents } = await computePrizePool();
  const jackpotCarry = await getCurrentJackpot();

  const { data: users, error: usersError } = await getSupabase()
    .from('users')
    .select('id, name, role')
    .eq('role', 'subscriber');
  if (usersError) throw usersError;
  const { data: subscriptions, error: subscriptionsError } = await getSupabase()
    .from('subscriptions')
    .select('user_id')
    .eq('status', 'active');
  if (subscriptionsError) throw subscriptionsError;

  const activeUserIds = new Set(subscriptions.map((row) => row.user_id));
  const subscribers = users.filter((user) => activeUserIds.has(user.id));
  const winnersByCount = new Map([
    [3, []],
    [4, []],
    [5, []],
  ]);

  for (const user of subscribers) {
    const latestScores = (await getScoresByUserId(user.id)).slice(0, 5).map((score) => score.score);
    const matches = latestScores.filter((score) => numbers.includes(score)).length;
    if (matches >= 3) winnersByCount.get(matches).push(user);
  }

  const poolShares = {
    3: Math.round(prizePoolCents * 0.25),
    4: Math.round(prizePoolCents * 0.35),
    5: Math.round(prizePoolCents * 0.4) + jackpotCarry,
  };

  const winnersByTier = [5, 4, 3].map((matchCount) => {
    const winners = winnersByCount.get(matchCount);
    const totalPrizeCents = winners.length > 0 || matchCount !== 5 ? poolShares[matchCount] : 0;
    return {
      matchCount,
      winners,
      winnerCount: winners.length,
      totalPrizeCents,
      splitPrizeCents: winners.length ? Math.floor(totalPrizeCents / winners.length) : 0,
      userNames: winners.map((winner) => winner.name),
    };
  });

  return {
    monthLabel: nextMonthLabel(),
    drawDate: getNextDrawDate(),
    logicMode,
    numbers,
    prizePoolCents,
    activeSubscribers,
    jackpotCents: winnersByTier.find((tier) => tier.matchCount === 5 && tier.winnerCount === 0)?.totalPrizeCents ?? 0,
    winnersByTier,
  };
}

async function ensureProofBucket() {
  const { data, error } = await getSupabase().storage.listBuckets();
  if (error) throw error;
  if (!data.some((bucket) => bucket.name === PROOF_BUCKET)) {
    const { error: createError } = await getSupabase().storage.createBucket(PROOF_BUCKET, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
    });
    if (createError && !createError.message.includes('already exists')) throw createError;
  }
}

async function getDashboardPayload(userId) {
  const user = await getUserById(userId);
  const subscription = await getSubscriptionByUserId(userId);
  const charities = await listCharities();
  const selectedCharity = charities.find((charity) => charity.id === user.selected_charity_id) ?? null;
  const scores = await getScoresByUserId(userId);
  const winnings = await getWinningsByUserId(userId);
  const notifications = await getNotificationsByUserId(userId);
  const { data: draws, error } = await getSupabase().from('draws').select('id').eq('status', 'published');
  if (error) throw error;

  return {
    user: toClientUser(user),
    subscription: {
      plan: subscription.plan,
      status: subscription.status,
      renewalDate: subscription.renewal_date,
      amountCents: subscription.amount_cents,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    scores,
    selectedCharity,
    charities,
    participation: {
      drawsEntered: draws.length,
      upcomingDrawLabel: nextMonthLabel(),
      nextDrawDate: getNextDrawDate(),
      totalWonCents: winnings.reduce((sum, winner) => sum + winner.prizeCents, 0),
      pendingWinningsCents: winnings
        .filter((winner) => winner.paymentState === 'pending' && winner.status === 'approved')
        .reduce((sum, winner) => sum + winner.prizeCents, 0),
    },
    winnings,
    notifications,
  };
}

async function getAdminPayload() {
  const { data: users, error: usersError } = await getSupabase().from('users').select('*').order('id', { ascending: true });
  if (usersError) throw usersError;
  const { data: subscriptions, error: subscriptionsError } = await getSupabase().from('subscriptions').select('*');
  if (subscriptionsError) throw subscriptionsError;
  const { data: draws, error: drawsError } = await getSupabase().from('draws').select('*').order('id', { ascending: false });
  if (drawsError) throw drawsError;
  const { data: winners, error: winnersError } = await getSupabase()
    .from('winners')
    .select('*, draws!inner(month_label)')
    .order('id', { ascending: false });
  if (winnersError) throw winnersError;

  const usersWithScores = await Promise.all(
    users.map(async (user) => {
      const subscription = subscriptions.filter((item) => item.user_id === user.id).sort((a, b) => b.id - a.id)[0];
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        charityPercentage: user.charity_percentage,
        selectedCharityId: user.selected_charity_id,
        subscriptionStatus: subscription?.status ?? 'inactive',
        plan: subscription?.plan ?? 'monthly',
        renewalDate: subscription?.renewal_date ?? new Date().toISOString(),
        latestScores: (await getScoresByUserId(user.id)).slice(0, 5),
      };
    }),
  );

  const latestDraw = draws[0]
    ? {
        monthLabel: draws[0].month_label,
        logicMode: draws[0].logic_mode,
        numbers: draws[0].numbers_json,
        prizePoolCents: draws[0].pool_total_cents,
        jackpotCents: draws[0].jackpot_cents,
        winnersByTier: [5, 4, 3].map((matchCount) => {
          const tierWinners = winners.filter((winner) => winner.draw_id === draws[0].id && winner.match_count === matchCount);
          return {
            matchCount,
            winnerCount: tierWinners.length,
            totalPrizeCents: tierWinners.reduce((sum, winner) => sum + winner.prize_cents, 0),
            userNames: tierWinners.map((winner) => users.find((user) => user.id === winner.user_id)?.name ?? 'Unknown'),
          };
        }),
      }
    : null;

  return {
    users: usersWithScores,
    charities: await listCharities(),
    winners: winners.map((winner) => ({
      id: winner.id,
      drawId: winner.draw_id,
      drawMonth: winner.draws.month_label,
      matchCount: winner.match_count,
      prizeCents: winner.prize_cents,
      status: winner.status,
      paymentState: winner.payment_state,
      proofImage: winner.proof_image,
      reviewNote: winner.review_note,
      userName: users.find((user) => user.id === winner.user_id)?.name ?? 'Unknown',
      userEmail: users.find((user) => user.id === winner.user_id)?.email ?? 'Unknown',
    })),
    reports: {
      totalUsers: users.length,
      activeSubscribers: (await computePrizePool()).activeSubscribers,
      totalPrizePoolCents: draws.reduce((sum, draw) => sum + draw.pool_total_cents, 0),
      charityContributionCents: await computeCharityContributionTotal(),
      rolloverJackpotCents: await getCurrentJackpot(),
      drawCount: draws.length,
    },
    latestDraw,
  };
}

app.get('/api/public/home', async (_req, res, next) => {
  try {
    const charities = await listCharities();
    const { activeSubscribers, prizePoolCents } = await computePrizePool();
    res.json({
      charities,
      featuredCharity: charities.find((charity) => charity.featured) ?? null,
      metrics: {
        activeSubscribers,
        prizePoolCents,
        charityCents: await computeCharityContributionTotal(),
        nextDrawDate: getNextDrawDate(),
      },
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/public/charities', async (_req, res, next) => {
  try {
    res.json({ charities: await listCharities() });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/signup', async (req, res, next) => {
  try {
    const { name, email, password, plan, charityId, charityPercentage } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ message: 'Name, email, and password are required.' });
      return;
    }
    if (charityPercentage < 10) {
      res.status(400).json({ message: 'Charity percentage must be at least 10%.' });
      return;
    }

    if (await getUserByEmail(email)) {
      res.status(400).json({ message: 'Email already registered.' });
      return;
    }

    const { data: user, error: insertError } = await getSupabase()
      .from('users')
      .insert({
        name,
        email,
        password_hash: bcrypt.hashSync(password, 10),
        role: 'subscriber',
        selected_charity_id: charityId,
        charity_percentage: charityPercentage,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (insertError) throw insertError;

    const amountCents = plan === 'yearly' ? 2000000 : 200000;
    const startDate = new Date();
    const renewalDate = new Date(startDate);
    renewalDate.setMonth(renewalDate.getMonth() + (plan === 'yearly' ? 12 : 1));

    const { error: subscriptionError } = await getSupabase().from('subscriptions').insert({
      user_id: user.id,
      plan,
      status: 'active',
      amount_cents: amountCents,
      start_date: startDate.toISOString(),
      renewal_date: renewalDate.toISOString(),
      cancel_at_period_end: false,
    });
    if (subscriptionError) throw subscriptionError;

    await addNotification(user.id, 'email', 'Welcome to GreenHand Impact', 'Your membership is live and ready.');
    res.json({ token: signToken(user.id), user: toClientUser(user) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await getUserByEmail(email);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }
    res.json({ token: signToken(user.id), user: toClientUser(user) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: toClientUser(req.user) });
});

app.get('/api/dashboard', requireAuth, async (req, res, next) => {
  try {
    res.json(await getDashboardPayload(req.user.id));
  } catch (error) {
    next(error);
  }
});

app.put('/api/dashboard/charity', requireAuth, async (req, res, next) => {
  try {
    const { charityId, charityPercentage } = req.body;
    if (charityPercentage < 10) {
      res.status(400).json({ message: 'Minimum charity percentage is 10%.' });
      return;
    }
    const { error } = await getSupabase()
      .from('users')
      .update({ selected_charity_id: charityId, charity_percentage: charityPercentage })
      .eq('id', req.user.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.put('/api/dashboard/subscription', requireAuth, async (req, res, next) => {
  try {
    const { cancelAtPeriodEnd } = req.body;
    const { error } = await getSupabase()
      .from('subscriptions')
      .update({ cancel_at_period_end: Boolean(cancelAtPeriodEnd) })
      .eq('user_id', req.user.id);
    if (error) throw error;
    await addNotification(
      req.user.id,
      'subscription',
      cancelAtPeriodEnd ? 'Subscription cancellation scheduled' : 'Subscription restored',
      cancelAtPeriodEnd ? 'Your access remains active until the current period ends.' : 'Auto-renew has been restored.',
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post('/api/scores', requireAuth, async (req, res, next) => {
  try {
    const { score, scoreDate } = req.body;
    if (!scoreDate || score < 1 || score > 45) {
      res.status(400).json({ message: 'Scores must be between 1 and 45 and include a date.' });
      return;
    }

    const { data: existing, error: existingError } = await getSupabase()
      .from('scores')
      .select('id')
      .eq('user_id', req.user.id)
      .eq('score_date', scoreDate)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      res.status(400).json({ message: 'Only one score entry is allowed per date. Edit the existing record instead.' });
      return;
    }

    const timestamp = new Date().toISOString();
    const { error: insertError } = await getSupabase().from('scores').insert({
      user_id: req.user.id,
      score,
      score_date: scoreDate,
      created_at: timestamp,
      updated_at: timestamp,
    });
    if (insertError) throw insertError;

    const scores = await getScoresByUserId(req.user.id);
    const overflow = scores.slice(5);
    if (overflow.length > 0) {
      const { error: deleteError } = await getSupabase()
        .from('scores')
        .delete()
        .in('id', overflow.map((item) => item.id));
      if (deleteError) throw deleteError;
    }

    await addNotification(req.user.id, 'score', 'Scorecard updated', 'Your latest round has been saved.');
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post('/api/winners/:winnerId/proof', requireAuth, upload.single('proof'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: 'Proof image is required.' });
      return;
    }

    const { data: winner, error: winnerError } = await getSupabase()
      .from('winners')
      .select('*')
      .eq('id', Number(req.params.winnerId))
      .eq('user_id', req.user.id)
      .single();
    if (winnerError) throw winnerError;

    await ensureProofBucket();
    const filePath = `${req.user.id}/${winner.id}-${Date.now()}-${req.file.originalname}`;
    const { error: uploadError } = await getSupabase().storage
      .from(PROOF_BUCKET)
      .upload(filePath, req.file.buffer, { contentType: req.file.mimetype, upsert: true });
    if (uploadError) throw uploadError;
    const { data } = getSupabase().storage.from(PROOF_BUCKET).getPublicUrl(filePath);

    const { error: updateError } = await getSupabase()
      .from('winners')
      .update({ proof_image: data.publicUrl })
      .eq('id', winner.id);
    if (updateError) throw updateError;

    await addNotification(req.user.id, 'winner', 'Proof uploaded', 'Your winner proof is ready for admin review.');
    res.json({ proofImage: data.publicUrl });
  } catch (error) {
    next(error);
  }
});

async function persistDraw(result, publish) {
  const { data: draw, error: drawError } = await getSupabase()
    .from('draws')
    .insert({
      month_label: result.monthLabel,
      draw_date: result.drawDate,
      logic_mode: result.logicMode,
      status: publish ? 'published' : 'simulation',
      numbers_json: result.numbers,
      pool_total_cents: result.prizePoolCents,
      jackpot_cents: result.jackpotCents,
      published_at: publish ? new Date().toISOString() : null,
    })
    .select()
    .single();
  if (drawError) throw drawError;

  if (!publish) return;

  for (const tier of result.winnersByTier) {
    for (const winner of tier.winners) {
      const { error } = await getSupabase().from('winners').insert({
        draw_id: draw.id,
        user_id: winner.id,
        match_count: tier.matchCount,
        prize_cents: tier.splitPrizeCents,
        status: 'pending',
        payment_state: 'pending',
      });
      if (error) throw error;
      await addNotification(
        winner.id,
        'winner',
        `${result.monthLabel} draw published`,
        `You hit a ${tier.matchCount}-number match. Upload proof to begin review.`,
      );
    }
  }
}

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getAdminPayload());
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/draws/simulate', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const logicMode = req.body.logicMode === 'weighted' ? 'weighted' : 'random';
    const result = await calculateDraw(logicMode);
    await persistDraw(result, false);
    res.json({ message: `${logicMode} simulation generated with numbers ${result.numbers.join(', ')}.` });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/draws/publish', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const logicMode = req.body.logicMode === 'weighted' ? 'weighted' : 'random';
    const result = await calculateDraw(logicMode);
    await persistDraw(result, true);
    res.json({ message: `${result.monthLabel} draw published with ${logicMode} logic.` });
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/winners/:winnerId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { status, paymentState } = req.body;
    const { error } = await getSupabase()
      .from('winners')
      .update({
        status,
        payment_state: paymentState,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', Number(req.params.winnerId));
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const message =
    error?.message === 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
      ? 'Server is missing deployment environment variables.'
      : error?.message || 'The server hit an unexpected error.';
  res.status(500).json({ message });
});

export default app;

if (process.env.VERCEL !== '1') {
  try {
    requireSupabaseConfig();
    const port = Number(process.env.PORT ?? 3001);
    app.listen(port, () => {
      console.log(`GreenHand server running on http://localhost:${port}`);
    });
  } catch (error) {
    console.log(error.message);
  }
}
