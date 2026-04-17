export type PlanType = 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'inactive' | 'cancelled' | 'lapsed';
export type DrawLogicMode = 'random' | 'weighted';
export type DrawStatus = 'simulation' | 'published';
export type WinnerStatus = 'pending' | 'approved' | 'rejected';
export type PaymentState = 'pending' | 'paid';

export interface Charity {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: string;
  location: string;
  image: string;
  featured: boolean;
  eventTitle: string;
  eventDate: string;
  totalReceivedCents: number;
  active: boolean;
}

export interface ScoreEntry {
  id: number;
  score: number;
  scoreDate: string;
  createdAt: string;
}

export interface SubscriptionSummary {
  plan: PlanType;
  status: SubscriptionStatus;
  renewalDate: string;
  amountCents: number;
  cancelAtPeriodEnd: boolean;
}

export interface ParticipationSummary {
  drawsEntered: number;
  upcomingDrawLabel: string;
  nextDrawDate: string;
  totalWonCents: number;
  pendingWinningsCents: number;
}

export interface WinnerRecord {
  id: number;
  drawId: number;
  drawMonth: string;
  matchCount: number;
  prizeCents: number;
  status: WinnerStatus;
  paymentState: PaymentState;
  proofImage: string | null;
  reviewNote: string | null;
}

export interface NotificationItem {
  id: number;
  subject: string;
  body: string;
  type: string;
  createdAt: string;
}

export interface UserSession {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'subscriber';
  selectedCharityId: number | null;
  charityPercentage: number;
}

export interface DashboardPayload {
  user: UserSession;
  subscription: SubscriptionSummary;
  scores: ScoreEntry[];
  selectedCharity: Charity | null;
  charities: Charity[];
  participation: ParticipationSummary;
  winnings: WinnerRecord[];
  notifications: NotificationItem[];
}

export interface PublicMetrics {
  activeSubscribers: number;
  prizePoolCents: number;
  charityCents: number;
  nextDrawDate: string;
}

export interface PublicPayload {
  charities: Charity[];
  metrics: PublicMetrics;
  featuredCharity: Charity | null;
}

export interface DrawResult {
  monthLabel: string;
  logicMode: DrawLogicMode;
  numbers: number[];
  prizePoolCents: number;
  jackpotCents: number;
  winnersByTier: Array<{
    matchCount: number;
    winnerCount: number;
    totalPrizeCents: number;
    userNames: string[];
  }>;
}

export interface AdminUserRow {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'subscriber';
  charityPercentage: number;
  selectedCharityId: number | null;
  subscriptionStatus: SubscriptionStatus;
  plan: PlanType;
  renewalDate: string;
  latestScores: ScoreEntry[];
}

export interface AdminWinnerRow extends WinnerRecord {
  userName: string;
  userEmail: string;
}

export interface AdminReport {
  totalUsers: number;
  activeSubscribers: number;
  totalPrizePoolCents: number;
  charityContributionCents: number;
  rolloverJackpotCents: number;
  drawCount: number;
}

export interface AdminPayload {
  users: AdminUserRow[];
  charities: Charity[];
  winners: AdminWinnerRow[];
  reports: AdminReport;
  latestDraw: DrawResult | null;
}
