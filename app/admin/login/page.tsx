'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, User, Eye, EyeOff, Mail, Building2, ArrowRight, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/lib/contexts/AuthContext';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import { GentleBookMark } from '@/components/admin/GentleBookLogo';
import { resolvePostLoginRedirect } from '@/lib/auth/redirect';
import { useTranslation } from '@/lib/i18n/LanguageContext';

type LoginMode = 'employee' | 'admin';

export default function AdminLoginPage() {
  const { t } = useTranslation();
  const s = t.admin.loginPage;
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next');
  const { login, tenantAdminLogin, tenantAdminLoginTwoFactor } = useAuth();
  const tf = t.twoFactor;
  // Set after a correct password when the admin has two-factor on: the code step follows.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const [mode, setMode] = useState<LoginMode>(() => (searchParams.get('mode') === 'employee' ? 'employee' : 'admin'));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Next.js reuses this component instance across client-side navigations to the same route
  // (e.g. the homepage's two login cards both point here, only the mode query differs) — without
  // this, only a full page reload would pick up a new ?mode= value.
  useEffect(() => {
    setMode(searchParams.get('mode') === 'employee' ? 'employee' : 'admin');
  }, [searchParams]);

  const [username, setUsername] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'admin') {
        if (!tenantSlug.trim()) {
          setError(s.errTenantSlugRequired);
          setLoading(false);
          return;
        }
        const result = await tenantAdminLogin({
          tenantSlug: tenantSlug.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.twoFactorRequired && result.challengeToken) {
          setChallenge(result.challengeToken);
          setCode('');
        } else if (result.success) {
          router.push(resolvePostLoginRedirect({
            kind: 'admin',
            mustChangePassword: result.mustChangePassword,
            next,
          }));
        } else {
          setError(result.message || s.errInvalidCredentials);
        }
      } else {
        const result = await login({
          username: username.trim().toLowerCase(),
          password,
        });
        if (result.success) {
          router.push(resolvePostLoginRedirect({ kind: 'employee' }));
        } else {
          setError(result.message || s.errInvalidCredentials);
        }
      }
    } catch (err: any) {
      setError(err.message || s.errInvalidCredentials);
    } finally {
      setLoading(false);
    }
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setError('');
    setLoading(true);
    try {
      const result = await tenantAdminLoginTwoFactor(challenge, code);
      if (result.success) {
        const lowOnCodes = result.usedRecoveryCode || (typeof result.recoveryCodesLeft === 'number' && result.recoveryCodesLeft <= 3);
        router.push(!result.mustChangePassword && lowOnCodes
          ? '/admin/settings?twoFactor=low#section-two-factor'
          : resolvePostLoginRedirect({ kind: 'admin', mustChangePassword: result.mustChangePassword, next }));
      } else {
        if (result.expired) {
          setChallenge(null);
          setPassword('');
        }
        setError(result.message || tf.loginWrongCode);
      }
    } catch (err: any) {
      setError(err.message || tf.loginWrongCode);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 overflow-hidden bg-[#0f0f1a]">

      {/* Animated background blobs */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#6355E4]/8 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-[#17A398]/8 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1.5s' }} />
        <div className="absolute top-2/3 left-1/2 w-56 h-56 bg-[#6355E4]/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '3s' }} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="relative w-full max-w-md"
      >
        {/* Glass card */}
        <div className="bg-white/[0.06] backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-8">

          {/* Logo + title */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <GentleBookMark size={48} />
            </div>
            <h1 className="text-2xl font-bold text-white">GentleBook</h1>
            <p className="text-white/40 text-sm mt-1">{s.subtitle}</p>
          </div>

          {challenge ? (
            <form onSubmit={handleCode} className="space-y-4" data-testid="admin-2fa-form">
              <label htmlFor="admin-2fa-code" className="flex items-center gap-2 text-sm font-medium text-white/80">
                <ShieldCheck size={16} className="text-[#17A398]" /> {tf.loginCodeLabel}
              </label>
              <input
                id="admin-2fa-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoFocus
                autoComplete="one-time-code"
                maxLength={11}
                placeholder="123456"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg tracking-widest text-white placeholder-white/25 outline-none focus:border-[#6355E4]/50"
              />
              <p className="text-xs text-white/40">{tf.loginCodeHint}</p>
              {error && (
                <div role="alert" className="bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3 text-sm text-red-300">{error}</div>
              )}
              <ShimmerButton type="submit" disabled={loading} className="w-full py-3.5 text-sm disabled:opacity-60">
                {loading ? tf.loginChecking : <>{tf.loginConfirmBtn} <ArrowRight size={15} /></>}
              </ShimmerButton>
              <button
                type="button"
                onClick={() => { setChallenge(null); setError(''); setPassword(''); }}
                className="w-full text-center text-sm text-white/35 hover:text-white/60 transition-colors"
              >
                {tf.loginBack}
              </button>
            </form>
          ) : (<>
          {/* Mode tabs */}
          <div className="relative flex rounded-xl overflow-hidden bg-white/5 border border-white/10 mb-6 p-1 gap-1">
            {(['admin', 'employee'] as LoginMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(''); }}
                className="relative flex-1 py-2 text-sm font-medium rounded-lg z-10 transition-colors"
                style={{ color: mode === m ? 'white' : 'rgba(255,255,255,0.45)' }}
              >
                {mode === m && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute inset-0 bg-gradient-to-r from-[#6355E4] to-[#17A398] rounded-lg"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative flex items-center justify-center gap-1.5">
                  {m === 'admin' ? <Building2 size={14} /> : <User size={14} />}
                  {m === 'admin' ? s.adminTabLabel : s.employeeTabLabel}
                </span>
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <AnimatePresence mode="wait">
              {mode === 'admin' ? (
                <motion.div
                  key="admin-fields"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <InputField
                    icon={<Building2 size={16} className="text-white/30" />}
                    type="text"
                    placeholder={s.tenantSlugPlaceholder}
                    value={tenantSlug}
                    onChange={(v) => setTenantSlug(v)}
                    autoFocus
                  />
                  <InputField
                    icon={<Mail size={16} className="text-white/30" />}
                    type="email"
                    placeholder={t.admin.email}
                    value={email}
                    onChange={(v) => setEmail(v)}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="employee-fields"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.18 }}
                >
                  <InputField
                    icon={<User size={16} className="text-white/30" />}
                    type="text"
                    placeholder={s.usernamePlaceholder}
                    value={username}
                    onChange={(v) => setUsername(v)}
                    autoFocus
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Password */}
            <div className="relative flex items-center bg-white/5 border border-white/10 rounded-xl px-4 py-3 gap-3 focus-within:border-[#6355E4]/50 focus-within:bg-white/8 transition-all">
              <Lock size={16} className="text-white/30 flex-shrink-0" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder={s.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="flex-1 bg-transparent text-white placeholder-white/25 text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-white/30 hover:text-white/60 transition-colors flex-shrink-0"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3 text-sm text-red-300"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit */}
            <ShimmerButton
              type="submit"
              disabled={loading}
              className="w-full py-3.5 text-sm disabled:opacity-60"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  {s.signingIn}
                </span>
              ) : (
                <>{s.signInBtn} <ArrowRight size={15} /></>
              )}
            </ShimmerButton>

            {mode === 'admin' && (
              <div className="text-center pt-1">
                <Link
                  href="/admin/forgot-password"
                  className="text-sm text-white/35 hover:text-white/60 transition-colors"
                >
                  {s.forgotPasswordLink}
                </Link>
              </div>
            )}
          </form>
          </>)}
        </div>
      </motion.div>
    </div>
  );
}

function InputField({
  icon,
  type,
  placeholder,
  value,
  onChange,
  autoFocus,
}: {
  icon: React.ReactNode;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex items-center bg-white/5 border border-white/10 rounded-xl px-4 py-3 gap-3 focus-within:border-[#6355E4]/50 focus-within:bg-white/8 transition-all">
      <span className="flex-shrink-0">{icon}</span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
        required
        className="flex-1 bg-transparent text-white placeholder-white/25 text-sm outline-none"
      />
    </div>
  );
}
