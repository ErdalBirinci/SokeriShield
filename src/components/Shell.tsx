import { useEffect, useState } from 'react';
import { RULE_VERSION } from '../engine';
import { Logo } from './Logo';
import { Icon } from './Icon';

const LANDING_LINKS = [
  { label: 'How it works', href: '#how' },
  { label: 'Protocol', href: '#protocol' },
  { label: 'Safety', href: '#safety' },
  { label: 'Evidence', href: '#evidence' },
  { label: 'FAQ', href: '#faq' },
];

const APP_LINKS = [
  { label: 'Check', href: '#/assess' },
  { label: 'History', href: '#/log' },
  { label: 'Learn', href: '#/learn' },
  { label: 'Settings', href: '#/settings' },
];

export function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function OfflinePill() {
  const online = useOnline();
  if (online) return null;
  return (
    <span className="offline-pill" role="status">
      <Icon name="wifiOff" size={14} /> Offline — still working
    </span>
  );
}

export function SiteHeader({ variant }: { variant: 'landing' | 'app' }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const links = variant === 'landing' ? LANDING_LINKS : APP_LINKS;

  useEffect(() => {
    if (variant !== 'landing') return;
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [variant]);

  useEffect(() => {
    setOpen(false);
  }, [variant]);

  return (
    <header className={`site-header ${variant === 'landing' ? 'is-landing' : 'is-app'} ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container header-inner">
        <Logo compact={variant === 'app'} />
        <nav className={`nav-links ${open ? 'is-open' : ''}`} aria-label="Main navigation">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={variant === 'app' && window.location.hash === link.href ? 'is-active' : ''}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <a
            href="#/assess"
            className={`btn btn-small ${variant === 'landing' ? 'btn-primary' : 'btn-secondary'} nav-cta`}
            onClick={() => setOpen(false)}
          >
            {variant === 'landing' ? 'Start a check' : 'New check'}
            <Icon name="arrowRight" size={16} />
          </a>
        </nav>
        <div className="header-actions">
          <OfflinePill />
          <button
            type="button"
            className="menu-button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'x' : 'menu'} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ variant }: { variant: 'landing' | 'app' }) {
  if (variant === 'app') {
    return (
      <footer className="app-footer">
        <div className="container app-footer-inner">
          <p>
            SokeriShield is educational decision support, not a certified medical device — no CE mark under Regulation (EU) 2017/745, no UKCA mark, no FDA clearance. The
            supplemental units it calculates are dosing-related output, which most markets regulate as a
            medical device, and its clinical review is still pending. Follow your diabetes team’s plan and
            call emergency services for DKA warning signs.
          </p>
          <span className="app-footer-meta">Rule engine v{RULE_VERSION} · Offline-first</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo />
            <p>
              A calm, deterministic sick-day protocol for families managing type 1 diabetes.
              Offline by design. Private by default.
            </p>
          </div>
          <div className="footer-col">
            <h4>App</h4>
            <a href="#/assess">Sick-day check</a>
            <a href="#/log">Check history</a>
            <a href="#/learn">Learn</a>
            <a href="#/settings">Settings</a>
          </div>
          <div className="footer-col">
            <h4>Guidance</h4>
            <a href="https://doi.org/10.1111/pedi.13415" target="_blank" rel="noreferrer">
              ISPAD 2022
            </a>
            <a href="https://www.a-c-d-c.org/wp-content/uploads/2026/07/Management-of-Type-1-Diabetes-Mellitus-During-Illness-in-Children-and-Young-People-under-18-years-Sick-Day-Rules_2026-1.pdf" target="_blank" rel="noreferrer">
              ACDC sick-day rules
            </a>
            <a href="https://www.nice.org.uk/guidance/ng18" target="_blank" rel="noreferrer">
              NICE NG18
            </a>
          </div>
          <div className="footer-col">
            <h4>Trust</h4>
            <a href="#safety">Safety model</a>
            <a href="#privacy">Privacy & offline</a>
            <a href="#/settings">Export or delete data</a>
            <a href="https://erdalbirinci.github.io/SokeriLabs/" target="_blank" rel="noreferrer">
              Sokeri Labs
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>
            © {new Date().getFullYear()} SokeriShield. Educational decision support only — not a
            substitute for professional medical advice, diagnosis or treatment, and not a certified medical
            device (no CE mark under Regulation (EU) 2017/745, no UKCA mark, no FDA clearance).
          </p>
          <p>
            Not affiliated with ISPAD, the NHS or NICE. In an emergency, call your local emergency
            number.
          </p>
        </div>
      </div>
    </footer>
  );
}
