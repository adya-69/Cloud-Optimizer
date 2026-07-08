import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import client from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

const POLL_MS = 5000;

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * Main dashboard: live charts (polling), ML prediction, scaling, cost, alerts.
 */
export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [series, setSeries] = useState([]);
  const [cost, setCost] = useState(null);
  const [monthlyProjection, setMonthlyProjection] = useState(null);
  const [scaling, setScaling] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [predNote, setPredNote] = useState('');
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    const { data } = await client.get('/metrics', { params: { limit: 80 } });
    const chartData = (data.series || []).map((row) => ({
      ...row,
      label: formatTime(row.time),
    }));
    setSeries(chartData);
    setCost(data.cost);
    setScaling(data.scaling);
    setMonthlyProjection(data.monthlyProjection);
  }, []);

  const loadAlerts = useCallback(async () => {
    const { data } = await client.get('/alerts');
    setAlerts(data.alerts || []);
  }, []);

  const loadPrediction = useCallback(async () => {
    try {
      const { data } = await client.get('/prediction', { params: { points: 60, horizon: 12 } });
      setPrediction(data.predictions?.cpu || []);
      setPredNote(data.note || '');
    } catch {
      setPrediction(null);
      setPredNote('Prediction unavailable');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Promise.all([loadMetrics(), loadAlerts(), loadPrediction()]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadMetrics, loadAlerts, loadPrediction]);

  // Real-time style updates via polling
  useEffect(() => {
    const id = setInterval(() => {
      loadMetrics().catch(() => {});
      loadAlerts().catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, [loadMetrics, loadAlerts]);

  useEffect(() => {
    const id = setInterval(() => {
      loadPrediction().catch(() => {});
    }, 30000);
    return () => clearInterval(id);
  }, [loadPrediction]);

  const chartData = series;
  const predChart =
    prediction?.length > 0
      ? prediction.map((v, i) => ({ step: i + 1, cpu: v }))
      : [];

  const latest = chartData[chartData.length - 1];

  return (
    <div className="min-h-screen bg-grid">
      <header className="border-b border-ink-100 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-ink-900">Cloud Optimizer</h1>
            <p className="text-xs text-ink-800/60">
              Signed in as {user?.email}
              {loading && ' · Loading…'}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="text-sm font-medium text-ink-800/70 hover:text-ink-900 px-4 py-2 rounded-xl border border-ink-200 hover:bg-ink-50 transition"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* KPI row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="CPU"
            value={latest ? `${latest.cpu.toFixed(1)}%` : '—'}
            hint="Last sample"
            accent="from-amber-400 to-orange-500"
          />
          <KpiCard
            label="Memory"
            value={latest ? `${latest.memory.toFixed(1)}%` : '—'}
            hint="Utilization"
            accent="from-violet-400 to-purple-600"
          />
          <KpiCard
            label="Traffic"
            value={latest ? `${latest.traffic.toFixed(0)} Mbps` : '—'}
            hint="Simulated egress"
            accent="from-cloud-400 to-cloud-600"
          />
          <KpiCard
            label="Instances"
            value={latest ? String(latest.instances) : '—'}
            hint="After auto-scale"
            accent="from-emerald-400 to-teal-600"
          />
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          <div className="xl:col-span-2 space-y-8">
            <Panel title="CPU, memory & traffic" subtitle="Simulated cloud telemetry (updates every few seconds)">
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cpuFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="memFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#94a3b8" interval="preserveStartEnd" />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="#94a3b8" domain={[0, 100]} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <Tooltip
                      contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}
                      labelStyle={{ fontWeight: 600 }}
                    />
                    <Legend />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="cpu"
                      name="CPU %"
                      stroke="#d97706"
                      fill="url(#cpuFill)"
                      strokeWidth={2}
                    />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="memory"
                      name="Memory %"
                      stroke="#7c3aed"
                      fill="url(#memFill)"
                      strokeWidth={2}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="traffic"
                      name="Traffic Mbps"
                      stroke="#0284c7"
                      dot={false}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel title="AI load forecast" subtitle="Linear regression on lagged CPU (Python service)">
              {predNote && (
                <p className="text-xs text-ink-800/60 mb-3 bg-cloud-50 border border-cloud-100 rounded-lg px-3 py-2">
                  {predNote}
                </p>
              )}
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={predChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="step" tick={{ fontSize: 10 }} stroke="#94a3b8" label={{ value: 'Step ahead', position: 'insideBottom', offset: -4, fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" domain={[0, 100]} />
                    <Tooltip contentStyle={{ borderRadius: '12px' }} />
                    <Line type="monotone" dataKey="cpu" name="Predicted CPU %" stroke="#0ea5e9" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <div className="space-y-8">
            <Panel title="Cost estimate" subtitle="Approximate USD based on instances + traffic">
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-800/70">This hour (est.)</span>
                  <span className="font-semibold tabular-nums">
                    ${cost?.total?.toFixed(4) ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-ink-800/50">
                  <span>Compute</span>
                  <span>${cost?.compute?.toFixed(4) ?? '—'}</span>
                </div>
                <div className="flex justify-between text-xs text-ink-800/50">
                  <span>Egress (approx.)</span>
                  <span>${cost?.egress?.toFixed(4) ?? '—'}</span>
                </div>
                <div className="pt-3 border-t border-ink-100 flex justify-between items-center">
                  <span className="text-sm text-ink-800/70">Projected monthly</span>
                  <span className="font-semibold text-cloud-700 tabular-nums">
                    ${monthlyProjection?.estimatedMonthlyUsd?.toFixed(2) ?? '—'}
                  </span>
                </div>
              </div>
            </Panel>

            <Panel title="Auto scaling" subtitle="Rules: CPU &gt; 70% → +1 instance; CPU &lt; 30% → −1">
              <ul className="text-sm space-y-2 text-ink-800/70">
                <li>
                  <span className="font-medium text-ink-900">Current CPU:</span>{' '}
                  {scaling?.cpuPercent != null ? `${scaling.cpuPercent.toFixed(1)}%` : '—'}
                </li>
                <li>
                  <span className="font-medium text-ink-900">Instances:</span>{' '}
                  {latest?.instances ?? '—'}
                </li>
                <li className="text-xs text-ink-800/50 pt-2 border-t border-ink-100">
                  Last regime hint: {scaling?.lastAction?.replace(/_/g, ' ') ?? '—'}
                </li>
              </ul>
            </Panel>

            <Panel title="Alerts" subtitle="Spikes and high memory warnings">
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {alerts.length === 0 && (
                  <li className="text-sm text-ink-800/50">No alerts yet. Spikes will appear here.</li>
                )}
                {alerts.map((a) => (
                  <li
                    key={a.id}
                    className={`text-sm rounded-xl px-3 py-2 border ${
                      a.severity === 'critical'
                        ? 'bg-red-50 border-red-100 text-red-900'
                        : 'bg-amber-50 border-amber-100 text-amber-900'
                    }`}
                  >
                    <span className="block font-medium">{a.message}</span>
                    <span className="text-xs opacity-70">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      </main>
    </div>
  );
}

function KpiCard({ label, value, hint, accent }) {
  return (
    <div className="rounded-2xl bg-white border border-ink-100 shadow-soft p-5 flex items-start gap-4">
      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${accent} shrink-0 shadow-md`} />
      <div>
        <p className="text-xs font-medium text-ink-800/60 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-ink-900 tabular-nums">{value}</p>
        <p className="text-xs text-ink-800/45 mt-0.5">{hint}</p>
      </div>
    </div>
  );
}

function Panel({ title, subtitle, children }) {
  return (
    <section className="rounded-2xl bg-white border border-ink-100 shadow-card p-6">
      <h2 className="font-display font-semibold text-lg text-ink-900">{title}</h2>
      {subtitle && <p className="text-xs text-ink-800/55 mb-4">{subtitle}</p>}
      {children}
    </section>
  );
}
