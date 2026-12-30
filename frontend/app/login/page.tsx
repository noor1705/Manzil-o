'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Eye, EyeOff, Building2, User, AlertCircle, ShieldCheck, LogIn } from 'lucide-react';
import { login, DEMO_USERS } from '@/lib/auth';
import { useAuth } from '@/lib/authContext';
import type { UserRole } from '@/lib/auth';

type Tab = 'customer' | 'dealer';

const TABS: Array<{ id: Tab; label: string; icon: React.ReactNode; desc: string }> = [
  { id: 'customer', label: 'Customer', icon: <User size={16} />,     desc: 'Search and inquire about properties' },
  { id: 'dealer',   label: 'Dealer',   icon: <Building2 size={16} />, desc: 'Manage your listings and respond to inquiries' },
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, refresh } = useAuth();

  const initial = (params.get('role') as Tab) === 'dealer' ? 'dealer' : 'customer';
  const [tab, setTab]         = useState<Tab>(initial);
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]   = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (!user) return;
    router.replace(user.role === 'dealer' ? '/admin/dashboard' : '/chat');
  }, [user, router]);

  function selectTab(t: Tab) {
    setTab(t);
    setError('');
    const demo = DEMO_USERS.find(u => u.role === t);
    if (demo) { setEmail(demo.email); setPassword(demo.password); }
  }

  // Auto-fill on mount
  useEffect(() => { selectTab(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = login(email.trim(), password);
      if (!result) { setError('Incorrect email or password. The demo credentials are pre-filled below.'); return; }
      if (result.role !== tab) {
        setError(`This account is registered as a ${result.role}, not a ${tab}.`);
        return;
      }
      refresh();
      router.push(result.role === 'dealer' ? '/admin/dashboard' : '/chat');
    } finally {
      setLoading(false);
    }
  }

  const demoUser = DEMO_USERS.find(u => u.role === tab);

  return (
    <div className="min-h-screen luminous-bg flex flex-col items-center justify-center px-gutter-lg py-gutter-xl">
      <div className="w-full max-w-md flex flex-col gap-gutter-lg">

        {/* Logo */}
        <div className="flex flex-col items-center gap-gutter-md">
          <span className="glass-logo-badge flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl">
            <Image src="/logo.png" alt="Manzilo" width={56} height={56} className="object-cover" priority />
          </span>
          <div className="text-center">
            <h1 className="font-headline text-display-lg-mobile text-light-on-surface">Manzilo</h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
              AI-powered real estate marketplace
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="glass-panel rounded-xl border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">

          {/* Tabs */}
          <div className="flex rounded-lg bg-light-surface-container p-gutter-xs gap-gutter-xs" role="tablist">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} type="button"
                onClick={() => selectTab(t.id)}
                className={`flex flex-1 items-center justify-center gap-gutter-xs rounded-md px-gutter-sm py-gutter-sm font-label text-label-md transition-all duration-state-change ${
                  tab === t.id
                    ? 'bg-light-surface-container-lowest shadow-sm text-light-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}>
                {t.icon}<span>{t.label}</span>
              </button>
            ))}
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant text-center -mt-gutter-sm">
            {TABS.find(t => t.id === tab)?.desc}
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-email" className="font-label text-label-lg text-light-on-surface">Email address</label>
              <input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                required autoComplete="email" placeholder="you@example.com"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-password" className="font-label text-label-lg text-light-on-surface">Password</label>
              <div className="relative">
                <input id="login-password" type={showPw ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm pr-11 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-gutter-sm rounded-lg border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container">
                <AlertCircle size={16} className="shrink-0" />
                <p className="font-label text-label-md">{error}</p>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="inline-flex w-full items-center justify-center gap-gutter-sm rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-50 mt-gutter-xs">
              <LogIn size={16} />
              {loading ? 'Signing in…' : `Sign in as ${tab === 'dealer' ? 'Dealer' : 'Customer'}`}
            </button>
          </form>

          {/* Demo credentials */}
          {demoUser && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low/80 px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <p className="font-label text-label-md text-light-on-surface-variant">Demo credentials (pre-filled)</p>
              <p className="font-mono text-mono-md text-light-on-surface">{demoUser.email} / {demoUser.password}</p>
            </div>
          )}

          {/* Signup */}
          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            No account?{' '}
            <a href={`/signup?role=${tab}`} className="text-light-primary font-label text-label-lg hover:underline">
              Sign up as {tab}
            </a>
          </p>
        </div>

        {/* Auth layer badge */}
        <div className="glass-panel rounded-lg border border-light-outline-variant px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
          <ShieldCheck size={16} className="shrink-0 text-light-primary mt-0.5" />
          <p className="font-body text-label-md text-light-on-surface-variant">
            <strong className="text-light-on-surface">Auth layers active:</strong> RBAC role enforcement · JWT token visible in DevTools → Application → Local Storage · Prompt-injection guardrails on every agent call
          </p>
        </div>
      </div>
    </div>
  );
}

// useSearchParams() requires a Suspense boundary during prerendering.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
