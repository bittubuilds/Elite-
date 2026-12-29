import React, { useEffect, useState } from 'react';
import { ModalSheet } from './ModalSheet';
import { Earning, EARNING_XP_VALUE } from '../db/types';
import { getLocalDateString } from '../lib/dates';

interface EarningFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    amount: number;
    source: string;
    date: string;
    description?: string;
  }) => Promise<void>;
  editingEarning?: Earning | null;
}

export const EarningFormModal: React.FC<EarningFormModalProps> = ({
  open,
  onClose,
  onSubmit,
  editingEarning,
}) => {
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(getLocalDateString());
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(editingEarning ? String(editingEarning.amount) : '');
      setSource(editingEarning?.source ?? '');
      setDate(editingEarning?.date ?? getLocalDateString());
      setDescription(editingEarning?.description ?? '');
      setError(null);
      setSubmitting(false);
    }
  }, [open, editingEarning]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount in INR greater than 0.');
      return;
    }
    if (!source.trim()) {
      setError('Enter the income source.');
      return;
    }
    if (!date) {
      setError('Select a valid date.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        amount: Math.round(numericAmount * 100) / 100,
        source: source.trim(),
        date,
        description: description.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save earning.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingEarning ? 'Edit Earning' : 'Record Earnings'}
      subtitle={
        editingEarning
          ? 'Editing updates financial records only · Awarded XP does not change'
          : `Every unique earning entry awards ${EARNING_XP_VALUE} XP`
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="earning-amount"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Amount (INR ₹)
          </label>
          <input
            id="earning-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            autoFocus
            className="mt-1.5 h-12 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 font-mono text-base tabular-nums text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="earning-source"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Income source
          </label>
          <input
            id="earning-source"
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="e.g. Client retainer, Salary, Product sale"
            maxLength={100}
            className="mt-1.5 h-12 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="earning-date"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Date
          </label>
          <input
            id="earning-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 font-mono text-sm text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="earning-desc"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Description (optional)
          </label>
          <textarea
            id="earning-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Invoice number or context"
            maxLength={300}
            className="mt-1.5 w-full resize-none rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-neutral-900 dark:text-white">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-12 flex-1 rounded-xl border border-neutral-300 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 flex-1 rounded-xl bg-neutral-950 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
          >
            {submitting ? 'Saving...' : editingEarning ? 'Save Changes' : 'Save Earning'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
