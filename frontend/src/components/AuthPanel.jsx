import { useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { loginUser, registerUser } from '../api/client';

export default function AuthPanel({
  mode = 'register',
  onChangeMode,
  onAuthSuccess,
  emailInputRef,
  sessionNotice = '',
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isRegister = mode === 'register';

  const switchMode = (nextMode) => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    onChangeMode?.(nextMode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (isRegister) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const authData = isRegister
        ? await registerUser({
            fullName: fullName.trim(),
            email: cleanEmail,
            password,
          })
        : await loginUser({
            email: cleanEmail,
            password,
          });
      onAuthSuccess?.(authData);
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="auth-card"
      className="glass-panel-elevated rounded-2xl p-6 sm:p-7 animate-fade-in-up"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#AC8E4C]">
            {isRegister ? 'Private Account' : 'Welcome Back'}
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold text-[#192231] sm:text-2xl">
            {isRegister ? 'Create your scoping desk' : 'Sign in to your dashboard'}
          </h2>
          <p className="mt-1 text-xs text-[#575B63]">
            {isRegister
              ? 'Register with email & password to keep all project briefs private to you.'
              : 'Access your private scoping sessions, quotes, and client questions.'}
          </p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
          <Lock className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        className="mt-4 grid grid-cols-2 rounded-xl border border-[#E6E1D6] bg-[#FAF9F6] p-1"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isRegister}
          onClick={() => switchMode('login')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
            !isRegister
              ? 'bg-[#1E2430] text-white shadow-sm'
              : 'text-[#575B63] hover:text-[#192231]'
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isRegister}
          onClick={() => switchMode('register')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
            isRegister
              ? 'bg-[#1E2430] text-white shadow-sm'
              : 'text-[#575B63] hover:text-[#192231]'
          }`}
        >
          Create Account
        </button>
      </div>

      {sessionNotice && !error && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>{sessionNotice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
        {isRegister && (
          <div>
            <label
              htmlFor="auth-full-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A505C] mb-1"
            >
              Full Name <span className="font-normal lowercase text-[#787C85]">(optional)</span>
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787C85]"
                aria-hidden="true"
              />
              <input
                id="auth-full-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isSubmitting}
                placeholder="Alex Rivera"
                className="glass-input w-full rounded-xl pl-9 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A505C] mb-1"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787C85]"
              aria-hidden="true"
            />
            <input
              ref={emailInputRef}
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              disabled={isSubmitting}
              placeholder="you@studio.com"
              className="glass-input w-full rounded-xl pl-9 pr-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A505C] mb-1"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787C85]"
              aria-hidden="true"
            />
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              disabled={isSubmitting}
              placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
              className="glass-input w-full rounded-xl pl-9 pr-10 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#787C85] hover:text-[#192231]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {isRegister && (
          <div>
            <label
              htmlFor="auth-confirm-password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A505C] mb-1"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787C85]"
                aria-hidden="true"
              />
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                disabled={isSubmitting}
                placeholder="Re-enter password"
                className="glass-input w-full rounded-xl pl-9 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-gold w-full mt-1"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isRegister ? 'Creating Account...' : 'Signing In...'}</span>
            </>
          ) : (
            <span>{isRegister ? 'Create Free Account' : 'Sign In to Dashboard'}</span>
          )}
        </button>
      </form>

      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#EAE5DA] pt-3 text-[11px] text-[#6B7079]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
          <span>Your briefs &amp; sessions stay strictly private to your account.</span>
        </span>
      </div>
    </div>
  );
}
