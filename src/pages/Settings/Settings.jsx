import React, { useEffect, useState, useRef } from 'react';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../../utils/swalLoading';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { FormModal } from './FormModal';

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

const EMPTY_FORM = { setting_name: '', setting_value: '', description: '' };

export const Settings = () => {
  const { user } = useAuth();
  const isAdmin = user && ALLOWED_ROLES.includes(user.role);

  // ─── Data ─────────────────────────────────────────────────────────────
  const [settings,   setSettings]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [serverMeta, setServerMeta] = useState(null);

  // ─── Dynamic Mode ─────────────────────────────────────────────────────
  const [isServerMode, setIsServerMode] = useState(true);
  const [filteringMin, setFilteringMin] = useState(50);
  const serverModeRef = useRef(true);

  // ─── Filters ──────────────────────────────────────────────────────────
  const [keyFilter,  setKeyFilter]  = useState('');
  const [valFilter,  setValFilter]  = useState('');
  const [descFilter, setDescFilter] = useState('');

  // ─── Pagination ───────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(10);

  // ─── Sorting ──────────────────────────────────────────────────────────
  const [sortBy,  setSortBy]  = useState('setting_name');
  const [sortDir, setSortDir] = useState('asc');

  // ─── Refs ─────────────────────────────────────────────────────────────
  const initDoneRef = useRef(false);
  const debounceRef = useRef(null);

  // ─── Modals ───────────────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // ─── INIT ─────────────────────────────────────────────────────────────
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
  }, [keyFilter, valFilter, descFilter]);

  useEffect(() => {
    if (initDoneRef.current) setCurrentPage(1);
  }, [perPage]);

  // ─── Core Fetch ───────────────────────────────────────────────────────
  const doFetch = async ({ page = 1, fMin, resetMode = false } = {}) => {
    setLoading(true);
    const effectiveFMin = fMin ?? filteringMin;
    try {
      const params = new URLSearchParams({
        paginate: 'true', per_page: perPage, page,
        sort_by:  sortBy, sort_dir: sortDir,
      });
      if (keyFilter)  params.append('setting_name',  keyFilter);
      if (valFilter)  params.append('setting_value', valFilter);
      if (descFilter) params.append('description',   descFilter);

      const res  = await axiosLaravel.get(`/settings?${params.toString()}`);
      const data = res.data?.result?.data || [];
      const meta = res.data?.result?.meta || null;
      const total = meta?.total ?? 0;

      if (resetMode) {
        const serverMode = total >= effectiveFMin;
        setIsServerMode(serverMode);
        serverModeRef.current = serverMode;
        setTotalCount(total);

        if (!serverMode) {
          const allRes = await axiosLaravel.get('/settings?paginate=false&per_page=10000');
          setSettings(allRes.data?.result?.data || []);
          setServerMeta(null);
          setTotalCount(allRes.data?.result?.data?.length ?? total);
          setLoading(false);
          return;
        }
      }

      setSettings(data);
      setServerMeta(meta);
      if (meta?.total !== undefined) setTotalCount(meta.total);
    } catch (err) {
      console.error('Settings fetch error:', err);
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

  // ─── Handlers ─────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    showLoading('Saving changes...');
    if (editingId) {
      try {
        await axiosLaravel.patch(`/settings/${editingId}`, {
          setting_value: form.setting_value,
          description:   form.description,
        });
        Swal.fire('Success', 'Configuration updated successfully.', 'success');
        setEditingId(null);
        setShowModal(false);
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Error', err.response?.data?.message || 'Failed to update setting.', 'error');
      }
    } else {
      if (!form.setting_name || !form.setting_value) return;
      try {
        await axiosLaravel.post('/settings', {
          setting_name:  form.setting_name,
          setting_value: form.setting_value,
          description:   form.description,
        });
        Swal.fire('Success', 'Setting created successfully.', 'success');
        setShowModal(false);
        setForm(EMPTY_FORM);
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Error', err.response?.data?.message || 'Failed to create setting.', 'error');
      }
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (s) => {
    setEditingId(s.id);
    setForm({
      setting_name: s.setting_name,
      setting_value: s.setting_value,
      description: s.description || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id, name) => {
    const { isConfirmed } = await Swal.fire({
      title: 'Delete Setting?',
      text: `"${name}" will be permanently removed.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#ef4444',
    });
    if (!isConfirmed) return;
    try {
      await axiosLaravel.delete(`/settings/${id}`);
      Swal.fire('Deleted', 'Setting removed.', 'success');
      refreshData();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to delete.', 'error');
    }
  };

  // ─── Filter/Sort Client ───────────────────────────────────────────────
  const filteredSettings = isServerMode ? settings : settings.filter((s) => {
    const mk = s.setting_name?.toLowerCase().includes(keyFilter.toLowerCase());
    const mv = s.setting_value?.toLowerCase().includes(valFilter.toLowerCase());
    const md = s.description?.toLowerCase().includes(descFilter.toLowerCase());
    return mk && mv && md;
  });

  const sortedSettings = isServerMode ? filteredSettings : [...filteredSettings].sort((a, b) => {
    let va = a[sortBy] ?? ''; let vb = b[sortBy] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const totalRecordsToUse = isServerMode ? (serverMeta?.total ?? totalCount) : sortedSettings.length;
  const startIndex = (currentPage - 1) * perPage;
  const paginatedSettings = isServerMode ? sortedSettings : sortedSettings.slice(startIndex, startIndex + perPage);

  // ─── Table Configuration ──────────────────────────────────────────────
  const columns = [
    {
      key: 'setting_name',
      label: 'Setting Key',
      sortable: true,
      render: (val) => <span className="font-mono text-primary font-bold">{val}</span>
    },
    {
      key: 'setting_value',
      label: 'Value',
      sortable: true,
      render: (val) => <span className="font-mono max-w-[200px] truncate block">{val}</span>
    },
    {
      key: 'description',
      label: 'Description',
      sortable: true,
      render: (val) => val ? val : <span className="opacity-40 italic">No description</span>
    }
  ];

  const actions = isAdmin ? [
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
      onClick: (row) => handleDelete(row.id, row.setting_name)
    }
  ] : [];

  const handleFilterChange = (key, value) => {
    if (key === 'setting_name') setKeyFilter(value);
    if (key === 'setting_value') setValFilter(value);
    if (key === 'description') setDescFilter(value);
  };

  const currentFilters = {
    setting_name: keyFilter,
    setting_value: valFilter,
    description: descFilter
  };

  return (
    <div className="space-y-lg">
      <PageHeader
        title="System Settings"
        description="View and modify global environment thresholds."
        createLabel="New Setting"
        onCreate={isAdmin ? openCreate : null}
        showCreate={isAdmin}
      />

      <DataTable 
        columns={columns}
        actions={actions}
        data={paginatedSettings}
        loading={loading}
        totalRecords={totalRecordsToUse}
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
      />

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
