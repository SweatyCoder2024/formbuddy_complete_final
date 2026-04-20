'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { formsApi, FormDetail } from '@/lib/api';

const OCR_STORAGE_KEY = 'formbuddy_ocr_result';

// ─── Field → Required Document inference ─────────────────────────────────────
interface RequiredDoc {
    key: string;
    label: string;
    icon: string;
    hint: string;
    optional?: boolean;
}

const FIELD_DOC_MAP: Array<{
    patterns: string[];
    doc: RequiredDoc;
}> = [
        {
            patterns: ['name', 'full name', 'applicant name', 'naam'],
            doc: { key: 'aadhaar', label: 'Aadhaar Card (Applicant)', icon: '🆔', hint: 'Proof of name and identity' },
        },
        {
            patterns: ['date of birth', 'dob', 'birth date', 'age', 'janm'],
            doc: { key: 'birth_or_lc', label: 'Birth Certificate or School LC', icon: '📜', hint: 'Proof of date of birth' },
        },
        {
            patterns: ['address', 'residential', 'permanent address', 'pata', 'pincode', 'city', 'state', 'district'],
            doc: { key: 'address_proof', label: 'Address Proof (Electricity Bill / Ration Card)', icon: '⚡', hint: 'Proof of residence / address' },
        },
        {
            patterns: ['father', "father's name", 'pita'],
            doc: { key: 'father_aadhaar', label: "Father's Aadhaar Card", icon: '🆔', hint: "Proof of father's identity and name" },
        },
        {
            patterns: ['mother', "mother's name", 'mata'],
            doc: { key: 'mother_aadhaar', label: "Mother's Aadhaar Card", icon: '🆔', hint: "Proof of mother's identity and name" },
        },
        {
            patterns: ['income', 'annual income', 'salary', 'earnings'],
            doc: { key: 'income_proof', label: 'Income Certificate / ITR Acknowledgement', icon: '📊', hint: 'Proof of annual family income' },
        },
        {
            patterns: ['caste', 'category', 'obc', 'sc', 'st', 'nt', 'vjnt', 'sbc'],
            doc: { key: 'caste_cert', label: 'Caste Certificate', icon: '📋', hint: 'Proof of caste/category' },
        },
        {
            patterns: ['aadhaar', 'aadhar', 'uid'],
            doc: { key: 'aadhaar_direct', label: 'Aadhaar Card', icon: '🆔', hint: 'Aadhaar number is required' },
        },
        {
            patterns: ['pan', 'pan number', 'pan card'],
            doc: { key: 'pan', label: 'PAN Card', icon: '🪪', hint: 'Income tax PAN card' },
        },
        {
            patterns: ['photo', 'photograph', 'picture', 'passport photo'],
            doc: { key: 'photo', label: 'Passport-size Photograph', icon: '📷', hint: 'Recent passport-size photo' },
        },
        {
            patterns: ['school', 'leaving certificate', 'lc', 'qualification', 'education'],
            doc: { key: 'school_lc', label: 'School Leaving Certificate', icon: '📜', hint: 'Academic / educational proof' },
        },
        {
            patterns: ['domicile', 'residence', 'resident', 'maharashtra'],
            doc: { key: 'domicile', label: 'Domicile Certificate', icon: '🏠', hint: 'Proof of residence in Maharashtra' },
        },
        {
            patterns: ['ration card', 'ration'],
            doc: { key: 'ration_card', label: 'Ration Card', icon: '🪪', hint: 'Family ration card' },
        },
        {
            patterns: ['signature', 'sign'],
            doc: { key: 'signature', label: 'Signature / Thumb Impression', icon: '✍️', hint: 'Your signature on the form' },
        },
        {
            patterns: ['nationality', 'citizenship'],
            doc: { key: 'nationality_proof', label: 'Nationality Proof (Aadhaar / Passport)', icon: '🌐', hint: 'Proof of Indian citizenship' },
        },
        {
            patterns: ['mobile', 'phone', 'contact', 'telephone'],
            doc: { key: 'phone_proof', label: 'Mobile Number (Aadhaar-linked)', icon: '📱', hint: 'Active mobile number linked to Aadhaar', optional: true },
        },
        {
            patterns: ['email', 'e-mail'],
            doc: { key: 'email_proof', label: 'Email ID', icon: '📧', hint: 'Active email address', optional: true },
        },
        {
            patterns: ['occupation', 'profession', 'employment', 'job'],
            doc: { key: 'occupation_proof', label: 'Employment / Occupation Proof', icon: '💼', hint: 'Salary slip, appointment letter, or business proof' },
        },
        {
            patterns: ['religion'],
            doc: { key: 'religion', label: 'Self-declaration of Religion', icon: '📄', hint: 'Affidavit or declaration form' },
        },
    ];

