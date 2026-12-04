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

export function NotFoundPage() {
    return (
        <PlaceholderFrame
            badge="404"
            title="Page Not Found"
            description="The route you opened does not exist in this kiosk application."
        />
    );
}