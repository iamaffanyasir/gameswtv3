import { useState } from 'react';
import { registerUser } from '../lib/jsonDb';

export default function Signup({ onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = registerUser({ name, email, password });

    if (result.ok) {
      setError('');
      if (onLogin) {
        onLogin(result.user);
      }
      return;
    }

    setError(result.error || 'Signup failed.');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h2>Create account</h2>
        <p className="section__copy">Create an account to save purchases and configurations.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label">
            Full name
            <input className="auth-input" type="text" name="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <label className="auth-label">
            Email
            <input className="auth-input" type="email" name="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>

          <label className="auth-label">
            Password
            <input className="auth-input" type="password" name="password" placeholder="Create a password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>

          {error ? <div className="auth-feedback auth-feedback--error">{error}</div> : null}

          <div className="auth-actions">
            <button type="submit" className="primary-btn">Sign up</button>
            <a className="secondary-btn" href="#login">Already have an account?</a>
          </div>
        </form>
      </div>
    </div>
  );
}
