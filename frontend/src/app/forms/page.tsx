'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { formsApi, FormItem } from '@/lib/api';

function StatusBadge({ status }: { status: string }) {
    const map: Record<string, string> = {
        pending: 'badge-yellow',
        processed: 'badge-blue',
        filled: 'badge-green',
    };
    return <span className={`badge ${map[status] || 'badge-blue'}`}>{status}</span>;
}

export default function FormsPage() {
    const [forms, setForms] = useState<FormItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const router = useRouter();

    const load = async () => {
        setLoading(true);
        try {
            const data = await formsApi.list();
            setForms(data);
        } catch {
            toast.error('Could not load forms. Is the backend running?');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        // Reset so same files can be re-selected
        e.target.value = '';
        setUploading(true);

        if (files.length === 1) {
            // Single-file path — navigate directly to form
            const tid = toast.loading('Uploading and processing form...');
            try {
                const result = await formsApi.upload(files[0]);
                toast.success('Form processed!', { id: tid });
                router.push(`/forms/${result.id}`);
            } catch (err: unknown) {
                toast.error(err instanceof Error ? err.message : 'Upload failed', { id: tid });
                setUploading(false);
            }
        } else {
            // Multi-file path — process all and refresh list
            const tid = toast.loading(`Processing ${files.length} forms...`);
            try {
                const result = await formsApi.uploadMultiple(files);
                const successCount = result.uploaded.filter(r => !('error' in r)).length;
                toast.success(`${successCount} / ${files.length} form(s) processed!`, { id: tid });
                await load();
                // Navigate to first successfully processed form
                const first = result.uploaded.find(r => 'id' in r) as { id: string } | undefined;
                if (first) router.push(`/forms/${first.id}`);
            } catch (err: unknown) {
                toast.error(err instanceof Error ? err.message : 'Upload failed', { id: tid });
            } finally {
                setUploading(false);
            }
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this form?')) return;
        try {
            await formsApi.delete(id);
            setForms(f => f.filter(x => x.id !== id));
            toast.success('Form deleted');
        } catch {
            toast.error('Could not delete form');
        }
    };

    return (
        <div>
            <div className="page-header">
                <div className="flex-between">
                    <div>
                        <h1 className="page-title">My Forms</h1>
                        <p className="page-subtitle">All uploaded and processed forms</p>
                    </div>
                    <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
                        {uploading ? 'Uploading...' : '+ Upload Form(s)'}
                        <input type="file" hidden multiple accept="image/*,.pdf" onChange={handleUpload} disabled={uploading} />
                    </label>
                </div>
            </div>

            {loading ? (
                <div className="loading-center"><div className="spinner" /><span>Loading forms...</span></div>
            ) : forms.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 60 }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
                    <h3 style={{ marginBottom: 8, fontSize: 18 }}>No forms yet</h3>
                    <p className="text-muted" style={{ marginBottom: 20 }}>Upload a scanned form to get started</p>
                    <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
                        Upload Your First Form
                        <input type="file" hidden multiple accept="image/*,.pdf" onChange={handleUpload} />
                    </label>
                </div>
            ) : (
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Form Title</th>
                                <th>Original File</th>
                                <th>Status</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {forms.map((form) => (
                                <tr key={form.id}>
                                    <td><div style={{ fontWeight: 600 }}>{form.title}</div></td>
                                    <td className="text-muted text-sm">{form.original_filename || '—'}</td>
                                    <td><StatusBadge status={form.status} /></td>
                                    <td className="text-muted text-sm">
                                        {form.created_at ? new Date(form.created_at).toLocaleDateString() : '—'}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button className="btn btn-secondary btn-sm" onClick={() => router.push(`/forms/${form.id}`)}>Open</button>
                                            <button
                                                className="btn btn-sm"
                                                style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--accent-red)' }}
                                                onClick={() => handleDelete(form.id)}
                                            >Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
