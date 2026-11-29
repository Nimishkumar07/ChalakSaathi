import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDownLeft, CircleCheck, AlertCircle } from 'lucide-react';
import { CategoryIcon, HistoryBatch } from './ProductUI.jsx';
import { categories, money } from '../utils/productStrings.js';

export function OwnerError({ error, refresh }) {
  if (!error) return null;
  return <div className="owner-alert" role="alert"><AlertCircle size={20} aria-hidden="true" /><div><strong>{error.status === 429 ? 'Too many requests · retry shortly' : error.status === 401 ? 'Demo session expired' : error.status === 404 ? 'Trip not found' : error.status === 403 ? 'Owner access required' : 'Could not refresh this ledger'}</strong><p>{error.status === 429 ? error.message : error.status === 404 ? 'This trip is unavailable in your authorized workspace.' : error.status === 401 ? 'Saved expenses remain. Return to the main page to explicitly start another demo.' : 'Any figures still shown are from the last successful refresh.'}</p>{error.status === 401 ? <Link to="/">Main page</Link> : <button className="owner-button" onClick={refresh}>Try again</button>}</div></div>;
}
export function OwnerLoading() { return <p className="owner-loading" role="status">Loading authorized financial records…</p>; }
export function OwnerEmpty({ children = 'No confirmed expenses yet. Pending and cancelled drafts are not included.' }) { return <div className="owner-empty"><CircleCheck size={27} aria-hidden="true" /><p>{children}</p></div>; }
export function OwnerHeading({ kicker, title, children }) { return <div className="owner-heading"><p>{kicker}</p><h1>{title}</h1>{children && <div>{children}</div>}</div>; }
export function OwnerKPIs({ data }) {
  return <div className="owner-kpis">{[['Active trips', data.activeTripCount], ['Total cash advance', money(data.advancePaise)], ['Confirmed expenses', money(data.totalPaise)], [data.balancePaise < 0 ? 'Overspend above advance' : 'Remaining cash balance', money(Math.abs(data.balancePaise))]].map(([label, value], i) => <section key={label} className={`owner-kpi ${i === 3 ? data.balancePaise < 0 ? 'negative' : 'balance' : ''}`}><span>{label}</span><strong>{value}</strong><small>{i === 2 ? `${data.expenseCount} confirmed expense items` : i === 3 ? 'From confirmed expenses only' : i === 0 ? 'Actual authorized trips' : 'Assigned trip advances'}</small></section>)}</div>;
}
export function CategoryBreakdown({ summary }) {
  const rows = Object.entries(summary.categoryTotals).filter(([, amount]) => amount > 0);
  return <section className="owner-card"><div className="owner-section-title"><h2>Expense breakdown</h2><span>{money(summary.totalPaise)} confirmed</span></div>{!rows.length ? <OwnerEmpty /> : <ul className="owner-categories">{rows.map(([category, amount]) => {
    const percent = amount / summary.totalPaise * 100;
    return <li key={category}><CategoryIcon category={category} /><div className="owner-category-detail"><div><strong>{categories[category]?.en || category}</strong><span>{percent.toFixed(1)}%</span></div><div className="owner-category-bar" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div></div><strong>{money(amount)}</strong></li>;
  })}</ul>}<p className="owner-footnote">Category shares of confirmed spending. Percentages are rounded for display.</p></section>;
}
export function TripCards({ trips }) {
  if (!trips.length) return <OwnerEmpty>No authorized trips in this workspace.</OwnerEmpty>;
  return <div className="owner-trip-list">{trips.map(entry => <article className="owner-trip-card" key={entry.trip._id}><div className="owner-trip-top"><div><strong>{entry.vehicle?.registrationNumber || 'Vehicle details unavailable'}</strong><p>{entry.driver?.name || 'Driver details unavailable'}</p></div><span className={`owner-trip-status ${entry.trip.status}`}>{entry.trip.status === 'active' ? 'Active trip' : 'Completed trip'}</span></div><h3>{entry.trip.origin}<span aria-hidden="true"> → </span>{entry.trip.destination}</h3><dl className="owner-trip-money"><div><dt>Advance</dt><dd>{money(entry.advancePaise)}</dd></div><div><dt>Confirmed</dt><dd>{money(entry.totalPaise)}</dd></div><div><dt>{entry.balancePaise < 0 ? 'Overspend' : 'Remaining'}</dt><dd className={entry.balancePaise < 0 ? 'overspend-text' : ''}>{money(Math.abs(entry.balancePaise))}</dd></div></dl><div className="owner-utilization"><span>Cash advance utilization</span><strong>{entry.advancePaise > 0 ? `${Math.round(entry.totalPaise / entry.advancePaise * 100)}%` : 'No advance'}</strong></div><progress aria-label="Cash advance utilization" max={100} value={entry.advancePaise > 0 ? Math.min(100, entry.totalPaise / entry.advancePaise * 100) : 0} /><Link className="owner-trip-link" to={`/owner/trips/${entry.trip._id}`}>View ledger & settlement<ArrowUpRight size={18} aria-hidden="true" /></Link></article>)}</div>;
}
export function SettlementSummary({ summary }) {
  const settlement = summary.settlement;
  if (!settlement) return null;
  const reimburse = settlement.direction === 'owner_reimburses';
  return <section className={`owner-card owner-settlement ${reimburse ? 'reimburse' : ''}`}><div className="owner-section-title"><h2>Settlement estimate</h2>{reimburse ? <ArrowUpRight aria-hidden="true" /> : <ArrowDownLeft aria-hidden="true" />}</div><p>{settlement.direction === 'balanced' ? 'Advance fully accounted for' : reimburse ? 'Owner reimburses driver' : 'Driver returns to owner'}</p><strong className="settlement-amount">{money(settlement.amountPaise)}</strong><dl><div><dt>Trip advance</dt><dd>{money(summary.advancePaise)}</dd></div><div><dt>Confirmed expenses</dt><dd>{money(summary.totalPaise)}</dd></div></dl><p className="owner-footnote">Advance minus confirmed expenses. Read-only estimate; no payment or settlement has been processed.</p></section>;
}
export function OwnerHistory({ batches }) { return batches.length ? batches.map(batch => <HistoryBatch key={batch._id} batch={batch} />) : <OwnerEmpty />; }
