'use client';
import { useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { myDocsApi, DocProcessResult } from '@/lib/api';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001';

// ─── Pre-made form templates from docslist ────────────────────────────────────
const FORM_TEMPLATES = [
    {
        id: 'domicile',
        icon: '🏠',
        title: 'Domicile Certificate',
        subtitle: 'Residence certificate — Maharashtra',
        color: 'var(--accent-blue)',
        description: 'Required documents to obtain a domicile/residence certificate.',
        docs: [
            { key: 'father_passport_photo', label: "Father's Passport Photo", icon: '📷', type: 'image' },
            { key: 'father_live_photo', label: "Father's Live Photo", icon: '🤳', type: 'image' },
            { key: 'ration_card', label: 'Ration Card', icon: '🪪', type: 'image' },
            { key: 'father_aadhaar', label: "Father's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'applicant_aadhaar', label: "Applicant's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'father_school_lc', label: "Father's School LC / Birth Certificate", icon: '📜', type: 'image' },
            { key: 'applicant_school_lc', label: "Applicant's School LC / Birth Certificate", icon: '📜', type: 'image' },
            { key: 'electricity_bill_current', label: "Current Month's Electricity Bill", icon: '⚡', type: 'image' },
            { key: 'electricity_bill_old', label: 'Old Electricity Bill (10+ years)', icon: '⚡', type: 'image' },
            { key: 'rent_consent', label: 'Rent Consent Letter — Maha e Seva (if rented)', icon: '📄', type: 'image', optional: true },
        ],
    },
    {
        id: 'income',
        icon: '💰',
        title: 'Income Certificate',
        subtitle: '1 year & 3 year income certificate',
        color: 'var(--accent-green)',
        description: 'Documents required for 1-year and 3-year income certificate.',
        docs: [
            { key: 'father_passport_photo', label: "Father's Passport Photo", icon: '📷', type: 'image' },
            { key: 'father_live_photo', label: "Father's Live Photo", icon: '🤳', type: 'image' },
            { key: 'father_aadhaar', label: "Father's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'applicant_aadhaar', label: "Applicant's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'financial_proof', label: 'Talathi Report or ITR Acknowledgement', icon: '📊', type: 'image' },
            { key: 'electricity_bill', label: "Current Month's Electricity Bill", icon: '⚡', type: 'image' },
            { key: 'rent_consent', label: 'Rent Consent Letter — Maha e Seva (if rented)', icon: '📄', type: 'image', optional: true },
        ],
    },
    {
        id: 'ews',
        icon: '📃',
        title: 'EWS Certificate',
        subtitle: 'Economically Weaker Section',
        color: '#f59e0b',
        description: 'Documents required for the EWS (Economically Weaker Section) certificate.',
        docs: [
            { key: 'student_passport_photo', label: "Student's Passport Photo", icon: '📷', type: 'image' },
            { key: 'student_live_photo', label: "Student's Live Photo", icon: '🤳', type: 'image' },
            { key: 'ration_card', label: 'Ration Card', icon: '🪪', type: 'image' },
            { key: 'father_aadhaar', label: "Father's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'student_aadhaar', label: "Student's Aadhaar Card", icon: '🆔', type: 'image' },
            { key: 'income_proof', label: '1-Year Income Certificate (Tehsildar) or ITR', icon: '📊', type: 'image' },
            { key: 'father_school_lc', label: "Father's School Leaving Certificate", icon: '📜', type: 'image' },
            { key: 'student_school_lc', label: "Student's School Leaving Certificate", icon: '📜', type: 'image' },
            { key: 'caste_proof_1967', label: 'Caste Proof before 1967', icon: '📋', type: 'image' },
            { key: 'electricity_bill', label: "Current Month's Electricity Bill", icon: '⚡', type: 'image' },
            { key: 'rent_consent', label: 'Rent Consent Letter — Maha e Seva (if rented)', icon: '📄', type: 'image', optional: true },
        ],
    },
    {
        id: 'caste_validity',
        icon: '🏛️',
        title: 'Caste Validity',
        subtitle: 'Caste validity certificate',
        color: '#8b5cf6',
        description: 'Documents required for obtaining a caste validity certificate.',
        docs: [
            { key: 'father_school_lc_primary', label: "Father's Primary (1st–5th) School LC or Transcript", icon: '📜', type: 'image' },
            { key: 'student_school_lc_primary', label: "Student's Primary (1st–5th) School LC or Transcript", icon: '📜', type: 'image' },
            { key: 'caste_proof_pre', label: 'Caste Proof (OBC/SBC pre-1967 · NT/VJNT pre-1961 · SC pre-1950)', icon: '📋', type: 'image' },
            { key: 'college_15a_letter', label: '15-A Letter from College', icon: '📄', type: 'image' },
            { key: 'college_id', label: 'College I-Card Xerox — attested by Principal', icon: '🆔', type: 'image' },
            { key: 'genealogy_form3', label: 'Form No. 3 — Genealogy', icon: '📊', type: 'image' },
            { key: 'affidavit_form17', label: 'Form No. 17 — Affidavit', icon: '📃', type: 'image' },
            { key: 'student_photo', label: "Student's Photograph", icon: '📷', type: 'image' },
        ],
    },
];

// ─── Category label lookup ────────────────────────────────────────────────────
const CATEGORY_LABELS: Record<string, string> = {
    aadhaar: 'Aadhaar Card', pan: 'PAN Card', passport: 'Passport',
    ration_card: 'Ration Card', school_lc: 'School LC', birth_certificate: 'Birth Certificate',
    income_certificate: 'Income Certificate', caste_certificate: 'Caste Certificate',
    electricity_bill: 'Electricity Bill', property_receipt: 'Property Receipt',
    rent_consent: 'Rent Consent', bonafide: 'Bonafide', college_id: 'College ID',
    affidavit: 'Affidavit', genealogy: 'Genealogy', photo: 'Photograph',
    live_photo: 'Live Photo', ews_certificate: 'EWS Certificate',
    caste_proof_1967: 'Caste Proof (Pre-1967)', other: 'Other Document',
};

type Template = typeof FORM_TEMPLATES[0];
type DocSlot = Template['docs'][0];

interface UploadedDoc {
    slot: DocSlot;
    file: File;
    result?: DocProcessResult;
    status: 'pending' | 'processing' | 'done' | 'error';
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MyDocsPage() {
    const [selected, setSelected] = useState<Template | null>(null);
    const [uploads, setUploads] = useState<Record<string, UploadedDoc>>({});
    const [processing, setProcessing] = useState(false);
    const [batchResult, setBatchResult] = useState<DocProcessResult[] | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [activeSlot, setActiveSlot] = useState<DocSlot | null>(null);

    const handleSelectTemplate = (t: Template) => {
        setSelected(t);
        setUploads({});
        setBatchResult(null);
    };

    const handleSlotClick = (slot: DocSlot) => {
        setActiveSlot(slot);
        fileInputRef.current?.click();
    };

    const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !activeSlot) return;
        e.target.value = '';
        setUploads(prev => ({
            ...prev,
            [activeSlot.key]: { slot: activeSlot, file, status: 'pending' },
        }));
        setActiveSlot(null);
    };

    const handleProcessAll = async () => {
        if (!selected) return;
        const pending = Object.values(uploads);
        if (pending.length === 0) {
            toast.error('Please upload at least one document.');
            return;
        }
        setProcessing(true);
        setBatchResult(null);

        // Mark all as processing
        setUploads(prev => {
            const updated = { ...prev };
            for (const k of Object.keys(updated)) updated[k] = { ...updated[k], status: 'processing' };
            return updated;
        });

        const tid = toast.loading(`Processing ${pending.length} document(s)…`);
        try {
            const files = pending.map(u => u.file);
            const result = await myDocsApi.processBatch(selected.id, files);
            setBatchResult(result.processed);

            // Match results back to slots by filename
            setUploads(prev => {
                const updated = { ...prev };
                for (const slot of Object.keys(updated)) {
                    const r = result.processed.find(p => p.filename === updated[slot].file.name);
                    updated[slot] = {
                        ...updated[slot],
                        status: r?.error ? 'error' : 'done',
                        result: r,
                    };
                }
                return updated;
            });

            const success = result.processed.filter(r => !r.error).length;
            toast.success(`${success}/${result.total} document(s) processed!`, { id: tid });
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Processing failed', { id: tid });
            setUploads(prev => {
                const updated = { ...prev };
                for (const k of Object.keys(updated)) {
                    if (updated[k].status === 'processing') updated[k] = { ...updated[k], status: 'error' };
                }
                return updated;
            });
        } finally {
            setProcessing(false);
        }
    };

    const removeUpload = (key: string) => {
        setUploads(prev => {
            const u = { ...prev };
            delete u[key];
            return u;
        });
    };

    const uploadedCount = Object.keys(uploads).length;
    const doneCount = Object.values(uploads).filter(u => u.status === 'done').length;

    // ── Template selection view ──
    if (!selected) {
        return (
            <div>
                <div className="page-header">
                    <h1 className="page-title">🗂️ My Documents</h1>
                    <p className="page-subtitle">Choose a government certificate form — upload all required documents in one place.</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
                    {FORM_TEMPLATES.map(t => (
                        <div
                            key={t.id}
                            className="card"
                            style={{
                                cursor: 'pointer',
                                border: `1.5px solid ${t.color}40`,
                                transition: 'transform 0.18s, box-shadow 0.18s',
                                position: 'relative',
                                overflow: 'hidden',
                            }}
                            onClick={() => handleSelectTemplate(t)}
                            onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-3px)')}
                            onMouseLeave={e => (e.currentTarget.style.transform = '')}
                        >
                            {/* Color accent bar */}
                            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: t.color }} />
                            <div style={{ fontSize: 36, marginBottom: 10 }}>{t.icon}</div>
                            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{t.title}</div>
                            <div style={{ fontSize: 12, color: t.color, fontWeight: 600, marginBottom: 8 }}>{t.subtitle}</div>
                            <p className="text-muted" style={{ fontSize: 13, marginBottom: 14 }}>{t.description}</p>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span className="badge" style={{ background: `${t.color}20`, color: t.color }}>
                                    {t.docs.length} documents
                                </span>
                                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Click to start →</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ── Document upload view ──
    return (
        <div>
            {/* Hidden file input */}
            <input ref={fileInputRef} type="file" hidden accept="image/*,.pdf" onChange={handleFileChosen} />

            {/* Header */}
            <div className="page-header">
                <div className="flex-between">
                    <div>
                        <button
                            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, marginBottom: 6 }}
                            onClick={() => { setSelected(null); setUploads({}); setBatchResult(null); }}
                        >
                            ← Back to Templates
                        </button>
                        <h1 className="page-title">{selected.icon} {selected.title}</h1>
                        <p className="page-subtitle">{selected.subtitle} · Upload all required documents below</p>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 }}>
                        {uploadedCount > 0 && (
                            <span className="badge badge-blue">{uploadedCount} / {selected.docs.length} uploaded</span>
                        )}
                        {doneCount > 0 && (
                            <span className="badge badge-green">{doneCount} processed ✓</span>
                        )}
                        <button
                            className="btn btn-primary"
                            disabled={uploadedCount === 0 || processing}
                            onClick={handleProcessAll}
                        >
                            {processing ? 'Processing…' : `⚡ Process All (${uploadedCount})`}
                        </button>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24, alignItems: 'start' }}>
                {/* ── Document checklist ── */}
                <div>
                    {/* Required docs */}
                    <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: 'var(--text-primary)' }}>
                        📋 Required Documents
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {selected.docs.map(slot => {
                            const uploaded = uploads[slot.key];
                            const isOptional = (slot as typeof slot & { optional?: boolean }).optional;
                            return (
                                <div
                                    key={slot.key}
                                    className="card"
                                    style={{
                                        padding: '14px 16px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 14,
                                        border: uploaded
                                            ? uploaded.status === 'done' ? '1.5px solid var(--accent-green)' :
                                                uploaded.status === 'error' ? '1.5px solid var(--accent-red)' :
                                                    '1.5px solid var(--accent-blue)'
                                            : '1.5px solid var(--border)',
                                        transition: 'border-color 0.2s',
                                    }}
                                >
                                    {/* Status indicator */}
                                    <div style={{
                                        width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 18,
                                        background: uploaded
                                            ? uploaded.status === 'done' ? 'var(--accent-green)20' :
                                                uploaded.status === 'error' ? 'var(--accent-red)20' : 'var(--accent-blue)20'
                                            : 'var(--bg-secondary)',
                                    }}>
                                        {uploaded?.status === 'done' ? '✅' :
                                            uploaded?.status === 'error' ? '❌' :
                                                uploaded?.status === 'processing' ? '⏳' :
                                                    slot.icon}
                                    </div>

                                    {/* Info */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', gap: 6, alignItems: 'center' }}>
                                            {slot.label}
                                            {isOptional && (
                                                <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-muted)', background: 'var(--bg-secondary)', padding: '1px 6px', borderRadius: 10 }}>optional</span>
                                            )}
                                        </div>
                                        {uploaded ? (
                                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                                                <span>📎 {uploaded.file.name} ({(uploaded.file.size / 1024).toFixed(0)} KB)</span>
                                                {uploaded.result?.category && (
                                                    <span className="badge badge-purple" style={{ fontSize: 10 }}>
                                                        {CATEGORY_LABELS[uploaded.result.category] || uploaded.result.category}
                                                    </span>
                                                )}
                                                {uploaded.result?.reduction_percent && (
                                                    <span className="badge badge-green" style={{ fontSize: 10 }}>
                                                        -{uploaded.result.reduction_percent}% compressed
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                                Click Upload to add this document
                                            </div>
                                        )}
                                        {uploaded?.result?.raw_text_preview && (
                                            <div style={{
                                                marginTop: 6, fontSize: 11, fontFamily: 'monospace',
                                                color: 'var(--text-muted)', background: 'var(--bg-secondary)',
                                                borderRadius: 6, padding: '4px 8px', maxWidth: '100%', overflow: 'hidden',
                                                textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            }}>
                                                {uploaded.result.raw_text_preview}
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                        {uploaded?.result?.compressed_url && (
                                            <a
                                                href={`${API_BASE}${uploaded.result.compressed_url}`}
                                                download
                                                className="btn btn-secondary btn-sm"
                                                style={{ fontSize: 11 }}
                                            >
                                                ⬇️
                                            </a>
                                        )}
                                        <button
                                            className={`btn btn-sm ${uploaded ? 'btn-secondary' : 'btn-primary'}`}
                                            style={{ fontSize: 12, whiteSpace: 'nowrap' }}
                                            onClick={() => handleSlotClick(slot)}
                                        >
                                            {uploaded ? '🔄 Replace' : '📤 Upload'}
                                        </button>
                                        {uploaded && (
                                            <button
                                                className="btn btn-sm"
                                                style={{ fontSize: 12, background: 'rgba(239,68,68,0.12)', color: 'var(--accent-red)' }}
                                                onClick={() => removeUpload(slot.key)}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* ── Summary panel ── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {/* Progress */}
                    <div className="card">
                        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>📊 Progress</div>
                        {[
                            { label: 'Required docs', value: selected.docs.filter(d => !(d as typeof d & { optional?: boolean }).optional).length, color: 'var(--text-secondary)' },
                            { label: 'Uploaded', value: uploadedCount, color: 'var(--accent-blue)' },
                            { label: 'Processed ✓', value: doneCount, color: 'var(--accent-green)' },
                        ].map(r => (
                            <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                                <span style={{ color: 'var(--text-secondary)' }}>{r.label}</span>
                                <span style={{ fontWeight: 700, color: r.color }}>{r.value}</span>
                            </div>
                        ))}
                        {/* Progress bar */}
                        <div style={{ height: 6, background: 'var(--bg-secondary)', borderRadius: 3, marginTop: 4, overflow: 'hidden' }}>
                            <div style={{
                                height: '100%', borderRadius: 3,
                                background: 'linear-gradient(90deg, var(--accent-blue), var(--accent-green))',
                                width: `${selected.docs.length > 0 ? (uploadedCount / selected.docs.length) * 100 : 0}%`,
                                transition: 'width 0.4s ease',
                            }} />
                        </div>
                    </div>

                    {/* Process button */}
                    <button
                        className="btn btn-primary"
                        disabled={uploadedCount === 0 || processing}
                        onClick={handleProcessAll}
                        style={{ width: '100%', padding: '12px 0', fontWeight: 700 }}
                    >
                        {processing ? (
                            <span style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center' }}>
                                <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                                Processing…
                            </span>
                        ) : `⚡ Process ${uploadedCount > 0 ? uploadedCount : ''} Document${uploadedCount !== 1 ? 's' : ''}`}
                    </button>

                    {/* What happens on process */}
                    <div className="card" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        <div style={{ fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>⚙️ What Processing Does</div>
                        {[
                            { icon: '🔍', text: 'OCR — extracts text from images' },
                            { icon: '🏷️', text: 'Auto-categorizes each document' },
                            { icon: '🗜️', text: 'Compresses images to 75% quality' },
                            { icon: '⬇️', text: 'Provides download links for compressed files' },
                        ].map(s => (
                            <div key={s.text} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                                <span>{s.icon}</span>
                                <span>{s.text}</span>
                            </div>
                        ))}
                    </div>

                    {/* Batch results summary */}
                    {batchResult && batchResult.length > 0 && (
                        <div className="card" style={{ background: 'var(--accent-green)10', border: '1px solid var(--accent-green)40' }}>
                            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10, color: 'var(--accent-green)' }}>
                                ✅ Processing Complete
                            </div>
                            {batchResult.map((r, i) => (
                                <div key={i} style={{
                                    marginBottom: 10, paddingBottom: 10,
                                    borderBottom: i < batchResult.length - 1 ? '1px solid var(--border)' : 'none',
                                    fontSize: 12,
                                }}>
                                    <div style={{ fontWeight: 600, marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {r.filename}
                                    </div>
                                    {r.error ? (
                                        <span style={{ color: 'var(--accent-red)' }}>❌ {r.error}</span>
                                    ) : (
                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                            <span className="badge badge-purple" style={{ fontSize: 10 }}>
                                                {CATEGORY_LABELS[r.category] || r.category}
                                            </span>
                                            {r.word_count > 0 && (
                                                <span className="badge badge-blue" style={{ fontSize: 10 }}>
                                                    {r.word_count} words
                                                </span>
                                            )}
                                            {r.reduction_percent && (
                                                <span className="badge badge-green" style={{ fontSize: 10 }}>
                                                    -{r.reduction_percent}%
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
