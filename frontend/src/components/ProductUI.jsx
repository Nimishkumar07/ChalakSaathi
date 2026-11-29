import { Component } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Truck, Fuel, Utensils, Wrench, Package, CircleParking, ReceiptText, Route, AlertCircle, LoaderCircle, ShieldCheck } from 'lucide-react';
import { useDemo, usePreferences } from '../context/ProductContext.jsx';
import { categories, money, localDate } from '../utils/productStrings.js';

export function Brand({ compact = false }) {
  return <Link to="/" className="brand" aria-label="ChalakSaathi home"><span className="brand-mark"><Truck aria-hidden="true" size={26} /></span><span>Chalak<span className="brand-accent">Saathi</span>{!compact && <small>हर सफ़र का साथी</small>}</span></Link>;
}
export function CategoryIcon({ category }) {
  const icons = { fuel: Fuel, food: Utensils, maintenance: Wrench, loading: Package, parking: CircleParking, toll: Route, other: ReceiptText };
  const Icon = icons[category] || ReceiptText;
  return <span className={`category-icon category-${category}`}><Icon size={22} aria-hidden="true" /></span>;
}
export function LoadingState() { const { t } = usePreferences(); return <div className="product-state" role="status"><LoaderCircle className="loading-spinner" aria-hidden="true" /><p>{t('loading')}</p></div>; }
export function ErrorState({ error, retry }) {
  const { t } = usePreferences();
  return <div className="product-error" role="alert"><AlertCircle aria-hidden="true" /><div><p>{error?.status === 401 ? t('authExpired') : error?.status === 429 ? error.message : t('loadError')}</p>{retry && error?.status !== 401 && <button className="button secondary" onClick={retry}>{t('retry')}</button>}{error?.status === 401 && <Link className="button secondary" to="/">{t('landing')}</Link>}</div></div>;
}
export function EmptyExpenses() { const { t } = usePreferences(); return <div className="empty-state"><ReceiptText size={34} aria-hidden="true" /><p>{t('noExpenses')}</p><span>{t('noExpensesHint')}</span></div>; }
export function ExpenseRows({ batch }) {
  const { preferences } = usePreferences();
  return <ul className="expense-rows">{batch.items.map(item => <li key={item.id}><CategoryIcon category={item.category} /><div className="expense-info"><strong>{categories[item.category]?.[preferences.uiLanguage] || item.category}</strong>{item.description && <span>{item.description}</span>}</div><strong className="amount">{money(item.amountPaise)}</strong></li>)}</ul>;
}
export function HistoryBatch({ batch }) {
  const { t, preferences } = usePreferences();
  return <article className="history-batch"><header><span>{t('savedAt')} · {localDate(batch.confirmedAt, preferences.uiLanguage)} IST</span><strong>{money(batch.totalPaise)}</strong></header><ExpenseRows batch={batch} /></article>;
}
export function ParkedNotice() { const { t } = usePreferences(); return <p className="parked-notice"><ShieldCheck size={18} aria-hidden="true" /><span>{t('parked')}</span></p>; }
export function EntryGate() {
  const { auth, enter, busy, error } = useDemo(); const { t } = usePreferences(); const navigate = useNavigate();
  async function start() { if (await enter('driver', { fresh: !auth })) navigate('/driver'); }
  return <div className="entry-gate driver-theme"><Brand /><main><Truck size={54} aria-hidden="true" /><h1>{t('noSession')}</h1><p>{t('noSessionNote')}</p><button className="button primary" disabled={busy} onClick={start}>{busy ? t('loading') : auth ? t('backDriver') : t('startDriver')}<ArrowRight size={20} aria-hidden="true" /></button>{error && <ErrorState error={error} />}<Link className="text-link" to="/">{t('landing')}</Link><ParkedNotice /></main></div>;
}
export class ProductErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="entry-gate driver-theme"><h1>पेज नहीं खुल पाया</h1><p>सेव किए खर्च नहीं हटे हैं। पेज फिर खोलें।</p><a className="button primary" href="/">मुख्य पेज खोलें</a></main>;
    return this.props.children;
  }
}
