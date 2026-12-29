import React from 'react';
import { ModalSheet } from './ModalSheet';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  requireTextMatch?: string;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  requireTextMatch,
}) => {
  const [typed, setTyped] = React.useState('');

  React.useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  const canConfirm = !requireTextMatch || typed.trim() === requireTextMatch;

  return (
    <ModalSheet open={open} onClose={onClose} title={title} maxWidthClass="sm:max-w-sm">
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-[#999999]">{message}</p>

        {requireTextMatch && (
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-[#999999]">
              Type <span className="font-mono font-semibold text-neutral-950 dark:text-white">{requireTextMatch}</span> to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTextMatch}
              autoComplete="off"
              className="mt-2 h-11 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 font-mono text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
            />
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="h-11 flex-1 whitespace-nowrap rounded-xl border border-neutral-300 bg-transparent px-4 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading || !canConfirm}
            className={`h-11 flex-1 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-40 ${
              destructive
                ? 'bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200'
                : 'bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};
