// src/features/customer/components/StatusPanel.tsx
export interface StatusPanelProps {
  preparing: string[];
  nowServing: string[];
  activeOrderCode: string | null;
}

export function StatusPanel({
  preparing,
  nowServing,
  activeOrderCode,
}: StatusPanelProps) {
  return (
    <aside
      aria-label="Order tracking"
      className="flex flex-col rounded-2xl bg-kiosk-surface p-6 shadow-sm border border-kiosk-border/60 lg:h-[730px]"
    >
      {/* Top half: Preparing */}
      <section className="flex-1 overflow-y-auto pb-4">
        <h2 className="text-lg font-bold tracking-tight text-kiosk-text mb-3">
          Preparing
        </h2>
        {preparing.length === 0 ? (
          <p className="text-xs text-kiosk-muted">No orders preparing</p>
        ) : (
          <ul className="space-y-2">
            {preparing.map((code) => {
              const isMine = code === activeOrderCode;
              return (
                <li
                  key={code}
                  className={[
                    'flex items-center justify-between rounded-lg px-2 py-1 font-mono text-base font-bold tracking-wide text-status-preparing',
                    isMine ? 'bg-status-preparing-soft' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span>{code}</span>
                  {isMine && (
                    <span className="font-sans text-[11px] font-semibold uppercase tracking-wider">
                      You
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <hr className="border-t-2 border-kiosk-border my-2" />

      {/* Bottom half: Now Serving */}
      <section className="flex-1 overflow-y-auto pt-4">
        <h2 className="text-lg font-bold tracking-tight text-kiosk-text mb-3">
          Now Serving
        </h2>
        {nowServing.length === 0 ? (
          <p className="text-xs text-kiosk-muted">No orders ready yet</p>
        ) : (
          <ul className="space-y-2">
            {nowServing.map((code) => {
              const isMine = code === activeOrderCode;
              return (
                <li
                  key={code}
                  className={[
                    'flex items-center justify-between rounded-lg px-2 py-1 font-mono text-base font-bold tracking-wide text-status-ready',
                    isMine ? 'bg-status-ready-soft' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span>{code}</span>
                  {isMine && (
                    <span className="font-sans text-[11px] font-semibold uppercase tracking-wider">
                      You
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}
