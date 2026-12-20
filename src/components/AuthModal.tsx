import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, LogIn, Mail, UserPlus, X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { ADMIN_EMAIL } from '../lib/firebase';
import firebaseConfig from '../../firebase-applet-config.json';

function mapAuthError(err: unknown): { message: string; hint?: string } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const raw = err instanceof Error ? err.message : String(err);

  switch (code) {
    case 'auth/popup-blocked':
      return {
        message: 'Google sign-in popup was blocked by your browser.',
        hint: 'Allow popups for this site or use Email & Password below.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return { message: 'Sign-in window was closed before completing.' };
    case 'auth/unauthorized-domain':
      return {
        message: 'This app domain is not authorized for Firebase sign-in yet.',
        hint: `Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains (project: ${firebaseConfig.projectId}).`,
      };
    case 'auth/operation-not-allowed':
      return {
        message: 'This sign-in method is not enabled in Firebase yet.',
        hint: `Enable Email/Password (or Google) under Firebase Console → Authentication → Sign-in method in project "${firebaseConfig.projectId}".`,
      };
    case 'auth/email-already-in-use':
      return {
        message: 'An account with that email already exists.',
        hint: 'Switch to the Sign in tab to access your account.',
      };
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return { message: 'Password must be at least 6 characters long.' };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Incorrect email or password.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Please wait a moment and try again.' };
    case 'auth/network-request-failed':
      return { message: 'Network error while contacting authentication servers.' };
    default:
      return {
        message: code ? `Authentication failed (${code}).` : raw || 'Authentication failed.',
        hint: `If Google popups fail in this embedded view, try Email & Password or open the app in a new tab. Admin project: ${firebaseConfig.projectId} (${ADMIN_EMAIL}).`,
      };
  }
}

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
  } = useMusic();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authModalOpen) {
      setError(null);
      setSuccessMsg(null);
      setBusy(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const isSignUp = authModalMode === 'signup';

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await signInWithGoogle();
      closeAuthModal();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (isSignUp && password.length < 6) {
      setError({ message: 'Password must be at least 6 characters long.' });
      return;
    }

    setBusy(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(name.trim(), email.trim(), password);
        setSuccessMsg('Account created. A verification link has been sent to your email.');
        setTimeout(() => closeAuthModal(), 1400);
      } else {
        await signInWithEmail(email.trim(), password);
        closeAuthModal();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label={isSignUp ? 'Create account' : 'Sign in'}
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-md bg-[#111115] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {isSignUp ? 'Create your account' : 'Sign in to diddyboy music'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-1">
              {isSignUp
                ? 'Sign up to upload tracks, artwork, and sync playlists.'
                : 'Access your uploads, favourites, and saved playlists.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-[#71717A] hover:text-white hover:bg-white/[0.06]"
            aria-label="Close sign-in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pb-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#09090B] border border-white/[0.07] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setAuthModalMode('signin');
                setError(null);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                !isSignUp ? 'bg-[#F4F3EF] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthModalMode('signup');
                setError(null);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                isSignUp ? 'bg-[#F4F3EF] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
            >
              Sign up
            </button>
          </div>

          {/* Feedback */}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-medium">{error.message}</p>
                {error.hint && <p className="text-[11px] text-red-200/80 leading-relaxed break-words">{error.hint}</p>}
              </div>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              <p>{successMsg}</p>
            </div>
          )}

          {/* Google Button */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm font-medium text-[#F4F3EF] transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            <span>Continue with Google</span>
          </button>

          <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
            <div className="h-px flex-1 bg-white/[0.07]" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-white/[0.07]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {isSignUp && (
              <label className="block space-y-1 text-xs">
                <span className="text-[#A1A1AA]">Display name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name or artist name"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>
            )}

            <label className="block space-y-1 text-xs">
              <span className="text-[#A1A1AA]">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-[#A1A1AA]">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-transform hover:scale-[1.01] disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
            >
              {isSignUp ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{busy ? 'Creating account...' : 'Sign up'}</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>{busy ? 'Signing in...' : 'Sign in'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
