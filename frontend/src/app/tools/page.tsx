'use client';
import { useState, useEffect, useCallback } from 'react';
import { toolsApi } from '@/lib/api';
import toast from 'react-hot-toast';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001';

type ActiveTool = 'ocr' | 'resize' | 'compress' | 'pdf';

// ─── Shared OCR result type ──────────────────────────────────────────────────
interface OcrResult {
    full_text: string;
    word_count: number;
    engine: string;
    languages?: string[];
    source_filename?: string;
    saved_at?: string;
}

const OCR_STORAGE_KEY = 'formbuddy_ocr_result';

function loadSavedOcr(): OcrResult | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(OCR_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as OcrResult) : null;
    } catch { return null; }
}

function saveOcr(result: OcrResult) {
    try { localStorage.setItem(OCR_STORAGE_KEY, JSON.stringify(result)); } catch { /* quota */ }
}

function clearOcr() {
    try { localStorage.removeItem(OCR_STORAGE_KEY); } catch { /**/ }
}

// ─── Root page — owns shared OCR state ──────────────────────────────────────
export default function ToolsPage() {
    const [active, setActive] = useState<ActiveTool>('ocr');
    const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);

    // Rehydrate from localStorage on mount
    useEffect(() => { setOcrResult(loadSavedOcr()); }, []);

    const handleOcrResult = useCallback((r: OcrResult) => {
        setOcrResult(r);
        saveOcr(r);
    }, []);

    const handleClearOcr = useCallback(() => {
        setOcrResult(null);
        clearOcr();
        toast.success('OCR result cleared');
    }, []);

    const tabs = [
        { id: 'ocr' as const, icon: '🔍', label: 'OCR Extract' },
        { id: 'resize' as const, icon: '📐', label: 'Resize Image' },
        { id: 'compress' as const, icon: '🗜️', label: 'Compress Image' },
        { id: 'pdf' as const, icon: '📄', label: 'PDF → Image' },
    ];

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Document Tools</h1>
                <p className="page-subtitle">Process images and documents with AI-powered tools</p>
            </div>

            {/* Tool tabs */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 28 }}>
                {tabs.map(t => (
                    <button key={t.id} onClick={() => setActive(t.id)}
                        className={`btn ${active === t.id ? 'btn-primary' : 'btn-secondary'}`}>
                        {t.icon} {t.label}
                        {t.id === 'ocr' && ocrResult && (
                            <span style={{
                                marginLeft: 6, fontSize: 10, background: 'var(--accent-green)',
                                color: '#000', borderRadius: 10, padding: '1px 6px',
                            }}>saved</span>
                        )}
                    </button>
                ))}
            </div>

            {active === 'ocr' && (
                <OcrTool
                    savedResult={ocrResult}
                    onResult={handleOcrResult}
                    onClear={handleClearOcr}
                />
            )}
            {active === 'resize' && <ResizeTool />}
            {active === 'compress' && <CompressTool />}
            {active === 'pdf' && <PdfTool />}
        </div>
    );
}

// ─── OCR Tool ────────────────────────────────────────────────────────────────
interface OcrToolProps {
    savedResult: OcrResult | null;
    onResult: (r: OcrResult) => void;
    onClear: () => void;
}

