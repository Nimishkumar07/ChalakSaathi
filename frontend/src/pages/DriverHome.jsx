import { Link } from 'react-router-dom';
import { ArrowRight, Wallet, CheckCircle2, RefreshCw } from 'lucide-react';
import { useDriver, usePreferences } from '../context/ProductContext.jsx';
import { EmptyExpenses, ErrorState, HistoryBatch, LoadingState } from '../components/ProductUI.jsx';
import VoicePanel from '../components/VoicePanel.jsx';
import { money } from '../utils/productStrings.js';

export default function DriverHome() {
  const { data, loading, error, refresh, voice } = useDriver(); const { t } = usePreferences();
  const queries = [['queryBalance', 'कितना पैसा बचा है'], ['queryToday', 'आज का खर्च कितना है'], ['queryLast', 'आखिरी खर्च क्या था'], ['queryPending', 'पूरा लंबित हिसाब']];
  const blocked = voice.uiState === 'processing' || voice.isUncertain || voice.authExpired || voice.sessionExpired;
  return <div className="page-stack driver-home">
    <div className="page-heading"><div><p className="eyebrow">{t('greeting')}</p><h1>{t('subtitle')}</h1></div><button className="icon-button" aria-label={t('refresh')} onClick={refresh} disabled={loading}><RefreshCw size={22} aria-hidden="true" /></button></div>
    {error && <ErrorState error={error} retry={refresh} />}
    {!data && loading ? <LoadingState /> : data && <section className="balance-card" aria-label={t('balance')}>
      <div className="balance-top"><span><Wallet size={20} aria-hidden="true" />{data.summary.balancePaise < 0 ? t('overspend') : t('balance')}</span><span className="trip-badge"><CheckCircle2 size={14} aria-hidden="true" />{t('active')}</span></div>
      <p className={`balance-amount ${data.summary.balancePaise < 0 ? 'overspend' : ''}`}>{money(Math.abs(data.summary.balancePaise))}</p>
      <div className="money-pair"><div><span>{t('advance')}</span><strong>{money(data.summary.advancePaise)}</strong></div><div><span>{t('spent')}</span><strong>{money(data.summary.totalPaise)}</strong></div></div>
      <div className="utilization-label"><span>{t('utilization')}</span><span>{data.summary.advancePaise > 0 ? `${Math.round(data.summary.totalPaise / data.summary.advancePaise * 100)}%` : '—'}</span></div>
      <progress aria-label={t('utilization')} max="100" value={data.summary.advancePaise > 0 ? Math.min(100, data.summary.totalPaise / data.summary.advancePaise * 100) : 0} />
      <p className="vehicle-line">{t('vehicle')} · {data.vehicle?.registrationNumber || t('vehicleUnavailable')}</p>
    </section>}
    {error?.status !== 401 && <VoicePanel />}
    <section className="section-block"><div className="section-heading"><h2>{t('quick')}</h2></div><div className="quick-grid">{queries.map(([label, command]) => <button className="quick-action" key={label} disabled={blocked} onClick={() => voice.submitTranscript(command)}>{t(label)}<ArrowRight size={18} aria-hidden="true" /></button>)}</div></section>
    {data && <section className="section-block"><div className="section-heading"><h2>{t('recent')}</h2><Link to="/driver/expenses" className="section-link">{t('viewAll')}<ArrowRight size={17} aria-hidden="true" /></Link></div>{data.history.batches.length ? data.history.batches.slice(0, 2).map(batch => <HistoryBatch key={batch._id} batch={batch} />) : <EmptyExpenses />}</section>}
  </div>;
}
