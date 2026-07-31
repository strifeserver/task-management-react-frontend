import React, { useEffect, useState, useRef } from 'react';
import axiosLaravel from '../api/axiosLaravel';

const METHOD_COLORS = {
  GET:    'bg-indigo-50 text-indigo-600',
  POST:   'bg-emerald-50 text-emerald-600',
  PATCH:  'bg-amber-50 text-amber-600',
  PUT:    'bg-amber-50 text-amber-600',
  DELETE: 'bg-rose-50 text-rose-600',
};

const getVisiblePages = (current, total) => {
  let start = current <= 4 ? 1 : current - 1;
  if (start + 5 - 1 > total) start = Math.max(1, total - 5 + 1);
  const end = Math.min(total, start + 5 - 1);
  const range = [];
  for (let i = start; i <= end; i++) range.push(i);
  return range;
};

const SkeletonRows = ({ rows = 8 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="border-b border-outline-variant/10 bg-white">
        {[80, '30%', '40%', 60, 100].map((w, j) => (
          <td key={j} className="py-md px-md">
            <div className="h-4 bg-slate-200 rounded animate-pulse"
              style={{ width: typeof w === 'number' ? `${w}px` : w, animationDelay: `${i * 50}ms` }} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const ApiLogViewer = () => {
  const [logFiles,       setLogFiles]       = useState([]);
  const [selectedFile,   setSelectedFile]   = useState('');
  const [allEntries,     setAllEntries]     = useState([]);
  const [loadingFiles,   setLoadingFiles]   = useState(true);
  const [loadingEntries, setLoadingEntries] = useState(false);

  // ─── Filters ──────────────────────────────────────────────────────────
  const [methodFilter, setMethodFilter] = useState('all');
  const [urlFilter,    setUrlFilter]    = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // ─── Sorting ──────────────────────────────────────────────────────────
  const [sortBy,  setSortBy]  = useState('timestamp');
  const [sortDir, setSortDir] = useState('desc');

  // ─── Pagination ───────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(15);

  // ─── Expanded rows ────────────────────────────────────────────────────
  const [expandedRow, setExpandedRow] = useState(null);

  const debounceRef = useRef(null);

  useEffect(() => {
    fetchLogFiles();
  }, []);

  useEffect(() => {
    if (selectedFile) fetchEntries(selectedFile);
  }, [selectedFile]);

  // Reset page on filter change (debounced for text)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setCurrentPage(1), 300);
    return () => clearTimeout(debounceRef.current);
  }, [methodFilter, urlFilter, statusFilter]);

  useEffect(() => { setCurrentPage(1); }, [perPage, sortBy, sortDir]);

  const fetchLogFiles = async () => {
    setLoadingFiles(true);
    try {
      const res   = await axiosLaravel.get('/system/api-logs');
      const files = res.data?.result || [];
      setLogFiles(files);
      if (files.length > 0) setSelectedFile(files[0].filename);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFiles(false);
    }
  };

  const fetchEntries = async (filename) => {
    setLoadingEntries(true);
    setExpandedRow(null);
    setCurrentPage(1);
    try {
      const res = await axiosLaravel.get(`/system/api-logs/entries?filename=${filename}`);
      setAllEntries(res.data?.result || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleSort = (field) => {
    setSortDir(sortBy === field ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc');
    setSortBy(field);
  };

  // ─── Client-side filter + sort ────────────────────────────────────────
  const filtered = allEntries.filter((e) => {
    const mMethod = methodFilter === 'all' || e.method === methodFilter;
    const mUrl    = !urlFilter || e.url?.toLowerCase().includes(urlFilter.toLowerCase());
    const mStatus = !statusFilter || String(e.response_status).startsWith(statusFilter);
    return mMethod && mUrl && mStatus;
  });

  const sorted = [...filtered].sort((a, b) => {
    let va = a[sortBy] ?? ''; let vb = b[sortBy] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const totalRecords = sorted.length;
  const totalPages   = Math.ceil(totalRecords / perPage);
  const startIndex   = (currentPage - 1) * perPage;
  const paginated    = sorted.slice(startIndex, startIndex + perPage);
  const visiblePages = getVisiblePages(currentPage, totalPages);

  const SortIcon = ({ field }) => sortBy === field
    ? <span className="material-symbols-outlined text-[16px] text-primary">{sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}</span>
    : <span className="material-symbols-outlined text-[16px] opacity-20">swap_vert</span>;

  // Unique methods in loaded entries
  const availableMethods = ['all', ...Array.from(new Set(allEntries.map(e => e.method).filter(Boolean)))];

  return (
    <div className="space-y-lg">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-headline-lg font-bold text-on-surface">API Log Viewer</h2>
          <p className="text-body-md text-on-surface-variant">Trace route execution logs and raw payloads.</p>
        </div>
        {!loadingFiles && logFiles.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">folder_open</span>
            <select value={selectedFile} onChange={(e) => setSelectedFile(e.target.value)}
              className="px-md py-sm rounded-lg border border-outline-variant bg-white text-label-md font-bold focus:outline-none focus:ring-2 focus:ring-primary/20">
              {logFiles.map((f) => (
                <option key={f.filename} value={f.filename}>
                  {f.route_name} ({Math.round(f.size / 1024)} KB)
                </option>
              ))}
            </select>
            <button onClick={() => selectedFile && fetchEntries(selectedFile)}
              className="p-2 rounded-lg border border-outline-variant hover:bg-slate-50 transition-colors" title="Refresh">
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          </div>
        )}
      </div>

      {loadingFiles ? (
        <div className="flex justify-center py-xl">
          <span className="text-primary font-bold animate-pulse">Scanning log directory…</span>
        </div>
      ) : logFiles.length === 0 ? (
        <div className="glass-card p-xl rounded-3xl text-center bg-white">
          <span className="material-symbols-outlined text-[48px] opacity-20 block mb-md">folder_off</span>
          <p className="text-on-surface-variant">No API log files found.</p>
        </div>
      ) : (
        <div className="glass-card p-lg rounded-3xl shadow-sm space-y-md bg-white">
          {/* Controls */}
          <div className="flex justify-between items-center text-body-sm text-on-surface-variant/80">
            <div className="flex items-center gap-2">
              <span>Show</span>
              <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}
                className="px-sm py-xs border border-outline-variant/60 rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary text-xs">
                {[10,15,25,50,100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
              <span>entries</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-sm py-xs bg-slate-100 rounded-full font-mono">
                {filtered.length} / {allEntries.length} entries
              </span>
              <span className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-sm py-xs rounded-full font-medium">
                <span className="material-symbols-outlined text-[14px]">memory</span>Client-side filtering
              </span>
            </div>
          </div>

          {/* Table */}
          <div className="border border-outline-variant/30 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-body-sm border-collapse">
              <thead>
                <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold bg-white">
                  <th onClick={() => handleSort('timestamp')} className="py-sm px-md cursor-pointer select-none hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-1"><span>Timestamp</span><SortIcon field="timestamp" /></div>
                  </th>
                  <th onClick={() => handleSort('method')} className="py-sm px-md w-[90px] cursor-pointer select-none hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-1"><span>Method</span><SortIcon field="method" /></div>
                  </th>
                  <th onClick={() => handleSort('url')} className="py-sm px-md cursor-pointer select-none hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-1"><span>URL</span><SortIcon field="url" /></div>
                  </th>
                  <th onClick={() => handleSort('response_status')} className="py-sm px-md w-[100px] cursor-pointer select-none hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-1"><span>Status</span><SortIcon field="response_status" /></div>
                  </th>
                  <th className="py-sm px-md w-[110px] text-center">IP</th>
                </tr>
                <tr className="border-b border-outline-variant/10 bg-slate-50">
                  <th className="py-xs px-md">
                    <input type="text" value="" readOnly placeholder="All timestamps"
                      className="w-full px-sm py-xs text-xs rounded border border-outline-variant/30 bg-white/50 font-normal cursor-not-allowed opacity-50" />
                  </th>
                  <th className="py-xs px-md">
                    <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}
                      className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal">
                      {availableMethods.map(m => <option key={m} value={m}>{m === 'all' ? 'All Methods' : m}</option>)}
                    </select>
                  </th>
                  <th className="py-xs px-md">
                    <input type="text" placeholder="Filter URL…" value={urlFilter} onChange={(e) => setUrlFilter(e.target.value)}
                      className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal" />
                  </th>
                  <th className="py-xs px-md">
                    <input type="text" placeholder="e.g. 2xx, 4xx…" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal" />
                  </th>
                  <th className="py-xs px-md bg-slate-50" />
                </tr>
              </thead>
              <tbody>
                {loadingEntries ? (
                  <SkeletonRows rows={perPage} />
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-xl text-center text-on-surface-variant/60 bg-white">
                      <span className="material-symbols-outlined text-[36px] block mb-xs opacity-30">search_off</span>
                      No log entries match your filters.
                    </td>
                  </tr>
                ) : (
                  paginated.map((entry, idx) => {
                    const isSuccess = entry.response_status >= 200 && entry.response_status < 300;
                    const isExpanded = expandedRow === idx + startIndex;
                    return (
                      <React.Fragment key={idx + startIndex}>
                        <tr className={`border-b border-outline-variant/10 transition-colors cursor-pointer ${
                          isExpanded ? 'bg-primary-container/5' : 'hover:bg-slate-50/70 bg-white'
                        }`} onClick={() => setExpandedRow(isExpanded ? null : idx + startIndex)}>
                          <td className="py-md px-md font-mono text-xs text-on-surface-variant">
                            {new Date(entry.timestamp).toLocaleString()}
                          </td>
                          <td className="py-md px-md">
                            <span className={`px-sm py-xs rounded font-mono text-xs font-bold ${METHOD_COLORS[entry.method] || 'bg-slate-100 text-slate-600'}`}>
                              {entry.method}
                            </span>
                          </td>
                          <td className="py-md px-md font-mono text-xs text-on-surface max-w-xs truncate" title={entry.url}>{entry.url}</td>
                          <td className="py-md px-md">
                            <span className={`px-sm py-xs rounded font-mono text-xs font-bold ${
                              isSuccess ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            }`}>
                              {entry.response_status}
                            </span>
                          </td>
                          <td className="py-md px-md text-center font-mono text-xs text-on-surface-variant">{entry.ip}</td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50 border-b border-primary/10">
                            <td colSpan={5} className="px-lg py-md">
                              <div className="grid grid-cols-2 gap-md">
                                <div>
                                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Request Payload</p>
                                  <pre className="font-mono text-xs bg-white border border-outline-variant/30 rounded-xl p-md overflow-x-auto max-h-48 custom-scrollbar text-on-surface/80">
                                    {JSON.stringify(entry.request_body, null, 2) || 'Empty'}
                                  </pre>
                                </div>
                                <div>
                                  <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Response Body</p>
                                  <pre className={`font-mono text-xs border rounded-xl p-md overflow-x-auto max-h-48 custom-scrollbar ${
                                    isSuccess ? 'bg-emerald-50/40 border-emerald-100 text-emerald-900/80' : 'bg-rose-50/40 border-rose-100 text-rose-900/80'
                                  }`}>
                                    {JSON.stringify(entry.response_body, null, 2) || 'Empty'}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center pt-md border-t border-outline-variant/30 text-body-sm bg-white">
              <div className="text-on-surface-variant/80 text-xs">
                Showing <span className="font-bold text-on-surface">{startIndex + 1}</span> to{' '}
                <span className="font-bold text-on-surface">{Math.min(currentPage * perPage, totalRecords)}</span> of{' '}
                <span className="font-bold text-on-surface">{totalRecords}</span> entries
              </div>
              <div className="flex items-center gap-xs">
                <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                </button>
                {visiblePages.map(p => (
                  <button key={p} onClick={() => setCurrentPage(p)}
                    className={`w-8 h-8 rounded border font-medium text-xs transition-colors ${
                      currentPage === p ? 'bg-primary border-primary text-on-primary' : 'border-outline-variant hover:bg-slate-50 text-on-surface-variant'
                    }`}>{p}</button>
                ))}
                <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
