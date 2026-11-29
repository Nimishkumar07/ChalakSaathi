import { useState } from 'react';
import { useOwner } from '../context/OwnerContext.jsx';
import { OwnerEmpty, OwnerError, OwnerHeading, OwnerLoading } from '../components/OwnerUI.jsx';
import OwnerLedger from '../components/OwnerLedger.jsx';

export default function OwnerExpenses() {
  const { data, error, loading, refresh } = useOwner(); const [selected, setSelected] = useState('');
  const tripId = selected || data?.trips[0]?.trip._id;
  return <div className="owner-stack"><OwnerHeading kicker="CONFIRMED RECORDS" title="Expense ledger">Review saved batches by trip, category and IST calendar dates.</OwnerHeading><OwnerError error={error} refresh={refresh} />{!data && loading && <OwnerLoading />}{data && (data.trips.length ? <><label className="owner-field owner-trip-select">Trip<select value={tripId} onChange={e => setSelected(e.target.value)}>{data.trips.map(entry => <option key={entry.trip._id} value={entry.trip._id}>{entry.vehicle?.registrationNumber || 'Vehicle unavailable'} · {entry.trip.origin} → {entry.trip.destination}</option>)}</select></label><OwnerLedger tripId={tripId} key={tripId} /></> : <OwnerEmpty>No authorized trips to display.</OwnerEmpty>)}</div>;
}
