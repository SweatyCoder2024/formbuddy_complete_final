'use client';
import { usePathname } from 'next/navigation';
import { Toaster } from 'react-hot-toast';
import { Sidebar } from './Sidebar';

export function ClientLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isLoginPage = pathname === '/login';

    if (isLoginPage) {
        return (
            <>
                <Toaster position="top-right" toastOptions={{ style: { background: '#141c30', color: '#e8edf8', border: '1px solid #1e2d50' } }} />
                {children}
            </>
        );
    }

    return (
        <>
            <Toaster position="top-right" toastOptions={{ style: { background: '#141c30', color: '#e8edf8', border: '1px solid #1e2d50' } }} />
            <div className="app-layout">
                <Sidebar />
                <main className="main-content">{children}</main>
            </div>
        </>
    );
}
