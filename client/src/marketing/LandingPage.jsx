// Public marketing page at "/".
import { Link } from 'react-router-dom';

const FEATURES = [
  { icon: '●', title: 'Record meetings in a Chrome tab', text: 'Google Meet, and the Zoom and Teams web clients, plus your microphone, recorded as two separate tracks.' },
  { icon: '≡', title: 'Speaker-labelled transcript', text: 'Your lines are "Me", others are numbered. Rename anyone in one click.' },
  { icon: '✓', title: 'Summary and action items', text: 'Notes in the meeting\'s own language, Croatian included. Reopen any past meeting from your list.' },
];

const STEPS = [
  'Join your meeting in a Chrome tab, then click "Start recording" in Huddle Notes.',
  'Pick the meeting tab, allow your microphone, and talk as usual.',
  'Click "Stop recording" and get a transcript, summary and action items you can reopen any time.',
];

const LOGOS = ['Northwind', 'Acme', 'Globex', 'Initech', 'Hooli'];

function Mockup() {
  const lines = [
    ['00:04', 'Me', 'Let\'s lock the pilot scope today.'],
    ['00:11', 'Priya Shah', 'We need the Rotterdam depot in it.'],
    ['00:19', 'Speaker 2', 'I\'ll send the data addendum by Friday.'],
  ];
  return (
    <div className="mockup" aria-hidden="true">
      <div className="mockup-bar"><span /><span /><span /></div>
      <div className="mockup-body">
        <div className="mockup-title">Northwind discovery call <span className="badge badge-ready">Ready</span></div>
        <div className="mockup-summary">Both sides agreed on a two-week pilot with the Rotterdam team.</div>
        {lines.map(([ts, who, text]) => (
          <div key={ts} className="mockup-line">
            <span className="ts">{ts}</span><b>{who}</b><span>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing">
      <nav className="lp-section lp-nav">
        <div className="lp-inner header-row">
          <span className="wordmark">Huddle Notes</span>
          <div className="header-right">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <Link to="/login" data-testid="nav-login">Log in</Link>
            <Link to="/signup" className="btn primary" data-testid="nav-signup">Get started</Link>
          </div>
        </div>
      </nav>

      <section className="lp-section lp-hero">
        <div className="lp-inner hero-grid">
          <div>
            <h1>Meeting notes, transcribed on your own machine.</h1>
            <p className="lead">Records meetings you join in a Chrome tab: Google Meet, and the Zoom and Teams web clients, plus your microphone. Get a speaker-labelled transcript, a summary and action items, transcribed locally with no API key.</p>
            <div className="row">
              <Link to="/signup" className="btn primary large" data-testid="hero-cta-signup">Get started</Link>
              <Link to="/login" data-testid="hero-login">Log in</Link>
            </div>
          </div>
          <Mockup />
        </div>
      </section>

      <section id="features" className="lp-section">
        <div className="lp-inner feature-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <span className="feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p className="muted">{f.text}</p>
            </div>
          ))}
        </div>
        <p className="privacy" data-testid="privacy-note">
          Audio and transcripts stay on your machine. If you add an OpenRouter key, the transcript text is sent to
          OpenRouter to write the notes. Without a key, nothing leaves your machine.
        </p>
      </section>

      <section id="how" className="lp-section lp-alt">
        <div className="lp-inner">
          <h2>How it works</h2>
          <ol className="steps">
            {STEPS.map((s, i) => <li key={s}><span className="step-num">{i + 1}</span>{s}</li>)}
          </ol>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-inner logos">
          <p className="muted small">Trusted by teams at</p>
          <div className="logo-row">{LOGOS.map((l) => <span key={l}>{l}</span>)}</div>
        </div>
      </section>

      <section className="lp-section lp-alt">
        <div className="lp-inner final-cta">
          <h2>Ready to ship?</h2>
          <p className="muted">Your next meeting can have notes in minutes.</p>
          <Link to="/signup" className="btn primary large" data-testid="footer-cta-signup">Get started</Link>
        </div>
      </section>

      <footer className="lp-section lp-footer">
        <div className="lp-inner footer-grid">
          {[['Product', ['Features', 'Changelog']], ['Company', ['About', 'Contact']], ['Resources', ['Docs', 'Privacy']]].map(([head, links]) => (
            <div key={head}>
              <p className="footer-head">{head}</p>
              {links.map((l) => <a key={l} href="#">{l}</a>)}
            </div>
          ))}
        </div>
        <p className="lp-inner muted small">© {new Date().getFullYear()} Huddle Notes</p>
      </footer>
    </div>
  );
}
