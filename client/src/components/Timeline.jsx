import { useState } from 'react';
import { describeActivity, formatDateTime, timeAgo } from '../utils/format';

const MAX_COMMENT = 1000;

// The incident's history (changes + comments), oldest first, with a comment box at the end.
export default function Timeline({ entries, busy, onComment }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (!message.trim()) {
      setError('Write a comment first');
      return;
    }
    setError('');
    const posted = await onComment(message.trim());
    if (posted) setMessage(''); // keep the text if posting failed, so nothing is lost
  }

  return (
    <section className="card section" aria-label="Timeline">
      <h2 className="section-title">Timeline</h2>

      <ol className="timeline">
        {entries.map((entry) => (
          <li key={entry._id} className={`timeline-item timeline-${entry.type}`}>
            <span className="timeline-dot" aria-hidden="true" />
            <div className="timeline-body">
              <p>
                <b>{entry.actor?.name ?? 'Someone'}</b> {describeActivity(entry)}
                <span className="timeline-time" title={formatDateTime(entry.createdAt)}> · {timeAgo(entry.createdAt)}</span>
              </p>
              {entry.type === 'comment' && <p className="comment">{entry.message}</p>}
            </div>
          </li>
        ))}
      </ol>

      <form className="comment-form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span className="field-label">Add a comment</span>
          <textarea
            className={`input ${error ? 'input-invalid' : ''}`}
            rows={3}
            value={message}
            maxLength={MAX_COMMENT}
            placeholder="Share an update, a finding or a next step…"
            onChange={(event) => {
              setMessage(event.target.value);
              if (error) setError('');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'comment-error' : undefined}
          />
        </label>
        <div className="comment-actions">
          {error ? <span id="comment-error" className="field-error">{error}</span> : <span className="field-hint">{message.length} / {MAX_COMMENT}</span>}
          <button type="submit" className="btn btn-primary btn-small" disabled={busy}>Post comment</button>
        </div>
      </form>
    </section>
  );
}
