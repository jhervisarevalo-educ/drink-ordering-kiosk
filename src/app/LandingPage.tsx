import { Link } from 'react-router-dom';

export function LandingPage() {
    return (
        <main className="min-h-screen flex flex-col items-center justify-center bg-kiosk-bg px-6 py-12 text-kiosk-text">
            <div className="w-full max-w-3xl space-y-8">
                <header className="text-center space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-widest text-kiosk-muted">
                        DFA-Based Drink Ordering Kiosk
                    </p>
                    <h1 className="text-4xl font-bold tracking-tight">Choose a Screen</h1>
                    <p className="text-sm text-kiosk-muted">
                        Single-tab kiosk demo — both screens share the same local SQLite database.
                    </p>
                </header>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <Link
                        to="/customer"
                        className="group flex flex-col justify-between rounded-2xl border border-kiosk-border bg-kiosk-surface p-8 shadow-sm transition hover:border-status-ready hover:shadow-md focus:outline-none focus:ring-2 focus:ring-status-ready"
                    >
                        <div className="space-y-2">
                            <span className="inline-block rounded-full bg-status-ready-soft px-3 py-1 text-xs font-semibold text-status-ready">
                                Public
                            </span>
                            <h2 className="text-2xl font-bold group-hover:text-status-ready">
                                Customer Kiosk
                            </h2>
                            <p className="text-sm text-kiosk-muted">
                                Browse the menu, manage your cart, confirm or cancel your order, and collect when ready.
                            </p>
                        </div>
                        <span className="mt-6 inline-flex items-center text-sm font-semibold text-status-ready">
                            Open Customer Screen &rarr;
                        </span>
                    </Link>

                    <Link
                        to="/kitchen"
                        className="group flex flex-col justify-between rounded-2xl border border-kiosk-border bg-kiosk-surface p-8 shadow-sm transition hover:border-status-preparing hover:shadow-md focus:outline-none focus:ring-2 focus:ring-status-preparing"
                    >
                        <div className="space-y-2">
                            <span className="inline-block rounded-full bg-status-preparing-soft px-3 py-1 text-xs font-semibold text-status-preparing">
                                Staff Only
                            </span>
                            <h2 className="text-2xl font-bold group-hover:text-status-preparing">
                                Kitchen Board
                            </h2>
                            <p className="text-sm text-kiosk-muted">
                                Sign in as kitchen staff to view incoming orders, check prepared items, and approve ready orders.
                            </p>
                        </div>
                        <span className="mt-6 inline-flex items-center text-sm font-semibold text-status-preparing">
                            Open Kitchen Screen &rarr;
                        </span>
                    </Link>
                </div>

                <footer className="text-center text-xs text-kiosk-muted">
                    Staff sign-in route:{' '}
                    <Link to="/kitchen/login" className="underline hover:text-kiosk-text">
                        /kitchen/login
                    </Link>
                </footer>
            </div>
        </main>
    );
}
