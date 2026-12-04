// src/features/customer/components/StatusPanel.tsx
export interface StatusPanelProps {
  preparing: string[];
  nowServing: string[];
}

export function StatusPanel({ preparing, nowServing }: StatusPanelProps) {
  return (
    <aside
      aria-label="Order tracking"
      className="flex flex-col rounded-3xl border-2 border-kiosk-border/80 bg-kiosk-surface p-5 shadow-kiosk-panel lg:h-full lg:min-h-0 lg:overflow-hidden xl:p-6"
    >
      {/* Top half: Preparing (display only — order numbers only) */}
      <section className="kiosk-scrollbar min-h-0 max-h-56 flex-1 overflow-y-auto overscroll-contain pb-4 lg:max-h-none">
        <h2 className="mb-3 font-display text-lg font-extrabold tracking-tight text-kiosk-text">
          Preparing
        </h2>
        {preparing.length === 0 ? (
          <p className="text-kiosk-meta font-medium text-kiosk-muted">
            No orders preparing
          </p>
        ) : (
          <ul className="space-y-2">
            {preparing.map((code) => (
              <li
                key={code}
                className="rounded-xl bg-kiosk-tile px-3 py-2 font-mono text-lg font-extrabold tracking-wider tabular-nums text-status-preparing"
              >
                {code}
              </li>
            ))}
          </ul>
        )}
      </section>

      <hr className="my-2 shrink-0 border-t-2 border-kiosk-border" />

      {/* Bottom half: Now Serving (display only — order numbers only) */}
      <section className="kiosk-scrollbar min-h-0 max-h-56 flex-1 overflow-y-auto overscroll-contain pt-4 lg:max-h-none">
        <h2 className="mb-3 font-display text-lg font-extrabold tracking-tight text-kiosk-text">
          Now Serving
        </h2>
        {nowServing.length === 0 ? (
          <p className="text-kiosk-meta font-medium text-kiosk-muted">
            No orders ready yet
          </p>
        ) : (
          <ul className="space-y-2">
            {nowServing.map((code) => (
              <li
                key={code}
                className="rounded-xl bg-status-ready-soft px-3 py-2 font-mono text-lg font-extrabold tracking-wider tabular-nums text-status-ready"
              >
                {code}
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
