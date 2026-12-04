// src/features/kitchen/LoginPage.tsx
import { useState, type SubmitEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useServices } from '../../app/serviceContext';
import { DEMO_STAFF_CREDENTIALS } from '../../auth/authConfig';
import { Notice } from '../../shared/ui/Notice';

/**
 * Local Kitchen Staff Login screen
 */
export function LoginPage() {
  const { authService } = useServices();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if(authService.isStaff()) {
    return (<Navigate to="/kitchen" replace />);
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError(null);
    setIsSubmitting(true);

    try{
        const res = await authService.login(username, password);

        if(!res.ok) {
            setError(res.error.message)
            return;
        }
        
        navigate('/kitchen', { replace: true });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-kitchen-bg px-4 py-10 text-black sm:px-6">
      <section
        aria-label="Kitchen staff sign in"
        className="w-full max-w-md rounded-[25px] border border-black bg-white p-8 shadow-sm"
      >
        <header className="space-y-1.5 border-b border-black pb-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#3a3737]">
            Kitchen Side &middot; Staff Only
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-black">
            Kitchen Staff Login
          </h1>
          <p className="text-sm text-neutral-600">
            Sign in with a local staff account to manage incoming orders.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <Notice
              tone="error"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="kitchen-username"
              className="block text-sm font-semibold text-black"
            >
              Username
            </label>
            <input
              id="kitchen-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              disabled={isSubmitting}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter staff username"
              className="w-full rounded-xl border border-black/40 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kitchen-password"
              className="block text-sm font-semibold text-black"
            >
              Password
            </label>
            <input
              id="kitchen-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-black/40 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex w-full cursor-pointer items-center justify-center rounded-full border border-black bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {/* Classroom demo credentials note (values sourced from authConfig.ts) */}
        <aside
          aria-label="Classroom demo credentials"
          className="mt-6 rounded-2xl border border-black/15 bg-kitchen-bg/50 px-4 py-3 text-xs text-neutral-700"
        >
          <p className="font-semibold text-black">
            Classroom Demo Account (local demo only — not production security)
          </p>
          <p className="mt-1 font-mono text-[12px]">
            Username: <strong className="text-black">{DEMO_STAFF_CREDENTIALS.username}</strong>
            {' · '}
            Password: <strong className="text-black">{DEMO_STAFF_CREDENTIALS.password}</strong>
          </p>
        </aside>

        <nav
          aria-label="Back navigation"
          className="mt-6 flex items-center justify-between border-t border-black/15 pt-4 text-xs font-medium text-neutral-600"
        >
          <Link
            to="/"
            className="underline-offset-4 hover:text-black hover:underline"
          >
            &larr; Back to Home
          </Link>
          <Link
            to="/customer"
            className="underline-offset-4 hover:text-black hover:underline"
          >
            Customer Kiosk &rarr;
          </Link>
        </nav>
      </section>
    </main>
  );
}
