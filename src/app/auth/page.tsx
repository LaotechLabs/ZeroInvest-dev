'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AuthUserSession } from '@/contracts/domain';
import {
  getGuestPreferencesCount,
  getPlatformClient,
  subscribeMockState,
} from '@/contracts/mocks';
import {
  getSupabaseBrowserClient,
  hasPublicSupabaseConfig,
} from '@/lib/supabase/browser';
import {
  Badge,
  DataCard,
  DisclaimerFooter,
  Header,
  PillButton,
} from '@/components/ui';

const SHOW_DEMO_PROFILES =
  process.env.NODE_ENV !== 'production' ||
  process.env.NEXT_PUBLIC_ENABLE_DEMO_PROFILES === 'true';

function GoogleLogoIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/planner';
  }
  return raw;
}

const DEMO_PROFILES = [
  {
    id: 'saver',
    label: 'Everyday Saver',
    subtitle: '< ₹1L–₹25L · MFs & PP-MLDs',
    email: 'saver@zeroinvest.in',
    name: 'Aarav Sharma',
  },
  {
    id: 'hni',
    label: 'HNI Investor',
    subtitle: '₹1 Cr+ · MLDs, Northern Arc & PMS',
    email: 'hni@zeroinvest.in',
    name: 'Meera Kapoor',
  },
  {
    id: 'admin',
    label: 'Admin (divyam096@gmail.com)',
    subtitle: 'Advisor & Platform Config',
    email: 'divyam096@gmail.com',
    name: 'Divyam Malay Shah',
  },
] as const;

function AuthGateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams?.get('next') ?? null);
  const initialAuthError = searchParams?.get('authError') ?? null;

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [guestPrefCount, setGuestPrefCount] = useState<number>(0);
  const [existingSession, setExistingSession] = useState<AuthUserSession | null>(null);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialAuthError);
  const [mergeSuccessNote, setMergeSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const client = getPlatformClient();

    const sync = async () => {
      if (!mounted) return;
      setGuestPrefCount(getGuestPreferencesCount());
      try {
        const s = await client.getSession();
        if (mounted) setExistingSession(s);
      } catch {
        // ignore initial session check error
      }
    };

    void sync();
    const unsub = subscribeMockState(() => {
      if (mounted) {
        setGuestPrefCount(getGuestPreferencesCount());
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const completeSignIn = async (
    actionKey: string,
    runner: () => Promise<AuthUserSession>
  ) => {
    setErrorMessage(null);
    setLoadingAction(actionKey);
    const pendingPrefs = getGuestPreferencesCount();

    try {
      await runner();
      if (pendingPrefs > 0) {
        setMergeSuccessNote(
          `Merged ${pendingPrefs} saved Marketplace ${
            pendingPrefs === 1 ? 'preference' : 'preferences'
          } into your account!`
        );
      }
      router.push(nextPath);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to sign you in right now. Please check your email and try again.';
      setErrorMessage(msg);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    const supabase = getSupabaseBrowserClient();
    if (supabase && hasPublicSupabaseConfig()) {
      setLoadingAction('google');
      try {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          nextPath
        )}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        });
        if (error) {
          setErrorMessage(error.message);
          setLoadingAction(null);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to start Google sign-in right now.'
        );
        setLoadingAction(null);
      }
      return;
    }

    const client = getPlatformClient();
    await completeSignIn('google', () => client.signInWithGoogle());
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMessage('Please enter a valid email address (for example, you@domain.com).');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (supabase && hasPublicSupabaseConfig()) {
      setErrorMessage(null);
      setLoadingAction('email');
      try {
        const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          nextPath
        )}`;
        const { error } = await supabase.auth.signInWithOtp({
          email: trimmed,
          options: {
            emailRedirectTo,
            data: name.trim() ? { full_name: name.trim() } : undefined,
          },
        });
        if (error) {
          setErrorMessage(error.message);
        } else {
          setOtpSentTo(trimmed);
          setOtpCode('');
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to send your sign-in link right now. Please try again.'
        );
      } finally {
        setLoadingAction(null);
      }
      return;
    }

    const client = getPlatformClient();
    await completeSignIn('email', () =>
      client.signInWithEmail(trimmed, name.trim() || undefined)
    );
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSentTo) return;
    const token = otpCode.trim();
    if (token.length < 6) {
      setErrorMessage('Please enter the 6-digit code from your email.');
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setErrorMessage(null);
    setLoadingAction('otp');
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: otpSentTo,
        token,
        type: 'email',
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      // Sync guest preferences & navigate
      const client = getPlatformClient();
      await client.getSession();
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Invalid or expired code. Please try again.'
      );
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDemoPill = async (demo: (typeof DEMO_PROFILES)[number]) => {
    const client = getPlatformClient();
    setEmail(demo.email);
    setName(demo.name);
    await completeSignIn(`demo-${demo.id}`, () =>
      client.signInWithEmail(demo.email, demo.name)
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8 md:py-14">
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left: Calm Context & Guest Preference Carryover Highlight */}
        <div className="lg:col-span-5">
          <DataCard variant="dark-anchor" padding="lg">
            <Badge tone="dark" icon={<Lock className="h-3.5 w-3.5 stroke-[1.5]" />}>
              Keep the Seed · Sow the Extra
            </Badge>
            <h1 className="mt-4 font-heading text-3xl font-extrabold leading-tight text-cream">
              Beat markets without risking your base.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-cream/85">
              ZeroInvest protects your original money first, then grows your extra surplus. Sign in to access curated instruments like Principal-Protected MLDs with built-in downside floors that standard Mutual Funds don&apos;t offer.
            </p>

            {guestPrefCount > 0 ? (
              <div
                data-testid="guest-pref-carryover-badge"
                className="mt-6 rounded-2xl border border-violet/40 bg-royal-slate/75 p-4"
              >
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-violet stroke-[1.5]" />
                  <div>
                    <p className="text-sm font-semibold text-cream">
                      {guestPrefCount} Marketplace{' '}
                      {guestPrefCount === 1 ? 'Preference' : 'Preferences'} ready to merge into your account!
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-cream/75">
                      Zero work lost — your shortlisted instruments and partners carry straight into your 3-tier plan the moment you sign in.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-hairline-dark bg-royal-slate/45 p-4 text-xs leading-relaxed text-cream/75">
                Want to browse first?{' '}
                <Link href="/marketplace" className="font-medium text-violet underline">
                  Explore all 195 investments in the open Marketplace
                </Link>{' '}
                without signing in.
              </div>
            )}

            <ul className="mt-6 space-y-3 border-t border-hairline-dark pt-5 text-xs text-cream/80">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-positive-dark stroke-[1.5]" />
                <span>Principal-Protected MLDs from ₹1 Lakh to guard your base while capturing market upside</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 shrink-0 text-positive-dark stroke-[1.5]" />
                <span>195 vetted options from ₹1,000 Mutual Funds to institutional PMS &amp; AIFs</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-positive-dark stroke-[1.5]" />
                <span>Your goals, plan, and reports stay private by default</span>
              </li>
            </ul>
          </DataCard>
        </div>

        {/* Right: Low-Friction Sign Up / Log In Card */}
        <div className="lg:col-span-7">
          <DataCard variant="elevated" padding="lg">
            {existingSession ? (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-positive/25 bg-positive/10 px-4 py-3 text-xs text-positive">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 stroke-[1.5]" />
                  <span>
                    Currently signed in as <strong>{existingSession.email}</strong>
                  </span>
                </div>
                <Link
                  href={nextPath}
                  className="inline-flex items-center gap-1 font-semibold underline"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
                </Link>
              </div>
            ) : null}

            {mergeSuccessNote ? (
              <div
                role="status"
                className="mb-5 flex items-center gap-2 rounded-2xl border border-positive/30 bg-positive/10 px-4 py-3 text-sm font-medium text-positive"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
                <span>{mergeSuccessNote}</span>
              </div>
            ) : null}

            <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
              YOUR PRIVATE WORKSPACE
            </p>
            <h2 className="mt-2 font-heading text-2xl font-extrabold text-royal">
              Build your 3-tier ZeroInvest plan
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Takes you straight to your planner. Private by default.
            </p>

            {errorMessage ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.5]" />
                <div className="flex-1">
                  <p className="font-medium">{errorMessage}</p>
                </div>
              </div>
            ) : null}

            {/* Google OAuth Primary Button */}
            <div className="mt-6">
              <PillButton
                variant="outline"
                size="lg"
                onClick={handleGoogleSignIn}
                disabled={loadingAction !== null}
                className="w-full justify-center"
                leftIcon={
                  loadingAction === 'google' ? (
                    <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                  ) : (
                    <GoogleLogoIcon />
                  )
                }
              >
                {loadingAction === 'google'
                  ? 'Redirecting to Google...'
                  : 'Continue with Google'}
              </PillButton>
            </div>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-hairline" />
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Or sign in with Email / Magic Link OTP
              </span>
              <div className="h-px flex-1 bg-hairline" />
            </div>

            {otpSentTo ? (
              <form
                onSubmit={handleVerifyOtp}
                noValidate
                className="space-y-4 rounded-2xl border border-positive/25 bg-positive/5 p-5"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-positive stroke-[1.5]" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Check your inbox for your sign-in link
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-body">
                      We sent a magic link and 6-digit code to{' '}
                      <strong className="text-royal">{otpSentTo}</strong>. Click the link in your
                      email, or enter the code below.
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-otp"
                    className="block text-xs font-semibold uppercase tracking-wider text-ink-body"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="auth-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="123456"
                    className="mt-1.5 w-full rounded-2xl border border-hairline-md bg-white px-4 py-3 font-mono text-sm tracking-widest text-ink placeholder:text-ink-subtle focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <PillButton
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={loadingAction !== null}
                    leftIcon={
                      loadingAction === 'otp' ? (
                        <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                      ) : undefined
                    }
                  >
                    {loadingAction === 'otp' ? 'Verifying...' : 'Verify Code'}
                  </PillButton>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSentTo(null);
                      setOtpCode('');
                      setErrorMessage(null);
                    }}
                    className="text-xs font-medium text-plum hover:underline"
                  >
                    Use a different email
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-ink-body"
                  >
                    Email Address *
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted stroke-[1.5]" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl border border-hairline-md bg-soft py-3 pl-11 pr-4 text-sm text-ink placeholder:text-ink-subtle focus:border-plum focus:bg-white focus:outline-none focus:ring-2 focus:ring-plum/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-ink-body"
                  >
                    Your Name <span className="font-normal text-ink-muted">(Optional)</span>
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="mt-1.5 w-full rounded-2xl border border-hairline-md bg-soft px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:border-plum focus:bg-white focus:outline-none focus:ring-2 focus:ring-plum/20"
                  />
                </div>

                <PillButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={loadingAction !== null}
                  className="w-full"
                  leftIcon={
                    loadingAction === 'email' ? (
                      <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                    ) : undefined
                  }
                  rightIcon={<ArrowRight className="h-4 w-4 stroke-[1.5]" />}
                >
                  {loadingAction === 'email'
                    ? 'Sending Magic Link...'
                    : guestPrefCount > 0
                    ? `Send Sign-In Link & Merge ${guestPrefCount} ${
                        guestPrefCount === 1 ? 'Preference' : 'Preferences'
                      }`
                    : 'Send Magic Link / OTP'}
                </PillButton>
              </form>
            )}

            {/* Quick One-Click Demo Pills — Dev / Preview Only (Hidden in Production) */}
            {SHOW_DEMO_PROFILES ? (
              <div className="mt-8 rounded-2xl border border-hairline bg-soft p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Instant One-Click Demo Profiles (Dev Only)
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Jump straight in with a pre-configured role while developing locally (hidden in production):
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {DEMO_PROFILES.map((demo) => {
                    const isBusy = loadingAction === `demo-${demo.id}`;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        disabled={loadingAction !== null}
                        onClick={() => void handleDemoPill(demo)}
                        className="flex flex-col items-start rounded-2xl border border-hairline-md bg-white px-3.5 py-2.5 text-left transition hover:border-plum hover:bg-mist disabled:opacity-50"
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-royal">
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-plum stroke-[1.5]" />
                          ) : null}
                          <span>{demo.label}</span>
                        </span>
                        <span className="mt-0.5 text-[11px] text-ink-muted">{demo.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </DataCard>
        </div>
      </div>
    </div>
  );
}

export default function AuthGatePage() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Header />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl px-4 py-20 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-plum stroke-[1.5]" />
              <p className="mt-3 text-sm text-ink-muted">
                Loading calm authentication gate...
              </p>
            </div>
          }
        >
          <AuthGateContent />
        </Suspense>
      </main>
      <DisclaimerFooter />
    </div>
  );
}
