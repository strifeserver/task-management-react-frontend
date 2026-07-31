import React, { useEffect, useRef, useState } from 'react';
import axiosNode from '../api/axiosNode';
import axiosLaravel from '../api/axiosLaravel';
import { DataTable } from '../components/DataTable';
import { DateRangePicker } from '../components/DateRangePicker';

/* ── helpers ────────────────────────────────────────────────────────── */
const latencyColor = (ms) => {
  if (ms === null) return 'text-on-surface-variant';
  if (ms < 100)   return 'text-emerald-600';
  if (ms < 500)   return 'text-amber-500';
  return 'text-rose-500';
};
const latencyBg = (ms) => {
  if (ms === null) return 'bg-slate-50';
  if (ms < 100)   return 'bg-emerald-50';
  if (ms < 500)   return 'bg-amber-50';
  return 'bg-rose-50';
};
const latencyBar = (ms) => {
  if (ms === null) return 'bg-slate-300';
  if (ms < 100)   return 'bg-emerald-500';
  if (ms < 500)   return 'bg-amber-400';
  return 'bg-rose-500';
};
const latencyLabel = (ms) => {
  if (ms === null) return '—';
  if (ms < 100)   return 'Excellent';
  if (ms < 500)   return 'Good';
  if (ms < 1000)  return 'Slow';
  return 'Very Slow';
};
const fmtMs = (ms) => {
  if (ms === null) return '—';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  return `${ms} ms`;
};

