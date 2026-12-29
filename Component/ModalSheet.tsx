import React from 'react';
import { X } from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'sm:max-w-md',
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-sheet-title"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex w-full ${maxWidthClass} max-h-[90dvh] flex-col rounded-t-3xl border-t border-neutral-200 bg-white text-neutral-900 shadow-2xl dark:border-[#303030] dark:bg-[#141414] dark:text-white sm:rounded-2xl sm:border animate-modal-in pb-safe`}
      >
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-[#303030] sm:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4 dark:border-[#242424]">
          <div className="min-w-0">
            <h2
              id="modal-sheet-title"
              className="truncate text-base font-semibold tracking-tight text-neutral-950 dark:text-white"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#999999]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:text-[#999999] dark:hover:bg-[#1C1C1C] dark:hover:text-white dark:focus-visible:ring-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
};
