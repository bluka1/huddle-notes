import { useEffect, useState } from 'react';
import { useApi } from '../api/client.js';

// Shown for a failed meeting. After a language-detection failure it adds
// a language selector (without "Auto-detect") next to "Retry processing".
export default function RetryPanel({ meeting, onRetry }) {
  const api = useApi();
  const needsLanguage = meeting.error_code === 'language_detection_failed';
  const [languages, setLanguages] = useState([]);
  const [language, setLanguage] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!needsLanguage) return;
    api.languages()
      .then((list) => {
        const choices = list.filter((l) => l.code !== 'auto');
        setLanguages(choices);
        setLanguage((current) => current || choices[0]?.code || '');
      })
      .catch((err) => setError(err.message));
  }, [api, needsLanguage]);

  async function handleRetry() {
    setError(null);
    setBusy(true);
    try {
      await onRetry(needsLanguage ? language : undefined);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card failed-panel">
      <p className="error" role="alert" data-testid="meeting-error">{meeting.error || 'Processing failed.'}</p>
      <div className="row">
        {needsLanguage && (
          <>
            <label htmlFor="retry-language">Meeting language</label>
            <select id="retry-language" name="language" value={language}
              onChange={(e) => setLanguage(e.target.value)} data-testid="retry-language-select">
              {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </>
        )}
        <button type="button" className="btn primary" onClick={handleRetry}
          disabled={busy || (needsLanguage && !language)} data-testid="retry-button">Retry processing</button>
      </div>
      {error && <p className="error small">{error}</p>}
    </section>
  );
}
