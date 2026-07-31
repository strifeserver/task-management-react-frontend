import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { DateRangePicker } from '../../components/DateRangePicker';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { showLoading, hideLoading } from '../../utils/swalLoading';

// ─── Constants ────────────────────────────────────────────────────────────────
const ALLOWED_ROLES = ['admin', 'manager'];
const SETTINGS_CACHE_KEY = 'lumina_app_settings';
const SETTINGS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// ─── Settings cache (sessionStorage) ─────────────────────────────────────────
const loadSettings = async () => {
  try {
    const raw = sessionStorage.getItem(SETTINGS_CACHE_KEY);
    if (raw) {
      const { data, ts } = JSON.parse(raw);
      if (Date.now() - ts < SETTINGS_CACHE_TTL) return data; // cache hit
    }
  } catch (_) {}

  const res  = await axiosLaravel.get('/settings?per_page=200&page=1');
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

const getFirstDayOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().split('T')[0];
};

const getLastDayOfMonth = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return d.toISOString().split('T')[0];
};

export const Users = () => {
  const { user } = useAuth();
  const isAllowed = user && ALLOWED_ROLES.includes(user.role);

  // ─── Settings / thresholds ────────────────────────────────────────────
  const [filteringMin,  setFilteringMin]  = useState(50);
  const [totalCount,    setTotalCount]    = useState(0);
  const [isServerMode,  setIsServerMode]  = useState(true);

  // ─── Data ─────────────────────────────────────────────────────────────
  const [users,      setUsers]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [serverMeta, setServerMeta] = useState(null);

  // ─── Filters ──────────────────────────────────────────────────────────
  const [filters, setFilters] = useState({
    name: '',
    email: '',
    role: 'all',
    status: 'all'
  });
  
  const [dateFrom, setDateFrom] = useState(getFirstDayOfMonth());
  const [dateTo,   setDateTo]   = useState(getLastDayOfMonth());

  // ─── Pagination ───────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(5);

  // ─── Sorting ──────────────────────────────────────────────────────────
  const [sortBy,      setSortBy]      = useState('name');
  const [sortDir,     setSortDir]     = useState('asc');

  // ─── Refs ─────────────────────────────────────────────────────────────
  const initDoneRef   = useRef(false);
  const debounceRef   = useRef(null);
  const serverModeRef = useRef(true);

  // ─── Modals ───────────────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'team_member',
    is_active: true
  });

  // ─── Handlers ─────────────────────────────────────────────────────────
  const handleDateChange = (type, value) => {
    if (type === 'from') setDateFrom(value);
    if (type === 'to') setDateTo(value);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSort = (field) => {
    let nextDir = 'asc';
    if (sortBy === field) {
      nextDir = sortDir === 'asc' ? 'desc' : 'asc';
    }
    setSortBy(field);
    setSortDir(nextDir);
    setCurrentPage(1);
  };

  // ─── PRIORITY INIT ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!isAllowed) return;

    let cancelled = false;

    const init = async () => {
      setLoading(true);

      let fMin = 50;
      try {
        const rows = await loadSettings();
        if (cancelled) return;
        fMin = getSetting(rows, 'datatable_filtering_minimum');
        setFilteringMin(fMin);
      } catch (err) {
        console.error('Settings load error:', err);
      }

      await doFetch({ page: 1, fMin, resetMode: true });

      if (!cancelled) initDoneRef.current = true;
    };

    init();
    return () => { cancelled = true; };
  }, [isAllowed]);

  // ─── Page change ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!initDoneRef.current || !isAllowed) return;
    if (serverModeRef.current) {
      doFetch({ page: currentPage });
    }
  }, [currentPage, perPage, sortBy, sortDir]);

  // ─── Filter changes (debounced) ──────────────────────────────────────
  useEffect(() => {
    if (!initDoneRef.current) return;
    setCurrentPage(1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (serverModeRef.current) doFetch({ page: 1 });
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [filters, dateFrom, dateTo]);

  useEffect(() => {
    if (initDoneRef.current) setCurrentPage(1);
  }, [perPage]);

  // ─── Core fetch function ───────────────────────────────────────────────
  const doFetch = async ({ page = 1, fMin, resetMode = false } = {}) => {
    setLoading(true);
    const effectiveFMin = fMin ?? filteringMin;

    try {
      const params = new URLSearchParams({ 
        paginate: 'true', 
        per_page: perPage, 
        page,
        sort_by: sortBy,
        sort_dir: sortDir
      });
      
      if (filters.name) params.append('name', filters.name);
      if (filters.email) params.append('email', filters.email);
      if (filters.role !== 'all') params.append('role', filters.role);
      if (filters.status === 'active') params.append('is_active', 'true');
      if (filters.status === 'disabled') params.append('is_active', 'false');
      
      if (dateFrom) params.append('date_from', dateFrom);
      if (dateTo) params.append('date_to', dateTo);

      const res   = await axiosLaravel.get(`/users?${params.toString()}`);
      const data  = res.data?.result?.data  || [];
      const meta  = res.data?.result?.meta  || null;
      const total = meta?.total ?? 0;

      if (resetMode) {
        const serverMode = total >= effectiveFMin;
        setIsServerMode(serverMode);
        serverModeRef.current = serverMode;
        setTotalCount(total);

        if (!serverMode) {
          const allRes = await axiosLaravel.get('/users?paginate=false&per_page=10000');
          setUsers(allRes.data?.result?.data || []);
          setServerMeta(null);
          setTotalCount(allRes.data?.result?.data?.length ?? total);
          setLoading(false);
          return;
        }
      }

      setUsers(data);
      setServerMeta(meta);
      if (meta?.total !== undefined) setTotalCount(meta.total);
    } catch (err) {
      console.error('Users fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => doFetch({ page: currentPage, resetMode: true });

  // ─── Client-side processing ───────────────────────────────────────────
  const filteredUsers = isServerMode
    ? users
    : users.filter((u) => {
        const matchName   = u.name.toLowerCase().includes(filters.name.toLowerCase());
        const matchEmail  = u.email.toLowerCase().includes(filters.email.toLowerCase());
        const matchRole   = filters.role === 'all' || u.role === filters.role;
        const matchStatus = filters.status === 'all'
          || (filters.status === 'active'   && u.is_active)
          || (filters.status === 'disabled' && !u.is_active);
        
        let matchDate = true;
        if (dateFrom && u.created_at) {
          matchDate = matchDate && u.created_at.split('T')[0] >= dateFrom;
        }
        if (dateTo && u.created_at) {
          matchDate = matchDate && u.created_at.split('T')[0] <= dateTo;
        }

        return matchName && matchEmail && matchRole && matchStatus && matchDate;
      });

  const sortedUsers = isServerMode
    ? filteredUsers
    : [...filteredUsers].sort((a, b) => {
        let valA = a[sortBy] ?? '';
        let valB = b[sortBy] ?? '';

        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();

        if (valA < valB) return sortDir === 'asc' ? -1 : 1;
        if (valA > valB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });

  const totalRecords   = isServerMode ? (serverMeta?.total ?? totalCount) : sortedUsers.length;
  const startIndex     = (currentPage - 1) * perPage;
  const paginatedUsers = isServerMode
    ? sortedUsers
    : sortedUsers.slice(startIndex, startIndex + perPage);

  // ─── CRUD handlers ────────────────────────────────────────────────────
  const handleSubmitUser = async (e) => {
    e.preventDefault();
    if (editingUserId) {
      // Update User
      if (!form.name || !form.email) return;
      setShowModal(false);
      showLoading('Updating user...');
      try {
        const payload = { name: form.name, email: form.email, role: form.role, is_active: form.is_active };
        await axiosLaravel.patch(`/users/${editingUserId}`, payload);
        hideLoading();
        Swal.fire('Success', 'User updated successfully.', 'success');
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Failed', err.response?.data?.message || 'Error updating user.', 'error');
      }
    } else {
      // Create User
      if (!form.name || !form.email || !form.password) return;
      setShowModal(false);
      showLoading('Creating user...');
      try {
        await axiosLaravel.post('/users', { 
          name: form.name, 
          email: form.email, 
          password: form.password, 
          role: form.role 
        });
        hideLoading();
        Swal.fire('Success', 'User created successfully.', 'success');
        setForm({ name: '', email: '', password: '', role: 'team_member', is_active: true });
        refreshData();
      } catch (err) {
        hideLoading();
        Swal.fire('Failed', err.response?.data?.message || 'Error creating user.', 'error');
      }
    }
  };

  const openCreateModal = () => {
    setEditingUserId(null);
    setForm({ name: '', email: '', password: '', role: 'team_member', is_active: true });
    setShowModal(true);
  };

  const openEditModal = (u) => {
    setEditingUserId(u.id); 
    setForm({
      name: u.name,
      email: u.email,
      password: '', // we don't edit password here
      role: u.role,
      is_active: u.is_active
    });
    setShowModal(true);
  };

  const handleDeleteUser = async (id, userName) => {
    const result = await Swal.fire({
      title: 'Are you sure?', text: `Delete user "${userName}"? This cannot be undone.`,
      icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete!'
    });
    if (result.isConfirmed) {
      try {
        await axiosLaravel.delete(`/users/${id}`);
        Swal.fire('Deleted!', 'User has been deleted.', 'success');
        refreshData();
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Unauthorized action.', 'error');
      }
    }
  };

  // ─── Import / Export ──────────────────────────────────────────────────
  const [isImporting, setIsImporting] = useState(false);

  const handleExport = async () => {
    Swal.fire({
      title: 'Exporting...',
      text: 'Please wait while we generate your file.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const params = new URLSearchParams();
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo)   params.append('date_to', dateTo);
    const queryString = params.toString() ? `?${params.toString()}` : '';

    try {
      const res = await axiosLaravel.get(`/export/users${queryString}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `users_export_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      Swal.close();
    } catch (err) {
      Swal.fire('Failed', 'Failed to export users.', 'error');
    }
  };

  const handleDownloadTemplate = async () => {
    Swal.fire({
      title: 'Downloading...',
      text: 'Please wait while we prepare the template.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const res = await axiosLaravel.get('/import-template/users', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'users_import_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      Swal.close();
    } catch (err) {
      Swal.fire('Failed', 'Failed to download template.', 'error');
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setIsImporting(true);
    
    Swal.fire({
      title: 'Importing...',
      text: 'Please wait while we process your file.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const res = await axiosLaravel.post('/import/users', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const data = res.data?.result;
      let msg = `Successfully imported ${data.imported} users.`;
      if (data.failed > 0) {
        msg += `\nFailed to import ${data.failed} rows.`;
      }
      Swal.fire(data.failed > 0 ? 'Partial Success' : 'Success', msg, data.failed > 0 ? 'warning' : 'success');
      refreshData();
    } catch (err) {
      Swal.fire('Failed', err.response?.data?.message || 'Failed to import users.', 'error');
    } finally {
      setIsImporting(false);
      if (e.target) e.target.value = '';
    }
  };

  if (!isAllowed) {
    return (
      <div className="flex flex-col items-center justify-center py-2xl text-center gap-md">
        <span className="material-symbols-outlined text-[56px] text-error/50">lock</span>
        <h2 className="text-headline-md font-bold text-on-surface">Access Restricted</h2>
        <p className="text-body-md text-on-surface-variant">You don't have permission to view user management.</p>
      </div>
    );
  }

  // ─── DataTable Configuration ──────────────────────────────────────────
  const columns = [
    { 
      key: 'name', 
      label: 'Name', 
      sortable: true, 
      filterable: true, 
      filterType: 'text',
      placeholder: isServerMode ? 'Search name (server)…' : 'Filter Name…',
      cellClass: 'font-bold text-on-surface'
    },
    { 
      key: 'email', 
      label: 'Email', 
      sortable: true, 
      filterable: true, 
      filterType: 'text',
      placeholder: isServerMode ? 'Search email (server)…' : 'Filter Email…',
      cellClass: 'text-on-surface-variant'
    },
    { 
      key: 'role', 
      label: 'Role', 
      sortable: true, 
      filterable: true, 
      filterType: 'select',
      widthClass: 'w-[160px]',
      filterOptions: [
        { label: 'All Roles', value: 'all' },
        { label: 'Admin', value: 'admin' },
        { label: 'Manager', value: 'manager' },
        { label: 'Team Member', value: 'team_member' }
      ],
      renderCell: (row) => (
        <span className={`text-label-sm px-sm py-xs rounded-full uppercase font-mono ${
          row.role === 'admin'   ? 'bg-indigo-50 text-indigo-600' :
          row.role === 'manager' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-600'
        }`}>{row.role}</span>
      )
    },
    { 
      key: 'is_active', 
      label: 'Status', 
      sortable: true, 
      filterable: true, 
      filterType: 'select',
      widthClass: 'w-[140px]',
      filterOptions: [
        { label: 'All Status', value: 'all' },
        { label: 'Active', value: 'active' },
        { label: 'Disabled', value: 'disabled' }
      ],
      renderCell: (row) => (
        <span className={`text-label-sm font-mono px-sm py-xs rounded-full ${
          row.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
        }`}>{row.is_active ? 'Active' : 'Disabled'}</span>
      )
    }
  ];

  const actions = [
    {
      icon: 'edit',
      tooltip: 'Edit',
      colorClass: 'text-primary hover:bg-primary-container',
      onClick: openEditModal
    },
    {
      icon: 'delete',
      tooltip: 'Delete',
      colorClass: 'text-rose-600 hover:bg-rose-50',
      onClick: (row) => handleDeleteUser(row.id, row.name)
    }
  ];

  // ───────────────────────────────────────────────────────────────────────
  // Render
  // ───────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-lg">
      <PageHeader
        title="Users Management"
        description="Manage workspace accounts and active status details."
        createLabel="Create"
        onCreate={openCreateModal}
        showActions={true}
        showTemplate={true}
        showImport={true}
        showExport={true}
        showCreate={isAllowed}
        onDownloadTemplate={handleDownloadTemplate}
        onExport={handleExport}
        onImportFile={handleFileChange}
        isImporting={isImporting}
      >
        <DateRangePicker 
          dateFrom={dateFrom} 
          dateTo={dateTo} 
          onDateChange={handleDateChange} 
        />
      </PageHeader>

      <DataTable 
        columns={columns}
        actions={actions}
        data={paginatedUsers}
        loading={loading}
        totalRecords={totalRecords}
        currentPage={currentPage}
        perPage={perPage}
        onPageChange={setCurrentPage}
        onPerPageChange={setPerPage}
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={handleSort}
        filters={filters}
        onFilterChange={handleFilterChange}
        isServerMode={isServerMode}
      />

      {/* ── Dynamic Form Modal ─────────────────────────────────────── */}
      {showModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-[9999] p-md">
          <div className="glass-card rounded-3xl p-xl w-full max-w-md shadow-lg bg-white">
            <h3 className="text-headline-md font-bold text-primary mb-md">
              {editingUserId ? 'Edit User' : 'Create User'}
            </h3>
            <form onSubmit={handleSubmitUser} className="space-y-md">
              <div>
                <label className="block text-label-md font-bold mb-xs">Full Name</label>
                <input type="text" required value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. John Doe" />
              </div>
              <div>
                <label className="block text-label-md font-bold mb-xs">Email Address</label>
                <input type="email" required value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. john@test.com" />
              </div>
              
              {!editingUserId && (
                <div>
                  <label className="block text-label-md font-bold mb-xs">Password</label>
                  <input type="password" required value={form.password} onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="Min 8 characters" />
                </div>
              )}

              <div>
                <label className="block text-label-md font-bold mb-xs">Role</label>
                <select value={form.role} onChange={(e) => setForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white focus:outline-none focus:ring-2 focus:ring-primary/20">
                  <option value="team_member">Team Member</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {!!editingUserId && (
                <div>
                  <label className="block text-label-md font-bold mb-xs">Status</label>
                  <select value={form.is_active ? 'active' : 'disabled'} onChange={(e) => setForm(f => ({ ...f, is_active: e.target.value === 'active' }))}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white focus:outline-none focus:ring-2 focus:ring-primary/20">
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
                <button type="button" onClick={() => setShowModal(false)}
                  className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50">Cancel</button>
                <button type="submit"
                  className="px-md py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110">
                  {editingUserId ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}
    </div>
  );
};
