import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosLaravel from '../../api/axiosLaravel';
import axiosNode from '../../api/axiosNode';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../../utils/swalLoading';
import { io } from 'socket.io-client';

const SearchableDropdown = ({ options, value, onChange, placeholder = "Select Assignee", wrapperClass = "relative w-full", showAllOption = true }) => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const getSelectedText = () => {
    if (value === 'unassigned') return 'Unassigned';
    if (value === '') return showAllOption ? 'All' : '';
    const selectedOption = options.find(o => String(o.id) === String(value));
    return selectedOption ? selectedOption.name : '';
  };

  return (
    <div className={wrapperClass}>
      <input
        type="text"
        placeholder={placeholder}
        value={isOpen ? search : getSelectedText()}
        onChange={(e) => {
          setSearch(e.target.value);
          if (!isOpen) setIsOpen(true);
          if (e.target.value === '') onChange('');
        }}
        onFocus={() => { setIsOpen(true); setSearch(''); }}
        onBlur={() => setTimeout(() => setIsOpen(false), 200)}
        className="w-full px-md py-[6px] rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none"
      />
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-outline-variant rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {showAllOption && (
            <div
              className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm text-on-surface font-bold"
              onClick={() => { onChange(''); setIsOpen(false); }}
            >
              All
            </div>
          )}
          <div
            className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm text-on-surface font-bold"
            onClick={() => { onChange('unassigned'); setIsOpen(false); }}
          >
            Unassigned
          </div>
          {options
            .filter(o => o.name.toLowerCase().includes(search.toLowerCase()) || o.email?.toLowerCase().includes(search.toLowerCase()))
            .map(o => (
              <div
                key={o.id}
                className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm"
                onClick={() => { onChange(o.id); setIsOpen(false); }}
              >
                {o.name}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export const TaskList = () => {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const skipTaskFetch = useRef(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [taskTeamId, setTaskTeamId] = useState('');

  const [teamMembers, setTeamMembers] = useState([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  const toggleTaskSelection = (taskId) => {
    setSelectedTaskIds(prev =>
      prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId]
    );
  };

  const handleBatchAction = async (action, extraData = {}) => {
    if (selectedTaskIds.length === 0) return;

    if (action === 'delete') {
      const confirm = await Swal.fire({
        title: `Delete ${selectedTaskIds.length} tasks?`,
        text: "This action cannot be undone!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ba1a1a',
        confirmButtonText: 'Yes, delete them!',
      });
      if (!confirm.isConfirmed) return;
    }

    const count = selectedTaskIds.length;
    const taskIdsToProcess = [...selectedTaskIds];

    // Save snapshot of current tasks for rollback on error
    const previousTasks = [...tasks];

    // Optimistically update React state immediately
    setTasks(prev => {
      if (action === 'delete') {
        return prev.filter(t => !taskIdsToProcess.includes(t.id));
      } else if (action === 'status') {
        return prev.map(t => taskIdsToProcess.includes(t.id) ? { ...t, status: extraData.status } : t);
      } else if (action === 'assign') {
        const assignedToVal = extraData.assigned_to;
        const newAssignee = assigneeOptions.find(o => String(o.id) === String(assignedToVal));
        return prev.map(t => taskIdsToProcess.includes(t.id) ? {
          ...t,
          assigned_to: assignedToVal,
          assignee: newAssignee ? { id: newAssignee.id, name: newAssignee.name } : null
        } : t);
      }
      return prev;
    });

    setSelectedTaskIds([]);
    setIsSyncing(true);

    try {
      await axiosLaravel.post('/tasks/batch', {
        action,
        task_ids: taskIdsToProcess,
        ...extraData,
      });
      setTimeout(() => setIsSyncing(false), 3000);
    } catch (err) {
      setTasks(previousTasks);
      setIsSyncing(false);
      Swal.fire('Error', err.response?.data?.message || 'Failed to dispatch batch action.', 'error');
    }
  };

  const navigate = useNavigate();
  const assigneeOptions = user?.role === 'admin' ? users : teamMembers;

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 1400);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    if (!selectedTeam) return;
    setSelectedTaskIds([]);
    if (skipTaskFetch.current) {
      skipTaskFetch.current = false;
      return;
    }
    fetchTasks();
  }, [selectedTeam, statusFilter, priorityFilter, assigneeFilter, debouncedSearch]);

  const getTaskParams = () => ({
    paginate: false,
    status: statusFilter,
    priority: priorityFilter,
    assigned_to: assigneeFilter,
    search: debouncedSearch,
  });

  // Socket.io integration
  useEffect(() => {
    if (!selectedTeam) return;

    const nodeUrl = import.meta.env.VITE_NODE_SERVICE_URL.replace(/\/api\/?$/, '');
    const socket = io(nodeUrl);

    socket.on('connect', () => {
      if (selectedTeam === 'all') {
        teams.forEach(t => {
          socket.emit('join_team', t.id);
        });
      } else {
        socket.emit('join_team', selectedTeam);
      }
    });

    socket.on('task_created', (newTask) => {
      setTasks(prev => {
        if (prev.find(t => t.id === newTask.id)) return prev;
        return [newTask, ...prev];
      });
    });

    socket.on('task_updated', (updatedTask) => {
      setTasks(prev => prev.map(t => String(t.id) === String(updatedTask.id) ? { ...t, ...updatedTask } : t));
      setIsSyncing(false);
    });

    socket.on('task_deleted', (payload) => {
      setTasks(prev => prev.filter(t => String(t.id) !== String(payload.id)));
      setIsSyncing(false);
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedTeam, teams]);

  const loadInitialData = async () => {
    showLoading('Loading tasks...');
    try {
      const [teamsRes, usersRes] = await Promise.all([
        axiosLaravel.get('/teams'),
        axiosLaravel.get('/users?paginate=false&per_page=1000'),
      ]);

      const teamList = teamsRes.data?.result?.data || [];
      setTeams(teamList);
      setUsers(usersRes.data?.result?.data || []);

      if (teamList.length > 0) {
        const defaultTeamId = 'all';
        setSelectedTeam(defaultTeamId);

        if (defaultTeamId === 'all') {
          const tasksRes = await axiosLaravel.get('/teams/all/tasks', { params: getTaskParams() });
          setTasks(tasksRes.data?.result?.data || []);
          setTeamMembers(usersRes.data?.result?.data || []);
        } else {
          const [tasksRes, teamDetailsRes] = await Promise.all([
            axiosLaravel.get(`/teams/${defaultTeamId}/tasks`, { params: getTaskParams() }),
            axiosLaravel.get(`/teams/${defaultTeamId}`)
          ]);
          setTasks(tasksRes.data?.result?.data || []);
          setTeamMembers(teamDetailsRes.data?.result?.members || []);
        }
      }
    } catch (err) {
      console.error(err);
      Swal.fire('Error', 'Failed to load tasks data.', 'error');
    } finally {
      hideLoading();
    }
  };

  const fetchTasks = async ({ withLoader = true } = {}) => {
    if (withLoader) showLoading('Loading tasks...');
    try {
      if (selectedTeam === 'all') {
        const tasksRes = await axiosLaravel.get('/teams/all/tasks', { params: getTaskParams() });
        setTasks(tasksRes.data?.result?.data || []);
        setTeamMembers(users);
      } else {
        const [tasksRes, teamDetailsRes] = await Promise.all([
          axiosLaravel.get(`/teams/${selectedTeam}/tasks`, { params: getTaskParams() }),
          axiosLaravel.get(`/teams/${selectedTeam}`)
        ]);
        setTasks(tasksRes.data?.result?.data || []);
        setTeamMembers(teamDetailsRes.data?.result?.members || []);
      }
    } catch (err) {
      console.error(err);
      if (withLoader) Swal.fire('Error', 'Failed to load tasks.', 'error');
    } finally {
      if (withLoader) hideLoading();
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title || !taskTeamId) {
      Swal.fire({ icon: 'warning', title: 'Required Fields', text: 'Please specify a title and select a team.' });
      return;
    }

    showLoading('Creating task...');
    try {
      await axiosLaravel.post(`/teams/${taskTeamId}/tasks`, {
        title,
        description,
        priority,
        due_date: dueDate || null,
        assigned_to: assignedTo || null,
        team_id: taskTeamId,
      });

      if (selectedTeam === 'all') {
        const tasksRes = await axiosLaravel.get('/teams/all/tasks', { params: getTaskParams() });
        setTasks(tasksRes.data?.result?.data || []);
      } else {
        const tasksRes = await axiosLaravel.get(`/teams/${selectedTeam}/tasks`, { params: getTaskParams() });
        setTasks(tasksRes.data?.result?.data || []);
      }

      hideLoading();
      Swal.fire({ icon: 'success', title: 'Task Created', text: 'Task has been successfully added.' });
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueDate('');
      setAssignedTo('');
      setTaskTeamId('');
    } catch (err) {
      hideLoading();
      Swal.fire({ icon: 'error', title: 'Failed to create task', text: err.response?.data?.message || 'Check form parameters.' });
    }
  };

  const openEditPage = (task) => {
    navigate(`/tasks/${task.id}`, { state: { preloadedTask: task } });
  };

  const handleDeleteTask = async (taskId) => {
    const confirm = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#4648d4',
      cancelButtonColor: '#ba1a1a',
      confirmButtonText: 'Yes, delete it!',
    });

    if (!confirm.isConfirmed) return;

    const snapshot = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));

    axiosLaravel.delete(`/tasks/${taskId}`)
      .then(() => {
        // Optional: show a small toast for deletion
      })
      .catch((err) => {
        setTasks(snapshot);
        Swal.fire('Failed!', err.response?.data?.message || 'Unauthorized action.', 'error');
      });
  };

  const handleStatusChange = (taskId, newStatus) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;

    const previousStatus = task.status;

    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );

    axiosLaravel.patch(`/tasks/${taskId}/status`, { status: newStatus })
      .catch((err) => {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: previousStatus } : t))
        );
        Swal.fire({
          icon: 'error',
          title: 'Sync Failed',
          text: err.response?.data?.message || 'Could not update task. Changes reverted.',
        });
      });
  };

  const handleExport = async (format = 'xlsx') => {
    showLoading('Exporting tasks...');
    try {
      const params = {
        team_id: selectedTeam,
        format,
        status: statusFilter,
        priority: priorityFilter,
        assigned_to: assigneeFilter,
      };

      // Remove empty params
      Object.keys(params).forEach(k => !params[k] && delete params[k]);

      const res = await axiosLaravel.get('/export/tasks', {
        params,
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `tasks_export_${Date.now()}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      hideLoading();
      setShowExportModal(false);
      Swal.fire({
        icon: 'success',
        title: 'Export Complete',
        text: 'Your file has been downloaded.',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      hideLoading();
      Swal.fire({ icon: 'error', title: 'Export Failed', text: 'Could not generate the export file.' });
    }
  };

  const columns = [
    { name: 'Pending', key: 'pending' },
    { name: 'In Progress', key: 'in_progress' },
    { name: 'Completed', key: 'completed' },
    { name: 'Cancelled', key: 'cancelled' }
  ];

  return (
    <div className="space-y-lg">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-md">
          <div>
            <h2 className="text-headline-lg font-bold text-on-surface">Task Board</h2>
            <p className="text-body-md text-on-surface-variant">View and manage tasks for the active team.</p>
          </div>
          {isSyncing && (
            <div className="flex items-center gap-2 px-md py-sm bg-indigo-50 border border-indigo-200/50 rounded-xl text-indigo-700 text-label-xs font-bold animate-pulse shadow-sm h-fit">
              <span className="material-symbols-outlined text-[16px] animate-spin">sync</span>
              Syncing changes...
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="px-md py-sm rounded-lg border border-outline-variant/50 bg-white text-label-md font-bold"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button
            onClick={() => setShowExportModal(true)}
            className="px-md py-sm rounded-lg border border-outline-variant/50 bg-white hover:bg-surface-container font-bold text-label-md transition-all"
          >
            Export
          </button>
          {['admin', 'manager'].includes(user?.role) && (
            <button
              onClick={async () => {
                const initialTeam = selectedTeam !== 'all' ? selectedTeam : '';
                setTaskTeamId(initialTeam);
                setAssignedTo(user?.id || '');
                if (initialTeam) {
                  const res = await axiosLaravel.get(`/teams/${initialTeam}`);
                  setTeamMembers(res.data?.result?.members || []);
                } else {
                  setTeamMembers([]);
                }
                setShowCreateModal(true);
              }}
              className="bg-primary text-on-primary px-lg py-sm rounded-xl font-bold hover:brightness-110 active:scale-95 transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="glass-card p-md rounded-2xl flex flex-wrap gap-md items-center relative z-10">
        <input
          type="text"
          placeholder="Search task title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-md py-xs rounded-lg border border-outline-variant/50 bg-white text-body-sm focus:outline-none"
        />
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-md py-xs rounded-lg border border-outline-variant/50 bg-white text-body-sm"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <SearchableDropdown
          options={assigneeOptions}
          value={assigneeFilter}
          onChange={setAssigneeFilter}
          placeholder="Search by assignee..."
          wrapperClass="relative min-w-[180px]"
        />
      </div>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter h-[calc(100vh-290px)] overflow-y-auto custom-scrollbar">
        {columns.map(col => {
          const colTasks = tasks.filter(t => t.status === col.key);
          return (
            <div key={col.key} className="glass-card rounded-2xl p-md flex flex-col bg-surface-container-low/50">
              <div className="flex justify-between items-center mb-md pb-xs border-b border-outline-variant/30">
                <h4 className="text-body-md font-bold text-on-surface">{col.name}</h4>
                <span className="text-label-sm font-mono bg-white px-sm py-xs rounded-full shadow-xs">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-md overflow-y-auto custom-scrollbar pr-xs">
                {colTasks.map(task => (
                  <div
                    key={task.id}
                    className={`bg-white rounded-xl p-md border transition-all relative group ${selectedTaskIds.includes(task.id) ? 'border-primary ring-1 ring-primary shadow-md' : 'border-outline-variant/30 shadow-xs hover:shadow-md'
                      }`}
                  >
                    <div className="flex justify-between items-start gap-sm">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedTaskIds.includes(task.id)}
                          onChange={() => toggleTaskSelection(task.id)}
                          className="w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant cursor-pointer shrink-0"
                        />
                        <h5
                          onClick={() => navigate(`/tasks/${task.id}`, { state: { preloadedTask: task } })}
                          className="text-body-sm font-bold text-on-surface hover:text-primary hover:underline cursor-pointer transition-colors truncate"
                          title="Open task"
                        >
                          {task.title}
                        </h5>
                      </div>
                      <span className={`text-label-xs font-mono px-xs py-xxs rounded-full uppercase ${task.priority === 'high' ? 'bg-error-container text-error' :
                          task.priority === 'medium' ? 'bg-amber-50 text-amber-600' :
                            'bg-slate-100 text-slate-600'
                        }`}>
                        {task.priority}
                      </span>
                    </div>

                    <p className="text-body-xs text-on-surface-variant mt-sm line-clamp-2">
                      {task.description || 'No description provided.'}
                    </p>

                    {task.due_date && (
                      <div className="mt-md text-[11px] text-on-surface-variant font-mono flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">event</span>
                        {new Date(task.due_date).toLocaleDateString()}
                      </div>
                    )}

                    <div className="mt-md pt-sm border-t border-outline-variant/10 flex justify-between items-center">
                      <div className="flex flex-col gap-[2px]">
                        <span className="text-[11px] font-bold text-primary leading-none">
                          {task.assignee?.name || 'Unassigned'}
                        </span>
                        {task.team?.name && (
                          <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/50 px-1 py-[1px] rounded font-bold uppercase tracking-wider w-fit mt-[2px]">
                            {task.team.name}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {/* Quick state change menu */}
                        {col.key === 'pending' && (
                          <>
                            <button
                              onClick={() => handleStatusChange(task.id, 'in_progress')}
                              title="Start Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-indigo-600">play_arrow</span>
                            </button>
                            <button
                              onClick={() => handleStatusChange(task.id, 'cancelled')}
                              title="Cancel Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-error">close</span>
                            </button>
                          </>
                        )}
                        {col.key === 'in_progress' && (
                          <>
                            <button
                              onClick={() => handleStatusChange(task.id, 'completed')}
                              title="Complete Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-emerald-600">check</span>
                            </button>
                            <button
                              onClick={() => handleStatusChange(task.id, 'pending')}
                              title="Revert to Pending"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-amber-600">undo</span>
                            </button>
                            <button
                              onClick={() => handleStatusChange(task.id, 'cancelled')}
                              title="Cancel Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-error">close</span>
                            </button>
                          </>
                        )}
                        {['admin', 'manager'].includes(user?.role) && (
                          <>
                            <button
                              onClick={() => openEditPage(task)}
                              title="Edit Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-primary">open_in_new</span>
                            </button>
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              title="Delete Task"
                              className="p-xs hover:bg-slate-100 rounded"
                            >
                              <span className="material-symbols-outlined text-[16px] text-error">delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Task Creation Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-50 p-md">
          <div className="glass-card rounded-3xl p-xl w-full max-w-lg shadow-lg bg-white">
            <h3 className="text-headline-md font-bold text-primary mb-md">Create Task</h3>
            <form onSubmit={handleCreateTask} className="space-y-md">
              <div>
                <label className="block text-label-md font-bold mb-xs">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                  placeholder="Task title"
                />
              </div>
              <div>
                <label className="block text-label-md font-bold mb-xs">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                  placeholder="Task description (optional)"
                />
              </div>
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block text-label-md font-bold mb-xs">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-label-md font-bold mb-xs">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block text-label-md font-bold mb-xs">Team</label>
                  <select
                    required
                    value={taskTeamId}
                    onChange={async (e) => {
                      const selectedTeamId = e.target.value;
                      setTaskTeamId(selectedTeamId);
                      setAssignedTo('');
                      if (selectedTeamId) {
                        setIsLoadingMembers(true);
                        try {
                          const res = await axiosLaravel.get(`/teams/${selectedTeamId}`);
                          setTeamMembers(res.data?.result?.members || []);
                        } catch (err) {
                          setTeamMembers([]);
                        } finally {
                          setIsLoadingMembers(false);
                        }
                      } else {
                        setTeamMembers([]);
                      }
                    }}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                  >
                    <option value="">Select Team</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-label-md font-bold mb-xs">Assignee</label>
                  {isLoadingMembers ? (
                    <div className="w-full h-[38px] bg-slate-200 animate-pulse rounded-lg border border-outline-variant/30"></div>
                  ) : (
                    <SearchableDropdown
                      options={assigneeOptions}
                      value={assignedTo}
                      onChange={setAssignedTo}
                      placeholder="Select Assignee"
                      showAllOption={false}
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-md py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-50 p-md">
          <div className="glass-card rounded-3xl p-xl w-full max-w-sm shadow-lg bg-white">
            <h3 className="text-headline-md font-bold text-primary mb-xs">Export Tasks</h3>
            <p className="text-body-sm text-on-surface-variant mb-lg">
              Export the current task view with active filters applied. Choose a format below.
            </p>

            {/* Format Options */}
            <div className="space-y-sm mb-lg">
              {[
                { fmt: 'xlsx', icon: 'table_view', label: 'Excel Spreadsheet', ext: '.xlsx', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
                { fmt: 'csv', icon: 'csv', label: 'CSV (Comma Separated)', ext: '.csv', color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
                { fmt: 'json', icon: 'data_object', label: 'JSON Data File', ext: '.json', color: 'text-amber-600 bg-amber-50 border-amber-200' },
              ].map(({ fmt, icon, label, ext, color }) => (
                <button
                  key={fmt}
                  onClick={() => handleExport(fmt)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl border border-outline-variant/30 hover:border-primary/40 hover:bg-primary-container/5 transition-all group text-left"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center border ${color} shrink-0`}>
                    <span className="material-symbols-outlined text-[18px]">{icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body-sm font-bold text-on-surface">{label}</p>
                    <p className="text-[11px] text-on-surface-variant font-mono">{ext}</p>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant/40 group-hover:text-primary transition-colors">download</span>
                </button>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Batch Action Bar */}
      {selectedTaskIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-white/90 backdrop-blur-md border border-outline-variant/60 shadow-2xl rounded-2xl px-lg py-sm flex items-center gap-md transition-all duration-300">
          <div className="text-body-sm font-bold text-on-surface flex items-center gap-xs">
            <span className="bg-primary text-on-primary rounded-full px-sm py-xxs font-mono text-label-sm">
              {selectedTaskIds.length}
            </span>
            selected
          </div>

          <div className="h-6 w-px bg-outline-variant/50" />

          {/* Action: Status */}
          <div className="flex items-center gap-xs">
            <span className="text-label-sm font-bold text-on-surface-variant">Status:</span>
            <select
              onChange={(e) => {
                if (e.target.value) {
                  handleBatchAction('status', { status: e.target.value });
                  e.target.value = '';
                }
              }}
              className="px-sm py-xs rounded-lg border border-outline-variant bg-white text-body-xs font-medium cursor-pointer"
            >
              <option value="">Choose...</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Action: Assign (only for admin/manager) */}
          {['admin', 'manager'].includes(user?.role) && (
            <div className="flex items-center gap-xs">
              <span className="text-label-sm font-bold text-on-surface-variant">Assign:</span>
              <select
                onChange={(e) => {
                  if (e.target.value) {
                    handleBatchAction('assign', { assigned_to: e.target.value === 'unassigned' ? null : Number(e.target.value) });
                    e.target.value = '';
                  }
                }}
                className="px-sm py-xs rounded-lg border border-outline-variant bg-white text-body-xs font-medium cursor-pointer max-w-[150px] truncate"
              >
                <option value="">Choose...</option>
                <option value="unassigned">Unassigned</option>
                {assigneeOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Action: Delete (only for admin/manager) */}
          {['admin', 'manager'].includes(user?.role) && (
            <button
              onClick={() => handleBatchAction('delete')}
              className="flex items-center gap-xs text-error hover:bg-error-container/20 px-sm py-xs rounded-lg transition-all font-bold text-label-sm"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
              Delete
            </button>
          )}

          <div className="h-6 w-px bg-outline-variant/50" />

          <button
            onClick={() => setSelectedTaskIds([])}
            className="text-body-xs text-on-surface-variant hover:text-primary transition-colors font-medium"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};