/**
 * Infer which documents are required based on detected form fields.
 * Returns deduplicated list of RequiredDoc.
 */
function inferRequiredDocs(fields: Array<{ name: string; label: string }>): RequiredDoc[] {
    const seen = new Set<string>();
    const docs: RequiredDoc[] = [];

    for (const field of fields) {
        const combined = `${field.name} ${field.label}`.toLowerCase();
        for (const { patterns, doc } of FIELD_DOC_MAP) {
            if (seen.has(doc.key)) continue;
            if (patterns.some(p => combined.includes(p))) {
                seen.add(doc.key);
                docs.push(doc);
            }
        }
    }

    // Always include Aadhaar if not already inferred (baseline identity doc)
    if (!seen.has('aadhaar') && !seen.has('aadhaar_direct') && fields.length > 0) {
        docs.unshift({ key: 'aadhaar_base', label: 'Aadhaar Card (Identity Proof)', icon: '🆔', hint: 'Standard government identity document' });
    }

    return docs;
}

// ─── Smart OCR-text → key-value parser ───────────────────────────────────────
function parseOcrToKV(text: string): Record<string, string> {
    const kv: Record<string, string> = {};
    if (!text) return kv;

    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    // Pass 1: explicit "Key: Value" lines
    for (const line of lines) {
        if (line.includes(':')) {
            const idx = line.indexOf(':');
            const rawKey = line.slice(0, idx).trim();
            const value = line.slice(idx + 1).trim();
            if (rawKey && value && rawKey.length < 60 && value.length > 0) {
                const key = rawKey.toLowerCase().replace(/[^a-z0-9 _\-']/g, '').trim();
                if (!key) continue;
                // Store multiple normalised variants
                [key, key.replace(/\s+/g, '_'), key.replace(/\s+/g, ''), key.replace(/[\s_]+/g, ' ')].forEach(k => {
                    if (k) kv[k] = value;
                });
            }
        }
    }

    // Pass 2: regex patterns for common identity doc labels (handles no-colon OCR)
    const patterns: Array<[string[], RegExp]> = [
        [['name', 'full_name'], /(?:name|naam|full\s*name)\s*[:\-–]?\s+([A-Z][a-zA-Z\s]{2,40})/i],
        [['dob', 'date_of_birth'], /(?:dob|date\s*of\s*birth|birth\s*date)\s*[:\-–]?\s*([\d]{1,2}[\/-][\d]{1,2}[\/-][\d]{2,4})/i],
        [['phone', 'mobile'], /(?:phone|mobile|mob|contact)\s*[:\-–]?\s*(\+?[\d\s\-]{8,15})/i],
        [['email'], /(?:email|e-mail|mail)\s*[:\-–]?\s*([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/i],
        [['father', 'father_name'], /(?:father(?:'s)?\s*name|pita)\s*[:\-–]?\s*([A-Z][a-zA-Z\s]{2,40})/i],
        [['gender'], /(?:gender|sex)\s*[:\-–]?\s*(male|female|other|m|f)/i],
        [['address'], /(?:address|pata|addr)\s*[:\-–]?\s*(.{5,80})/i],
        [['pincode', 'pin'], /(?:pin\s*code|pincode|zip)\s*[:\-–]?\s*(\d{4,10})/i],
        [['aadhaar'], /(?:aadhaar|aadhar|uid)\s*(?:no|number|#)?\s*[:\-–]?\s*([\d\s]{12,16})/i],
        [['pan'], /(?:pan)\s*(?:no|number|card)?\s*[:\-–]?\s*([A-Z]{5}\d{4}[A-Z])/i],
        [['income', 'annual_income'], /(?:income|salary|earning)\s*[:\-–]?\s*([\d,. ]+(?:rs|₹|inr|lakh|thousand)?)/i],
    ];

    const fullText = lines.join('\n');
    for (const [keys, re] of patterns) {
        const m = fullText.match(re);
        if (m?.[1]) {
            const val = m[1].trim();
            for (const k of keys) {
                if (!kv[k]) kv[k] = val;
                const ks = k.replace(/\s+/g, '_');
                if (!kv[ks]) kv[ks] = val;
            }
        }
    }

    return kv;
}

function matchField(fieldName: string, fieldLabel: string, profile: Record<string, string>): string | null {
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const spaced = (s: string) => s.toLowerCase().replace(/[_\-]/g, ' ').trim();
    const candidateKeys = [
        fieldName.toLowerCase(),
        fieldLabel.toLowerCase(),
        normalize(fieldName),
        normalize(fieldLabel),
        spaced(fieldName),
        spaced(fieldLabel),
        fieldName.toLowerCase().replace(/\s+/g, '_'),
        fieldLabel.toLowerCase().replace(/\s+/g, '_'),
    ];

    // Direct match first
    for (const ck of candidateKeys) {
        if (profile[ck]) return profile[ck];
    }

    // Substring containment: profile key is contained in field key or vice versa
    for (const ck of candidateKeys) {
        for (const [pk, pv] of Object.entries(profile)) {
            if (ck.length > 2 && pk.length > 2 && (pk.includes(ck) || ck.includes(pk))) return pv;
        }
    }

    return null;
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function FormDetailPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [form, setForm] = useState<FormDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [values, setValues] = useState<Record<string, string>>({});
    const [autofillText, setAutofillText] = useState('');
    const [filling, setFilling] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [autofillUsed, setAutofillUsed] = useState(false);
    const [savedOcr, setSavedOcr] = useState<{ full_text: string; source_filename?: string } | null>(null);
    const [kvPreview, setKvPreview] = useState<Record<string, string>>({});
    const [showKvPreview, setShowKvPreview] = useState(false);
    const [checkedDocs, setCheckedDocs] = useState<Set<string>>(new Set());

    useEffect(() => {
        formsApi.get(id)
            .then(data => { setForm(data); setLoading(false); })
            .catch(() => { toast.error('Could not load form'); setLoading(false); });

        try {
            const raw = localStorage.getItem(OCR_STORAGE_KEY);
            if (raw) setSavedOcr(JSON.parse(raw));
        } catch { /* ignore */ }
    }, [id]);

    useEffect(() => {
        if (autofillText.trim()) setKvPreview(parseOcrToKV(autofillText));
        else setKvPreview({});
    }, [autofillText]);

    const handleAutofill = async () => {
        if (!form) return;
        setFilling(true);
        const tid = toast.loading('Auto-filling fields…');
        try {
            const profileData = parseOcrToKV(autofillText);

            const fields: Array<{ name: string; label: string }> =
                form.fields?.length > 0
                    ? form.fields.map(f => ({ name: f.name, label: f.label }))
                    : (form.schema?.fields || []).map((f: { name: string; label: string }) => ({ name: f.name, label: f.label }));

            // Client-side matching first (always runs)
            const clientFilled: Record<string, string> = {};
            for (const field of fields) {
                const match = matchField(field.name, field.label, profileData);
                if (match) clientFilled[field.name] = match;
            }

            // Try server-side autofill (may return additional or refined matches)
            let serverFilled: Record<string, string> = {};
            try {
                const result = await formsApi.autofill(id, profileData);
                serverFilled = result.filled_fields ?? {};
            } catch {
                // Server call failed — that's OK, we still have client-side results
            }

            // Merge: server wins on conflicts (it has more context), fallback to client
            const allFilled = { ...clientFilled, ...serverFilled };

            if (Object.keys(allFilled).length > 0) {
                setValues(prev => ({ ...prev, ...allFilled }));
                setAutofillUsed(true);
                toast.success(`✅ ${Object.keys(allFilled).length} field(s) filled!`, { id: tid });
            } else {
                toast.error('Could not match any fields — try adding "Name: John Doe" style text', { id: tid });
            }
        } catch {
            toast.error('Autofill failed', { id: tid });
        } finally { setFilling(false); }
    };


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        const tid = toast.loading('Submitting form…');
        try {
            await formsApi.submit(id, values, autofillUsed);
            toast.success('Form submitted!', { id: tid });
            setSubmitted(true);
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Submit failed', { id: tid });
        } finally { setSubmitting(false); }
    };

    const inputType = (type: string) =>
        ({ date: 'date', number: 'number', email: 'email' } as Record<string, string>)[type] || 'text';

    if (loading) return <div className="loading-center"><div className="spinner" /><span>Loading form…</span></div>;

    if (!form) return (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>😕</div>
            <p style={{ marginBottom: 16 }}>Form not found.</p>
            <button className="btn btn-secondary" onClick={() => router.push('/forms')}>← Back to Forms</button>
        </div>
    );

    if (submitted) return (
        <div className="card card-glow" style={{ textAlign: 'center', padding: 60, maxWidth: 500, margin: '80px auto' }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>✅</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Form Submitted!</h2>
            <p className="text-muted" style={{ marginBottom: 24 }}>Your response has been saved successfully.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <button className="btn btn-secondary" onClick={() => router.push('/forms')}>Back to Forms</button>
                <button className="btn btn-primary" onClick={() => { setSubmitted(false); setValues({}); setAutofillUsed(false); }}>Fill Again</button>
            </div>
        </div>
    );

    const fields: Array<{ name: string; label: string; type: string; placeholder?: string }> =
        form.fields?.length > 0
            ? form.fields.map(f => ({ name: f.name, label: f.label, type: f.type, placeholder: f.placeholder }))
            : form.schema?.fields || [];

    // Infer required documents from detected fields
    const requiredDocs = inferRequiredDocs(fields);
    const kvEntries = Object.entries(kvPreview).filter(([k]) => !k.match(/^\d+$/));
    const checkedCount = checkedDocs.size;

    return (
        <div>
            <div className="page-header">
                <div className="flex-between">
                    <div>
                        <button onClick={() => router.push('/forms')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, marginBottom: 6 }}>
                            ← Back
                        </button>
                        <h1 className="page-title">{form.title}</h1>
                        <p className="page-subtitle">
                            {fields.length} field{fields.length !== 1 ? 's' : ''} detected
                            {requiredDocs.length > 0 && ` · ${requiredDocs.length} document${requiredDocs.length !== 1 ? 's' : ''} required`}
                        </p>
                    </div>
                    <span className={`badge ${form.status === 'filled' ? 'badge-green' : 'badge-blue'}`}>{form.status}</span>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24, alignItems: 'start' }}>

                {/* ── Form Fields ── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* Required Documents Checklist */}
                    {requiredDocs.length > 0 && (
                        <div className="card" style={{ border: '1.5px solid var(--accent-blue)30' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                                <h3 style={{ fontSize: 15, fontWeight: 700 }}>📂 Documents Required to Fill This Form</h3>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    {checkedCount > 0 && (
                                        <span className="badge badge-green">{checkedCount}/{requiredDocs.length} ready</span>
                                    )}
                                    <button className="btn btn-secondary btn-sm" onClick={() => router.push('/my-docs')}>
                                        Upload Docs →
                                    </button>
                                </div>
                            </div>

                            {/* Progress bar */}
                            {checkedCount > 0 && (
                                <div style={{ height: 4, background: 'var(--bg-secondary)', borderRadius: 2, marginBottom: 14, overflow: 'hidden' }}>
                                    <div style={{
                                        height: '100%', borderRadius: 2,
                                        background: 'linear-gradient(90deg, var(--accent-blue), var(--accent-green))',
                                        width: `${(checkedCount / requiredDocs.length) * 100}%`,
                                        transition: 'width 0.3s ease',
                                    }} />
                                </div>
                            )}

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {requiredDocs.map(doc => {
                                    const isChecked = checkedDocs.has(doc.key);
                                    return (
                                        <div
                                            key={doc.key}
                                            style={{
                                                display: 'flex', alignItems: 'center', gap: 12,
                                                padding: '10px 12px', borderRadius: 8,
                                                background: isChecked ? 'var(--accent-green)12' : 'var(--bg-secondary)',
                                                border: `1px solid ${isChecked ? 'var(--accent-green)40' : 'transparent'}`,
                                                cursor: 'pointer', transition: 'all 0.15s',
                                            }}
                                            onClick={() => setCheckedDocs(prev => {
                                                const next = new Set(prev);
                                                next.has(doc.key) ? next.delete(doc.key) : next.add(doc.key);
                                                return next;
                                            })}
                                        >
                                            {/* Checkbox */}
                                            <div style={{
                                                width: 20, height: 20, borderRadius: 5, flexShrink: 0,
                                                border: `2px solid ${isChecked ? 'var(--accent-green)' : 'var(--border)'}`,
                                                background: isChecked ? 'var(--accent-green)' : 'transparent',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontSize: 12, color: '#fff', transition: 'all 0.15s',
                                            }}>
                                                {isChecked ? '✓' : ''}
                                            </div>
                                            <span style={{ fontSize: 18 }}>{doc.icon}</span>
                                            <div style={{ flex: 1 }}>
                                                <div style={{
                                                    fontSize: 13, fontWeight: 600,
                                                    textDecoration: isChecked ? 'line-through' : 'none',
                                                    color: isChecked ? 'var(--text-muted)' : 'var(--text-primary)',
                                                }}>
                                                    {doc.label}
                                                    {doc.optional && (
                                                        <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6, background: 'var(--bg-secondary)', padding: '1px 6px', borderRadius: 10 }}>
                                                            optional
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{doc.hint}</div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {checkedCount === requiredDocs.length && requiredDocs.length > 0 && (
                                <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--accent-green)15', borderRadius: 8, fontSize: 13, color: 'var(--accent-green)', fontWeight: 600 }}>
                                    ✅ All documents ready! Scroll down to fill and submit.
                                </div>
                            )}
                        </div>
                    )}

                    {/* The actual form fields */}
                    <div className="card">
                        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>📋 Fill in Fields</h3>
                        {fields.length === 0 ? (
                            <p className="text-muted">No fields detected. The image may need to be clearer.</p>
                        ) : (
                            <form onSubmit={handleSubmit}>
                                {fields.map((field, i) => {
                                    const name = field.name || `field_${i}`;
                                    const label = field.label || `Field ${i + 1}`;
                                    const type = field.type || 'text';
                                    return (
                                        <div key={name} className="form-group">
                                            <label className="form-label">{label}</label>
                                            {type === 'textarea' ? (
                                                <textarea className="form-textarea" value={values[name] || ''}
                                                    onChange={e => setValues(v => ({ ...v, [name]: e.target.value }))}
                                                    placeholder={field.placeholder || `Enter ${label}`} />
                                            ) : (
                                                <input className="form-input" type={inputType(type)} value={values[name] || ''}
                                                    onChange={e => setValues(v => ({ ...v, [name]: e.target.value }))}
                                                    placeholder={field.placeholder || `Enter ${label}`} />
                                            )}
                                        </div>
                                    );
                                })}
                                <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                                        {submitting ? 'Submitting…' : '✓ Submit Form'}
                                    </button>
                                    <button type="button" className="btn btn-secondary" onClick={() => setValues({})}>Clear</button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                {/* ── Right Panel: Autofill ── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                    {/* Saved OCR from tools page */}
                    {savedOcr && (
                        <div className="card" style={{ background: 'var(--accent-blue)10', border: '1px solid var(--accent-blue)40' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, color: 'var(--accent-blue)' }}>
                                💾 Saved OCR: {savedOcr.source_filename || 'document'}
                            </div>
                            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
                                OCR result from Document Tools — click to load into autofill.
                            </p>
                            <button className="btn btn-primary btn-sm" style={{ width: '100%' }}
                                onClick={() => { setAutofillText(savedOcr.full_text); toast.success('OCR text loaded!'); }}>
                                ⚡ Use Saved OCR for Autofill
                            </button>
                        </div>
                    )}

                    {/* Autofill input */}
                    <div className="card">
                        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>⚡ Smart Autofill</h3>
                        <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>
                            Paste any OCR output or <code>Key: Value</code> text — we'll parse it automatically.
                        </p>
                        <textarea
                            className="form-textarea" rows={7}
                            placeholder={'Paste raw OCR text or:\nName: John Doe\nDate of Birth: 01-01-1990\nAddress: 123 Main St\nPhone: +919876543210'}
                            value={autofillText}
                            onChange={e => setAutofillText(e.target.value)}
                            style={{ fontSize: 13, marginBottom: 10 }}
                        />

                        {kvEntries.length > 0 && (
                            <div style={{ marginBottom: 10 }}>
                                <button className="btn btn-secondary btn-sm" style={{ width: '100%', marginBottom: 6 }}
                                    onClick={() => setShowKvPreview(v => !v)}>
                                    {showKvPreview ? '▲' : '▼'} {kvEntries.length} key-value pair{kvEntries.length !== 1 ? 's' : ''} detected
                                </button>
                                {showKvPreview && (
                                    <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: 10, fontSize: 12, fontFamily: 'monospace', maxHeight: 150, overflowY: 'auto' }}>
                                        {kvEntries.map(([k, v]) => (
                                            <div key={k} style={{ marginBottom: 3 }}>
                                                <span style={{ color: 'var(--accent-blue)' }}>{k}</span>
                                                <span style={{ color: 'var(--text-muted)' }}>: </span>
                                                <span>{v}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <button className="btn btn-primary w-full" onClick={handleAutofill}
                            disabled={filling || !autofillText.trim()} style={{ width: '100%' }}>
                            {filling ? 'Filling…' : '⚡ Auto-Fill Fields'}
                        </button>
                        {autofillUsed && (
                            <p style={{ marginTop: 8, fontSize: 12, color: 'var(--accent-green)' }}>✅ Autofill applied — review fields above</p>
                        )}
                    </div>

                    {/* Raw OCR from form scan */}
                    {form.schema?.raw_text && (
                        <div className="card">
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>RAW OCR (from uploaded form scan)</div>
                            <div style={{
                                background: 'var(--bg-secondary)', borderRadius: 8, padding: 10,
                                fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)',
                                maxHeight: 160, overflowY: 'auto', whiteSpace: 'pre-wrap',
                            }}>
                                {form.schema.raw_text}
                            </div>
                            <button className="btn btn-secondary btn-sm" style={{ marginTop: 8, fontSize: 12, width: '100%' }}
                                onClick={() => { setAutofillText(form.schema?.raw_text || ''); toast.success('Loaded into autofill box'); }}>
                                Use as Autofill Input
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
