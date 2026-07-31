import React, { useEffect, useState, useRef } from 'react';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';

const ALLOWED_ROLES = ['admin'];
const SETTINGS_CACHE_KEY = 'lumina_app_settings';
const SETTINGS_CACHE_TTL = 5 * 60 * 1000;

const loadSettings = async () => {
  try {
    const raw = sessionStorage.getItem(SETTINGS_CACHE_KEY);
    if (raw) {
      const { data, ts } = JSON.parse(raw);
      if (Date.now() - ts < SETTINGS_CACHE_TTL) return data;
    }
  } catch (_) {}
  const res = await axiosLaravel.get('/settings?per_page=200&page=1');
  const data = res.data?.result?.data || [];
  try {
    sessionStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
  } catch (_) {}
  return data;
};

const getSetting = (rows, key, fallback = 50) => {
  const s = rows.find((r) => r.setting_name === key);
  return s ? parseInt(s.setting_value, 10) : fallback;
};

const StatusBadge = ({ status }) => {
  const styles = {
    sent:    'bg-emerald-50 text-emerald-700 border-emerald-100',
    pending: 'bg-amber-50 text-amber-700 border-amber-100',
    failed:  'bg-rose-50 text-rose-700 border-rose-100',
  };
  const dotStyles = {
    sent:    'bg-emerald-500',
    pending: 'bg-amber-500',
    failed:  'bg-rose-500',
  };
  const label = status ? status.toUpperCase() : 'UNKNOWN';

  return (
    <span className={`inline-flex items-center gap-1 px-sm py-xs rounded-full text-xs font-bold border ${styles[status] || 'bg-slate-100 text-slate-500'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotStyles[status] || 'bg-slate-400'}`} />
      {label}
    </span>
  );
};

