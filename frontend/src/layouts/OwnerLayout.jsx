import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Route, ReceiptText, ArrowLeftRight, RefreshCw, Plus, Radio } from 'lucide-react';
import { useDemo } from '../context/ProductContext.jsx';
import { OwnerProvider, useOwner } from '../context/OwnerContext.jsx';
import { Brand } from '../components/ProductUI.jsx';

function OwnerShell() {
  const { auth, enter, busy, error } = useDemo();
  const { status, refresh, loading, offline, updatedAt, invalidate } = useOwner();
  const navigate = useNavigate(); const [dialog, setDialog] = useState(false); const trigger = useRef(null);
  async function driver() { if (await enter('driver')) navigate('/driver'); }
  async function fresh() { if (await enter('owner', { fresh: true })) setDialog(false); }
  function close() { setDialog(false); trigger.current?.focus(); }
  const label = status === 'connected' && !offline ? 'Live updates' : status === 'unauthorized' ? 'Session expired' : offline ? 'Offline · showing last snapshot' : status === 'connecting' ? 'Connecting · refresh available' : status === 'reconnecting' ? 'Reconnecting · polling fallback' : 'Disconnected · polling every 30s';
  return <div className="owner-theme"><a className="skip-link" href="#owner-main">Skip to content</a>
    <aside className="owner-sidebar"><Brand compact /><p className="owner-workspace">FLEET WORKSPACE <span>Isolated demo · Owner</span></p><nav aria-label="Owner navigation">{[["/owner", 'Overview', LayoutDashboard], ['/owner/trips', 'Trips', Route], ['/owner/expenses', 'Expenses', ReceiptText]].map(([to, text, Icon]) => <NavLink to={to} end={to === '/owner'} key={to} className={({ isActive }) => isActive ? 'selected' : ''}><Icon size={21} aria-hidden="true" />{text}</NavLink>)}</nav>
    <div className="owner-sidebar-bottom"><button onClick={driver} disabled={busy}><ArrowLeftRight size={19} aria-hidden="true" />Switch to driver</button><button ref={trigger} onClick={() => setDialog(true)} disabled={busy}><Plus size={19} aria-hidden="true" />New demo workspace</button><details className="technical-diagnostics"><summary>Developer tools</summary><Link to="/diagnostics/speech">Speech check</Link><Link to="/diagnostics/voice-engine">Voice engine</Link><Link to="/diagnostics/expenses">Financial diagnostics</Link></details><Link to="/">Main page</Link></div></aside>
    <div className="owner-body"><header className="owner-topbar"><div><span className="owner-role">FLEET OWNER</span><strong>Trip finances, in view.</strong></div><div className="owner-sync"><span className={`connection ${status === 'connected' && !offline ? 'is-live' : ''}`} role="status"><Radio size={16} aria-hidden="true" />{label}</span><button className="owner-button" disabled={loading} onClick={() => { invalidate(); }}><RefreshCw size={17} aria-hidden="true" />Refresh</button></div></header>
    {error && <p role="alert" className="owner-alert">Could not switch demo role. Please try again.</p>}
    <main id="owner-main"><p className="owner-freshness">{updatedAt ? `Last successful refresh ${updatedAt.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST · ${auth.user.role} demo` : 'Loading authorized workspace…'}</p><Outlet /></main></div>
    {dialog && <div className="modal-backdrop"><section className="owner-dialog" role="alertdialog" aria-modal="true" aria-labelledby="owner-new-title" onKeyDown={e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { const buttons = [...e.currentTarget.querySelectorAll('button:not(:disabled)')]; const first = buttons[0], last = buttons.at(-1); if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    }}><h2 id="owner-new-title">Start a separate workspace?</h2><p>The current ledger will not be deleted. This creates a new isolated owner, driver and sample trip.</p><button className="owner-button primary" disabled={busy} onClick={fresh}>Create new demo</button><button className="owner-button" autoFocus onClick={close}>Keep this workspace</button></section></div>}
  </div>;
}
export default function OwnerLayout() {
  const { auth, enter, busy, error } = useDemo(); const navigate = useNavigate();
  if (auth?.user.role !== 'owner') return <div className="owner-theme owner-entry"><Brand /><h1>Open your fleet workspace</h1><p>{auth ? 'Continue the same authorized workspace as its owner.' : 'Explicitly create an isolated demo with one vehicle and one trip.'}</p><button className="owner-button primary" disabled={busy} onClick={async () => { if (await enter('owner', { fresh: !auth })) navigate('/owner'); }}>{auth ? 'Switch to owner' : 'Start new owner demo'}</button>{error && <p role="alert">Could not open this session. <Link to="/">Return to the main page</Link>.</p>}</div>;
  return <OwnerProvider key={auth.token}><OwnerShell /></OwnerProvider>;
}
