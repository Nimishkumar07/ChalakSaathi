import { Check, PencilLine, X } from 'lucide-react';
import { usePreferences } from '../context/ProductContext.jsx';
import { categories, money } from '../utils/productStrings.js';
import { CategoryIcon } from './ProductUI.jsx';

export default function PendingExpenseCard({ pending, canConfirm, disabled, onConfirm, onCorrect, onCancel }) {
  const { t, preferences } = usePreferences();
  if (!pending?.expenses?.length) return null;
  return <section className="pending-card" aria-labelledby="pending-heading"><div className="section-kicker">{preferences.uiLanguage === 'hi' ? 'आपकी पुष्टि बाकी है' : 'AWAITING YOUR CONFIRMATION'}</div><h2 id="pending-heading">{t('pending')}</h2><p className="muted">{t('pendingNote')}</p>
    <ul className="expense-rows">{pending.expenses.map(item => <li key={item.id}><CategoryIcon category={item.category} /><div className="expense-info"><strong>{categories[item.category]?.[preferences.uiLanguage]}</strong>{item.description && <span>{item.description}</span>}</div><strong className="amount">{money(item.amountPaise)}</strong></li>)}</ul>
    <div className="pending-total"><span>{t('total')}</span><strong>{money(pending.totalPaise)}</strong></div>
    <button className="button primary full" disabled={disabled || !canConfirm} onClick={onConfirm}><Check size={22} aria-hidden="true" />{t('confirm')}</button>
    <div className="pending-secondary"><button className="button secondary" disabled={disabled} onClick={onCorrect}><PencilLine size={20} aria-hidden="true" />{t('correct')}</button><button className="button danger-outline" disabled={disabled} onClick={onCancel}><X size={20} aria-hidden="true" />{t('cancel')}</button></div>
  </section>;
}
