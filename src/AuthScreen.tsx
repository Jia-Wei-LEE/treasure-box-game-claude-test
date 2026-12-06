import { useState, type FormEvent, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { Button } from './components/ui/button';
import { signIn, signUp, type User } from './api';

interface Props {
  onAuthenticated: (user: User) => void;
  onGuest: () => void;
}

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '0.6rem 0.75rem',
  borderRadius: '0.5rem',
  border: '2px solid #fbbf24',
  background: '#fffbeb',
  color: '#78350f',
  fontSize: '1rem',
  outline: 'none',
};

const tabStyle = (active: boolean): CSSProperties => ({
  flex: 1,
  padding: '0.5rem',
  borderRadius: '0.5rem',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
  background: active ? '#d97706' : 'transparent',
  color: active ? '#fff' : '#92400e',
});

export default function AuthScreen({ onAuthenticated, onGuest }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user =
        mode === 'signin' ? await signIn(username, password) : await signUp(username, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl mb-4 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
      <p className="text-amber-800 mb-8">Sign in to keep track of your scores, or play as a guest.</p>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-amber-200/80 rounded-xl shadow-lg border-2 border-amber-400"
        style={{ width: '100%', maxWidth: '22rem', padding: '1.5rem' }}
      >
        <div
          style={{
            display: 'flex',
            gap: '0.25rem',
            marginBottom: '1.25rem',
            padding: '0.25rem',
            borderRadius: '0.625rem',
            background: '#fde68a',
          }}
        >
          <button type="button" style={tabStyle(mode === 'signin')} onClick={() => switchMode('signin')}>
            Sign In
          </button>
          <button type="button" style={tabStyle(mode === 'signup')} onClick={() => switchMode('signup')}>
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <label className="text-amber-900 text-sm" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            Username
            <input
              style={inputStyle}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="text-amber-900 text-sm" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            Password
            <input
              style={inputStyle}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              required
            />
          </label>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy}
            className="text-lg bg-amber-600 hover:bg-amber-700 text-white"
            style={{ marginTop: '0.5rem' }}
          >
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        <div style={{ textAlign: 'center', margin: '1rem 0 0.75rem', color: '#92400e', fontSize: '0.875rem' }}>
          — or —
        </div>

        <Button
          type="button"
          onClick={onGuest}
          className="w-full text-amber-900"
          style={{ background: 'transparent', border: '2px solid #d97706' }}
        >
          🎲 Play as Guest
        </Button>
        <p className="text-xs text-amber-700" style={{ textAlign: 'center', marginTop: '0.5rem' }}>
          Guest scores are not saved.
        </p>
      </motion.div>
    </div>
  );
}
