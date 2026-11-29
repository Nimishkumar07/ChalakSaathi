import { ArrowDown, Truck, MapPin } from 'lucide-react';
import { useDriver, usePreferences } from '../context/ProductContext.jsx';
import { CategoryIcon, ErrorState, LoadingState } from '../components/ProductUI.jsx';
import { categories, money } from '../utils/productStrings.js';

export default function DriverTrip() {
  const { data, loading, error, refresh } = useDriver(); const { t, preferences } = usePreferences();
  if (!data && loading) return <LoadingState />;
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">{t('tripDetailsKicker')}</p><h1>{t('tripTitle')}</h1></div><Truck size={32} aria-hidden="true" /></div>{error && <ErrorState error={error} retry={refresh} />}{data && <>
    <section className="surface route-card"><span className="trip-badge">{t('active')}</span><h2>{t('route')}</h2><div className="route-stop"><span className="route-dot" /><strong>{data.trip.origin}</strong></div><ArrowDown className="route-connector" size={24} aria-hidden="true" /><div className="route-stop"><MapPin size={19} aria-hidden="true" /><strong>{data.trip.destination}</strong></div><p className="vehicle-line"><Truck size={20} aria-hidden="true" />{data.vehicle?.registrationNumber || t('vehicleUnavailable')}</p></section>
    <section className="surface trip-finances"><div><span>{t('advance')}</span><strong>{money(data.summary.advancePaise)}</strong></div><div><span>{t('spent')}</span><strong>{money(data.summary.totalPaise)}</strong></div><div className="trip-balance"><span>{data.summary.balancePaise < 0 ? t('overspend') : t('balance')}</span><strong className={data.summary.balancePaise < 0 ? 'overspend' : ''}>{money(Math.abs(data.summary.balancePaise))}</strong></div><p className="muted">{t('tripNote')}</p></section>
    <section className="surface"><h2>{t('breakdown')}</h2><ul className="expense-rows">{Object.entries(data.summary.categoryTotals).map(([category, amount]) => <li key={category}><CategoryIcon category={category} /><div className="expense-info"><strong>{categories[category]?.[preferences.uiLanguage]}</strong></div><strong className="amount">{money(amount)}</strong></li>)}</ul></section>
  </>}</div>;
}