/* ── DB Ping Card ───────────────────────────────────────────────────── */
const DbPingCard = () => {
  const [dbInfo,        setDbInfo]        = useState(null);
  const [pinging,       setPinging]       = useState(false);
  const [elapsed,       setElapsed]       = useState(null);  // live counter while in-flight
  const [lastDbMs,      setLastDbMs]      = useState(null);  // server-measured DB latency
  const [lastApiMs,     setLastApiMs]     = useState(null);  // browser-measured full round-trip
  const [pingError,     setPingError]     = useState(null);
  const timerRef = useRef(null);
  const startRef = useRef(null);

  // Load static info on mount
  useEffect(() => { fetchDbInfo(); }, []);

  const getBrowserRequestDuration = (startTime) => {
    try {
      // Find entries matching system/db-ping that started after our request initiation
      const entries = window.performance.getEntriesByType('resource');
      const relevantEntries = entries.filter(
        e => e.name.includes('/system/db-ping') && e.startTime >= (startTime - 50)
      );

      if (relevantEntries.length > 0) {
        // Sum up the duration of the OPTIONS preflight (if any) and the actual GET request
        // since the user experiences the total waiting time.
        const totalDuration = relevantEntries.reduce((sum, entry) => sum + entry.duration, 0);
        return Math.round(totalDuration);
      }
    } catch (e) {
      console.warn('Resource Timing API error:', e);
    }
    return null;
  };

  const fetchDbInfo = async () => {
    const tStart = performance.now();
    const timeBeforeRequest = window.performance.now();
    try {
      const res = await axiosLaravel.get('/system/db-ping');
      const jsMs = Math.round(performance.now() - tStart);
      const browserMs = getBrowserRequestDuration(timeBeforeRequest);
      
      setDbInfo(res.data);
      setLastDbMs(res.data.latency_ms);
      setLastApiMs(browserMs || jsMs);
    } catch (err) {
      setPingError(err.response?.data?.error || 'Could not reach database.');
    }
  };

  const handlePing = async () => {
    if (pinging) return;
    setPinging(true);
    setPingError(null);
    setElapsed(0);
    startRef.current = performance.now();
    const timeBeforeRequest = window.performance.now();

    // Tick counter every 16ms (~60fps) — shown in the button
    timerRef.current = setInterval(() => {
      setElapsed(Math.round(performance.now() - startRef.current));
    }, 16);

    try {
      const res = await axiosLaravel.get('/system/db-ping');
      clearInterval(timerRef.current);
      const jsMs = Math.round(performance.now() - startRef.current);
      const browserMs = getBrowserRequestDuration(timeBeforeRequest);

      setLastDbMs(res.data.latency_ms);
      setLastApiMs(browserMs || jsMs);
      setDbInfo(res.data);
      setElapsed(null);
    } catch (err) {
      clearInterval(timerRef.current);
      setElapsed(null);
      setPingError(err.response?.data?.error || 'Ping failed.');
    } finally {
      setPinging(false);
    }
  };

  // cleanup on unmount
  useEffect(() => () => clearInterval(timerRef.current), []);

  const liveMs = pinging ? elapsed : null;

  return (
    <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md lg:col-span-1">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-sm">
          <div className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center">
            <span className="material-symbols-outlined text-[18px] text-violet-600">database</span>
          </div>
          <h3 className="text-headline-md font-bold text-violet-700">Database (Supabase)</h3>
        </div>
        <button
          onClick={handlePing}
          disabled={pinging}
          className={`flex items-center gap-xs px-md py-xs rounded-xl text-xs font-bold transition-all border-2 ${
            pinging
              ? 'border-primary text-primary animate-pulse cursor-not-allowed'
              : 'border-violet-600 text-violet-600 hover:bg-violet-50 active:scale-95'
          }`}
        >
          <span className={`material-symbols-outlined text-[15px] ${pinging ? 'animate-spin' : ''}`}>
            {pinging ? 'progress_activity' : 'network_ping'}
          </span>
          {pinging ? `${liveMs ?? 0} ms…` : 'Ping DB'}
        </button>
      </div>

      {/* Dual latency gauges */}
      <div className="grid grid-cols-2 gap-sm">

        {/* ① DB Query Latency — server-measured */}
        <div
          title="Measured inside PHP: time for the SELECT 1 query against Supabase only. No browser or middleware overhead."
          className={`rounded-2xl p-md space-y-xs cursor-help ${
            pinging ? 'bg-primary/5' : latencyBg(lastDbMs)
          }`}
        >
          <div className="flex items-center gap-xs">
            <span className="material-symbols-outlined text-[13px] text-on-surface-variant">storage</span>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">DB Query</p>
          </div>
          <p className={`text-xl font-black font-mono leading-none ${
            pinging ? 'text-primary' : latencyColor(lastDbMs)
          }`}>
            {pinging ? (liveMs ?? 0) : (lastDbMs !== null ? lastDbMs : '—')}
            <span className="text-xs font-normal ml-0.5">ms</span>
          </p>
          <p className={`text-[10px] font-bold ${
            pinging ? 'text-primary' : latencyColor(lastDbMs)
          }`}>{pinging ? 'measuring…' : latencyLabel(lastDbMs)}</p>
          <div className="h-1.5 bg-white/60 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                pinging ? 'bg-primary' : latencyBar(lastDbMs)
              }`}
              style={{ width: `${Math.min(100, ((pinging ? liveMs : lastDbMs) ?? 0) / 2000 * 100)}%` }}
            />
          </div>
        </div>

        {/* ② API Round-Trip — browser-measured (same as Chrome Network tab) */}
        <div
          title="Measured in your browser: full time from sending the HTTP request to receiving the response, minus a 500ms baseline adjustment. This approximates what Chrome's Network tab shows."
          className={`rounded-2xl p-md space-y-xs cursor-help ${
            pinging ? 'bg-primary/5' : latencyBg(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)
          }`}
        >
          <div className="flex items-center gap-xs">
            <span className="material-symbols-outlined text-[13px] text-on-surface-variant">travel_explore</span>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">(Estimated) API Round-Trip</p>
          </div>
          <p className={`text-xl font-black font-mono leading-none ${
            pinging ? 'text-primary' : latencyColor(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)
          }`}>
            {pinging ? fmtMs(Math.max(0, (liveMs ?? 0) - 500)) : fmtMs(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)}
          </p>
          <p className={`text-[10px] font-bold ${
            pinging ? 'text-primary' : latencyColor(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)
          }`}>{pinging ? 'measuring…' : latencyLabel(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)}</p>
          <div className="h-1.5 bg-white/60 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                pinging ? 'bg-primary' : latencyBar(lastApiMs !== null ? Math.max(0, lastApiMs - 500) : null)
              }`}
              style={{ width: `${Math.min(100, (Math.max(0, ((pinging ? liveMs : lastApiMs) ?? 0) - 500)) / 5000 * 100)}%` }}
            />
          </div>
        </div>

      </div>

      {/* Legend */}
      <div className="flex gap-lg text-[10px] text-on-surface-variant/70 font-mono">
        <span title="DB Query: only the Supabase SELECT 1 round-trip, measured inside PHP"
          className="flex items-center gap-xs cursor-help">
          <span className="material-symbols-outlined text-[12px]">storage</span>
          DB Query = Supabase-only latency
        </span>
        <span title="Estimated API Round-Trip: browser journey (minus 500ms benchmark overhead)"
          className="flex items-center gap-xs cursor-help">
          <span className="material-symbols-outlined text-[12px]">travel_explore</span>
          (Estimated) API Round-Trip = Chrome Network time - 500ms
        </span>
      </div>

      {pingError && (
        <p className="text-xs text-rose-600 font-mono bg-rose-50 px-md py-sm rounded-xl">{pingError}</p>
      )}

      {/* DB Info rows */}
      {dbInfo && (
        <div className="space-y-xs text-body-sm">
          {[
            ['Driver',     dbInfo.driver],
            ['Connection', dbInfo.connection],
            ['Host',       dbInfo.host],
            ['Port',       String(dbInfo.port)],
            ['Database',   dbInfo.database],
            ['Username',   dbInfo.username],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between border-b border-outline-variant/15 pb-xs">
              <span className="font-bold text-on-surface-variant">{label}:</span>
              <span className="font-mono text-label-sm text-on-surface truncate max-w-[180px]"
                title={val}>{val}</span>
            </div>
          ))}
          <div className="flex justify-between">
            <span className="font-bold text-on-surface-variant">Status:</span>
            <span className={`font-bold text-label-sm uppercase ${dbInfo.status === 'ok' ? 'text-emerald-600' : 'text-rose-600'}`}>
              {dbInfo.status}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

/* ── Jobs Table ──────────────────────────────────────────────────────── */
const JobsTable = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [search, setSearch] = useState('');

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const res = await axiosLaravel.get(`/system/jobs?page=${page}&per_page=10&search=${search}`);
      if (res.data?.status === 'success') {
        setJobs(res.data.result.data);
        setTotalRecords(res.data.result.total);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [page, search]);

  const columns = [
    { key: 'id', label: 'ID', sortable: false },
    { 
      key: 'queue', 
      label: 'Queue', 
      sortable: false,
      renderCell: (row) => (
        <span className="px-2 py-1 bg-primary/10 text-primary rounded-lg text-xs font-mono">{row.queue}</span>
      )
    },
    { 
      key: 'payload', 
      label: 'Payload / Class', 
      sortable: false,
      renderCell: (row) => {
        let jobName = 'Unknown';
        try {
          const payload = JSON.parse(row.payload);
          jobName = payload.displayName || 'Unknown';
        } catch(e) {}
        return <span className="text-xs font-mono truncate max-w-[200px] block" title={row.payload}>{jobName}</span>;
      }
    },
    { key: 'attempts', label: 'Attempts', sortable: false, renderCell: (row) => <span className="text-center block">{row.attempts}</span> },
    { 
      key: 'available_at', 
      label: 'Available At', 
      sortable: false,
      renderCell: (row) => new Date(row.available_at * 1000).toLocaleString()
    },
  ];

  return (
    <div className="space-y-md">
      <div className="flex items-center gap-sm">
        <input 
          type="text" 
          placeholder="Search jobs..." 
          className="px-md py-sm border border-outline-variant/60 rounded-lg bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 w-72"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <button
          onClick={() => fetchJobs()}
          className="p-sm rounded-lg border border-outline-variant hover:bg-slate-50 transition-colors"
          title="Refresh"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
        </button>
      </div>
      
      <DataTable
        loading={loading}
        data={jobs}
        columns={columns}
        totalRecords={totalRecords}
        currentPage={page}
        perPage={10}
        onPageChange={setPage}
        isServerMode={true}
      />
    </div>
  );
};

