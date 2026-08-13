"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Stats {
  total: number;
  pending: number;
  processing: number;
  sent: number;
  failed: number;
  duplicate: number;
}

interface NotificationLog {
  id: string;
  event: string;
  provider: string | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface Notification {
  id: string;
  idempotencyKey: string;
  userId: string;
  type: "EMAIL" | "SMS" | "PUSH";
  templateId: string;
  status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "DUPLICATE";
  attemptCount: number;
  createdAt: string;
  sentAt?: string;
  failedAt?: string;
  logs?: NotificationLog[];
}

interface QueueStat {
  name: string;
  label: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed?: number;
}

interface StreamEvent {
  id: string;
  type: "enqueued" | "sent" | "failed" | "info";
  data: string;
  timestamp: string;
}

interface PaginatedResponse {
  data: Notification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_STYLES: Record<string, { badge: string; dot: string; icon: string }> = {
  EMAIL: {
    badge: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    dot: "bg-blue-400",
    icon: "📧",
  },
  SMS: {
    badge: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    dot: "bg-purple-400",
    icon: "📱",
  },
  PUSH: {
    badge: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    dot: "bg-amber-400",
    icon: "🔔",
  },
};

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  PENDING:    { badge: "bg-gray-500/10 text-gray-400 border-gray-500/20",    dot: "bg-gray-400" },
  PROCESSING: { badge: "bg-blue-500/10 text-blue-300 border-blue-500/20",    dot: "bg-blue-400 animate-pulse" },
  SENT:       { badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
  FAILED:     { badge: "bg-red-500/10 text-red-400 border-red-500/20",       dot: "bg-red-400" },
  DUPLICATE:  { badge: "bg-orange-500/10 text-orange-400 border-orange-500/20", dot: "bg-orange-400" },
};

const EVENT_STYLES: Record<string, string> = {
  ENQUEUED:   "text-violet-400",
  PROCESSING: "text-blue-400",
  RETRY:      "text-amber-400",
  SENT:       "text-emerald-400",
  FAILED:     "text-red-400",
  DUPLICATE:  "text-orange-400",
};

const QUEUE_COLORS: Record<string, string> = {
  "email-queue":       "from-blue-500/20 to-blue-500/5 border-blue-500/20",
  "sms-queue":         "from-purple-500/20 to-purple-500/5 border-purple-500/20",
  "push-queue":        "from-amber-500/20 to-amber-500/5 border-amber-500/20",
  "dead-letter-queue": "from-red-500/20 to-red-500/5 border-red-500/20",
};

const LIMIT = 15;

// ─── Small Components ─────────────────────────────────────────────────────────

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold tracking-wide uppercase ${className}`}>
      {children}
    </span>
  );
}

function SkeletonRow() {
  return (
    <tr>
      {Array.from({ length: 6 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="shimmer h-4 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

function StatCard({
  label, value, sub, color, icon,
}: {
  label: string; value: number; sub?: string; color: string; icon: string;
}) {
  return (
    <div className={`rounded-xl border bg-gray-900/50 p-4 flex flex-col gap-2 hover:bg-gray-900/80 transition-colors ${color}`}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest">{label}</p>
        <span className="text-base">{icon}</span>
      </div>
      <p className="text-2xl font-bold text-white tabular-nums">{value.toLocaleString()}</p>
      {sub && <p className="text-[10px] text-gray-600">{sub}</p>}
    </div>
  );
}

// ─── Notification Detail Modal ─────────────────────────────────────────────────

function NotificationModal({ notification, onClose }: { notification: Notification; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const [detail, setDetail] = useState<Notification | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/api/v1/notifications/${notification.id}`)
      .then((r) => r.json())
      .then(setDetail)
      .catch(() => setDetail(notification));
  }, [notification]);

  const n = detail ?? notification;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-gray-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-white/5 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className={TYPE_STYLES[n.type]?.badge}>
                {TYPE_STYLES[n.type]?.icon} {n.type}
              </Badge>
              <Badge className={STATUS_STYLES[n.status]?.badge}>
                {n.status}
              </Badge>
            </div>
            <p className="text-[11px] font-mono text-gray-600 mt-1">{n.id}</p>
          </div>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-300 transition-colors mt-0.5">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto">
          {/* Metadata */}
          <div className="px-6 py-4 grid grid-cols-2 gap-3 text-xs border-b border-white/5">
            {[
              { label: "Template", value: n.templateId },
              { label: "User ID", value: n.userId.slice(0, 16) + "…" },
              { label: "Attempts", value: String(n.attemptCount) },
              { label: "Created", value: new Date(n.createdAt).toLocaleString() },
              { label: "Sent At", value: n.sentAt ? new Date(n.sentAt).toLocaleString() : "—" },
              { label: "Failed At", value: n.failedAt ? new Date(n.failedAt).toLocaleString() : "—" },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-gray-600 mb-0.5">{label}</p>
                <p className="text-gray-300 font-mono">{value}</p>
              </div>
            ))}
          </div>

          {/* Payload */}
          <div className="px-6 py-4 border-b border-white/5">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-2">Payload</p>
            <pre className="text-xs text-gray-400 bg-black/30 rounded-lg p-3 overflow-x-auto font-mono leading-relaxed">
              {JSON.stringify(n, null, 2)}
            </pre>
          </div>

          {/* Timeline */}
          {n.logs && n.logs.length > 0 && (
            <div className="px-6 py-4">
              <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-4">Event Timeline</p>
              <div className="relative">
                <div className="absolute left-2 top-2 bottom-2 w-px bg-white/5" />
                <div className="space-y-3">
                  {n.logs.map((log, i) => (
                    <div key={log.id} className="flex gap-4 items-start relative animate-fade-in-down" style={{ animationDelay: `${i * 40}ms` }}>
                      <div className={`relative z-10 w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ring-2 ring-gray-900 ${EVENT_STYLES[log.event] ? "bg-current" : "bg-gray-700"}`}>
                        <div className={`w-1.5 h-1.5 rounded-full bg-gray-900`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-xs font-semibold ${EVENT_STYLES[log.event] ?? "text-gray-400"}`}>
                            {log.event}
                          </span>
                          {log.provider && (
                            <span className="text-[10px] text-gray-600 font-mono">{log.provider}</span>
                          )}
                          <span className="ml-auto text-[10px] text-gray-700 shrink-0">
                            {new Date(log.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        {log.errorMessage && (
                          <p className="text-[11px] text-red-400 bg-red-500/5 rounded px-2 py-1 mt-1">{log.errorMessage}</p>
                        )}
                        {log.metadata && (
                          <pre className="text-[10px] text-gray-600 mt-1 font-mono overflow-x-auto">
                            {JSON.stringify(log.metadata)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [queueStats, setQueueStats] = useState<QueueStat[]>([]);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [selected, setSelected] = useState<Notification | null>(null);

  // Filters & Pagination
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const eventsRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    userId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    type: "EMAIL",
    templateId: "welcome-email-v1",
    payload: '{"email": "test@example.com", "name": "Test User"}',
  });

  // ─── Data Fetching ──────────────────────────────────────────────────────────

  const fetchNotifications = useCallback(async (p = page, status = filterStatus, type = filterType) => {
    const params = new URLSearchParams({ page: String(p), limit: String(LIMIT) });
    if (status) params.set("status", status);
    if (type) params.set("type", type);
    const res = await fetch(`${API_URL}/api/v1/notifications?${params}`);
    if (!res.ok) return;
    const data: PaginatedResponse = await res.json();
    setNotifications(data.data ?? []);
    setTotalPages(data.totalPages);
    setTotal(data.total);
  }, [page, filterStatus, filterType]);

  const fetchAll = useCallback(async () => {
    try {
      const [statsRes, queuesRes] = await Promise.all([
        fetch(`${API_URL}/api/v1/notifications/stats`),
        fetch(`${API_URL}/api/v1/queues/stats`),
      ]);
      if (statsRes.ok) setStats(await statsRes.json());
      if (queuesRes.ok) {
        const d = await queuesRes.json();
        setQueueStats(d.queues ?? []);
      }
      await fetchNotifications();
    } catch {
      // API not yet available
    } finally {
      setLoading(false);
    }
  }, [fetchNotifications]);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 8000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  // Re-fetch notifications when filter or page changes
  useEffect(() => {
    if (!loading) fetchNotifications(page, filterStatus, filterType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterStatus, filterType]);

  // ─── SSE Stream ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const es = new EventSource(`${API_URL}/api/v1/notifications/stream`);

    const addEvent = (type: StreamEvent["type"], data: string) => {
      const event: StreamEvent = { id: `${Date.now()}-${Math.random()}`, type, data, timestamp: new Date().toISOString() };
      setEvents((prev) => [event, ...prev].slice(0, 100));
      if (eventsRef.current) eventsRef.current.scrollTop = 0;
    };

    es.addEventListener("notification.enqueued", (e) => { addEvent("enqueued", e.data); fetchAll(); });
    es.addEventListener("notification.sent",     (e) => { addEvent("sent",     e.data); fetchAll(); });
    es.addEventListener("notification.failed",   (e) => { addEvent("failed",   e.data); fetchAll(); });
    es.onmessage = (e) => addEvent("info", e.data);

    return () => es.close();
  }, [fetchAll]);

  // ─── Send Notification ───────────────────────────────────────────────────────

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendResult(null);
    try {
      let payload: Record<string, unknown>;
      try { payload = JSON.parse(form.payload); }
      catch { payload = { raw: form.payload }; }

      const res = await fetch(`${API_URL}/api/v1/notifications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, payload }),
      });

      if (res.ok) {
        const data = await res.json();
        setSendResult({ ok: true, msg: `Queued: ${data.idempotencyKey?.slice(0, 12)}…` });
        setTimeout(fetchAll, 600);
      } else {
        const err = await res.json();
        setSendResult({ ok: false, msg: Array.isArray(err.message) ? err.message[0] : err.message });
      }
    } catch {
      setSendResult({ ok: false, msg: "Network error — is backend running?" });
    } finally {
      setSending(false);
      setTimeout(() => setSendResult(null), 4000);
    }
  };

  // ─── Computed ───────────────────────────────────────────────────────────────

  const sentRate = stats ? (stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0) : null;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Notification Detail Modal */}
      {selected && <NotificationModal notification={selected} onClose={() => setSelected(null)} />}

      <div className="space-y-8">

        {/* ── Header ── */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Pipeline Monitor</h1>
            <p className="text-gray-600 text-xs mt-1">
              Kafka ingestion → BullMQ workers → Provider delivery — real-time
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-700 uppercase tracking-widest">Success Rate</p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {sentRate !== null ? `${sentRate}%` : "—"}
            </p>
          </div>
        </div>

        {/* ── Stats Grid ── */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          <StatCard label="Total"      value={stats?.total      ?? 0} icon="📨" color="border-white/5" />
          <StatCard label="Pending"    value={stats?.pending    ?? 0} icon="⏳" color="border-white/5" />
          <StatCard label="Processing" value={stats?.processing ?? 0} icon="⚡" color="border-blue-500/20" sub="In flight" />
          <StatCard label="Sent"       value={stats?.sent       ?? 0} icon="✅" color="border-emerald-500/20" />
          <StatCard label="Failed"     value={stats?.failed     ?? 0} icon="❌" color="border-red-500/20" />
          <StatCard label="Duplicate"  value={stats?.duplicate  ?? 0} icon="🔁" color="border-orange-500/20" sub="Idempotency" />
        </div>

        {/* ── Queue Health Bar ── */}
        {queueStats.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {queueStats.map((q) => {
              const colorClass = QUEUE_COLORS[q.name] ?? "from-gray-500/20 to-gray-500/5 border-gray-500/20";
              const totalJobs = (q.completed ?? 0) + (q.failed ?? 0);
              const failRate = totalJobs > 0 ? Math.round(((q.failed ?? 0) / totalJobs) * 100) : 0;
              return (
                <div key={q.name} className={`rounded-xl border bg-gradient-to-b p-4 ${colorClass}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-gray-300">{q.label}</span>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${q.active > 0 ? "bg-blue-500/20 text-blue-400" : "bg-white/5 text-gray-600"}`}>
                      {q.active > 0 ? `${q.active} active` : "idle"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-center text-[10px]">
                    <div className="bg-black/20 rounded p-1.5">
                      <div className="text-emerald-400 font-bold text-sm">{q.completed ?? 0}</div>
                      <div className="text-gray-600">done</div>
                    </div>
                    <div className="bg-black/20 rounded p-1.5">
                      <div className="text-amber-400 font-bold text-sm">{q.waiting ?? 0}</div>
                      <div className="text-gray-600">wait</div>
                    </div>
                    <div className="bg-black/20 rounded p-1.5">
                      <div className="text-red-400 font-bold text-sm">{q.failed ?? 0}</div>
                      <div className="text-gray-600">fail</div>
                    </div>
                    <div className="bg-black/20 rounded p-1.5">
                      <div className="text-gray-400 font-bold text-sm">{failRate}%</div>
                      <div className="text-gray-600">err%</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Main Content Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left Column ── */}
          <div className="space-y-4">

            {/* Send Notification Form */}
            <div className="rounded-xl border border-white/5 bg-gray-900/60 p-5">
              <h2 className="text-xs font-semibold text-white mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-violet-400" />
                Send Test Notification
              </h2>
              <form onSubmit={handleSend} className="space-y-3">
                <div>
                  <label className="text-[10px] text-gray-600 uppercase tracking-widest mb-1.5 block">User ID</label>
                  <input
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50 focus:bg-black/40 transition font-mono"
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-600 uppercase tracking-widest mb-1.5 block">Type</label>
                  <select
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50 transition"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option>EMAIL</option>
                    <option>SMS</option>
                    <option>PUSH</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-gray-600 uppercase tracking-widest mb-1.5 block">Template ID</label>
                  <input
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50 transition font-mono"
                    value={form.templateId}
                    onChange={(e) => setForm({ ...form, templateId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-600 uppercase tracking-widest mb-1.5 block">Payload (JSON)</label>
                  <textarea
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50 transition font-mono resize-none"
                    rows={3}
                    value={form.payload}
                    onChange={(e) => setForm({ ...form, payload: e.target.value })}
                  />
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold py-2.5 rounded-lg transition-all flex items-center justify-center gap-2"
                >
                  {sending ? (
                    <>
                      <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Sending…
                    </>
                  ) : (
                    "Send Notification →"
                  )}
                </button>
                {sendResult && (
                  <div className={`text-[11px] px-3 py-2 rounded-lg animate-fade-in-down ${sendResult.ok ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"}`}>
                    {sendResult.ok ? "✓ " : "✗ "}{sendResult.msg}
                  </div>
                )}
              </form>
            </div>

            {/* Live Event Stream */}
            <div className="rounded-xl border border-white/5 bg-gray-900/60 p-5">
              <h2 className="text-xs font-semibold text-white mb-3 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                Live Event Stream
              </h2>
              <div ref={eventsRef} className="h-52 overflow-y-auto space-y-1.5 font-mono text-[10px] leading-relaxed">
                {events.length === 0 ? (
                  <p className="text-gray-700 text-center py-10">Waiting for events…</p>
                ) : (
                  events.map((ev, i) => (
                    <div key={ev.id} className={`flex items-start gap-2 ${i === 0 ? "animate-fade-in-down" : ""}`}>
                      <span className="text-gray-700 shrink-0 tabular-nums">
                        {new Date(ev.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={`shrink-0 font-bold ${
                        ev.type === "sent" ? "text-emerald-400" :
                        ev.type === "failed" ? "text-red-400" :
                        ev.type === "enqueued" ? "text-violet-400" : "text-gray-500"
                      }`}>
                        {ev.type}
                      </span>
                      <span className="text-gray-600 truncate">{ev.data.slice(0, 60)}</span>
                    </div>
                  ))
                )}
              </div>
              {events.length > 0 && (
                <button
                  onClick={() => setEvents([])}
                  className="mt-2 text-[10px] text-gray-700 hover:text-gray-500 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* ── Right Column: Notifications Table ── */}
          <div className="lg:col-span-2">
            <div className="rounded-xl border border-white/5 bg-gray-900/60 overflow-hidden">
              {/* Table Header */}
              <div className="px-5 py-4 border-b border-white/5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-400" />
                    <h2 className="text-xs font-semibold text-white">Notifications</h2>
                    <span className="text-[10px] text-gray-600 tabular-nums">({total})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Status Filter */}
                    <select
                      className="bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] text-gray-400 focus:outline-none focus:border-violet-500/50 transition"
                      value={filterStatus}
                      onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
                    >
                      <option value="">All Status</option>
                      <option>PENDING</option>
                      <option>PROCESSING</option>
                      <option>SENT</option>
                      <option>FAILED</option>
                      <option>DUPLICATE</option>
                    </select>
                    {/* Type Filter */}
                    <select
                      className="bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] text-gray-400 focus:outline-none focus:border-violet-500/50 transition"
                      value={filterType}
                      onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
                    >
                      <option value="">All Types</option>
                      <option>EMAIL</option>
                      <option>SMS</option>
                      <option>PUSH</option>
                    </select>
                    <button
                      onClick={fetchAll}
                      className="text-[10px] text-gray-600 hover:text-gray-300 transition-colors px-2 py-1.5 rounded border border-white/5 hover:border-white/10"
                    >
                      ↻
                    </button>
                  </div>
                </div>
              </div>

              {/* Table Body */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[10px] text-gray-600 border-b border-white/5 uppercase tracking-widest">
                      <th className="px-4 py-3 text-left font-medium">Type</th>
                      <th className="px-4 py-3 text-left font-medium">Template</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Tries</th>
                      <th className="px-4 py-3 text-left font-medium">User</th>
                      <th className="px-4 py-3 text-left font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.03]">
                    {loading ? (
                      Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
                    ) : notifications.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-gray-700 text-xs">
                          No notifications found. Try changing the filters or send one via the form.
                        </td>
                      </tr>
                    ) : (
                      notifications.map((n) => (
                        <tr
                          key={n.id}
                          className="hover:bg-white/[0.02] transition-colors cursor-pointer group"
                          onClick={() => setSelected(n)}
                        >
                          <td className="px-4 py-3">
                            <Badge className={TYPE_STYLES[n.type]?.badge ?? ""}>
                              {TYPE_STYLES[n.type]?.icon} {n.type}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-gray-500 font-mono max-w-[120px] truncate">{n.templateId}</td>
                          <td className="px-4 py-3">
                            <Badge className={STATUS_STYLES[n.status]?.badge ?? ""}>
                              {n.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-gray-600 tabular-nums">{n.attemptCount}</td>
                          <td className="px-4 py-3 text-gray-700 font-mono text-[10px]">{n.userId.slice(0, 8)}…</td>
                          <td className="px-4 py-3 text-gray-700 tabular-nums">
                            {new Date(n.createdAt).toLocaleTimeString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[10px] text-gray-700">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded text-[10px] border border-white/5 text-gray-500 hover:text-gray-300 hover:border-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    >
                      ← Prev
                    </button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      const pg = page <= 3 ? i + 1 : page - 2 + i;
                      if (pg < 1 || pg > totalPages) return null;
                      return (
                        <button
                          key={pg}
                          onClick={() => setPage(pg)}
                          className={`w-7 h-7 rounded text-[10px] border transition ${
                            pg === page
                              ? "bg-violet-600 border-violet-500 text-white font-bold"
                              : "border-white/5 text-gray-500 hover:text-gray-300 hover:border-white/10"
                          }`}
                        >
                          {pg}
                        </button>
                      );
                    })}
                    <button
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 rounded text-[10px] border border-white/5 text-gray-500 hover:text-gray-300 hover:border-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Architecture Pipeline Diagram */}
            <div className="mt-4 rounded-xl border border-white/5 bg-gray-900/40 px-5 py-4">
              <p className="text-[10px] text-gray-700 uppercase tracking-widest mb-3">Pipeline Architecture</p>
              <div className="flex items-center gap-1 flex-wrap text-[10px] font-mono">
                {[
                  { label: "POST /notifications", color: "text-violet-400 bg-violet-500/10 border-violet-500/20" },
                  { label: "→", color: "text-gray-700" },
                  { label: "Kafka Topic", color: "text-orange-400 bg-orange-500/10 border-orange-500/20" },
                  { label: "→", color: "text-gray-700" },
                  { label: "Consumer + Idempotency", color: "text-blue-400 bg-blue-500/10 border-blue-500/20" },
                  { label: "→", color: "text-gray-700" },
                  { label: "BullMQ Queues", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" },
                  { label: "→", color: "text-gray-700" },
                  { label: "Mock Providers", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
                  { label: "→", color: "text-gray-700" },
                  { label: "PostgreSQL + DLQ", color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20" },
                ].map((item, i) =>
                  item.label === "→" ? (
                    <span key={i} className={item.color}>{item.label}</span>
                  ) : (
                    <span key={i} className={`px-2 py-1 rounded border ${item.color}`}>{item.label}</span>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
