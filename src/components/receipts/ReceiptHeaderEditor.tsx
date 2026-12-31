import React, { useState } from 'react';
import { AlertBanner, Button } from '@yggdrasil-lab/ui';
import { Receipt, ReceiptHeaderUpdatePayload } from '../../types';

interface ReceiptHeaderEditorProps {
  receipt: Receipt;
  isPayslip?: boolean;
  onSave: (payload: ReceiptHeaderUpdatePayload) => Promise<void>;
  onCancel: () => void;
}

interface ReceiptHeaderDraft {
  receiptDate: string;
  merchant: string;
  totalAmount: string;
  currency: string;
  orderNumber: string;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-lg bg-slate-900/80 border border-border px-2.5 py-2 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors';

function buildInitialDraft(receipt: Receipt): ReceiptHeaderDraft {
  return {
    receiptDate: receipt.receipt_date || '',
    merchant: receipt.merchant || '',
    totalAmount: String(receipt.total_amount ?? ''),
    currency: (receipt.currency || 'NZD').toUpperCase(),
    orderNumber: receipt.order_number ?? '',
  };
}

function validateReceiptHeaderDraft(
  draft: ReceiptHeaderDraft
): { payload: ReceiptHeaderUpdatePayload } | { error: string } {
  const receiptDate = draft.receiptDate.trim();
  if (!receiptDate) return { error: 'Receipt date is required.' };

  const merchant = draft.merchant.trim();
  if (!merchant) return { error: 'Merchant name is required.' };

  const rawTotal = draft.totalAmount.trim();
  const parsedTotal = Number(rawTotal);
  if (!rawTotal || !Number.isFinite(parsedTotal) || parsedTotal < 0) {
    return { error: 'Total amount must be a non-negative number.' };
  }

  const currency = draft.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { error: 'Currency must be a 3-letter ISO code (e.g. NZD, AUD, USD).' };
  }

  return {
    payload: {
      receipt_date: receiptDate,
      merchant,
      total_amount: parsedTotal,
      currency,
      order_number: draft.orderNumber.trim() || null,
    },
  };
}

function useReceiptHeaderForm(
  receipt: Receipt,
  onSave: (payload: ReceiptHeaderUpdatePayload) => Promise<void>
) {
  const [draft, setDraft] = useState<ReceiptHeaderDraft>(() => buildInitialDraft(receipt));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateField = <K extends keyof ReceiptHeaderDraft>(key: K, value: ReceiptHeaderDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateReceiptHeaderDraft(draft);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(result.payload);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to update receipt header');
    } finally {
      setSaving(false);
    }
  };

  return { draft, saving, error, updateField, handleSubmit };
}

const ReceiptHeaderField: React.FC<{
  label: string;
  htmlFor: string;
  testId: string;
  className?: string;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
}> = ({ label, htmlFor, testId, className = '', inputProps }) => (
  <label htmlFor={htmlFor} className={`block space-y-1 min-w-0 ${className}`}>
    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      {label}
    </span>
    <input id={htmlFor} data-testid={testId} {...inputProps} />
  </label>
);

const ReceiptHeaderFieldsGrid: React.FC<{
  receiptId: number;
  draft: ReceiptHeaderDraft;
  isPayslip: boolean;
  disabled: boolean;
  onChange: <K extends keyof ReceiptHeaderDraft>(key: K, value: ReceiptHeaderDraft[K]) => void;
}> = ({ receiptId, draft, isPayslip, disabled, onChange }) => {
  const idPrefix = `receipt-edit-${receiptId}`;
  const orderPlaceholder = isPayslip ? 'e.g. 2026-11-01 to 2026-11-30' : 'Optional order reference';
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <ReceiptHeaderField label="Date" htmlFor={`${idPrefix}-date`} testId="receipt-edit-date"
        inputProps={{ type: 'date', value: draft.receiptDate, disabled, onChange: (e) => onChange('receiptDate', e.target.value), className: `${INPUT_CLASS} font-mono` }} />
      <ReceiptHeaderField label="Merchant" htmlFor={`${idPrefix}-merchant`} testId="receipt-edit-merchant"
        inputProps={{ type: 'text', value: draft.merchant, disabled, placeholder: 'Merchant name', onChange: (e) => onChange('merchant', e.target.value), className: INPUT_CLASS }} />
      <ReceiptHeaderField label="Total Amount" htmlFor={`${idPrefix}-total`} testId="receipt-edit-total"
        inputProps={{ type: 'number', step: '0.01', min: '0', inputMode: 'decimal', value: draft.totalAmount, disabled, onChange: (e) => onChange('totalAmount', e.target.value), className: `${INPUT_CLASS} font-mono` }} />
      <ReceiptHeaderField label="Currency" htmlFor={`${idPrefix}-currency`} testId="receipt-edit-currency"
        inputProps={{ type: 'text', maxLength: 3, value: draft.currency, disabled, placeholder: 'NZD', onChange: (e) => onChange('currency', e.target.value.toUpperCase()), className: `${INPUT_CLASS} font-mono uppercase` }} />
      <ReceiptHeaderField label={isPayslip ? 'Pay Period (optional)' : 'Order # (optional)'} htmlFor={`${idPrefix}-order-number`} testId="receipt-edit-order-number" className="sm:col-span-2"
        inputProps={{ type: 'text', value: draft.orderNumber, disabled, placeholder: orderPlaceholder, onChange: (e) => onChange('orderNumber', e.target.value), className: `${INPUT_CLASS} font-mono` }} />
    </div>
  );
};

const ReceiptHeaderActions: React.FC<{ saving: boolean; onCancel: () => void }> = ({
  saving,
  onCancel,
}) => (
  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={saving}
      onClick={onCancel}
      data-testid="cancel-receipt-header-btn"
      className="min-h-[44px] w-full sm:w-auto"
    >
      Cancel
    </Button>
    <Button
      type="submit"
      variant="brand"
      size="sm"
      loading={saving}
      loadingText="Saving..."
      disabled={saving}
      data-testid="save-receipt-header-btn"
      className="min-h-[44px] w-full sm:w-auto"
    >
      Save
    </Button>
  </div>
);

/**
 * Inline form for editing receipt header fields (date, merchant, total, currency, order ref)
 * with fail-loud client-side validation and inline server error display.
 */
export const ReceiptHeaderEditor: React.FC<ReceiptHeaderEditorProps> = ({
  receipt,
  isPayslip = false,
  onSave,
  onCancel,
}) => {
  const { draft, saving, error, updateField, handleSubmit } = useReceiptHeaderForm(receipt, onSave);

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      data-testid="receipt-header-editor"
      className="p-3 bg-card/70 rounded-xl border border-amber-500/35 space-y-3"
    >
      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
        {isPayslip ? 'Edit Payslip Header' : 'Edit Receipt Header'}
      </div>
      {Boolean(error) && (
        <div data-testid="receipt-header-editor-error">
          <AlertBanner variant="error">{error}</AlertBanner>
        </div>
      )}
      <ReceiptHeaderFieldsGrid
        receiptId={receipt.id}
        draft={draft}
        isPayslip={isPayslip}
        disabled={saving}
        onChange={updateField}
      />
      <ReceiptHeaderActions saving={saving} onCancel={onCancel} />
    </form>
  );
};
