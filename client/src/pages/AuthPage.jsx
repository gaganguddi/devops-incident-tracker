import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner } from '../components/Feedback';
import { ShieldIcon } from '../components/Icons';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ name, email, password }, isRegister) {
  const errors = {};
  if (isRegister && name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  else if (isRegister && password.length < 8) errors.password = 'Password must be at least 8 characters';
  return errors;
}

/** Login and sign-up share one page; `mode` picks which. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { status, login, register } = useAuth();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Already logged in: go to the page the user wanted, or the dashboard.
  if (status === 'authenticated') return <Navigate to={location.state?.from || '/'} replace />;

  function updateField(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const clientErrors = validate(values, isRegister);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) await register(values.name.trim(), values.email.trim(), values.password);
      else await login(values.email.trim(), values.password);
      // On success the auth status changes and <Navigate> above redirects.
    } catch (error) {
      if (error instanceof ApiError && error.details) setErrors(error.details);
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  const field = (name, label, props) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        name={name}
        className={`input ${errors[name] ? 'input-invalid' : ''}`}
        value={values[name]}
        onChange={updateField}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...props}
      />
      {errors[name] && <span id={`${name}-error`} className="field-error">{errors[name]}</span>}
    </label>
  );

  return (
    <div className="auth-screen">
      <div className="auth-card card">
        <div className="auth-brand">
          <ShieldIcon size={36} color="#2563EB" />
          <span>Incident Tracker</span>
        </div>
        <h1 className="page-title">{isRegister ? 'Create your account' : 'Log in'}</h1>
        <p className="page-subtitle">
          {isRegister ? 'Join your team to report and track incidents.' : 'Welcome back. Log in to see open incidents.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <ErrorBanner message={formError} />
          {isRegister && field('name', 'Full name', { autoComplete: 'name', maxLength: 60 })}
          {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
          {field('password', 'Password', {
            type: 'password',
            autoComplete: isRegister ? 'new-password' : 'current-password',
            maxLength: 72,
          })}
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Already have an account? ' : 'New here? '}
          <Link to={isRegister ? '/login' : '/register'} state={location.state}>
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>

        {!isRegister && (
          <div className="demo-hint">
            <b>Demo accounts</b> · password <code>Demo@12345</code><br />
            Admin: <code>admin@demo.com</code><br />
            Member: <code>priya@demo.com</code>
          </div>
        )}
      </div>
    </div>
  );
}
