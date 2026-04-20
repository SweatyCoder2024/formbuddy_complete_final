'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '@/lib/api';

export default function LoginPage() {
    const router = useRouter();
    const [tab, setTab] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = tab === 'login'
                ? await authApi.login(email, password)
                : await authApi.register(email, password, name);
            localStorage.setItem('fb_token', res.access_token);
            localStorage.setItem('fb_user', JSON.stringify(res.user));
            router.push('/dashboard');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Authentication failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg-primary)',
        }}>
            <div className="card" style={{ width: '100%', maxWidth: 420, padding: 36 }}>
                {/* Logo */}
                <div style={{ textAlign: 'center', marginBottom: 32 }}>
                    <div style={{
                        width: 56, height: 56, borderRadius: 16,
                        background: 'var(--gradient-primary)', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        fontSize: 28, margin: '0 auto 12px',
                    }}>📝</div>
                    <h1 className="gradient-text" style={{ fontSize: 26, fontWeight: 800 }}>FormBuddy</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
                        AI-powered form management platform
                    </p>
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 0, background: 'var(--bg-secondary)', borderRadius: 10, padding: 4, marginBottom: 24 }}>
                    {(['login', 'register'] as const).map((t) => (
                        <button key={t} onClick={() => { setTab(t); setError(''); }}
                            style={{
                                flex: 1, padding: '8px 0', border: 'none', borderRadius: 8, cursor: 'pointer',
                                fontWeight: 600, fontSize: 14, transition: 'all 0.2s',
                                background: tab === t ? 'var(--accent-blue)' : 'transparent',
                                color: tab === t ? '#fff' : 'var(--text-secondary)',
                            }}>
                            {t === 'login' ? 'Sign In' : 'Register'}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleSubmit}>
                    {tab === 'register' && (
                        <div className="form-group">
                            <label className="form-label">Full Name</label>
                            <input className="form-input" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" />
                        </div>
                    )}
                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
                    </div>
                    {error && (
                        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', color: 'var(--accent-red)', fontSize: 13, marginBottom: 16 }}>
                            ⚠️ {error}
                        </div>
                    )}
                    <button type="submit" className="btn btn-primary w-full" disabled={loading} style={{ width: '100%', padding: '12px' }}>
                        {loading ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}
                    </button>
                </form>

                <div style={{ marginTop: 20, textAlign: 'center' }}>
                    <button onClick={() => router.push('/dashboard')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13 }}>
                        Continue as Guest →
                    </button>
                </div>
            </div>
        </div>
    );
}
