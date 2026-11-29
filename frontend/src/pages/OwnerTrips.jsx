import { useState } from 'react';
import { useOwner } from '../context/OwnerContext.jsx';
import { OwnerError, OwnerHeading, OwnerLoading, TripCards } from '../components/OwnerUI.jsx';

export default function OwnerTrips() {
  const { data, loading, error, refresh } = useOwner(); const [status, setStatus] = useState('');
  return <div className="owner-stack"><OwnerHeading kicker="TRIP REGISTER" title="Trips">Cash advances and confirmed expenditure for your authorized trips.</OwnerHeading><OwnerError error={error} refresh={refresh} /><label className="owner-field owner-status-filter">Trip status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All trips</option><option value="active">Active</option><option value="completed">Completed</option></select></label>{!data && loading && <OwnerLoading />}{data && <TripCards trips={data.trips.filter(entry => !status || entry.trip.status === status)} />}</div>;
}
