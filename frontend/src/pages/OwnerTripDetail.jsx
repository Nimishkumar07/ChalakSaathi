import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOwner } from '../context/OwnerContext.jsx';
import { useOwnerResource } from '../hooks/useOwnerResource.js';
import { demoApi } from '../services/demoApi.js';
import { CategoryBreakdown, OwnerError, OwnerHeading, OwnerKPIs, OwnerLoading, SettlementSummary } from '../components/OwnerUI.jsx';
import OwnerLedger from '../components/OwnerLedger.jsx';

function TripDetail({ id }) {
  const { auth, status, version, data: overview } = useOwner();
  const load = useCallback(async signal => {
    const [details, summary] = await Promise.all([demoApi(auth, `/trips/${id}`, { signal }), demoApi(auth, `/trips/${id}/summary`, { signal })]);
    return { details, summary };
  }, [auth, id]);
  const { data, error, loading, refresh } = useOwnerResource(load, { live: status === 'connected', version });
  const assigned = overview?.trips.find(entry => entry.trip._id === id);
  return <div className="owner-stack"><Link className="owner-back" to="/owner/trips">← All trips</Link><OwnerError error={error} refresh={refresh} />{!data && loading && <OwnerLoading />}{data && <>
    <OwnerHeading kicker={`${data.details.vehicle?.registrationNumber || 'Vehicle unavailable'} · ${data.details.trip.status}`} title={`${data.details.trip.origin} → ${data.details.trip.destination}`}>{assigned?.driver?.name || 'Assigned driver details unavailable'}</OwnerHeading>
    <OwnerKPIs data={{ ...data.summary, activeTripCount: data.details.trip.status === 'active' ? 1 : 0 }} /><div className="owner-two-columns"><CategoryBreakdown summary={data.summary} /><SettlementSummary summary={data.summary} /></div><OwnerLedger tripId={id} />
  </>}</div>;
}
export default function OwnerTripDetail() { const { id } = useParams(); return <TripDetail id={id} key={id} />; }
