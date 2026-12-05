import { useEffect } from 'react';
import { Landing } from './pages/Landing';
import { Assess } from './pages/Assess';
import { Log } from './pages/Log';
import { Learn } from './pages/Learn';
import { Settings } from './pages/Settings';
import { Handover } from './pages/Handover';
import { SiteFooter, SiteHeader } from './components/Shell';
import { RecheckBanner } from './components/Status';
import { UpdateNotice } from './components/UpdateNotice';
import { useRoute, type Route } from './lib/router';

const TITLES: Record<Route, string> = {
  home: 'SokeriShield — Sick-day insulin protocol',
  assess: 'Sick-day check — SokeriShield',
  log: 'Check history — SokeriShield',
  learn: 'Sick-day guide — SokeriShield',
  settings: 'Settings — SokeriShield',
  handover: 'School / carer handover — SokeriShield',
};

export default function App() {
  const route = useRoute();

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  if (route === 'home') {
    return (
      <>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Landing />
      </>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-shell">
        <SiteHeader variant="app" />
        <RecheckBanner />
        <main id="main" className="app-main">
          {route === 'assess' && <Assess />}
          {route === 'log' && <Log />}
          {route === 'learn' && <Learn />}
          {route === 'settings' && <Settings />}
          {route === 'handover' && <Handover />}
        </main>
        <SiteFooter variant="app" />
        <UpdateNotice />
      </div>
    </>
  );
}
