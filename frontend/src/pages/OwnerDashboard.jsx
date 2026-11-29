import { Link } from 'react-router-dom';
import { useOwner } from '../context/OwnerContext.jsx';
import { CategoryBreakdown, OwnerError, OwnerHeading, OwnerHistory, OwnerKPIs, OwnerLoading, TripCards } from '../components/OwnerUI.jsx';

export default function OwnerDashboard() {
  const { data, loading, error, refresh } = useOwner();
  return <div className="owner-stack"><OwnerHeading kicker="YOUR FLEET, ACCOUNTED FOR" title="Fleet overview">Every confirmed expense, one shared ledger.</OwnerHeading><OwnerError error={error} refresh={refresh} />{!data && loading && <OwnerLoading />}{data && <>
    {data.truncated && <p className="owner-alert">Overview covers the latest {data.trips.length} of {data.totalTripCount} authorized trips.</p>}
    <OwnerKPIs data={data} /><p className="owner-footnote">{data.batchCount} confirmed batches · {data.expenseCount} expense items · no pending drafts included</p><div className="owner-two-columns"><CategoryBreakdown summary={data} /><section className="owner-card"><div className="owner-section-title"><h2>Recent confirmed activity</h2><Link to="/owner/expenses">Full ledger</Link></div><OwnerHistory batches={data.recentBatches || []} /></section></div>
    <section><div className="owner-section-title"><h2>Your trips</h2><Link to="/owner/trips">All trips</Link></div><TripCards trips={data.trips.slice(0, 3)} /></section>
  </>}</div>;
}
