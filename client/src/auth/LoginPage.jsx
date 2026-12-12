import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSession } from './SessionProvider.jsx';
import { AuthCard, Field } from './AuthForm.jsx';

export default function LoginPage() {
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
      navigate('/meetings', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Log in">
      <form onSubmit={handleSubmit} noValidate>
        <Field id="email" label="Email" name="email" type="email" autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} data-testid="email-input" />
        <Field id="password" label="Password" name="password" type="password" autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} data-testid="password-input" />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn primary full" disabled={busy} data-testid="login-button">Log in</button>
      </form>
      <p className="muted small">
        No account? <Link to="/signup" data-testid="go-to-signup">Sign up instead</Link>
      </p>
    </AuthCard>
  );
}
