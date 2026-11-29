import { useEffect, useState } from 'react';
import { Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDriver, usePreferences } from '../context/ProductContext.jsx';
import { demoApi } from '../services/demoApi.js';
import { categories, money } from '../utils/productStrings.js';
import { EmptyExpenses, ErrorState, HistoryBatch, LoadingState } from '../components/ProductUI.jsx';

export default function DriverExpenses() {
  const { auth, data, error: tripError } = useDriver(); const { t, preferences } = usePreferences();
  const [fields, setFields] = useState({ category: '', from: '', to: '' });
  const [filter, setFilter] = useState({ category: '', from: '', to: '', page: 1 });
  const [result, setResult] = useState(null); const [error, setError] = useState(null); const [loading, setLoading] = useState(true); const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!data) return;
    let active = true; setLoading(true); setError(null); setResult(null);
    const params = new URLSearchParams(Object.entries(filter).filter(([key, value]) => key !== 'page' && value));
    Promise.all([demoApi(auth, `/trips/${data.trip._id}/expenses?${params}&page=${filter.page}&limit=10`), demoApi(auth, `/trips/${data.trip._id}/summary?${params}`)])
      .then(([history, summary]) => { if (active) setResult({ history, summary }); })
      .catch(err => { if (active) setError(err); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth, data?.trip._id, filter, retry]);
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">{t('tripLedgerKicker')}</p><h1>{t('historyTitle')}</h1><p className="muted">{t('historySub')}</p></div></div>
    {data && <div className="ledger-total"><span>{t('spent')}</span><strong>{money(data.summary.totalPaise)}</strong></div>}
    <form className="filter-form surface" onSubmit={e => { e.preventDefault(); setFilter({ ...fields, page: 1 }); }}>
      <label>{t('category')}<select value={fields.category} onChange={e => setFields(p => ({ ...p, category: e.target.value }))}><option value="">{t('allCategories')}</option>{Object.entries(categories).map(([key, value]) => <option key={key} value={key}>{value[preferences.uiLanguage]}</option>)}</select></label>
      <div className="date-fields"><label>{t('from')}<input type="date" value={fields.from} onChange={e => setFields(p => ({ ...p, from: e.target.value }))} /></label><label>{t('to')}<input type="date" min={fields.from || undefined} value={fields.to} onChange={e => setFields(p => ({ ...p, to: e.target.value }))} /></label></div>
      <div className="filter-actions"><button className="button secondary"><Filter size={19} aria-hidden="true" />{t('apply')}</button><button className="button text-button" type="button" onClick={() => { const cleared = { category: '', from: '', to: '' }; setFields(cleared); setFilter({ ...cleared, page: 1 }); }}>{t('clear')}</button></div>
    </form>
    {tripError && <ErrorState error={tripError} />}{error && <ErrorState error={error} retry={() => setRetry(n => n + 1)} />}
    {loading && !tripError ? <LoadingState /> : result && <section aria-label={t('historyTitle')}><p className="filtered-total">{t('filteredTotal')}: <strong>{money(result.summary.totalPaise)}</strong></p>{result.history.batches.length ? result.history.batches.map(batch => <HistoryBatch key={batch._id} batch={batch} />) : <EmptyExpenses />}
      <nav className="pagination" aria-label="Expense pages"><button className="button secondary" disabled={filter.page <= 1} onClick={() => setFilter(p => ({ ...p, page: p.page - 1 }))}><ChevronLeft size={20} aria-hidden="true" />{t('previous')}</button><span>{t('page')} {filter.page}</span><button className="button secondary" disabled={filter.page * result.history.limit >= result.history.batchCount} onClick={() => setFilter(p => ({ ...p, page: p.page + 1 }))}>{t('next')}<ChevronRight size={20} aria-hidden="true" /></button></nav>
    </section>}
  </div>;
}
