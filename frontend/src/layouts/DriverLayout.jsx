import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { openOwnerWindow } from '../services/ownerWindow.js';
import { Home, ReceiptText, Route, Settings, ArrowUpRight } from 'lucide-react';
import { DriverProvider, useDemo, useDriver, usePreferences } from '../context/ProductContext.jsx';
import { Brand, EntryGate } from '../components/ProductUI.jsx';

function DriverShell() {
  const { t } = usePreferences(); const { enter, busy } = useDemo(); const { voice, data } = useDriver();
  const location = useLocation(); const navigate = useNavigate(); const [windowError, setWindowError] = useState(null); const [opening, setOpening] = useState(false); const { auth } = useDemo(); const voiceRef = useRef(voice); voiceRef.current = voice;
  useEffect(() => { voiceRef.current.stopMic(); voiceRef.current.tts.stop(); }, [location.pathname]);
  async function owner() { if (await enter('owner')) navigate('/owner'); }
  const tabs = [{ to: '/driver', label: 'home', icon: Home, end: true }, { to: '/driver/expenses', label: 'expenses', icon: ReceiptText }, { to: '/driver/trip', label: 'trip', icon: Route }, { to: '/settings', label: 'settings', icon: Settings }];
  return <div className="driver-theme"><a className="skip-link" href="#driver-main">{t('skipContent')}</a><div className="driver-shell">
    <header className="driver-header"><Brand compact /><NavLink to="/settings" className="icon-button" aria-label={t('settings')}><Settings size={24} aria-hidden="true" /></NavLink></header>
    <div className="driver-context"><span>{data ? `${data.trip.origin} → ${data.trip.destination} · ${data.vehicle?.registrationNumber || t('vehicleUnavailable')}` : t('demo')}</span><button onClick={owner} disabled={busy || voice.uiState === 'processing' || voice.isUncertain} className="owner-switch">{t('owner')}<ArrowUpRight size={16} aria-hidden="true" /></button></div>
    <main id="driver-main" className="driver-main"><Outlet /><div className="driver-companion"><button className="button text-button" disabled={opening} onClick={async () => { setWindowError(null); setOpening(true); try { await openOwnerWindow(auth); } catch (error) { setWindowError(error.message); } finally { setOpening(false); } }}>{t('openOwnerTab')}</button>{windowError && <p role="alert">{windowError}</p>}</div></main>
    <nav className="driver-nav" aria-label={t('driverNavigation')}>{tabs.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}><Icon size={23} aria-hidden="true" /><span>{t(label)}</span></NavLink>)}</nav>
  </div></div>;
}
export default function DriverLayout() {
  const { auth } = useDemo();
  if (!auth || auth.user.role !== 'driver') return <EntryGate />;
  return <DriverProvider key={auth.token}><DriverShell /></DriverProvider>;
}
