'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in'); const [msg, setMsg] = useState('');
  async function go(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const sb = supabaseBrowser();
    const { error } = mode === 'in' ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    if (error) return setMsg(error.message);
    if (mode === 'up') return setMsg('Account created. Check your email to confirm it, then ask your administrator to give you access.');
    router.replace('/service-users'); router.refresh();
  }
  return (
    <main className="wrap" style={{ maxWidth: 460, paddingTop: '4rem' }}>
      <h1>{mode === 'in' ? 'Sign in to WorkForceQuarters' : 'Create your account'}</h1>
      <p className="muted">Support planning for CareBright home care.</p>
      <form onSubmit={go}>
        <div className="field"><label htmlFor="e">Email</label><input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
        <div className="field"><label htmlFor="p">Password</label><input id="p" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>
        {msg && <p className="error" role="alert">{msg}</p>}
        <button type="submit">{mode === 'in' ? 'Sign in' : 'Create account'}</button>{' '}
        <button type="button" className="quiet" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'I need an account' : 'I already have an account'}</button>
      </form>
    </main>
  );
}
