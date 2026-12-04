// src/features/kitchen/components/DemoToolsBar.tsx
export interface DemoToolsBarProps {
  isBusy: boolean;
  isConfirmingReset: boolean;
  onLoadSamples: () => void;
  onRequestReset: () => void;
}

/**
 * Compact staff-only demo & recovery controls placed in the Kitchen utility bar.
 */
export function DemoToolsBar({
  isBusy,
  isConfirmingReset,
  onLoadSamples,
  onRequestReset,
}: DemoToolsBarProps) {
  return (
    <div
      role="group"
      aria-label="Staff demo tools"
      className="flex items-center gap-2"
    >
      <button
        type="button"
        disabled={isBusy}
        onClick={onLoadSamples}
        className="cursor-pointer rounded-full border border-black/40 bg-white px-3 py-1 text-xs font-semibold text-black transition hover:border-black hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black disabled:cursor-not-allowed disabled:opacity-50"
      >
        Load Samples
      </button>

      <button
        type="button"
        disabled={isBusy || isConfirmingReset}
        onClick={onRequestReset}
        className="cursor-pointer rounded-full border border-kitchen-ticket-red/60 bg-white px-3 py-1 text-xs font-semibold text-kitchen-ticket-red transition hover:border-kitchen-ticket-red hover:bg-kitchen-ticket-red hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-kitchen-ticket-red disabled:cursor-not-allowed disabled:opacity-50"
      >
        Reset DB
      </button>
    </div>
  );
}

export interface ResetConfirmBannerProps {
  isResetting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Inline two-step confirmation banner so Reset DB never triggers accidentally
 * and stays cleanly styled inside the Kitchen interface (no browser popup).
 */
export function ResetConfirmBanner({
  isResetting,
  onConfirm,
  onCancel,
}: ResetConfirmBannerProps) {
  return (
    <div
      role="alertdialog"
      aria-label="Confirm database reset"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-kitchen-ticket-red/40 bg-status-alert-soft px-4 py-2.5 text-sm text-black"
    >
      <p className="font-medium">
        Reset the local database? All orders will be cleared and the demo menu &amp; staff account will re-seed automatically.
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isResetting}
          onClick={onCancel}
          className="cursor-pointer rounded-full border border-black/30 bg-white px-3 py-1 text-xs font-semibold text-black transition hover:border-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isResetting}
          onClick={onConfirm}
          className="cursor-pointer rounded-full border border-kitchen-ticket-red bg-kitchen-ticket-red px-3.5 py-1 text-xs font-semibold text-white transition hover:brightness-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-kitchen-ticket-red disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isResetting ? 'Resetting…' : 'Confirm Reset'}
        </button>
      </div>
    </div>
  );
}
