// src/shared/ui/Notice.tsx
import type { ReactNode } from 'react';

export type NoticeTone = 'error' | 'warning' | 'info' | 'success';

export interface NoticeProps {
  message: string;
  tone?: NoticeTone;
  onDismiss?: () => void;
  className?: string;
}

const TONE_STYLES: Record<
  NoticeTone,
  { container: string; badge: string; icon: ReactNode }
> = {
  success: {
    container: 'border-status-ready/45 bg-kiosk-surface text-kiosk-text',
    badge: 'bg-status-ready text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    ),
  },
  error: {
    container: 'border-status-alert/45 bg-kiosk-surface text-kiosk-text',
    badge: 'bg-status-alert text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 8v5" />
        <path d="M12 16.5h.01" />
      </svg>
    ),
  },
  warning: {
    container: 'border-fruit-mango/60 bg-kiosk-surface text-kiosk-text',
    badge: 'bg-fruit-mango text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </svg>
    ),
  },
  info: {
    container: 'border-kiosk-border bg-kiosk-surface text-kiosk-text',
    badge: 'bg-kiosk-cta text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
    ),
  },
};

export function Notice({
  message,
  tone = 'error',
  onDismiss,
  className = '',
}: NoticeProps) {
  const style = TONE_STYLES[tone];

  return (
    <div
      role="alert"
      className={[
        'flex items-center justify-between gap-3.5 rounded-2xl border-2 px-4 py-3 shadow-kiosk-panel',
        style.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.badge}`}
        >
          {style.icon}
        </span>
        <span className="font-display text-kiosk-body font-extrabold leading-snug text-kiosk-text">
          {message}
        </span>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-kiosk-border bg-kiosk-tile text-xl font-extrabold text-kiosk-muted transition-transform duration-100 active:scale-95 active:bg-kiosk-bg"
        >
          &times;
        </button>
      )}
    </div>
  );
}
