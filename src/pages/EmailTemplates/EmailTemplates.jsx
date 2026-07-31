import React, { useEffect, useState, useRef } from 'react';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../../utils/swalLoading';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { FormModal } from './FormModal';
import { TestEmailModal } from './TestEmailModal';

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

const StatusBadge = ({ enabled }) => (
  <span className={`inline-flex items-center gap-1 px-sm py-xs rounded-full text-xs font-bold ${
    enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
  }`}>
    <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-slate-400'}`} />
    {enabled ? 'Enabled' : 'Disabled'}
  </span>
);

const EMPTY_FORM = {
  identifier: '', name: '', title: '', email: '',
  subject: '', content: '', auto_reply: false, is_enabled: true,
};

export const EmailTemplates = () => {
  const { user } = useAuth();
  const isAdmin = user && ALLOWED_ROLES.includes(user.role);

  // ─── Data ─────────────────────────────────────────────────────────────
  const [templates,    setTemplates]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [totalCount,   setTotalCount]   = useState(0);
  const [serverMeta,   setServerMeta]   = useState(null);

  // ─── Dynamic Mode ─────────────────────────────────────────────────────
  const [isServerMode, setIsServerMode] = useState(true);
  const [filteringMin, setFilteringMin] = useState(50);
  const serverModeRef  = useRef(true);

  // ─── Filters ──────────────────────────────────────────────────────────
  const [nameFilter,       setNameFilter]       = useState('');
  const [identifierFilter, setIdentifierFilter] = useState('');
  const [subjectFilter,    setSubjectFilter]    = useState('');
  const [statusFilter,     setStatusFilter]     = useState('all');

  // ─── Pagination ───────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(10);

  // ─── Sorting ──────────────────────────────────────────────────────────
  const [sortBy,  setSortBy]  = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  // ─── Refs ─────────────────────────────────────────────────────────────
  const initDoneRef = useRef(false);
  const debounceRef = useRef(null);

  // ─── Modal ────────────────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form,      setForm]      = useState(EMPTY_FORM);

  // ─── Expanded rows ────────────────────────────────────────────────────
  const [expandedRow, setExpandedRow] = useState(null);

  // ─── Test Email modal ─────────────────────────────────────────────────
  const [testModal, setTestModal] = useState(null);  // { id, name, identifier }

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
    if (serverModeRef.current) doFetch({ page: currentPage });
  }, [currentPage, perPage, sortBy, sortDir]);

  useEffect(() => {
    if (!initDoneRef.current) return;
    setCurrentPage(1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (serverModeRef.current) doFetch({ page: 1 });
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [nameFilter, identifierFilter, subjectFilter, statusFilter]);

  useEffect(() => { if (initDoneRef.current) setCurrentPage(1); }, [perPage]);

  // ─── Core fetch ───────────────────────────────────────────────────────
  const doFetch = async ({ page = 1, fMin, resetMode = false } = {}) => {
    setLoading(true);
    const effectiveFMin = fMin ?? filteringMin;
    try {
      const params = new URLSearchParams({
        paginate: 'true', per_page: perPage, page,
        sort_by: sortBy, sort_dir: sortDir,
      });
      if (nameFilter)       params.append('name',       nameFilter);
      if (identifierFilter) params.append('identifier', identifierFilter);
      if (subjectFilter)    params.append('subject',    subjectFilter);
      if (statusFilter === 'enabled')  params.append('is_enabled', 'true');
      if (statusFilter === 'disabled') params.append('is_enabled', 'false');

      const res   = await axiosLaravel.get(`/system/email-templates?${params.toString()}`);
      const data  = res.data?.result?.data || [];
      const meta  = res.data?.result?.meta || null;
      const total = meta?.total ?? 0;

      if (resetMode) {
        const serverMode = total >= effectiveFMin;
        setIsServerMode(serverMode);
        serverModeRef.current = serverMode;
        setTotalCount(total);

        if (!serverMode) {
          const allRes = await axiosLaravel.get('/system/email-templates?paginate=false&per_page=10000');
          setTemplates(allRes.data?.result?.data || []);
          setServerMeta(null);
          setTotalCount(allRes.data?.result?.data?.length ?? total);
          setLoading(false);
          return;
        }
      }

      setTemplates(data);
      setServerMeta(meta);
      if (meta?.total !== undefined) setTotalCount(meta.total);
    } catch (err) {
      console.error('Email templates fetch error:', err);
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

  // ─── Client-side filter + sort ────────────────────────────────────────
  const filteredTemplates = isServerMode ? templates : templates.filter((t) => {
    const mn  = t.name?.toLowerCase().includes(nameFilter.toLowerCase());
    const mi  = t.identifier?.toLowerCase().includes(identifierFilter.toLowerCase());
    const ms  = t.subject?.toLowerCase().includes(subjectFilter.toLowerCase());
    const mst = statusFilter === 'all'
      || (statusFilter === 'enabled' && t.is_enabled)
      || (statusFilter === 'disabled' && !t.is_enabled);
    return mn && mi && ms && mst;
  });

  const sortedTemplates = isServerMode ? filteredTemplates : [...filteredTemplates].sort((a, b) => {
    let va = a[sortBy] ?? ''; let vb = b[sortBy] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const columns = [
    { 
      key: 'name', 
      label: 'Name', 
      filterable: true,
      renderCell: (row) => <span className="font-bold text-on-surface">{row.name}</span>
    },
    { 
      key: 'identifier', 
      label: 'Identifier', 
      filterable: true,
      renderCell: (row) => <span className="font-mono text-xs text-primary bg-primary/5 px-sm py-xs rounded">{row.identifier}</span>
    },
    { key: 'subject', label: 'Subject', filterable: true, cellClass: 'text-on-surface-variant' },
    { 
      key: 'is_enabled', 
      label: 'Status', 
      widthClass: 'w-[120px]',
      filterable: true,
      filterType: 'select',
      filterOptions: [
        { value: 'all', label: 'All' },
        { value: 'enabled', label: 'Enabled' },
        { value: 'disabled', label: 'Disabled' }
      ],
      renderCell: (row) => <StatusBadge enabled={row.is_enabled} /> 
    },
    {
      key: 'auto_reply',
      label: 'Auto Reply',
      widthClass: 'w-[100px]',
      cellClass: 'text-center',
      sortable: false,
      filterable: false,
      renderCell: (row) => (
        <span className={`material-symbols-outlined text-[18px] ${row.auto_reply ? 'text-emerald-500' : 'text-slate-300'}`}>
          {row.auto_reply ? 'check_circle' : 'cancel'}
        </span>
      )
    }
  ];



  const handleFilterChange = (key, value) => {
    if (key === 'name') setNameFilter(value);
    if (key === 'identifier') setIdentifierFilter(value);
    if (key === 'subject') setSubjectFilter(value);
    if (key === 'is_enabled') setStatusFilter(value);
  };

  const currentFilters = {
    name: nameFilter,
    identifier: identifierFilter,
    subject: subjectFilter,
    is_enabled: statusFilter
  };

  const totalRecords = isServerMode ? (serverMeta?.total ?? totalCount) : sortedTemplates.length;
  const startIndex   = (currentPage - 1) * perPage;
  const paginated    = isServerMode ? sortedTemplates : sortedTemplates.slice(startIndex, startIndex + perPage);

  // ─── CRUD handlers ────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    showLoading('Saving changes...');
    if (editingId) {
      // Update
      try {
        await axiosLaravel.patch(`/system/email-templates/${editingId}`, form);
        Swal.fire('Success', 'Email template updated.', 'success');
        setShowModal(false);
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Error', err.response?.data?.message || 'Failed to update template.', 'error');
      }
    } else {
      // Create
      try {
        await axiosLaravel.post('/system/email-templates', form);
        Swal.fire('Success', 'Email template created.', 'success');
        setShowModal(false);
        setForm(EMPTY_FORM);
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Error', err.response?.data?.message || 'Failed to create template.', 'error');
      }
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (t) => {
    setEditingId(t.id);
    setForm({
      identifier: t.identifier, // added identifier for edit form payload parity
      name: t.name, title: t.title, email: t.email,
      subject: t.subject, content: t.content,
      auto_reply: t.auto_reply, is_enabled: t.is_enabled,
    });
    setShowModal(true);
  };

  const handleDelete = async (id, name) => {
    const { isConfirmed } = await Swal.fire({
      title: 'Delete Template?',
      text: `"${name}" will be permanently removed.`,
      icon: 'warning', showCancelButton: true,
      confirmButtonText: 'Delete', confirmButtonColor: '#ef4444',
    });
    if (!isConfirmed) return;
    try {
      await axiosLaravel.delete(`/system/email-templates/${id}`);
      Swal.fire('Deleted', 'Email template removed.', 'success');
      refreshData();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to delete.', 'error');
    }
  };

  // ─── Test Email ───────────────────────────────────────────────────────
  const openTestModal = (t) => {
    setTestModal({ id: t.id, name: t.name, identifier: t.identifier });
  };

  const actions = isAdmin ? [
    {
      icon: 'send',
      tooltip: 'Send Test Email',
      colorClass: 'text-indigo-500 hover:bg-indigo-50',
      onClick: openTestModal
    },
    {
      icon: 'edit',
      tooltip: 'Edit',
      colorClass: 'text-primary hover:bg-primary-container',
      onClick: openEdit
    },
    {
      icon: 'delete',
      tooltip: 'Delete',
      colorClass: 'text-rose-600 hover:bg-rose-50',
      onClick: (row) => handleDelete(row.id, row.name)
    }
  ] : [];



  return (
    <div className="space-y-lg">
      <PageHeader
        title="Email Templates"
        description="Manage notification and automation email templates."
        createLabel="New Template"
        onCreate={isAdmin ? openCreate : null}
        showCreate={isAdmin}
      />

      <DataTable 
        columns={columns}
        actions={actions}
        data={paginated}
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
        onRowClick={(row) => setExpandedRow(expandedRow === row.id ? null : row.id)}
        expandedRowId={expandedRow}
        renderExpandedRow={(row, totalCols) => (
          <tr className="bg-slate-50 border-b border-outline-variant/10">
            <td colSpan={totalCols} className="px-lg py-md">
              <div className="space-y-xs">
                <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Email Content Preview</p>
                <div className="bg-white border border-outline-variant/30 rounded-xl p-md text-sm text-on-surface-variant font-mono whitespace-pre-wrap max-h-40 overflow-y-auto custom-scrollbar">
                  {row.content || 'No content'}
                </div>
                <p className="text-xs text-on-surface-variant">
                  Recipient: <span className="font-bold">{row.email}</span> &nbsp;|&nbsp;
                  Title: <span className="font-bold">{row.title}</span>
                </p>
              </div>
            </td>
          </tr>
        )}
      />

      {/* ══════════════════════════════════════════════════════════════════
          Test Email Modal
      ══════════════════════════════════════════════════════════════════ */}
      <TestEmailModal testModal={testModal} setTestModal={setTestModal} />

      {/* ── Dynamic Form Modal ── */}
      <FormModal 
        showModal={showModal}
        setShowModal={setShowModal}
        editingId={editingId}
        form={form}
        setForm={setForm}
        handleSubmit={handleSubmit}
      />
    </div>
  );
};
