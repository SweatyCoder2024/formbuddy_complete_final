'use client';
import { useState, useEffect } from 'react';
import { analyticsApi, AnalyticsData } from '@/lib/api';
import {
    BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

const COLORS = ['#4f8ef7', '#7c5cbf', '#22d3ee', '#22c55e', '#f97316', '#eab308', '#ef4444'];

export default function AnalyticsPage() {
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        analyticsApi.get()
            .then(d => { setData(d); setLoading(false); })
            .catch(() => setLoading(false));
    }, []);

    if (loading) return <div className="loading-center"><div className="spinner" /><span>Loading analytics...</span></div>;

    const overview = data?.overview;
    const daily = data?.daily_usage || [];
    const dist = data?.form_type_distribution || [];

    const stats = [
        { label: 'Total Forms', value: overview?.total_forms ?? 0, cls: 'blue' },
        { label: 'Responses', value: overview?.total_responses ?? 0, cls: 'purple' },
        { label: 'Documents', value: overview?.total_documents ?? 0, cls: 'cyan' },
        { label: 'Processed', value: overview?.forms_processed ?? 0, cls: 'green' },
        { label: 'Filled', value: overview?.forms_filled ?? 0, cls: 'orange' },
        { label: 'Autofill Rate', value: `${overview?.autofill_rate ?? 0}%`, cls: 'green' },
    ];

    const tooltipStyle = {
        backgroundColor: '#141c30',
        border: '1px solid #1e2d50',
        borderRadius: 8,
        color: '#e8edf8',
        fontSize: 13,
    };

    const last14 = daily.slice(-14);

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Analytics <span className="gradient-text">Dashboard</span></h1>
                <p className="page-subtitle">Usage statistics and insights for your FormBuddy platform</p>
            </div>

            {/* Stats */}
            <div className="stats-grid">
                {stats.map(s => (
                    <div key={s.label} className="stat-card">
                        <span className="stat-label">{s.label}</span>
                        <span className={`stat-value ${s.cls}`}>{s.value}</span>
                    </div>
                ))}
            </div>

            {/* Charts row 1 */}
            <div className="grid-2" style={{ marginBottom: 24 }}>
                <div className="card">
                    <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>📈 Daily Uploads (Last 14 Days)</h3>
                    <ResponsiveContainer width="100%" height={240}>
                        <BarChart data={last14} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" />
                            <XAxis dataKey="date" tick={{ fill: '#8ca0c8', fontSize: 11 }} tickFormatter={v => v.slice(5)} />
                            <YAxis tick={{ fill: '#8ca0c8', fontSize: 11 }} />
                            <Tooltip contentStyle={tooltipStyle} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Bar dataKey="uploads" name="Uploads" fill="#4f8ef7" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="responses" name="Responses" fill="#7c5cbf" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="card">
                    <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>📉 Activity Trend (30 Days)</h3>
                    <ResponsiveContainer width="100%" height={240}>
                        <LineChart data={daily.slice(-30)} margin={{ top: 0, right: 8, bottom: 0, left: -20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" />
                            <XAxis dataKey="date" tick={{ fill: '#8ca0c8', fontSize: 10 }} tickFormatter={v => v.slice(5)} interval={4} />
                            <YAxis tick={{ fill: '#8ca0c8', fontSize: 11 }} />
                            <Tooltip contentStyle={tooltipStyle} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Line type="monotone" dataKey="uploads" name="Uploads" stroke="#4f8ef7" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="responses" name="Responses" stroke="#22c55e" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Charts row 2 */}
            <div className="grid-2">
                <div className="card">
                    <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>🥧 Form Type Distribution</h3>
                    {dist.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>No data yet</div>
                    ) : (
                        <ResponsiveContainer width="100%" height={240}>
                            <PieChart>
                                <Pie data={dist} cx="50%" cy="50%" outerRadius={90} dataKey="count" nameKey="type" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                                    {dist.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                                </Pie>
                                <Tooltip contentStyle={tooltipStyle} />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>

                <div className="card">
                    <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>ℹ️ Platform Summary</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {[
                            { label: 'Forms Uploaded', value: overview?.total_forms ?? 0, color: 'var(--accent-blue)', max: Math.max((overview?.total_forms ?? 1), 1) },
                            { label: 'Forms Processed', value: overview?.forms_processed ?? 0, color: 'var(--accent-cyan)', max: Math.max((overview?.total_forms ?? 1), 1) },
                            { label: 'Forms Filled', value: overview?.forms_filled ?? 0, color: 'var(--accent-green)', max: Math.max((overview?.total_forms ?? 1), 1) },
                            { label: 'Documents Stored', value: overview?.total_documents ?? 0, color: 'var(--accent-purple)', max: Math.max((overview?.total_documents ?? 1), 1) },
                        ].map(item => (
                            <div key={item.label}>
                                <div className="flex-between text-sm" style={{ marginBottom: 4 }}>
                                    <span>{item.label}</span>
                                    <span style={{ fontWeight: 600 }}>{item.value}</span>
                                </div>
                                <div className="progress-bar-track">
                                    <div className="progress-bar-fill" style={{ width: `${Math.min((item.value / item.max) * 100, 100)}%`, background: item.color }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
