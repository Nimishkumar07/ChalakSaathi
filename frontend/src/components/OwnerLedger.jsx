import { useCallback, useState } from 'react';
import { useOwner } from '../context/OwnerContext.jsx';
import { useOwnerResource } from '../hooks/useOwnerResource.js';
import { demoApi } from '../services/demoApi.js';
import { categories, money } from '../utils/productStrings.js';
import { OwnerError, OwnerHistory, OwnerLoading } from './OwnerUI.jsx';

export default function OwnerLedger({ tripId }) {
  const { auth, status, version } = useOwner();
  const empty = { category: '', from: '', to: '' };
  const [fields, setFields] = useState(empty); const [filter, setFilter] = useState({ ...empty, page: 1 });
  const load = useCallback(async signal => {
    const params = new URLSearchParams(Object.entries(filter).filter(([key, value]) => key !== 'page' && value));
    const [history, summary] = await Promise.all([
      demoApi(auth, `/trips/${tripId}/expenses?${params}&page=${filter.page}&limit=10`, { signal }),
      demoApi(auth, `/trips/${tripId}/summary?${params}`, { signal }),
    ]);
    return { history, summary };
  }, [auth, tripId, filter]);
  const { data, loading, error, refresh } = useOwnerResource(load, { live: status === 'connected', version });
  return <section className="owner-card"><div className="owner-section-title"><h2>Confirmed expense ledger</h2><button className="owner-button" disabled={loading} onClick={refresh}>Refresh ledger</button></div>
    <form className="owner-filters" onSubmit={e => { e.preventDefault(); setFilter({ ...fields, page: 1 }); }}><label className="owner-field">Category<select value={fields.category} onChange={e => setFields(p => ({ ...p, category: e.target.value }))}><option value="">All categories</option>{Object.entries(categories).map(([key, value]) => <option key={key} value={key}>{value.en}</option>)}</select></label><label className="owner-field">From date<input type="date" value={fields.from} onChange={e => setFields(p => ({ ...p, from: e.target.value }))} /></label><label className="owner-field">To date<input type="date" min={fields.from || undefined} value={fields.to} onChange={e => setFields(p => ({ ...p, to: e.target.value }))} /></label><button className="owner-button primary">Apply filters</button><button className="owner-button" type="button" onClick={() => { setFields(empty); setFilter({ ...empty, page: 1 }); }}>Clear</button></form>
    <OwnerError error={error} refresh={refresh} />{loading && !data && <OwnerLoading />}{data && <><p className="owner-ledger-total">Filtered confirmed total <strong>{money(data.summary.totalPaise)}</strong><span>{data.history.batchCount} confirmed batches · timestamps in IST</span></p><OwnerHistory batches={data.history.batches} /><nav className="owner-pagination" aria-label="Ledger pages"><button className="owner-button" disabled={loading || filter.page <= 1} onClick={() => setFilter(p => ({ ...p, page: p.page - 1 }))}>Previous</button><span>Page {filter.page}</span><button className="owner-button" disabled={loading || filter.page * data.history.limit >= data.history.batchCount} onClick={() => setFilter(p => ({ ...p, page: p.page + 1 }))}>Next</button></nav></>}
  </section>;
}
