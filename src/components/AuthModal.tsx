import React, { useEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, setUser } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
    setError('');
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login(identifier, password);
        setUser(res.user);
      } else {
        const res = await api.register({ name, username, email, password, bio });
        setUser(res.user);
      }
      closeAuthModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.demoLogin();
      setUser(res.user);
      closeAuthModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#121216] rounded-3xl max-w-md w-full p-7 shadow-2xl border border-[#D7E2EA]/25 relative text-[#D7E2EA]">
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute top-4 right-4 p-1.5 rounded-full text-[#D7E2EA]/60 hover:text-white cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold uppercase tracking-tight text-white">
            {mode === 'login' ? 'Sign In to Publish' : 'Create Creator Account'}
          </h2>
          <p className="text-sm text-[#D7E2EA]/65 mt-1">
            {mode === 'login'
              ? 'Write Gaming, Video Editing & General blogs publicly.'
              : 'Publish blogs, send kudos, and join Pulse Notes.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={submitting}
          className="w-full mb-5 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs uppercase tracking-wider font-medium transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          Quick Try: Sign in as Pendublogs Demo Creator
        </button>

        <div className="relative flex py-1 items-center mb-4">
          <div className="grow border-t border-white/10" />
          <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#D7E2EA]/40">or with email</span>
          <div className="grow border-t border-white/10" />
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#D7E2EA]/70 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kairo Studio"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D7E2EA]/70 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="kairostudio"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#D7E2EA]/70 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#D7E2EA]/70 mb-1">Short Bio (optional)</label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="3D creator, gamer & video editor."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs text-[#D7E2EA]/70 mb-1">Email or Username</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="kairo"
                className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[#D7E2EA]/70 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0C0C0C] border border-white/15 focus:border-[#B600A8] outline-none text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-full text-white text-xs uppercase tracking-widest font-medium transition disabled:opacity-50 cursor-pointer"
            style={{
              background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
              outline: '1.5px solid #FFFFFF',
              outlineOffset: '-2px',
            }}
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="text-center text-sm text-[#D7E2EA]/60 mt-5">
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="text-pink-400 font-medium hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-pink-400 font-medium hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
