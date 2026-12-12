import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSession } from './SessionProvider.jsx';
import { AuthCard, Field } from './AuthForm.jsx';

export default function SignupPage() {
  const { signUp } = useSession();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signUp(form.name, form.email, form.password);
      navigate('/meetings', { replace: true });
    } catch (err) {
      // Validation messages come from the server verbatim.
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Create your account">
      <form onSubmit={handleSubmit} noValidate>
        <Field id="name" label="Name" name="name" autoComplete="name"
          value={form.name} onChange={update} data-testid="name-input" />
        <Field id="email" label="Email" name="email" type="email" autoComplete="email"
          value={form.email} onChange={update} data-testid="email-input" />
        <Field id="password" label="Password" name="password" type="password" autoComplete="new-password"
          value={form.password} onChange={update} data-testid="password-input" />
        <p className="muted small">At least 8 characters.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn primary full" disabled={busy} data-testid="signup-button">Sign up</button>
      </form>
      <p className="muted small">
        Already have an account? <Link to="/login" data-testid="go-to-login">Log in instead</Link>
      </p>
    </AuthCard>
  );
}
