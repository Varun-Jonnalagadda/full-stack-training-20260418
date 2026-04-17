import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../components/AuthContext';
import type { Charity } from '../types';

export function AuthPage() {
  const { user, login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [charities, setCharities] = useState<Charity[]>([]);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [signupForm, setSignupForm] = useState({
    name: '',
    email: '',
    password: '',
    plan: 'monthly' as 'monthly' | 'yearly',
    charityId: 1,
    charityPercentage: 15,
  });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  useEffect(() => {
    api
      .get<{ charities: Charity[] }>('/public/charities')
      .then((data) => {
        setCharities(data.charities);
        if (data.charities[0]) {
          setSignupForm((current) => ({ ...current, charityId: data.charities[0].id }));
        }
      })
      .catch((err: Error) => setFormError(err.message));
  }, []);

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  const submitLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setFormError('');

    try {
      await login(loginForm);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const submitSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setFormError('');

    try {
      await signup(signupForm);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page auth-layout">
      <section className="card accent-card">
        <p className="eyebrow">Membership</p>
        <h1>Join a platform that makes the scorecard feel useful again.</h1>
        <p>
          Choose a plan, pick a charity, and start feeding monthly draw eligibility with your latest five rounds.
        </p>
        <div className="feature-list">
          <li>Monthly: ₹2,000 with flexible cancellation.</li>
          <li>Yearly: ₹20,000 with built-in discount and bigger yearly contribution.</li>
          <li>Minimum 10% charity allocation, adjustable any time.</li>
          <li>Admin-reviewed winner proof and payout tracking.</li>
        </div>
      </section>

      <section className="card">
        <div className="tab-row">
          <button className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => setMode('login')}>
            Login
          </button>
          <button className={mode === 'signup' ? 'tab active' : 'tab'} onClick={() => setMode('signup')}>
            Signup
          </button>
        </div>

        {formError ? <p className="error-text">{formError}</p> : null}

        {mode === 'login' ? (
          <form className="form-grid" onSubmit={submitLogin}>
            <label>
              Email
              <input
                value={loginForm.email}
                onChange={(event) => setLoginForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="golfer@greenhand.test"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={loginForm.password}
                onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
                placeholder="demo123"
              />
            </label>
            <button className="button-link" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Login'}
            </button>
          </form>
        ) : (
          <form className="form-grid" onSubmit={submitSignup}>
            <label>
              Full name
              <input
                value={signupForm.name}
                onChange={(event) => setSignupForm((current) => ({ ...current, name: event.target.value }))}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={signupForm.email}
                onChange={(event) => setSignupForm((current) => ({ ...current, email: event.target.value }))}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={signupForm.password}
                onChange={(event) => setSignupForm((current) => ({ ...current, password: event.target.value }))}
              />
            </label>
            <label>
              Plan
              <select
                value={signupForm.plan}
                onChange={(event) =>
                  setSignupForm((current) => ({
                    ...current,
                    plan: event.target.value as 'monthly' | 'yearly',
                  }))
                }
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </label>
            <label>
              Charity
              <select
                value={signupForm.charityId}
                onChange={(event) =>
                  setSignupForm((current) => ({ ...current, charityId: Number(event.target.value) }))
                }
              >
                {charities.map((charity) => (
                  <option key={charity.id} value={charity.id}>
                    {charity.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Charity %
              <input
                type="number"
                min={10}
                max={90}
                value={signupForm.charityPercentage}
                onChange={(event) =>
                  setSignupForm((current) => ({
                    ...current,
                    charityPercentage: Number(event.target.value),
                  }))
                }
              />
            </label>
            <button className="button-link" type="submit" disabled={loading}>
              {loading ? 'Creating membership...' : 'Create subscriber account'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
