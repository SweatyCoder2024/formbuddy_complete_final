import type { Metadata } from 'next';
import './globals.css';
import { ClientLayout } from '@/components/ui/ClientLayout';

export const metadata: Metadata = {
    title: 'FormBuddy – AI Form Management',
    description: 'AI-powered OCR, form filling, document tools and chatbot',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
                    rel="stylesheet"
                />
            </head>
            <body>
                <ClientLayout>{children}</ClientLayout>
            </body>
        </html>
    );
}
