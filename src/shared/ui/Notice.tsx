// src/shared/ui/Notice.tsx
export type NoticeTone = 'error' | 'warning' | 'info' | 'success';

export interface NoticeProps {
  message: string;
  tone?: NoticeTone;
  onDismiss?: () => void;
  className?: string;
}

const TONE_CLASSES: Record<NoticeTone, string> = {
  error:
    'border-status-alert/30 bg-status-alert-soft text-status-alert',
  warning:
    'border-status-preparing/30 bg-status-preparing-soft text-status-preparing',
  info:
    'border-kiosk-border bg-kiosk-tile text-kiosk-text',
  success:
    'border-status-ready/30 bg-status-ready-soft text-status-ready',
};

export function Notice({
  message,
  tone = 'error',
  onDismiss,
  className = '',
}: NoticeProps) {
  return (
    <div
      role="alert"
      className={[
        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium',
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="rounded-md px-1.5 py-0.5 text-xs font-bold opacity-75 transition hover:opacity-100 focus:outline-none focus:ring-2"
        >
          &times;
        </button>
      )}
    </div>
  );
}