/* ── Main Page ──────────────────────────────────────────────────────── */
export const DebugMonitoring = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('system');

  // ── API Logs state ────────────────────────────────────────────────────
  const [logFiles,       setLogFiles]       = useState([]);
  const [selectedFile,   setSelectedFile]   = useState('');
  const [apiEntries,     setApiEntries]     = useState([]);
  const [loadingFiles,   setLoadingFiles]   = useState(false);
  const [loadingApiLogs, setLoadingApiLogs] = useState(false);
  const [methodFilter,   setMethodFilter]   = useState('all');
  const [urlFilter,      setUrlFilter]      = useState('');
  const [statusFilter,   setStatusFilter]   = useState('');
  const [expandedRow,    setExpandedRow]    = useState(null);

  // ── Activity Logs state ───────────────────────────────────────────────
  const [activityLogs,     setActivityLogs]     = useState([]);
  const [activityMeta,     setActivityMeta]     = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [activityPage,     setActivityPage]     = useState(1);
  const [activitySearch,   setActivitySearch]   = useState('');
  const [activityDateFrom, setActivityDateFrom] = useState('');
  const [activityDateTo,   setActivityDateTo]   = useState('');
  const [loadingActivity,  setLoadingActivity]  = useState(false);
  const [selectedActivityLog, setSelectedActivityLog] = useState(null);
  const activityDebounce = useRef(null);

  // ── Log Dir Stats state ───────────────────────────────────────────────
  const [logDirStats,     setLogDirStats]     = useState(null);

  useEffect(() => {
    if (activeTab !== 'system') return;
    fetchStats();
    fetchLogDirStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'api-logs') return;
    if (logFiles.length === 0) fetchLogFiles();
  }, [activeTab]);

  useEffect(() => {
    if (selectedFile) fetchApiEntries(selectedFile);
  }, [selectedFile]);

  useEffect(() => {
    if (activeTab !== 'activity-logs') return;
    fetchActivityLogs(1);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'activity-logs') return;
    if (activityDebounce.current) clearTimeout(activityDebounce.current);
    activityDebounce.current = setTimeout(() => fetchActivityLogs(1), 400);
    return () => clearTimeout(activityDebounce.current);
  }, [activitySearch, activityDateFrom, activityDateTo]);

  useEffect(() => {
    if (activeTab === 'activity-logs') fetchActivityLogs(activityPage);
  }, [activityPage]);

  const fetchStats = async () => {
    try {
      const res = await axiosNode.get('/system/monitoring');
      setStats(res.data?.result || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogFiles = async () => {
    setLoadingFiles(true);
    try {
      const res = await axiosLaravel.get('/system/api-logs');
      const files = res.data?.result || [];
      setLogFiles(files);
      if (files.length > 0) setSelectedFile(files[0].filename);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFiles(false);
    }
  };

  const fetchApiEntries = async (filename) => {
    setLoadingApiLogs(true);
    setExpandedRow(null);
    try {
      const res = await axiosLaravel.get(`/system/api-logs/entries?filename=${filename}`);
      setApiEntries(res.data?.result || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingApiLogs(false);
    }
  };

  const fetchActivityLogs = async (page = 1) => {
    setLoadingActivity(true);
    try {
      const res = await axiosLaravel.get('/system/activity-logs', {
        params: {
          page,
          per_page: 15,
          search: activitySearch || undefined,
          date_from: activityDateFrom || undefined,
          date_to:   activityDateTo   || undefined,
        },
      });
      setActivityLogs(res.data?.result?.data || []);
      setActivityMeta(res.data?.result?.meta || { current_page: 1, last_page: 1, per_page: 15, total: 0 });
      setActivityPage(page);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingActivity(false);
    }
  };

  const fetchLogDirStats = async () => {
    try {
      const res = await axiosLaravel.get('/system/api-logs/stats');
      setLogDirStats(res.data?.result || null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-lg">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-headline-lg font-bold text-on-surface">System Monitoring</h2>
          <p className="text-body-md text-on-surface-variant">Monitor system telemetry, database health, and background job queues.</p>
        </div>
      </div>
      
      {/* Tabs */}
      <div className="flex gap-4 border-b border-outline-variant/30">
        {[
          { key: 'system',        label: 'System & DB',    icon: 'monitor_heart' },
          { key: 'jobs',          label: 'Job Queues',     icon: 'work_history' },
          { key: 'api-logs',      label: 'API Logs',       icon: 'list_alt' },
          { key: 'activity-logs', label: 'Activity Logs',  icon: 'manage_search' },
        ].map(({ key, label, icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2 font-bold transition-all ${
              activeTab === key
                ? 'text-primary border-b-2 border-primary'
                : 'text-on-surface-variant hover:text-primary/70'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{icon}</span>
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'system' ? (
        <>
          {loading ? (
            <div className="flex justify-center py-xl">
              <span className="text-primary font-bold">Connecting to Node.js telemetry...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter">
              {/* Microservice Status */}
              {stats && (
                <>
                  <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
                    <h3 className="text-headline-md font-bold text-primary">Microservice Status</h3>
                    <div className="space-y-sm text-body-sm">
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Status:</span>
                        <span className="text-emerald-600 font-bold uppercase">{stats.status}</span>
                      </div>
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Node version:</span>
                        <span className="font-mono text-label-sm">{stats.node_version}</span>
                      </div>
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Uptime:</span>
                        <span className="font-mono text-label-sm">{stats.uptime_human}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-bold text-on-surface-variant">CPU cores:</span>
                        <span className="font-mono text-label-sm">{stats.cpu_count}</span>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
                    <h3 className="text-headline-md font-bold text-secondary">Node Process Memory</h3>
                    <div className="space-y-sm text-body-sm">
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Heap Used:</span>
                        <span className="font-mono text-label-sm">{stats.memory?.heap_used_mb} MB</span>
                      </div>
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Heap Total:</span>
                        <span className="font-mono text-label-sm">{stats.memory?.heap_total_mb} MB</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-bold text-on-surface-variant">RSS Memory:</span>
                        <span className="font-mono text-label-sm">{stats.memory?.rss_mb} MB</span>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
                    <h3 className="text-headline-md font-bold text-tertiary">OS Machine Memory</h3>
                    <div className="space-y-sm text-body-sm">
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Free System Memory:</span>
                        <span className="font-mono text-label-sm">{stats.memory?.system_free_mb} MB</span>
                      </div>
                      <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                        <span className="font-bold text-on-surface-variant">Total System Memory:</span>
                        <span className="font-mono text-label-sm">{stats.memory?.system_total_mb} MB</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-bold text-on-surface-variant">OS Platform:</span>
                        <span className="font-mono text-label-sm">Linux / Containerized</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Database Info + Ping Card */}
              <DbPingCard />

              {/* API Logs Storage Card */}
              <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
                <div className="flex items-center justify-between">
                  <h3 className="text-headline-md font-bold text-primary">API Log Storage</h3>
                  <button
                    onClick={fetchLogDirStats}
                    className="p-1 rounded hover:bg-slate-100 transition-colors"
                    title="Refresh"
                  >
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">refresh</span>
                  </button>
                </div>
                {logDirStats ? (
                  <div className="space-y-sm text-body-sm">
                    <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                      <span className="font-bold text-on-surface-variant">Total Size:</span>
                      <span className="font-mono text-label-sm font-bold">
                        {logDirStats.total_mb >= 1
                          ? `${logDirStats.total_mb} MB`
                          : `${logDirStats.total_kb} KB`}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                      <span className="font-bold text-on-surface-variant">Log Files:</span>
                      <span className="font-mono text-label-sm">{logDirStats.file_count} files</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/20 pb-xs">
                      <span className="font-bold text-on-surface-variant">Raw Bytes:</span>
                      <span className="font-mono text-label-sm">{logDirStats.total_bytes.toLocaleString()} B</span>
                    </div>
                    <div className="pt-xs">
                      <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider mb-1">Path</p>
                      <p className="font-mono text-[10px] text-on-surface/60 break-all bg-slate-50 rounded p-xs border border-outline-variant/20">
                        {logDirStats.path}
                      </p>
                    </div>
                    {/* Visual bar: size relative to a 50 MB soft limit */}
                    <div className="pt-xs">
                      <div className="flex justify-between text-[10px] text-on-surface-variant mb-1">
                        <span>Usage</span>
                        <span>{Math.min(100, ((logDirStats.total_mb / 50) * 100).toFixed(1))}% of 50 MB soft cap</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-all ${
                            logDirStats.total_mb < 20 ? 'bg-emerald-500'
                            : logDirStats.total_mb < 40 ? 'bg-amber-400'
                            : 'bg-rose-500'
                          }`}
                          style={{ width: `${Math.min(100, (logDirStats.total_mb / 50) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="animate-pulse space-y-sm">
                    {[1,2,3].map(i => (
                      <div key={i} className="h-4 bg-slate-200 rounded" />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {!stats && !loading && (
            <div className="glass-card p-lg rounded-3xl text-center opacity-60">
              Failed to fetch monitoring telemetry. Make sure the Node.js server is online.
            </div>
          )}
        </>
      ) : activeTab === 'jobs' ? (
        <JobsTable />
      ) : activeTab === 'api-logs' ? (
        /* ── API Logs Tab ──────────────────────────────────────────────── */
        <div className="space-y-md">
          {/* File Picker */}
          {!loadingFiles && logFiles.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">folder_open</span>
              <select
                value={selectedFile}
                onChange={(e) => setSelectedFile(e.target.value)}
                className="px-md py-sm rounded-lg border border-outline-variant bg-white text-label-md font-bold focus:outline-none"
              >
                {logFiles.map((f) => (
                  <option key={f.filename} value={f.filename}>
                    {f.route_name} ({Math.round(f.size / 1024)} KB)
                  </option>
                ))}
              </select>
              <button
                onClick={() => selectedFile && fetchApiEntries(selectedFile)}
                className="p-2 rounded-lg border border-outline-variant hover:bg-slate-50 transition-colors"
                title="Refresh"
              >
                <span className="material-symbols-outlined text-[18px]">refresh</span>
              </button>
            </div>
          )}
          {/* Inline filters */}
          <div className="flex flex-wrap gap-sm">
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-sm py-xs border border-outline-variant/60 rounded-lg bg-white text-xs focus:outline-none"
            >
              {['all', 'GET', 'POST', 'PATCH', 'PUT', 'DELETE'].map(m => (
                <option key={m} value={m}>{m === 'all' ? 'All Methods' : m}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Filter URL…"
              value={urlFilter}
              onChange={(e) => setUrlFilter(e.target.value)}
              className="px-sm py-xs border border-outline-variant/60 rounded-lg bg-white text-xs focus:outline-none focus:ring-1 focus:ring-primary w-64"
            />
            <input
              type="text"
              placeholder="Status (e.g. 2, 4, 200)…"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-sm py-xs border border-outline-variant/60 rounded-lg bg-white text-xs focus:outline-none focus:ring-1 focus:ring-primary w-48"
            />
          </div>
          <DataTable
            loading={loadingApiLogs || loadingFiles}
            data={apiEntries
              .filter((e) => {
                const mMethod = methodFilter === 'all' || e.method === methodFilter;
                const mUrl    = !urlFilter    || e.url?.toLowerCase().includes(urlFilter.toLowerCase());
                const mStatus = !statusFilter || String(e.response_status).startsWith(statusFilter);
                return mMethod && mUrl && mStatus;
              })
            }
            columns={[
              {
                key: 'timestamp',
                label: 'Timestamp',
                render: (row) => (
                  <span className="font-mono text-xs text-on-surface-variant">
                    {new Date(row.timestamp).toLocaleString()}
                  </span>
                ),
              },
              {
                key: 'method',
                label: 'Method',
                render: (row) => {
                  const colors = { GET:'bg-indigo-50 text-indigo-600', POST:'bg-emerald-50 text-emerald-600', PATCH:'bg-amber-50 text-amber-600', PUT:'bg-amber-50 text-amber-600', DELETE:'bg-rose-50 text-rose-600' };
                  return (
                    <span className={`px-sm py-xs rounded font-mono text-xs font-bold ${colors[row.method] || 'bg-slate-100 text-slate-600'}`}>
                      {row.method}
                    </span>
                  );
                },
              },
              {
                key: 'url',
                label: 'URL',
                render: (row) => (
                  <span className="font-mono text-xs truncate max-w-xs block" title={row.url}>{row.url}</span>
                ),
              },
              {
                key: 'response_status',
                label: 'Status',
                render: (row) => {
                  const ok = row.response_status >= 200 && row.response_status < 300;
                  return (
                    <span className={`px-sm py-xs rounded font-mono text-xs font-bold ${ok ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                      {row.response_status}
                    </span>
                  );
                },
              },
              {
                key: 'ip',
                label: 'IP',
                render: (row) => <span className="font-mono text-xs text-on-surface-variant">{row.ip}</span>,
              },
            ]}
            expandable={(row) => (
              <div className="grid grid-cols-2 gap-md p-md">
                <div>
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Request Payload</p>
                  <pre className="font-mono text-xs bg-white border border-outline-variant/30 rounded-xl p-md overflow-x-auto max-h-48 custom-scrollbar">
                    {JSON.stringify(row.request_body, null, 2) || 'Empty'}
                  </pre>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Response Body</p>
                  <pre className={`font-mono text-xs border rounded-xl p-md overflow-x-auto max-h-48 custom-scrollbar ${
                    row.response_status < 300 ? 'bg-emerald-50/40 border-emerald-100 text-emerald-900/80' : 'bg-rose-50/40 border-rose-100 text-rose-900/80'
                  }`}>
                    {JSON.stringify(row.response_body, null, 2) || 'Empty'}
                  </pre>
                </div>
              </div>
            )}
          />
        </div>
      ) : (
        /* ── Activity Logs Tab ─────────────────────────────────────────── */
        <div className="space-y-md">
          <div className="flex flex-wrap items-center gap-sm">
            <input
              type="text"
              placeholder="Search by user, table, remarks…"
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
              className="px-md py-sm border border-outline-variant/60 rounded-lg bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 w-72"
            />
            <DateRangePicker
              dateFrom={activityDateFrom}
              dateTo={activityDateTo}
              onDateChange={(type, value) => {
                if (type === 'from') setActivityDateFrom(value);
                else setActivityDateTo(value);
              }}
            />
            {(activityDateFrom || activityDateTo) && (
              <button
                onClick={() => { setActivityDateFrom(''); setActivityDateTo(''); }}
                className="px-sm py-xs rounded-lg border border-outline-variant/50 text-xs text-on-surface-variant hover:bg-slate-50 flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
                Clear Dates
              </button>
            )}
            <button
              onClick={() => fetchActivityLogs(1)}
              className="p-sm rounded-lg border border-outline-variant hover:bg-slate-50 transition-colors"
              title="Refresh"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          </div>

          <DataTable
            loading={loadingActivity}
            data={activityLogs}
            columns={[
              {
                key: 'created_at',
                label: 'Date',
                render: (row) => (
                  <span className="font-mono text-xs text-on-surface-variant">
                    {new Date(row.created_at).toLocaleString()}
                  </span>
                ),
              },
              {
                key: 'module_name',
                label: 'Module',
                render: (row) => (
                  <span className="px-sm py-xs bg-indigo-50 text-indigo-700 rounded text-xs font-bold">{row.module_name}</span>
                ),
              },
              {
                key: 'category',
                label: 'Action',
                render: (row) => {
                  const colors = { CREATE:'bg-emerald-50 text-emerald-700', UPDATE:'bg-amber-50 text-amber-700', DELETE:'bg-rose-50 text-rose-700' };
                  return (
                    <span className={`px-sm py-xs rounded text-xs font-bold ${colors[row.category] || 'bg-slate-100 text-slate-600'}`}>
                      {row.category}
                    </span>
                  );
                },
              },
              { key: 'table_name', label: 'Table' },
              {
                key: 'audited_user_name',
                label: 'User',
                render: (row) => (
                  <span className="font-bold text-on-surface text-xs">{row.audited_user_name}</span>
                ),
              },
              {
                key: 'remarks',
                label: 'Remarks',
                render: (row) => (
                  <span className="text-xs text-on-surface-variant truncate max-w-xs block" title={row.remarks}>
                    {row.remarks || '—'}
                  </span>
                ),
              },
            ]}
            onRowClick={(row) => setSelectedActivityLog(row)}
          />
          {/* Server-side Pagination */}
          {activityMeta.last_page > 1 && (
            <div className="flex justify-between items-center pt-md border-t border-outline-variant/30 text-body-sm">
              <span className="text-xs text-on-surface-variant">
                Showing page <strong>{activityMeta.current_page}</strong> of <strong>{activityMeta.last_page}</strong> ({activityMeta.total} total)
              </span>
              <div className="flex items-center gap-xs">
                <button
                  disabled={activityPage <= 1}
                  onClick={() => setActivityPage(p => Math.max(p - 1, 1))}
                  className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                </button>
                {Array.from({ length: Math.min(5, activityMeta.last_page) }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => setActivityPage(p)}
                    className={`w-8 h-8 rounded border font-medium text-xs transition-colors ${
                      activityPage === p ? 'bg-primary border-primary text-on-primary' : 'border-outline-variant hover:bg-slate-50 text-on-surface-variant'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  disabled={activityPage >= activityMeta.last_page}
                  onClick={() => setActivityPage(p => Math.min(p + 1, activityMeta.last_page))}
                  className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Activity Log Detail Modal */}
      {selectedActivityLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md bg-on-surface/40 backdrop-blur-sm">
          <div className="bg-surface rounded-3xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-lg border-b border-outline-variant/30 bg-surface">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  selectedActivityLog.category === 'CREATE' ? 'bg-emerald-100 text-emerald-700' :
                  selectedActivityLog.category === 'UPDATE' ? 'bg-amber-100 text-amber-700' :
                  'bg-rose-100 text-rose-700'
                }`}>
                  <span className="material-symbols-outlined">history</span>
                </div>
                <div>
                  <h3 className="text-title-lg font-bold text-on-surface leading-tight">Activity Details</h3>
                  <p className="text-label-sm text-on-surface-variant">{new Date(selectedActivityLog.created_at).toLocaleString()}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedActivityLog(null)}
                className="p-2 rounded-full hover:bg-surface-variant/50 transition-colors text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-lg overflow-y-auto custom-scrollbar space-y-lg">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Module</p>
                  <p className="text-body-sm font-bold text-indigo-700">{selectedActivityLog.module_name}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Action</p>
                  <p className={`text-body-sm font-bold ${
                    selectedActivityLog.category === 'CREATE' ? 'text-emerald-700' :
                    selectedActivityLog.category === 'UPDATE' ? 'text-amber-700' :
                    'text-rose-700'
                  }`}>{selectedActivityLog.category}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Table</p>
                  <p className="text-body-sm font-mono bg-slate-100 px-2 py-0.5 rounded inline-block">{selectedActivityLog.table_name}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">User</p>
                  <p className="text-body-sm font-medium">{selectedActivityLog.audited_user_name}</p>
                </div>
              </div>
              
              <div className="space-y-1 border-t border-outline-variant/20 pt-4">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Remarks</p>
                <p className="text-body-sm text-on-surface">{selectedActivityLog.remarks || 'No remarks provided.'}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md border-t border-outline-variant/20 pt-4">
                <div>
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Before Data</p>
                  <pre className="font-mono text-xs bg-slate-50 border border-outline-variant/30 rounded-xl p-md overflow-x-auto max-h-64 custom-scrollbar text-slate-700">
                    {JSON.stringify(selectedActivityLog.before_data, null, 2) || 'N/A'}
                  </pre>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">After Data</p>
                  <pre className="font-mono text-xs bg-amber-50/40 border border-amber-100 rounded-xl p-md overflow-x-auto max-h-64 custom-scrollbar text-amber-900">
                    {JSON.stringify(selectedActivityLog.after_data, null, 2) || 'N/A'}
                  </pre>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-md border-t border-outline-variant/30 bg-surface-variant/10 flex justify-end">
              <button 
                onClick={() => setSelectedActivityLog(null)}
                className="px-xl py-2 rounded-lg font-bold bg-white border border-outline-variant hover:bg-slate-50 transition-colors text-on-surface"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
