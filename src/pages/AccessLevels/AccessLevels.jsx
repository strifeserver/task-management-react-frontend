import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';

const MODULES = ['Users', 'Teams', 'Tasks', 'Email Templates', 'Email Outbox', 'Access Levels', 'Settings'];
const SETTINGS_CACHE_KEY = 'lumina_app_settings';
const SETTINGS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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

const getVisiblePages = (current, total) => {
  let start = current <= 4 ? 1 : current - 1;
  if (start + 5 - 1 > total) start = Math.max(1, total - 5 + 1);
  const end = Math.min(total, start + 5 - 1);
  const range = [];
  for (let i = start; i <= end; i++) range.push(i);
  return range;
};

const SkeletonRows = ({ cols, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="border-b border-outline-variant/10 bg-white">
        {Array.from({ length: cols }).map((__, j) => (
          <td key={j} className="py-md px-md">
            <div className="h-4 bg-slate-200 rounded animate-pulse"
              style={{ width: `${60 + (j % 3) * 20}%`, animationDelay: `${i * 50}ms` }} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const AccessLevels = () => {
  const { user } = useAuth();
  const isAllowed = user && ['admin', 'manager'].includes(user.role);

  // ─── Data State ───────────────────────────────────────────────────────
  const [accessLevels, setAccessLevels] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [totalCount, setTotalCount]     = useState(0);
  const [serverMeta, setServerMeta]     = useState(null);

  // ─── Dynamic Mode ─────────────────────────────────────────────────────
  const [isServerMode, setIsServerMode] = useState(true);
  const [filteringMin, setFilteringMin] = useState(50);
  const serverModeRef = useRef(true);

  // ─── Filters & Pagination ─────────────────────────────────────────────
  const [nameFilter, setNameFilter]   = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage]         = useState(10);
  const [sortBy, setSortBy]           = useState('id');
  const [sortDir, setSortDir]         = useState('asc');

  // ─── Modals & Form State ──────────────────────────────────────────────
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal]     = useState(false);
  const [editingId, setEditingId]             = useState(null);
  const [name, setName]                       = useState('');
  const [permissions, setPermissions]         = useState({});

  const initDoneRef = useRef(false);
  const debounceRef = useRef(null);

  // ─── Initialization ───────────────────────────────────────────────────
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
      } catch (err) {}
      
      await doFetch({ page: 1, fMin, resetMode: true });
      if (!cancelled) initDoneRef.current = true;
    };
    init();
    return () => { cancelled = true; };
  }, [isAllowed]);

  // ─── Effect: Page / Sort Change ───────────────────────────────────────
  useEffect(() => {
    if (!initDoneRef.current || !isAllowed) return;
    if (serverModeRef.current) {
      doFetch({ page: currentPage });
    }
  }, [currentPage, perPage, sortBy, sortDir]);

  // ─── Effect: Filter Change (Debounced) ────────────────────────────────
  useEffect(() => {
    if (!initDoneRef.current) return;
    setCurrentPage(1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (serverModeRef.current) doFetch({ page: 1 });
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [nameFilter]);

  useEffect(() => {
    if (initDoneRef.current) setCurrentPage(1);
  }, [perPage]);

  // ─── Fetch Logic ──────────────────────────────────────────────────────
  const doFetch = async ({ page = 1, fMin, resetMode = false } = {}) => {
    setLoading(true);
    const effectiveFMin = fMin ?? filteringMin;
    try {
      const params = new URLSearchParams({
        paginate: 'true',
        per_page: perPage,
        page,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      if (nameFilter) params.append('name', nameFilter);

      const res = await axiosLaravel.get(`/system/access-levels?${params}`);
      const data = res.data?.result?.data || [];
      const meta = res.data?.result?.meta || null;
      const total = meta?.total ?? 0;

      if (resetMode) {
        const serverMode = total >= effectiveFMin;
        setIsServerMode(serverMode);
        serverModeRef.current = serverMode;
        setTotalCount(total);

        if (!serverMode) {
          const allRes = await axiosLaravel.get('/system/access-levels?paginate=false&per_page=10000');
          setAccessLevels(allRes.data?.result?.data || []);
          setServerMeta(null);
          setTotalCount(allRes.data?.result?.data?.length ?? total);
          setLoading(false);
          return;
        }
      }

      setAccessLevels(data);
      setServerMeta(meta);
      if (meta?.total !== undefined) setTotalCount(meta.total);
    } catch (err) {
      console.error('Access Levels fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => doFetch({ page: currentPage, resetMode: true });

  const handleSort = (field) => {
    let nextDir = 'asc';
    if (sortBy === field) {
      nextDir = sortDir === 'asc' ? 'desc' : 'asc';
    }
    setSortBy(field);
    setSortDir(nextDir);
    setCurrentPage(1);
  };

  // ─── Client-side filter/sort ──────────────────────────────────────────
  const filteredLevels = isServerMode ? accessLevels : accessLevels.filter((al) => {
    return al.name.toLowerCase().includes(nameFilter.toLowerCase());
  });

  const sortedLevels = isServerMode ? filteredLevels : [...filteredLevels].sort((a, b) => {
    let va = a[sortBy] ?? ''; let vb = b[sortBy] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const totalRecords = isServerMode ? (serverMeta?.total ?? totalCount) : sortedLevels.length;
  const totalPages   = isServerMode ? (serverMeta?.last_page ?? 1) : Math.ceil(totalRecords / perPage);
  const startIndex   = (currentPage - 1) * perPage;
  const paginatedLevels = isServerMode ? sortedLevels : sortedLevels.slice(startIndex, startIndex + perPage);
  const visiblePages = getVisiblePages(currentPage, totalPages);

  // ─── Form Helpers ─────────────────────────────────────────────────────
  const initPermissions = () => {
    const initial = {};
    MODULES.forEach(m => {
      initial[m] = { access: false, create: false, update: false, delete: false };
    });
    return initial;
  };

  const mergePermissions = (existing) => {
    const initial = initPermissions();
    if (!existing) return initial;
    MODULES.forEach((mod) => {
      if (existing[mod]) {
        initial[mod] = { ...initial[mod], ...existing[mod] };
      }
    });
    return initial;
  };

  const openCreateModal = () => {
    setName('');
    setPermissions(initPermissions());
    setShowCreateModal(true);
  };

  const openEditModal = (al) => {
    setEditingId(al.id);
    setName(al.name);
    setPermissions(mergePermissions(al.permissions));
    setShowEditModal(true);
  };

  const handleTogglePermission = (mod, action) => {
    setPermissions(prev => ({
      ...prev,
      [mod]: {
        ...prev[mod],
        [action]: !prev[mod]?.[action]
      }
    }));
  };

  // ─── CRUD Actions ─────────────────────────────────────────────────────
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name) return;
    
    const payloadPermissions = { ...permissions };
    if (name.toLowerCase() === 'admin') {
      ['Users', 'Settings', 'Access Levels'].forEach(mod => {
        payloadPermissions[mod] = { access: true, create: true, update: true, delete: true };
      });
    }

    Swal.fire({ title: 'Creating...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
    try {
      await axiosLaravel.post('/system/access-levels', { name, permissions: payloadPermissions });
      Swal.fire('Success', 'Access Level created successfully.', 'success');
      setShowCreateModal(false);
      refreshData();
    } catch (err) {
      Swal.fire('Failed', err.response?.data?.message || 'Error creating access level.', 'error');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!name) return;

    const payloadPermissions = { ...permissions };
    if (name.toLowerCase() === 'admin') {
      ['Users', 'Settings', 'Access Levels'].forEach(mod => {
        payloadPermissions[mod] = { access: true, create: true, update: true, delete: true };
      });
    }

    Swal.fire({ title: 'Updating...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
    try {
      await axiosLaravel.patch(`/system/access-levels/${editingId}`, { name, permissions: payloadPermissions });
      Swal.fire('Success', 'Access Level updated successfully.', 'success');
      setShowEditModal(false);
      refreshData();
    } catch (err) {
      Swal.fire('Failed', err.response?.data?.message || 'Error updating access level.', 'error');
    }
  };

  const handleDelete = async (id, alName) => {
    const result = await Swal.fire({
      title: 'Are you sure?', text: `Delete access level "${alName}"?`,
      icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete!'
    });
    if (result.isConfirmed) {
      try {
        await axiosLaravel.delete(`/system/access-levels/${id}`);
        Swal.fire('Deleted!', 'Access level has been deleted.', 'success');
        refreshData();
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Cannot delete access level.', 'error');
      }
    }
  };

  if (!isAllowed) {
    return (
      <div className="flex flex-col items-center justify-center py-2xl text-center gap-md">
        <span className="material-symbols-outlined text-[56px] text-error/50">lock</span>
        <h2 className="text-headline-md font-bold text-on-surface">Access Restricted</h2>
        <p className="text-body-md text-on-surface-variant">You don't have permission to view access levels.</p>
      </div>
    );
  }

  // ─── Render Helpers ───────────────────────────────────────────────────
  const renderPermissionMatrix = () => {
    const isAdmin = name.toLowerCase() === 'admin';
    const lockedModules = ['Users', 'Settings', 'Access Levels'];

    return (
      <div className="overflow-x-auto border border-outline-variant/30 rounded-xl max-h-[300px] overflow-y-auto">
        <table className="w-full text-left text-body-sm border-collapse">
          <thead className="sticky top-0 bg-slate-50 z-10">
            <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold">
              <th className="py-sm px-sm border-r border-outline-variant/30">Module</th>
              <th className="py-sm px-sm text-center">Access</th>
              <th className="py-sm px-sm text-center">Create</th>
              <th className="py-sm px-sm text-center">Update</th>
              <th className="py-sm px-sm text-center">Delete</th>
            </tr>
          </thead>
          <tbody>
            {MODULES.map(mod => {
              const isLocked = isAdmin && lockedModules.includes(mod);
              return (
                <tr key={mod} className="border-b border-outline-variant/10 bg-white">
                  <td className="py-sm px-sm font-medium border-r border-outline-variant/30">{mod}</td>
                  {['access', 'create', 'update', 'delete'].map(act => {
                    const checked = isLocked ? true : !!permissions[mod]?.[act];
                    return (
                      <td key={act} className="py-sm px-sm text-center">
                        <input type="checkbox"
                          checked={checked}
                          disabled={isLocked}
                          onChange={() => { if (!isLocked) handleTogglePermission(mod, act); }}
                          className="w-4 h-4 text-primary bg-white border-outline-variant rounded focus:ring-primary disabled:opacity-50"
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const colCount     = 3; // Actions, ID, Name

  const SortIcon = ({ field }) => sortBy === field
    ? <span className="material-symbols-outlined text-[16px] text-primary">{sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}</span>
    : <span className="material-symbols-outlined text-[16px] opacity-20 hover:opacity-50">swap_vert</span>;

  return (
    <div className="space-y-lg">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-headline-lg font-bold text-on-surface">Access Levels</h2>
          <p className="text-body-md text-on-surface-variant">Manage roles and module-level permissions.</p>
        </div>
        <button onClick={openCreateModal}
          className="bg-primary text-on-primary px-lg py-sm rounded-xl font-bold hover:brightness-110 active:scale-95 transition-all flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">add_moderator</span>
          New Access Level
        </button>
      </div>

      {/* ── Datatable card ── */}
      <div className="glass-card p-lg rounded-3xl shadow-sm space-y-md bg-white">
        
        {/* Controls row */}
        <div className="flex justify-between items-center text-body-sm text-on-surface-variant/80">
          <div className="flex items-center gap-2">
            <span>Show</span>
            <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}
              className="px-sm py-xs border border-outline-variant/60 rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary text-xs">
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entries</span>
          </div>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1 text-xs px-sm py-xs rounded-full font-medium ${
              isServerMode ? 'bg-violet-50 text-violet-700' : 'bg-emerald-50 text-emerald-700'
            }`}>
              <span className="material-symbols-outlined text-[14px]">{isServerMode ? 'cloud' : 'memory'}</span>
              {isServerMode ? 'Server-side' : 'Client-side'} filtering
            </span>
            <span className="text-xs">Total: <span className="font-bold text-primary">{totalCount}</span></span>
            <button onClick={refreshData} className="p-1 rounded hover:bg-slate-100 transition-colors" title="Refresh">
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="border border-outline-variant/30 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-body-sm border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold bg-white">
                <th className="py-sm px-md w-[100px]">Actions</th>
                <th onClick={() => handleSort('id')} className="py-sm px-md w-[80px] cursor-pointer select-none hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-1"><span>ID</span><SortIcon field="id" /></div>
                </th>
                <th onClick={() => handleSort('name')} className="py-sm px-md cursor-pointer select-none hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-1"><span>Name</span><SortIcon field="name" /></div>
                </th>
              </tr>
              <tr className="border-b border-outline-variant/10 bg-slate-50">
                <th className="py-xs px-md text-slate-400 font-normal text-xs">Filters:</th>
                <th className="py-xs px-md"></th>
                <th className="py-xs px-md">
                  <input type="text" placeholder="Filter Name…" value={nameFilter} onChange={(e) => setNameFilter(e.target.value)}
                    className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal" />
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows cols={colCount} rows={perPage} />
              ) : paginatedLevels.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="py-xl text-center text-on-surface-variant/60 bg-white">
                    <span className="material-symbols-outlined text-[36px] block mb-xs opacity-30">search_off</span>
                    No matching records found.
                  </td>
                </tr>
              ) : (
                paginatedLevels.map((al) => (
                  <tr key={al.id} className="border-b border-outline-variant/10 hover:bg-slate-50/70 transition-colors bg-white">
                    <td className="py-md px-md w-[100px]">
                      <div className="flex gap-2 items-center">
                        <button onClick={() => openEditModal(al)}
                          className="p-1 hover:bg-primary-container text-primary rounded-lg transition-colors" title="Edit">
                          <span className="material-symbols-outlined text-[20px]">edit</span>
                        </button>
                        <button onClick={() => handleDelete(al.id, al.name)}
                          className="p-1 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors" title="Delete">
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </td>
                    <td className="py-md px-md text-on-surface-variant">{al.id}</td>
                    <td className="py-md px-md font-bold text-on-surface">{al.name}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center pt-md border-t border-outline-variant/30 text-body-sm bg-white">
            <div className="text-on-surface-variant/80 text-xs">
              Showing{' '}
              <span className="font-bold text-on-surface">{startIndex + 1}</span> to{' '}
              <span className="font-bold text-on-surface">{Math.min(currentPage * perPage, totalCount)}</span>{' '}
              of <span className="font-bold text-on-surface">{totalCount}</span> entries
            </div>
            <div className="flex items-center gap-xs">
              <button disabled={currentPage === 1} onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
                <span className="material-symbols-outlined text-[16px]">chevron_left</span>
              </button>
              {visiblePages.map((pageNum) => (
                <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded border font-medium text-xs transition-colors ${
                    currentPage === pageNum
                      ? 'bg-primary border-primary text-on-primary'
                      : 'border-outline-variant hover:bg-slate-50 text-on-surface-variant'
                  }`}>{pageNum}</button>
              ))}
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Create Modal ── */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
          <div className="relative glass-card bg-white rounded-3xl p-xl w-full max-w-2xl shadow-2xl animate-fade-in-up">
            <h3 className="text-headline-md font-bold text-primary mb-lg">New Access Level</h3>
            <form onSubmit={handleCreate} className="space-y-lg">
              <div>
                <label className="block text-label-md font-bold mb-xs text-on-surface">Level Name <span className="text-error">*</span></label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Developer, Viewer"
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-50 text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
              <div>
                <label className="block text-label-md font-bold mb-sm text-on-surface">Permissions Matrix</label>
                {renderPermissionMatrix()}
              </div>
              <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
                <button type="button" onClick={() => setShowCreateModal(false)}
                  className="px-lg py-sm rounded-xl font-bold border border-outline-variant/50 text-on-surface-variant hover:bg-slate-50 transition-colors">Cancel</button>
                <button type="submit"
                  className="px-lg py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all">Create</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── Edit Modal ── */}
      {showEditModal && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowEditModal(false)} />
          <div className="relative glass-card bg-white rounded-3xl p-xl w-full max-w-2xl shadow-2xl animate-fade-in-up">
            <h3 className="text-headline-md font-bold text-primary mb-lg">Modify Access Level</h3>
            <form onSubmit={handleEdit} className="space-y-lg">
              <div>
                <label className="block text-label-md font-bold mb-xs text-on-surface">Level Name <span className="text-error">*</span></label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-50 text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
              <div>
                <label className="block text-label-md font-bold mb-sm text-on-surface">Permissions Matrix</label>
                {renderPermissionMatrix()}
              </div>
              <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
                <button type="button" onClick={() => setShowEditModal(false)}
                  className="px-lg py-sm rounded-xl font-bold border border-outline-variant/50 text-on-surface-variant hover:bg-slate-50 transition-colors">Cancel</button>
                <button type="submit"
                  className="px-lg py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all">Save Changes</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
