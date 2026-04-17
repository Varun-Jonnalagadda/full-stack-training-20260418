import { useEffect, useState } from 'react';
import { api } from '../api';
import type { DashboardPayload } from '../types';

export function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [scoreForm, setScoreForm] = useState({ score: 36, scoreDate: '' });

  const loadDashboard = async () => {
    try {
      const payload = await api.get<DashboardPayload>('/dashboard');
      setData(payload);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const saveScore = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await api.post('/scores', scoreForm);
      setMessage('Score saved. The list keeps your latest five rounds automatically.');
      setScoreForm({ score: 36, scoreDate: '' });
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const updateCharity = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      await api.put('/dashboard/charity', {
        charityId: Number(formData.get('charityId')),
        charityPercentage: Number(formData.get('charityPercentage')),
      });
      setMessage('Charity preferences updated.');
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const updateSubscription = async (cancelAtPeriodEnd: boolean) => {
    try {
      await api.put('/dashboard/subscription', { cancelAtPeriodEnd });
      setMessage(cancelAtPeriodEnd ? 'Subscription set to cancel at period end.' : 'Subscription restored.');
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const uploadProof = async (winnerId: number, file: File | null) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('proof', file);
    try {
      await api.upload(`/winners/${winnerId}/proof`, formData);
      setMessage('Winner proof uploaded for admin review.');
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (error && !data) {
    return <div className="center-copy">{error}</div>;
  }

  if (!data) {
    return <div className="center-copy">Building your dashboard...</div>;
  }

  return (
    <div className="page">
      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">Subscription</p>
          <h2>{data.subscription.plan} membership</h2>
          <div className="meta-stack">
            <span>Status: {data.subscription.status}</span>
            <span>Renewal: {new Date(data.subscription.renewalDate).toLocaleDateString()}</span>
            <span>Amount: ₹{Math.round(data.subscription.amountCents / 100).toLocaleString()}</span>
          </div>
          <div className="button-row">
            <button
              className="ghost-button"
              onClick={() => updateSubscription(!data.subscription.cancelAtPeriodEnd)}
            >
              {data.subscription.cancelAtPeriodEnd ? 'Restore renewal' : 'Cancel at period end'}
            </button>
          </div>
        </article>

        <article className="card">
          <p className="eyebrow">Participation</p>
          <h2>{data.participation.drawsEntered} draws entered</h2>
          <div className="meta-stack">
            <span>Upcoming draw: {data.participation.upcomingDrawLabel}</span>
            <span>Draw date: {new Date(data.participation.nextDrawDate).toLocaleDateString()}</span>
            <span>Total won: ₹{Math.round(data.participation.totalWonCents / 100).toLocaleString()}</span>
            <span>
              Pending payouts: ₹{Math.round(data.participation.pendingWinningsCents / 100).toLocaleString()}
            </span>
          </div>
        </article>
      </section>

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">Score entry</p>
          <h3>Latest five Stableford rounds</h3>
          <form className="form-grid compact" onSubmit={saveScore}>
            <label>
              Score
              <input
                type="number"
                min={1}
                max={45}
                value={scoreForm.score}
                onChange={(event) => setScoreForm((current) => ({ ...current, score: Number(event.target.value) }))}
              />
            </label>
            <label>
              Date
              <input
                type="date"
                value={scoreForm.scoreDate}
                onChange={(event) => setScoreForm((current) => ({ ...current, scoreDate: event.target.value }))}
              />
            </label>
            <button className="button-link" type="submit">
              Save score
            </button>
          </form>

          <div className="table-list">
            {data.scores.map((score) => (
              <article key={score.id} className="table-row">
                <strong>{score.score} pts</strong>
                <span>{new Date(score.scoreDate).toLocaleDateString()}</span>
              </article>
            ))}
          </div>
        </article>

        <article className="card">
          <p className="eyebrow">Charity settings</p>
          <h3>Your selected cause</h3>
          <form className="form-grid compact" onSubmit={updateCharity}>
            <label>
              Charity
              <select name="charityId" defaultValue={data.selectedCharity?.id ?? ''}>
                {data.charities.map((charity) => (
                  <option key={charity.id} value={charity.id}>
                    {charity.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Contribution %
              <input
                name="charityPercentage"
                type="number"
                min={10}
                max={90}
                defaultValue={data.user.charityPercentage}
              />
            </label>
            <button className="button-link" type="submit">
              Update charity mix
            </button>
          </form>

          {data.selectedCharity ? (
            <div className="charity-card dashboard-charity">
              <div className="charity-tag">{data.selectedCharity.category}</div>
              <h4>{data.selectedCharity.name}</h4>
              <p>{data.selectedCharity.description}</p>
            </div>
          ) : null}
        </article>
      </section>

      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">Winnings</p>
          <h3>Verification and payouts</h3>
          <div className="table-list">
            {data.winnings.map((winner) => (
              <article key={winner.id} className="winner-card">
                <div>
                  <strong>{winner.drawMonth}</strong>
                  <div className="mini-meta">
                    <span>{winner.matchCount}-number match</span>
                    <span>₹{Math.round(winner.prizeCents / 100).toLocaleString()}</span>
                    <span>{winner.paymentState}</span>
                  </div>
                </div>
                <label className="upload-label">
                  Upload proof
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => uploadProof(winner.id, event.target.files?.[0] ?? null)}
                  />
                </label>
              </article>
            ))}
          </div>
        </article>

        <article className="card">
          <p className="eyebrow">Notifications</p>
          <h3>System updates and winner alerts</h3>
          <div className="table-list">
            {data.notifications.map((notification) => (
              <article key={notification.id} className="table-row stacked">
                <strong>{notification.subject}</strong>
                <span>{notification.body}</span>
                <small>{new Date(notification.createdAt).toLocaleString()}</small>
              </article>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
