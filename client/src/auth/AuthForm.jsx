// Shared card layout for the login and signup forms.
import { Link } from 'react-router-dom';

export function AuthCard({ title, children }) {
  return (
    <div className="auth-page">
      <Link to="/" className="wordmark">Huddle Notes</Link>
      <div className="card auth-card">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function Field({ id, label, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...props} />
    </div>
  );
}
