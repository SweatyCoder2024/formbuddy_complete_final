'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: '⊞' },
    { href: '/forms', label: 'My Forms', icon: '📋' },
    { href: '/my-docs', label: 'My Docs', icon: '🗂️' },
    { href: '/tools', label: 'Doc Tools', icon: '🔧' },
    { href: '/chat', label: 'AI Chat', icon: '💬' },
    { href: '/analytics', label: 'Analytics', icon: '📊' },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="sidebar">
            <div className="sidebar-logo">
                <div className="sidebar-logo-icon">📝</div>
                <span className="sidebar-logo-text">FormBuddy</span>
            </div>
            <nav className="sidebar-nav">
                {navItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`nav-item ${pathname === item.href || pathname.startsWith(item.href + '/') ? 'active' : ''}`}
                    >
                        <span style={{ fontSize: 16 }}>{item.icon}</span>
                        {item.label}
                    </Link>
                ))}
            </nav>
            <div style={{ padding: '16px', borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>FormBuddy v3.0</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Local AI • Open Source</div>
            </div>
        </aside>
    );
}
