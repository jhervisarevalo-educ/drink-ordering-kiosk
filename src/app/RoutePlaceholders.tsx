import { Link } from 'react-router-dom';

interface PlaceholderFrameProps {
    badge: string;
    title: string;
    description: string;
}

function PlaceholderFrame({ badge, title, description }: PlaceholderFrameProps) {
    return (
        <main className="min-h-screen flex items-center justify-center bg-kiosk-bg px-6 py-12 text-kiosk-text">
            <section className="w-full max-w-lg rounded-2xl border border-kiosk-border bg-kiosk-surface p-8 shadow-sm space-y-4">
                <span className="inline-block rounded-full bg-kiosk-bg px-3 py-1 text-xs font-semibold uppercase tracking-wide text-kiosk-muted">
                    {badge}
                </span>
                <h1 className="text-2xl font-bold">{title}</h1>
                <p className="text-sm text-kiosk-muted">{description}</p>
                <div className="pt-2">
                    <Link
                        to="/"
                        className="inline-flex items-center rounded-lg border border-kiosk-border bg-kiosk-surface px-4 py-2 text-sm font-medium text-kiosk-text transition hover:bg-kiosk-bg"
                    >
                        &larr; Back to Home
                    </Link>
                </div>
            </section>
        </main>
    );
}

export function CustomerPlaceholder() {
    return (
        <PlaceholderFrame
            badge="Route: /customer"
            title="Customer Kiosk"
            description="Placeholder shell created in F1. The three-panel customer kiosk will be built in tasks C1–C6."
        />
    );
}

export function KitchenLoginPlaceholder() {
    return (
        <PlaceholderFrame
            badge="Route: /kitchen/login"
            title="Kitchen Staff Login"
            description="Placeholder shell created in F1. Local staff login will be wired here in task K3."
        />
    );
}

export function KitchenBoardPlaceholder() {
    return (
        <PlaceholderFrame
            badge="Route: /kitchen"
            title="Kitchen Ticket Board"
            description="Placeholder shell created in F1. Route guard and kitchen board will be wired here in tasks K4–K8."
        />
    );
}

export function NotFoundPage() {
    return (
        <PlaceholderFrame
            badge="404"
            title="Page Not Found"
            description="The route you opened does not exist in this kiosk application."
        />
    );
}