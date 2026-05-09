import { useState } from 'react';
import { loginUser } from '../lib/jsonDb';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = loginUser({ email, password });

    if (result.ok) {
      setError('');
      if (onLogin) {
        onLogin(result.user);
      }
      return;
    }

    setError(result.error || 'Login failed.');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h2>Login</h2>
        <p className="section__copy">Sign in to access your GamesWT account.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label">
            Email
            <input className="auth-input" type="email" name="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>

          <label className="auth-label">
            Password
            <input className="auth-input" type="password" name="password" placeholder="********" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>

          {error ? <div className="auth-feedback auth-feedback--error">{error}</div> : null}

          <div className="auth-actions">
            <button type="submit" className="primary-btn">Sign in</button>
            <a className="secondary-btn" href="#signup">Create account</a>
          </div>
        </form>
      </div>
    </div>
  );
}