export const EmailOutbox = () => {
  const { user } = useAuth();
  const isAdmin = user && ALLOWED_ROLES.includes(user.role);

  // ─── Data ─────────────────────────────────────────────────────────────
  const [logs,        setLogs]        = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [totalCount,  setTotalCount]  = useState(0);
  const [serverMeta,  setServerMeta]  = useState(null);

  // ─── Dynamic Mode ─────────────────────────────────────────────────────
  const [isServerMode, setIsServerMode] = useState(true);
  const [filteringMin, setFilteringMin] = useState(50);
  const serverModeRef = useRef(true);

  // ─── Filters ──────────────────────────────────────────────────────────
  const [sendToFilter,  setSendToFilter]  = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter,  setStatusFilter]  = useState('all');

  // ─── Pagination ───────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(10);

  // ─── Sorting ──────────────────────────────────────────────────────────
  const [sortBy,  setSortBy]  = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  // ─── Expanded Rows ────────────────────────────────────────────────────
  const [expandedRow, setExpandedRow] = useState(null);

  // ─── Refs ─────────────────────────────────────────────────────────────
  const initDoneRef = useRef(false);
  const debounceRef = useRef(null);

  // ─── Init ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      let fMin = 50;
      try {
        const rows = await loadSettings();
        if (cancelled) return;
        fMin = getSetting(rows, 'datatable_filtering_minimum');
        setFilteringMin(fMin);
      } catch (err) {}
      
      await doFetch({ page: 1, fMin, resetMode: true });
      if (!cancelled) initDoneRef.current = true;
    };
    init();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!initDoneRef.current) return;
    if (serverModeRef.current) {
      doFetch({ page: currentPage });
    }
  }, [currentPage, perPage, sortBy, sortDir]);

  useEffect(() => {
    if (!initDoneRef.current) return;
    setCurrentPage(1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (serverModeRef.current) doFetch({ page: 1 });
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [sendToFilter, subjectFilter, statusFilter]);

  useEffect(() => {
    if (initDoneRef.current) setCurrentPage(1);
  }, [perPage]);

  // ─── Core fetch ───────────────────────────────────────────────────────
  const doFetch = async ({ page = 1, fMin, resetMode = false } = {}) => {
    setLoading(true);
    const effectiveFMin = fMin ?? filteringMin;
    try {
      const params = new URLSearchParams({
        paginate: 'true',
        per_page: perPage,
        page,
        sort_by:  sortBy,
        sort_dir: sortDir,
      });
      if (sendToFilter)  params.append('send_to', sendToFilter);
      if (subjectFilter) params.append('subject', subjectFilter);
      if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);

      const res  = await axiosLaravel.get(`/system/email-outbox?${params}`);
      const data = res.data?.result?.data || [];
      const meta = res.data?.result?.meta || null;
      const total = meta?.total ?? 0;

      if (resetMode) {
        const serverMode = total >= effectiveFMin;
        setIsServerMode(serverMode);
        serverModeRef.current = serverMode;
        setTotalCount(total);

        if (!serverMode) {
          const allRes = await axiosLaravel.get('/system/email-outbox?paginate=false&per_page=10000');
          setLogs(allRes.data?.result?.data || []);
          setServerMeta(null);
          setTotalCount(allRes.data?.result?.data?.length ?? total);
          setLoading(false);
          return;
        }
      }

      setLogs(data);
      setServerMeta(meta);
      if (meta?.total !== undefined) setTotalCount(meta.total);
    } catch (err) {
      console.error('Email outbox fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => doFetch({ page: currentPage, resetMode: true });

  const handleSort = (field) => {
    setSortDir(sortBy === field ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc');
    setSortBy(field);
    setCurrentPage(1);
  };

  const handleDelete = async (id, to, subject) => {
    const { isConfirmed } = await Swal.fire({
      title: 'Delete Outbox Log?',
      html: `Delete log to <strong>${to}</strong> with subject: <br><span class="text-xs text-on-surface-variant">${subject}</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#ef4444',
    });
    if (!isConfirmed) return;
    try {
      await axiosLaravel.delete(`/system/email-outbox/${id}`);
      Swal.fire('Deleted', 'Outbox log entry deleted.', 'success');
      refreshData();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to delete.', 'error');
    }
  };

  const SortIcon = ({ field }) => sortBy === field
    ? <span className="material-symbols-outlined text-[16px] text-primary">{sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}</span>
    : <span className="material-symbols-outlined text-[16px] opacity-20 hover:opacity-50">swap_vert</span>;

  // ─── Client-side filter/sort ──────────────────────────────────────────
  const filteredLogs = isServerMode ? logs : logs.filter((log) => {
    const mt = log.send_to?.toLowerCase().includes(sendToFilter.toLowerCase());
    const ms = log.subject?.toLowerCase().includes(subjectFilter.toLowerCase());
    const mst = statusFilter === 'all' || log.status === statusFilter;
    return mt && ms && mst;
  });

  const sortedLogs = isServerMode ? filteredLogs : [...filteredLogs].sort((a, b) => {
    let va = a[sortBy] ?? ''; let vb = b[sortBy] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const columns = [
    { 
      key: 'send_to', 
      label: 'Send To', 
      filterable: true,
      renderCell: (row) => <span className="font-bold text-on-surface">{row.send_to}</span>
    },
    { 
      key: 'subject', 
      label: 'Subject', 
      filterable: true,
      cellClass: 'max-w-xs truncate text-on-surface-variant'
    },
    { 
      key: 'status', 
      label: 'Status', 
      widthClass: 'w-[130px]',
      filterable: true,
      filterType: 'select',
      filterOptions: [
        { value: 'all', label: 'All' },
        { value: 'sent', label: 'Sent' },
        { value: 'pending', label: 'Pending' },
        { value: 'failed', label: 'Failed' }
      ],
      renderCell: (row) => <StatusBadge status={row.status} /> 
    },
    {
      key: 'created_at',
      label: 'Sent At',
      widthClass: 'w-[180px]',
      filterable: false,
      renderCell: (row) => <span className="font-mono text-xs text-on-surface-variant">{new Date(row.created_at).toLocaleString()}</span>
    }
  ];

  const actions = isAdmin ? [
    {
      icon: 'delete',
      tooltip: 'Delete Log',
      colorClass: 'text-rose-600 hover:bg-rose-50',
      onClick: (row) => handleDelete(row.id, row.send_to, row.subject)
    }
  ] : [];

  const handleFilterChange = (key, value) => {
    if (key === 'send_to') setSendToFilter(value);
    if (key === 'subject') setSubjectFilter(value);
    if (key === 'status') setStatusFilter(value);
  };

  const currentFilters = {
    send_to: sendToFilter,
    subject: subjectFilter,
    status: statusFilter
  };

  const totalRecords = isServerMode ? (serverMeta?.total ?? totalCount) : sortedLogs.length;
  const startIndex   = (currentPage - 1) * perPage;
  const paginatedLogs = isServerMode ? sortedLogs : sortedLogs.slice(startIndex, startIndex + perPage);

  return (
    <div className="space-y-lg">
      <PageHeader
        title="Email Outbox"
        description="Trace outbound email transactions, templates, and delivery status logs."
        showActions={false}
        showCreate={false}
      />

      <DataTable 
        columns={columns}
        actions={actions}
        data={paginatedLogs}
        loading={loading}
        totalRecords={totalCount}
        currentPage={currentPage}
        perPage={perPage}
        onPageChange={setCurrentPage}
        onPerPageChange={setPerPage}
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={handleSort}
        filters={currentFilters}
        onFilterChange={handleFilterChange}
        isServerMode={isServerMode}
        onRefresh={refreshData}
        onRowClick={(row) => setExpandedRow(expandedRow === row.id ? null : row.id)}
        expandedRowId={expandedRow}
        renderExpandedRow={(row, totalCols) => (
          <tr className="bg-slate-50 border-b border-outline-variant/10">
            <td colSpan={totalCols} className="px-lg py-md">
              <div className="space-y-sm">
                <div className="flex justify-between items-center border-b border-outline-variant/30 pb-xs">
                  <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Email Payload Details</span>
                  {row.template && (
                    <span className="text-[11px] font-mono text-primary bg-primary/5 px-sm py-0.5 rounded">
                      Template ID: {row.template.identifier}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                  <div>
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block mb-xs">HTML Content</span>
                    <div className="bg-white border border-outline-variant/30 rounded-xl p-md text-sm text-on-surface-variant font-mono whitespace-pre-wrap max-h-60 overflow-y-auto custom-scrollbar"
                      dangerouslySetInnerHTML={{ __html: row.content || '<i>No body content</i>' }} />
                  </div>
                  <div className="space-y-md">
                    <div>
                      <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block mb-xs">Raw Parameters</span>
                      <pre className="bg-white border border-outline-variant/30 rounded-xl p-md text-xs font-mono text-on-surface-variant max-h-36 overflow-y-auto custom-scrollbar">
                        {row.raw_content ? JSON.stringify(JSON.parse(row.raw_content), null, 2) : '{}'}
                      </pre>
                    </div>
                    {row.remarks && (
                      <div>
                        <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block mb-xs">Error Remarks</span>
                        <div className="bg-rose-50/50 border border-rose-100 rounded-xl p-md text-xs font-mono text-rose-700">
                          {row.remarks}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="flex justify-between items-center mb-xs">
                        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">Raw Mailer Response</span>
                        <span className={`text-[10px] font-bold px-sm py-0.5 rounded-full ${
                          row.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {row.status === 'sent' ? '✓ SUCCESSFUL DELIVERY' : '✗ DELIVERY FAILED'}
                        </span>
                      </div>
                      <pre className={`border rounded-xl p-md text-xs font-mono max-h-40 overflow-y-auto custom-scrollbar whitespace-pre-wrap ${
                        row.status === 'sent' ? 'bg-white border-outline-variant/30 text-on-surface-variant' : 'bg-rose-50/50 border-rose-100 text-rose-800'
                      }`}>
                        {row.raw_response || 'No response details logged.'}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        )}
      />
    </div>
  );
};
