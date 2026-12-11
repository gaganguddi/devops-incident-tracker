import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { SEVERITIES, STATUS_TRANSITIONS } from '../constants';
import { useUsers } from '../hooks/useUsers';
import { validateIncident } from '../utils/validateIncident';
import { SeverityBadge } from './Badge';
import { ErrorBanner } from './Feedback';

const EMPTY_VALUES = { title: '', service: '', assignee: '', severity: '', description: '' };

/**
 * Used for both "Report incident" and "Edit incident".
 * - initialValues.assignee is a user id, or '' for unassigned.
 * - currentStatus: set only when editing; shows a Status field with the allowed next steps.
 * - onSubmit(payload): must return a promise; errors from the server are shown on the form.
 */
export default function IncidentForm({ initialValues = EMPTY_VALUES, currentStatus, submitLabel, cancelTo = '/', onSubmit }) {
  const { users, error: usersError } = useUsers();
  const [values, setValues] = useState({ ...EMPTY_VALUES, ...initialValues });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const statusOptions = currentStatus ? [currentStatus, ...STATUS_TRANSITIONS[currentStatus]] : [];

  function updateField(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    // Clear the error of a field as soon as the user changes it.
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateIncident(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      // The API expects null (not '') for "no assignee".
      await onSubmit({ ...values, assignee: values.assignee || null });
    } catch (error) {
      // Show server-side validation messages next to their fields.
      if (error instanceof ApiError && error.details) setErrors(error.details);
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  const inputClass = (name) => `input ${errors[name] ? 'input-invalid' : ''}`;
  const fieldError = (name) =>
    errors[name] && <span id={`${name}-error`} className="field-error">{errors[name]}</span>;
  const describedBy = (name) => (errors[name] ? `${name}-error` : undefined);

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <ErrorBanner message={formError} />

      <label className="field">
        <span className="field-label">Title *</span>
        <input
          name="title"
          className={inputClass('title')}
          value={values.title}
          onChange={updateField}
          placeholder="e.g. Checkout API returning 502 errors"
          maxLength={120}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={describedBy('title')}
        />
        {fieldError('title')}
      </label>

      <div className="form-row">
        <label className="field">
          <span className="field-label">Affected service *</span>
          <input
            name="service"
            className={inputClass('service')}
            value={values.service}
            onChange={updateField}
            placeholder="e.g. payments-api"
            maxLength={60}
            aria-invalid={Boolean(errors.service)}
            aria-describedby={describedBy('service')}
          />
          {fieldError('service')}
        </label>
        <label className="field">
          <span className="field-label">Assignee</span>
          <select
            name="assignee"
            className={inputClass('assignee')}
            value={values.assignee}
            onChange={updateField}
            aria-describedby={describedBy('assignee')}
          >
            <option value="">Unassigned</option>
            {users.map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}
          </select>
          {usersError && <span className="field-hint">Could not load team members: {usersError}</span>}
          {fieldError('assignee')}
        </label>
      </div>

      <fieldset className="field severity-field" aria-describedby={describedBy('severity')}>
        <legend className="field-label">Severity *</legend>
        <div className="severity-options">
          {SEVERITIES.map((severity) => (
            <label key={severity} className={`severity-option ${values.severity === severity ? 'selected' : ''}`}>
              <input
                type="radio"
                name="severity"
                value={severity}
                checked={values.severity === severity}
                onChange={updateField}
              />
              <SeverityBadge severity={severity} />
            </label>
          ))}
        </div>
        {fieldError('severity')}
      </fieldset>

      {currentStatus && (
        <label className="field">
          <span className="field-label">Status</span>
          <select name="status" className={inputClass('status')} value={values.status} onChange={updateField}>
            {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          <span className="field-hint">Only the allowed next steps are listed.</span>
          {fieldError('status')}
        </label>
      )}

      <label className="field">
        <span className="field-label">Description</span>
        <textarea
          name="description"
          rows={5}
          className={inputClass('description')}
          value={values.description}
          onChange={updateField}
          placeholder="What happened? When did it start? What have you tried?"
          maxLength={2000}
          aria-describedby={describedBy('description')}
        />
        <span className="field-hint align-right">{values.description.length} / 2000</span>
        {fieldError('description')}
      </label>

      <div className="form-actions">
        <Link to={cancelTo} className="btn">Cancel</Link>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
