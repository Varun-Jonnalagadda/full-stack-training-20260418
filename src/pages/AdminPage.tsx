import { useEffect, useState } from 'react';
import { api } from '../api';
import type { AdminPayload, DrawLogicMode } from '../types';

export function AdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    try {
      const payload = await api.get<AdminPayload>('/admin/overview');
      setData(payload);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    void loadAdmin();
  }, []);

  const runDraw = async (mode: DrawLogicMode, publish: boolean) => {
    try {
      const response = await api.post<{ message: string }>(`/admin/draws/${publish ? 'publish' : 'simulate'}`, {
        logicMode: mode,
      });
      setMessage(response.message);
      await loadAdmin();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const reviewWinner = async (winnerId: number, status: 'approved' | 'rejected') => {
    try {
      await api.put(`/admin/winners/${winnerId}`, {
        status,
        paymentState: status === 'approved' ? 'pending' : 'pending',
      });
      setMessage(`Winner ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const markPaid = async (winnerId: number) => {
    try {
      await api.put(`/admin/winners/${winnerId}`, {
        paymentState: 'paid',
        status: 'approved',
      });
      setMessage('Payout marked as completed.');
      await loadAdmin();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (error && !data) {
    return <div className="center-copy">{error}</div>;
  }

  if (!data) {
    return <div className="center-copy">Loading admin control room...</div>;
  }

  return (
    <div className="page">
      <section className="stat-grid card">
        <article>
          <strong>{data.reports.totalUsers}</strong>
          <span>Total users</span>
        </article>
        <article>
          <strong>{data.reports.activeSubscribers}</strong>
          <span>Active subscribers</span>
        </article>
        <article>
          <strong>₹{Math.round(data.reports.totalPrizePoolCents / 100).toLocaleString()}</strong>
          <span>Total prize pool</span>
        </article>
        <article>
          <strong>₹{Math.round(data.reports.charityContributionCents / 100).toLocaleString()}</strong>
          <span>Charity contributions</span>
        </article>
      </section>

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">Draw management</p>
          <h3>Simulation and publish controls</h3>
          <div className="button-row">
            <button className="ghost-button" onClick={() => runDraw('random', false)}>
              Simulate random
            </button>
            <button className="ghost-button" onClick={() => runDraw('weighted', false)}>
              Simulate weighted
            </button>
            <button className="button-link" onClick={() => runDraw('random', true)}>
              Publish random
            </button>
            <button className="button-link" onClick={() => runDraw('weighted', true)}>
              Publish weighted
            </button>
          </div>

          {data.latestDraw ? (
            <div className="table-list">
              <article className="table-row stacked">
                <strong>
                  {data.latestDraw.monthLabel} · {data.latestDraw.logicMode}
                </strong>
                <span>Numbers: {data.latestDraw.numbers.join(', ')}</span>
                <span>Prize pool: ₹{Math.round(data.latestDraw.prizePoolCents / 100).toLocaleString()}</span>
                <span>Jackpot carry: ₹{Math.round(data.latestDraw.jackpotCents / 100).toLocaleString()}</span>
              </article>
              {data.latestDraw.winnersByTier.map((tier) => (
                <article key={tier.matchCount} className="table-row stacked">
                  <strong>{tier.matchCount}-match tier</strong>
                  <span>{tier.winnerCount} winners</span>
                  <span>₹{Math.round(tier.totalPrizeCents / 100).toLocaleString()} distributed</span>
                  <span>{tier.userNames.join(', ') || 'No winners'}</span>
                </article>
              ))}
            </div>
          ) : null}
        </article>

        <article className="card">
          <p className="eyebrow">Users</p>
          <h3>Subscriber management</h3>
          <div className="table-list">
            {data.users.map((user) => (
              <article key={user.id} className="table-row stacked">
                <strong>
                  {user.name} · {user.role}
                </strong>
                <span>{user.email}</span>
                <span>
                  {user.plan} / {user.subscriptionStatus} / renewal {new Date(user.renewalDate).toLocaleDateString()}
                </span>
                <span>Scores: {user.latestScores.map((score) => `${score.score} (${score.scoreDate})`).join(', ')}</span>
              </article>
            ))}
          </div>
        </article>
      </section>

      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">Winners</p>
          <h3>Review proofs and payments</h3>
          <div className="table-list">
            {data.winners.map((winner) => (
              <article key={winner.id} className="winner-card">
                <div>
                  <strong>
                    {winner.userName} · {winner.drawMonth}
                  </strong>
                  <div className="mini-meta">
                    <span>{winner.userEmail}</span>
                    <span>{winner.matchCount}-match</span>
                    <span>{winner.status}</span>
                    <span>{winner.paymentState}</span>
                  </div>
                  {winner.proofImage ? (
                    <a href={winner.proofImage} target="_blank" rel="noreferrer">
                      Open uploaded proof
                    </a>
                  ) : (
                    <span>No proof uploaded yet</span>
                  )}
                </div>
                <div className="button-column">
                  <button className="ghost-button" onClick={() => reviewWinner(winner.id, 'approved')}>
                    Approve
                  </button>
                  <button className="ghost-button" onClick={() => reviewWinner(winner.id, 'rejected')}>
                    Reject
                  </button>
                  <button className="button-link" onClick={() => markPaid(winner.id)}>
                    Mark paid
                  </button>
                </div>
              </article>
            ))}
          </div>
        </article>

        <article className="card">
          <p className="eyebrow">Charities</p>
          <h3>Available causes</h3>
          <div className="table-list">
            {data.charities.map((charity) => (
              <article key={charity.id} className="table-row stacked">
                <strong>{charity.name}</strong>
                <span>{charity.description}</span>
                <span>
                  {charity.category} · {charity.location} · ₹
                  {Math.round(charity.totalReceivedCents / 100).toLocaleString()}
                </span>
              </article>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
