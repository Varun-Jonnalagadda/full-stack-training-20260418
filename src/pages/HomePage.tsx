import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { PublicPayload } from '../types';

export function HomePage() {
  const [data, setData] = useState<PublicPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<PublicPayload>('/public/home')
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return <div className="center-copy">{error}</div>;
  }

  if (!data) {
    return <div className="center-copy">Loading platform story...</div>;
  }

  return (
    <div className="page page-home">
      <section className="hero-section">
        <div>
          <p className="eyebrow">Modern golf, human impact</p>
          <h1>Turn your latest five rounds into monthly rewards and real charity funding.</h1>
          <p className="lede">
            GreenHand Impact is a subscription platform where golfers track stableford scores, fund their
            chosen cause, and enter a monthly prize draw without the stale clubhouse aesthetic.
          </p>
          <div className="hero-actions">
            <Link className="button-link" to="/auth">
              Start subscription
            </Link>
            <a className="ghost-button" href="#charities">
              Explore charities
            </a>
          </div>
        </div>

        <div className="highlight-card">
          <p className="eyebrow">Featured impact</p>
          <h2>{data.featuredCharity?.name ?? 'Charity spotlight coming soon'}</h2>
          <p>{data.featuredCharity?.description}</p>
          <div className="stat-grid">
            <article>
              <strong>{data.metrics.activeSubscribers}</strong>
              <span>Active subscribers</span>
            </article>
            <article>
              <strong>₹{Math.round(data.metrics.prizePoolCents / 100).toLocaleString()}</strong>
              <span>Total prize pool</span>
            </article>
            <article>
              <strong>₹{Math.round(data.metrics.charityCents / 100).toLocaleString()}</strong>
              <span>Directed to charity</span>
            </article>
            <article>
              <strong>{new Date(data.metrics.nextDrawDate).toLocaleDateString()}</strong>
              <span>Next draw date</span>
            </article>
          </div>
        </div>
      </section>

      <section className="content-grid">
        <article className="card">
          <p className="eyebrow">How it works</p>
          <h3>Subscribe, track, support, win.</h3>
          <ul className="feature-list">
            <li>Choose monthly or discounted yearly membership.</li>
            <li>Enter your latest five Stableford scores with unique dates.</li>
            <li>Lock a minimum 10% of your fee to a charity you care about.</li>
            <li>Get entered into monthly 3, 4, and 5-match prize pools.</li>
          </ul>
        </article>

        <article className="card">
          <p className="eyebrow">Draw mechanics</p>
          <h3>Two operating modes for admin control.</h3>
          <ul className="feature-list">
            <li>Random mode generates five winning numbers from 1 to 45.</li>
            <li>Weighted mode biases toward the platform’s most and least frequent scores.</li>
            <li>Simulation previews winners and prize splits before publish.</li>
            <li>Unclaimed 5-match jackpot rolls into the next month automatically.</li>
          </ul>
        </article>
      </section>

      <section className="card" id="charities">
        <p className="eyebrow">Charity directory</p>
        <h3>Causes available at signup and beyond</h3>
        <div className="charity-grid">
          {data.charities.map((charity) => (
            <article key={charity.id} className="charity-card">
              <div className="charity-tag">{charity.category}</div>
              <h4>{charity.name}</h4>
              <p>{charity.description}</p>
              <div className="mini-meta">
                <span>{charity.location}</span>
                <span>{charity.eventTitle}</span>
                <span>{new Date(charity.eventDate).toLocaleDateString()}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="card callout">
        <div>
          <p className="eyebrow">Demo access</p>
          <h3>Ready-to-test subscriber and admin flows are seeded.</h3>
          <p>
            Subscriber: <code>golfer@greenhand.test</code> / <code>demo123</code>
            <br />
            Admin: <code>admin@greenhand.test</code> / <code>admin123</code>
          </p>
        </div>
        <Link className="button-link" to="/auth">
          Open the app
        </Link>
      </section>
    </div>
  );
}