function OcrTool({ savedResult, onResult, onClear }: OcrToolProps) {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);

    const run = async () => {
        if (!file) return;
        setLoading(true);
        try {
            const r = await toolsApi.ocr(file);
            onResult({
                full_text: r.full_text,
                word_count: r.word_count,
                engine: r.engine,
                languages: (r as { languages?: string[] }).languages,
                source_filename: file.name,
                saved_at: new Date().toLocaleTimeString(),
            });
            toast.success('Text extracted and saved!');
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'OCR failed');
        } finally { setLoading(false); }
    };

    return (
        <div className="grid-2" style={{ alignItems: 'start' }}>
            {/* Upload card */}
            <div className="card">
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>🔍 OCR Text Extraction</h3>
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
                    Extract text from JPG, PNG, or WebP images. Supports English, Hindi & Marathi.
                </p>
                <input
                    type="file" accept="image/*" className="form-input"
                    onChange={e => { setFile(e.target.files?.[0] || null); }}
                    style={{ marginBottom: 12 }}
                />
                {file && (
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                        📎 {file.name} ({(file.size / 1024).toFixed(1)} KB)
                    </div>
                )}
                <button className="btn btn-primary" onClick={run} disabled={!file || loading} style={{ width: '100%' }}>
                    {loading ? 'Extracting…' : 'Extract Text'}
                </button>

                {/* Persistence callout */}
                {savedResult && (
                    <div style={{
                        marginTop: 16, padding: '10px 14px',
                        background: 'var(--accent-green)18',
                        border: '1px solid var(--accent-green)44',
                        borderRadius: 8, fontSize: 12,
                    }}>
                        <div style={{ fontWeight: 700, marginBottom: 2, color: 'var(--accent-green)' }}>
                            💾 Saved result from: {savedResult.source_filename}
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                            {savedResult.word_count} words · saved at {savedResult.saved_at}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => navigator.clipboard.writeText(savedResult.full_text).then(() => toast.success('Copied!'))}>
                                📋 Copy saved text
                            </button>
                            <button className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--accent-red)' }} onClick={onClear}>
                                🗑 Clear
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Results card */}
            {savedResult && (
                <div className="card">
                    <div className="flex-between" style={{ marginBottom: 12 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 700 }}>Extracted Text</h3>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span className="badge badge-blue">{savedResult.word_count} words</span>
                            <span className="badge badge-purple">{savedResult.engine}</span>
                            {savedResult.languages?.map(l => (
                                <span key={l} className="badge badge-yellow">{l}</span>
                            ))}
                        </div>
                    </div>
                    <div style={{
                        background: 'var(--bg-secondary)', borderRadius: 8, padding: 14,
                        fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre-wrap',
                        maxHeight: 400, overflow: 'auto', color: 'var(--text-primary)',
                    }}>
                        {savedResult.full_text || '(No text detected)'}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-secondary btn-sm"
                            onClick={() => navigator.clipboard.writeText(savedResult.full_text).then(() => toast.success('Copied!'))}>
                            📋 Copy
                        </button>
                        <button className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--accent-red)' }} onClick={onClear}>
                            🗑 Clear Result
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── RESIZE ──────────────────────────────────────────────────────────────────
function ResizeTool() {
    const [file, setFile] = useState<File | null>(null);
    const [w, setW] = useState('200');
    const [h, setH] = useState('200');
    const [loading, setLoading] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);

    const presets = [
        { label: 'Passport Photo', w: 200, h: 200 },
        { label: 'Aadhaar Photo', w: 150, h: 150 },
        { label: 'Thumbnail', w: 300, h: 300 },
        { label: 'A4 (72dpi)', w: 595, h: 842 },
    ];

    const run = async () => {
        if (!file) return;
        setLoading(true);
        setPreview(null);
        try {
            const blob = await toolsApi.resize(file, parseInt(w), parseInt(h));
            setPreview(URL.createObjectURL(blob));
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Resize failed');
        } finally { setLoading(false); }
    };

    return (
        <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📐 Image Resizer</h3>
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>Resize to exact pixel dimensions.</p>
                <input type="file" accept="image/*" className="form-input" onChange={e => { setFile(e.target.files?.[0] || null); setPreview(null); }} style={{ marginBottom: 12 }} />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                    {presets.map(p => (
                        <button key={p.label} className="btn btn-secondary btn-sm" onClick={() => { setW(String(p.w)); setH(String(p.h)); }}>{p.label}</button>
                    ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                    <div className="form-group"><label className="form-label">Width (px)</label>
                        <input className="form-input" type="number" value={w} onChange={e => setW(e.target.value)} /></div>
                    <div className="form-group"><label className="form-label">Height (px)</label>
                        <input className="form-input" type="number" value={h} onChange={e => setH(e.target.value)} /></div>
                </div>
                <button className="btn btn-primary w-full" onClick={run} disabled={!file || loading} style={{ width: '100%' }}>
                    {loading ? 'Resizing…' : `Resize to ${w}×${h}`}
                </button>
            </div>
            {preview && (
                <div className="card" style={{ textAlign: 'center' }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>✅ Resized Preview</h3>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt="Resized" style={{ maxWidth: '100%', borderRadius: 8, marginBottom: 12 }} />
                    <a href={preview} download={`resized_${w}x${h}.jpg`} className="btn btn-primary btn-sm">⬇️ Download</a>
                </div>
            )}
        </div>
    );
}

// ─── COMPRESS ────────────────────────────────────────────────────────────────
function CompressTool() {
    const [file, setFile] = useState<File | null>(null);
    const [quality, setQuality] = useState(70);
    const [loading, setLoading] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);
    const [headers, setHeaders] = useState<{ orig: string; comp: string; pct: string } | null>(null);

    const run = async () => {
        if (!file) return;
        setLoading(true);
        setPreview(null);
        try {
            const blob = await toolsApi.compress(file, quality);
            setPreview(URL.createObjectURL(blob));
            setHeaders({ orig: (file.size / 1024).toFixed(1), comp: (blob.size / 1024).toFixed(1), pct: ((1 - blob.size / file.size) * 100).toFixed(1) });
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Compression failed');
        } finally { setLoading(false); }
    };

    return (
        <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>🗜️ Image Compressor</h3>
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>Reduce image file size while preserving quality.</p>
                <input type="file" accept="image/*" className="form-input" onChange={e => { setFile(e.target.files?.[0] || null); setPreview(null); setHeaders(null); }} style={{ marginBottom: 12 }} />
                <div className="form-group">
                    <label className="form-label">Quality: {quality}%</label>
                    <input type="range" min={1} max={100} value={quality} onChange={e => setQuality(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                        <span>1 (smallest)</span><span>100 (best quality)</span>
                    </div>
                </div>
                {file && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>Original: {(file.size / 1024).toFixed(1)} KB</div>}
                <button className="btn btn-primary w-full" onClick={run} disabled={!file || loading} style={{ width: '100%' }}>
                    {loading ? 'Compressing…' : `Compress (quality ${quality}%)`}
                </button>
            </div>
            {preview && (
                <div className="card" style={{ textAlign: 'center' }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>✅ Compressed</h3>
                    {headers && (
                        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
                            <span className="badge badge-yellow">{headers.orig} KB → {headers.comp} KB</span>
                            <span className="badge badge-green">-{headers.pct}% saved</span>
                        </div>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt="Compressed" style={{ maxWidth: '100%', borderRadius: 8, marginBottom: 12 }} />
                    <a href={preview} download="compressed.jpg" className="btn btn-primary btn-sm">⬇️ Download</a>
                </div>
            )}
        </div>
    );
}

// ─── PDF to Image ─────────────────────────────────────────────────────────────
function PdfTool() {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [pages, setPages] = useState<string[]>([]);

    const run = async () => {
        if (!file) return;
        setLoading(true);
        setPages([]);
        try {
            const result = await toolsApi.pdfToImage(file);
            setPages(result.pages.map(p => `${API_BASE}${p}`));
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Conversion failed. Ensure poppler-utils is installed.');
        } finally { setLoading(false); }
    };

    return (
        <div>
            <div className="card" style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📄 PDF to Image Converter</h3>
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>Convert each PDF page to a high-quality JPG image.</p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1 }}>
                        <input type="file" accept=".pdf,application/pdf" className="form-input" onChange={e => { setFile(e.target.files?.[0] || null); setPages([]); }} />
                    </div>
                    <button className="btn btn-primary" onClick={run} disabled={!file || loading}>
                        {loading ? 'Converting…' : 'Convert PDF'}
                    </button>
                </div>
                {file && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>📎 {file.name} ({(file.size / 1024).toFixed(1)} KB)</div>}
            </div>
            {pages.length > 0 && (
                <div>
                    <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>✅ {pages.length} Page(s) Converted</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
                        {pages.map((url, i) => (
                            <div key={i} className="card" style={{ textAlign: 'center', padding: 12 }}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={url} alt={`Page ${i + 1}`} style={{ width: '100%', borderRadius: 6, marginBottom: 8 }} />
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Page {i + 1}</div>
                                <a href={url} download={`page_${i + 1}.jpg`} className="btn btn-secondary btn-sm" style={{ width: '100%' }}>⬇️ Download</a>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
