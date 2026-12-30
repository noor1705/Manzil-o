'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Eye, EyeOff, User, Building2, AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import { signup } from '@/lib/auth';
import { useAuth } from '@/lib/authContext';

type SignupRole = 'customer' | 'dealer';

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, refresh } = useAuth();

  const initialRole = (params.get('role') as SignupRole) === 'dealer' ? 'dealer' : 'customer';
  const [role, setRole] = useState<SignupRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    router.replace(user.role === 'dealer' ? '/admin/dashboard' : '/chat');
  }, [user, router]);

  function validate(): string | null {
    if (!name.trim()) return 'Full name is required.';
    if (!email.trim()) return 'Email is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
    if (password.length < 8) return 'Password must be at least 8 characters.';
    if (password !== confirm) return "Passwords don't match.";
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError('');
    setLoading(true);
    try {
      signup({ email: email.trim(), password, name: name.trim(), role });
      refresh();
      router.push(role === 'dealer' ? '/admin/dashboard' : '/chat');
    } finally {
      setLoading(false);
    }
  }

  const passwordStrength = password.length === 0 ? null
    : password.length < 8 ? 'weak'
    : /[A-Z]/.test(password) && /[0-9]/.test(password) ? 'strong'
    : 'medium';

  return (
    <div className="min-h-screen luminous-bg flex flex-col items-center justify-center px-gutter-lg py-gutter-xl">
      <div className="w-full max-w-md flex flex-col gap-gutter-lg">

        {/* Logo */}
        <div className="flex flex-col items-center gap-gutter-md">
          <span className="glass-logo-badge flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl">
            <Image src="/logo.png" alt="Manzilo" width={56} height={56} className="object-cover" priority />
          </span>
          <div className="text-center">
            <h1 className="font-headline text-display-lg-mobile text-light-on-surface">Create account</h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
              Join Manzilo — Pakistan&apos;s AI property marketplace
            </p>
          </div>
        </div>

        <div className="glass-panel rounded-xl border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">

          {/* Role selector */}
          <div className="flex rounded-lg bg-light-surface-container p-gutter-xs gap-gutter-xs">
            {(['customer', 'dealer'] as SignupRole[]).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`flex flex-1 items-center justify-center gap-gutter-xs rounded-md px-gutter-sm py-gutter-sm font-label text-label-md transition-all duration-state-change ${
                  role === r
                    ? 'bg-light-surface-container-lowest shadow-sm text-light-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {r === 'customer' ? <User size={16} /> : <Building2 size={16} />}
                <span>{r === 'customer' ? 'Customer / Buyer' : 'Dealer / Lister'}</span>
              </button>
            ))}
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant text-center -mt-gutter-sm">
            {role === 'customer'
              ? 'Search properties, contact listers, receive replies on WhatsApp.'
              : 'List your properties and manage inquiries from the dealer console.'}
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="name" className="font-label text-label-lg text-light-on-surface">Full name</label>
              <input id="name" type="text" value={name} onChange={e => setName(e.target.value)} required
                placeholder={role === 'dealer' ? 'Business or personal name' : 'Your full name'}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="su-email" className="font-label text-label-lg text-light-on-surface">Email address</label>
              <input id="su-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="you@example.com" autoComplete="email"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="su-password" className="font-label text-label-lg text-light-on-surface">Password</label>
              <div className="relative">
                <input id="su-password" type={showPw ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)} required placeholder="Min. 8 characters"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm pr-11 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {/* Strength bar */}
              {passwordStrength && (
                <div className="flex items-center gap-gutter-sm mt-gutter-xs">
                  <div className="flex gap-1 flex-1">
                    {(['weak', 'medium', 'strong'] as const).map((s, i) => (
                      <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${
                        passwordStrength === 'weak' && i === 0 ? 'bg-light-error' :
                        passwordStrength === 'medium' && i <= 1 ? 'bg-warning' :
                        passwordStrength === 'strong' ? 'bg-success' :
                        'bg-light-surface-container-high'
                      }`} />
                    ))}
                  </div>
                  <span className={`font-label text-label-sm ${
                    passwordStrength === 'weak' ? 'text-light-error' :
                    passwordStrength === 'medium' ? 'text-warning' : 'text-success'
                  }`}>{passwordStrength}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="su-confirm" className="font-label text-label-lg text-light-on-surface">Confirm password</label>
              <div className="relative">
                <input id="su-confirm" type={showPw ? 'text' : 'password'} value={confirm}
                  onChange={e => setConfirm(e.target.value)} required placeholder="Repeat password"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm pr-11 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary" />
                {confirm && password === confirm && (
                  <CheckCircle2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-success" />
                )}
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
              <UserPlus size={16} />
              {loading ? 'Creating account…' : `Create ${role} account`}
            </button>
          </form>

          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            Already have an account?{' '}
            <a href={`/login?role=${role}`} className="text-light-primary font-label text-label-lg hover:underline">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

// useSearchParams() requires a Suspense boundary during prerendering.
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
