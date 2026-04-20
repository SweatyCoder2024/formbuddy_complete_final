'use client';
import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { formsApi } from '@/lib/api';

export default function DashboardPage() {
    const router = useRouter();
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);

    const uploadFile = useCallback(async (file: File) => {
        setUploading(true);
        const toastId = toast.loading('Processing your form with AI...');
        try {
            const result = await formsApi.upload(file);
            toast.success(`✅ ${result.schema?.fields?.length || 0} fields detected!`, { id: toastId });
            setTimeout(() => router.push(`/forms/${result.id}`), 1200);
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Upload failed', { id: toastId });
            setUploading(false);
        }
    }, [router]);

    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) await uploadFile(file);
    }, [uploadFile]);

    const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) await uploadFile(file);
    };

    const quickActions = [
        { icon: '🔍', label: 'OCR Extract', desc: 'Extract text from images', href: '/tools' },
        { icon: '📐', label: 'Resize Image', desc: 'Resize to any dimensions', href: '/tools' },
        { icon: '🗜️', label: 'Compress', desc: 'Reduce image file size', href: '/tools' },
        { icon: '📄', label: 'PDF → Image', desc: 'Convert PDF pages', href: '/tools' },
        { icon: '💬', label: 'AI Chatbot', desc: 'Ask form questions', href: '/chat' },
        { icon: '📊', label: 'Analytics', desc: 'Usage statistics', href: '/analytics' },
    ];

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">
                    Welcome to <span className="gradient-text">FormBuddy</span>
                </h1>
                <p className="page-subtitle">Upload a scanned form or document — AI handles the rest.</p>
            </div>

            {/* Upload Zone */}
            <div
                className={`upload-zone mb-24 ${dragging ? 'dragging' : ''}`}
                style={{ marginBottom: 28, opacity: uploading ? 0.7 : 1 }}
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && document.getElementById('dash-file-input')?.click()}
            >
                <input id="dash-file-input" type="file" accept="image/*,.pdf" hidden onChange={handleFileInput} disabled={uploading} />
                {uploading ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                        <div className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
                        <p style={{ fontWeight: 600 }}>Processing with AI...</p>
                    </div>
                ) : (
                    <>
                        <div className="upload-zone-icon">📂</div>
                        <p className="upload-zone-title">Drop a form here to get started</p>
                        <p className="upload-zone-sub">Supports JPG, PNG, PDF · AI detects all fields automatically</p>
                    </>
                )}
            </div>

            {/* Quick Actions */}
            <div className="flex-between mb-16">
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>Quick Actions</h2>
                <button onClick={() => router.push('/forms')} className="btn btn-secondary btn-sm">View All Forms →</button>
            </div>
            <div className="grid-3" style={{ marginBottom: 28 }}>
                {quickActions.map((a) => (
                    <div key={a.label} className="card" style={{ cursor: 'pointer' }} onClick={() => router.push(a.href)}>
                        <div style={{ fontSize: 28, marginBottom: 8 }}>{a.icon}</div>
                        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{a.label}</div>
                        <div className="text-muted text-sm">{a.desc}</div>
                    </div>
                ))}
            </div>

            {/* How it works */}
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>How It Works</h2>
            <div className="grid-3">
                {[
                    { num: '1', icon: '📤', title: 'Upload', text: 'Upload any scanned form, photo, or PDF document.' },
                    { num: '2', icon: '🤖', title: 'AI Detects', text: 'OCR + computer vision detects all form fields automatically.' },
                    { num: '3', icon: '✍️', title: 'Autofill & Submit', text: 'Fields are auto-filled from your documents. Edit and submit.' },
                ].map((step) => (
                    <div key={step.num} className="card card-glow" style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 36, marginBottom: 8 }}>{step.icon}</div>
                        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                            <span style={{ color: 'var(--accent-blue)', marginRight: 6 }}>Step {step.num}.</span>
                            {step.title}
                        </div>
                        <p className="text-muted text-sm">{step.text}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}
