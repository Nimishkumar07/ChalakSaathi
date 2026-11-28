import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDemo, usePreferences } from '../context/ProductContext.jsx';
import { EntryGate } from '../components/ProductUI.jsx';
import ExpenseDiagnostic from './ExpenseDiagnostic.jsx';

export default function OwnerPreview() {
  const { auth, enter, busy } = useDemo(); const { t } = usePreferences(); const navigate = useNavigate();
  if (!auth) return <EntryGate />;
  return <div className="owner-preview"><div className="owner-preview-banner"><p>{t('ownerTemporary')}</p><button className="button secondary" disabled={busy} onClick={async () => { if (await enter('driver')) navigate('/driver'); }}><ArrowLeft size={20} aria-hidden="true" />{t('backDriver')}</button></div><ExpenseDiagnostic /></div>;
}
