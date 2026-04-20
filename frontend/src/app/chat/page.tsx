'use client';
import { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';
import { chatApi } from '@/lib/api';
import { v4 as uuidv4 } from 'uuid';

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

interface UploadedDoc {
    doc_id: string;
    filename: string;
    preview_text: string;
    word_count: number;
}

const SUGGESTIONS = [
    'What information is in these documents?',
    'What documents are needed for a passport?',
    'How does autofill work?',
    'How do I compress an image?',
    'How to fill a domicile certificate?',
];

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([
        {
            role: 'assistant',
            content:
                "👋 Hi! I'm FormBuddy Assistant.\n\nAsk me anything about forms, documents, or how to use FormBuddy's tools!\n\n💡 Tip: Click the 📎 button to upload documents — I'll answer questions based on their content!",
        },
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [sessionId] = useState(() => uuidv4());
    const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
    const bottomRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        // Reset the input so the same files can be selected again
        e.target.value = '';

        setUploading(true);
        setMessages(prev => [
            ...prev,
            { role: 'assistant', content: `📄 Reading ${files.length} document(s)… please wait.` },
        ]);

        try {
            const res = await chatApi.uploadDocs(files, sessionId);
            const newDocs = res.uploaded.filter(d => !('error' in d)) as UploadedDoc[];
            setUploadedDocs(prev => [...prev, ...newDocs]);

            const names = newDocs.map(d => `• ${d.filename} (${d.word_count} words)`).join('\n');
            const errored = res.uploaded.filter(d => 'error' in d);
            const errMsg = errored.length
                ? `\n⚠️ Could not process: ${errored.map((d: { filename: string }) => d.filename).join(', ')}`
                : '';

            setMessages(prev => {
                // Replace the "reading" message with the success message
                const updated = [...prev];
                updated[updated.length - 1] = {
                    role: 'assistant',
                    content:
                        `✅ Uploaded ${newDocs.length} document(s):\n${names}${errMsg}\n\nNow ask me anything about them!`,
                };
                return updated;
            });
        } catch {
            setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                    role: 'assistant',
                    content: '⚠️ Failed to upload documents. Make sure the backend is running.',
                };
                return updated;
            });
            toast.error('Document upload failed');
        } finally {
            setUploading(false);
        }
    };

    const removeDoc = (docId: string) => {
        setUploadedDocs(prev => prev.filter(d => d.doc_id !== docId));
    };

    const send = async (msg?: string) => {
        const text = (msg || input).trim();
        if (!text || loading) return;
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: text }]);
        setLoading(true);
        try {
            const docIds = uploadedDocs.map(d => d.doc_id);
            const res = await chatApi.send(text, sessionId, docIds.length ? docIds : undefined);
            setMessages(prev => [...prev, { role: 'assistant', content: res.message }]);
        } catch {
            const errMsg = "I'm having trouble connecting. Make sure the backend is running at http://localhost:8001";
            setMessages(prev => [...prev, { role: 'assistant', content: errMsg }]);
            toast.error('Backend not reachable');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">AI Chat <span className="gradient-text">Assistant</span></h1>
                <p className="page-subtitle">Ask about forms, documents, or upload files for document-specific answers</p>
            </div>

            <div style={{
                display: 'flex', flexDirection: 'column',
                height: 'calc(100vh - 200px)',
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
            }}>
                {/* Messages */}
                <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {messages.map((msg, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                            <div className={`chat-bubble ${msg.role}`}>
                                {msg.role === 'assistant' && (
                                    <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, opacity: 0.6 }}>🤖 FormBuddy AI</div>
                                )}
                                {msg.content}
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                            <div className="chat-bubble assistant">
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '4px 0' }}>
                                    {[0, 1, 2].map(i => (
                                        <div key={i} style={{
                                            width: 8, height: 8, borderRadius: '50%',
                                            background: 'var(--accent-blue)',
                                            animation: `spin 1s ease ${i * 0.2}s infinite`,
                                        }} />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* Suggestion chips */}
                {messages.length <= 2 && (
                    <div style={{ padding: '8px 24px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {SUGGESTIONS.map(s => (
                            <button key={s} className="btn btn-secondary btn-sm" style={{ fontSize: 12 }} onClick={() => send(s)}>
                                {s}
                            </button>
                        ))}
                    </div>
                )}

                {/* Uploaded doc chips */}
                {uploadedDocs.length > 0 && (
                    <div style={{ padding: '8px 24px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {uploadedDocs.map(doc => (
                            <div key={doc.doc_id} style={{
                                display: 'flex', alignItems: 'center', gap: 6,
                                background: 'var(--accent-blue)22',
                                border: '1px solid var(--accent-blue)55',
                                borderRadius: 20, padding: '4px 10px',
                                fontSize: 12, color: 'var(--accent-blue)',
                            }}>
                                <span>📄 {doc.filename}</span>
                                <button
                                    onClick={() => removeDoc(doc.doc_id)}
                                    title="Remove from context"
                                    style={{
                                        background: 'none', border: 'none', cursor: 'pointer',
                                        color: 'var(--accent-blue)', fontSize: 14, lineHeight: 1, padding: 0,
                                    }}
                                >×</button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Input row */}
                <div style={{ display: 'flex', gap: 12, padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                    {/* Hidden multi-file input */}
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/*,.pdf"
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                    />
                    {/* Attach button */}
                    <button
                        className="btn btn-secondary"
                        title="Upload documents (images / PDFs)"
                        disabled={uploading || loading}
                        onClick={() => fileInputRef.current?.click()}
                        style={{ padding: '0 14px', fontSize: 18, minWidth: 44 }}
                    >
                        {uploading ? '⏳' : '📎'}
                    </button>
                    <input
                        className="form-input"
                        style={{ flex: 1, margin: 0 }}
                        placeholder={uploadedDocs.length ? `Ask about your ${uploadedDocs.length} document(s)…` : "Ask about forms, documents, or FormBuddy…"}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                        disabled={loading}
                    />
                    <button className="btn btn-primary" onClick={() => send()} disabled={!input.trim() || loading}>
                        Send →
                    </button>
                </div>
            </div>
        </div>
    );
}
