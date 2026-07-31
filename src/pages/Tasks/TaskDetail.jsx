import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import axiosLaravel from '../../api/axiosLaravel';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../../utils/swalLoading';
import { io } from 'socket.io-client';

const PRIORITY_STYLES = {
  high:   'bg-error-container text-error',
  medium: 'bg-amber-50 text-amber-600',
  low:    'bg-slate-100 text-slate-600',
};

const STATUS_STYLES = {
  pending:     'bg-slate-100 text-slate-600',
  in_progress: 'bg-indigo-50 text-indigo-600',
  completed:   'bg-emerald-50 text-emerald-600',
  cancelled:   'bg-red-50 text-red-600',
};

const SearchableDropdown = ({ options, value, onChange, placeholder = 'Select Assignee' }) => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find(o => String(o.id) === String(value));

  return (
    <div className="relative w-full">
      <input
        type="text"
        placeholder={placeholder}
        value={isOpen ? search : (selected ? selected.name : '')}
        onChange={e => { setSearch(e.target.value); if (!isOpen) setIsOpen(true); if (e.target.value === '') onChange(''); }}
        onFocus={() => { setIsOpen(true); setSearch(''); }}
        onBlur={() => setTimeout(() => setIsOpen(false), 200)}
        className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none"
      />
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-outline-variant rounded-lg shadow-lg max-h-48 overflow-y-auto">
          <div className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm text-on-surface-variant italic" onClick={() => { onChange(''); setIsOpen(false); }}>Unassigned</div>
          {options.filter(o => o.name.toLowerCase().includes(search.toLowerCase())).map(o => (
            <div key={o.id} className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm" onClick={() => { onChange(o.id); setIsOpen(false); }}>{o.name}</div>
          ))}
        </div>
      )}
    </div>
  );
};

export const TaskDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();
  const preloadedTask = location.state?.preloadedTask;

  // Task State
  const [task, setTask] = useState(preloadedTask || null);
  const [loading, setLoading] = useState(!preloadedTask);
  const [loadingFullData, setLoadingFullData] = useState(true);
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);

  // Edit Form State
  const [editTitle, setEditTitle] = useState(preloadedTask?.title || '');
  const [editDescription, setEditDescription] = useState(preloadedTask?.description || '');
  const [editPriority, setEditPriority] = useState(preloadedTask?.priority || 'medium');
  const [editStatus, setEditStatus] = useState(preloadedTask?.status || 'pending');
  const [editDueDate, setEditDueDate] = useState('');
  const [editAssignedTo, setEditAssignedTo] = useState('');
  const [editTeamId, setEditTeamId] = useState(preloadedTask?.team_id || '');
  const [saving, setSaving] = useState(false);

  // Tab State
  const [activeTab, setActiveTab] = useState('details');
  const [taskHistory, setTaskHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Comments State
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const commentsEndRef = useRef(null);

  const canEdit = ['admin', 'manager'].includes(user?.role);
  const assigneeOptions = user?.role === 'admin' ? users : teamMembers;

  // Load task & support data
  useEffect(() => {
    loadTask();
  }, [id]);

  // Load comments when tab switches
  useEffect(() => {
    if (activeTab === 'comments') fetchComments();
    if (activeTab === 'history') fetchHistory();
  }, [activeTab]);

  // WebSocket — join task room for live comments
  useEffect(() => {
    if (!id) return;
    const nodeUrl = import.meta.env.VITE_NODE_SERVICE_URL.replace(/\/api\/?$/, '');
    const socket = io(nodeUrl);

    socket.on('connect', () => {
      socket.emit('join_task', id);
    });

    socket.on('comment_created', (comment) => {
      setComments(prev => {
        if (prev.find(c => c.id === comment.id)) return prev;
        
        // Check if we have an optimistic comment with the same body and user
        const optimisticIndex = prev.findIndex(c => c.isOptimistic && c.body === comment.body && c.user_id === comment.user_id);
        if (optimisticIndex !== -1) {
          const next = [...prev];
          next[optimisticIndex] = comment;
          return next;
        }
        
        return [...prev, comment];
      });
    });

    socket.on('comment_deleted', ({ id: deletedId }) => {
      setComments(prev => prev.filter(c => c.id !== deletedId));
    });

    return () => socket.disconnect();
  }, [id]);

  // Scroll to bottom when new comment arrives
  useEffect(() => {
    if (activeTab === 'comments') {
      commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments]);

  const loadTask = async () => {
    const hasPreloaded = !!preloadedTask;
    if (!hasPreloaded) {
      setLoading(true);
      showLoading('Loading task...');
    }
    setLoadingFullData(true);
    try {
      const [taskRes, usersRes, teamsRes] = await Promise.all([
        axiosLaravel.get(`/tasks/${id}`),
        axiosLaravel.get('/users?paginate=false&per_page=1000'),
        axiosLaravel.get('/teams'),
      ]);

      const t = taskRes.data?.result;
      
      // Compare and overwrite title/description/priority/status if they differ
      if (hasPreloaded) {
        if (t.title !== preloadedTask.title) {
          setEditTitle(t.title || '');
        }
        if (t.description !== preloadedTask.description) {
          setEditDescription(t.description || '');
        }
        if (t.priority !== preloadedTask.priority) {
          setEditPriority(t.priority || 'medium');
        }
        if (t.status !== preloadedTask.status) {
          setEditStatus(t.status || 'pending');
        }
      } else {
        setEditTitle(t.title || '');
        setEditDescription(t.description || '');
        setEditPriority(t.priority || 'medium');
        setEditStatus(t.status || 'pending');
      }

      setTask(t);
      setEditDueDate(t.due_date ? t.due_date.substring(0, 10) : '');
      setEditAssignedTo(t.assigned_to || '');
      setEditTeamId(t.team_id || '');

      const allUsers = usersRes.data?.result?.data || [];
      setUsers(allUsers);
      setTeams(teamsRes.data?.result?.data || []);

      // Fetch team members if task has a team
      if (t.team_id) {
        try {
          const teamRes = await axiosLaravel.get(`/teams/${t.team_id}`);
          setTeamMembers(teamRes.data?.result?.members || []);
        } catch (_) {}
      }
    } catch (err) {
      Swal.fire('Error', 'Failed to load task.', 'error');
      navigate('/tasks');
    } finally {
      setLoading(false);
      setLoadingFullData(false);
      if (!hasPreloaded) {
        hideLoading();
      }
    }
  };

  const fetchComments = async () => {
    setLoadingComments(true);
    try {
      const res = await axiosLaravel.get(`/tasks/${id}/comments`);
      const result = res.data?.result;
      // Guard: API returns {} when empty (due to ?: (object)[] in Helper)
      setComments(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingComments(false);
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await axiosLaravel.get('/system/activity-logs', {
        params: { table_name: 'tasks', record_id: id }
      });
      setTaskHistory(res.data?.result?.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!editTitle) return;
    setSaving(true);
    try {
      const res = await axiosLaravel.patch(`/tasks/${id}`, {
        title: editTitle,
        description: editDescription,
        priority: editPriority,
        status: editStatus,
        due_date: editDueDate || null,
        assigned_to: editAssignedTo || null,
        team_id: editTeamId || null,
      });
      const updated = res.data?.result;
      setTask(updated);
      Swal.fire({ icon: 'success', title: 'Task Updated', text: 'Task has been successfully updated.' });
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to update task.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    const body = newComment.trim();
    
    // Create optimistic comment
    const optimisticComment = {
      id: `temp-${Date.now()}`,
      body: body,
      author: { name: user?.name || 'You', role: user?.role },
      user_id: user?.id,
      created_at: new Date().toISOString(),
      isOptimistic: true,
    };
    
    // Immediately append to UI and clear input
    setComments(prev => [...prev, optimisticComment]);
    setNewComment('');

    try {
      await axiosLaravel.post(`/tasks/${id}/comments`, { body });
      // API returns 202. WebSocket will replace the optimistic comment with the real one.
    } catch (err) {
      // Revert optimistic update on error
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
      setNewComment(body);
      Swal.fire('Error', err.response?.data?.message || 'Failed to post comment.', 'error');
    }
  };

  const handleDeleteComment = async (commentId) => {
    const confirm = await Swal.fire({
      title: 'Delete comment?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ba1a1a',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;

    // Optimistically remove comment from UI
    const previousComments = [...comments];
    setComments(prev => prev.filter(c => c.id !== commentId));

    try {
      await axiosLaravel.delete(`/tasks/${id}/comments/${commentId}`);
      // WebSocket will also broadcast this deletion for other clients
    } catch (err) {
      // Revert optimistic update on error
      setComments(previousComments);
      Swal.fire('Error', err.response?.data?.message || 'Failed to delete comment.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-xl">
        <span className="text-primary font-bold">Loading task...</span>
      </div>
    );
  }

  const tabs = [
    { key: 'details',  label: 'Task Details',  icon: 'assignment' },
    { key: 'comments', label: 'Comments',       icon: 'chat' },
    { key: 'history',  label: 'History',        icon: 'history' },
  ];

  return (
    <div className="space-y-lg max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/tasks')}
          className="p-sm hover:bg-surface-container rounded-lg transition-all"
          title="Back to Tasks"
        >
          <span className="material-symbols-outlined text-on-surface-variant">arrow_back</span>
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-body-sm text-on-surface-variant mb-xs">
            <Link to="/tasks" className="hover:text-primary transition-colors">Tasks</Link>
            <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            <span className="truncate font-mono">#{task?.id}</span>
          </div>
          <h2 className="text-headline-lg font-bold text-on-surface truncate">{task?.title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase font-bold ${PRIORITY_STYLES[task?.priority] || ''}`}>
            {task?.priority}
          </span>
          <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase font-bold ${STATUS_STYLES[task?.status] || ''}`}>
            {task?.status?.replace('_', ' ')}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-outline-variant/40">
        {tabs.map(tab => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 py-sm px-md font-bold text-body-sm transition-all border-b-2 ${
              activeTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-primary hover:border-primary/30'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            {tab.label}
            {tab.key === 'comments' && comments.length > 0 && (
              <span className="ml-1 text-[10px] bg-primary text-on-primary rounded-full px-xs font-mono">{comments.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="glass-card rounded-3xl p-xl bg-white shadow-sm">

        {/* ── Details Tab ─────────────────────────────── */}
        {activeTab === 'details' && (
          <form onSubmit={handleSaveTask} className="space-y-lg">
            <div className="space-y-md">
              <div>
                <label className="block text-label-md font-bold mb-xs">Title</label>
                <input
                  type="text"
                  required
                  disabled={!canEdit}
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-on-surface-variant"
                />
              </div>
              <div>
                <label className="block text-label-md font-bold mb-xs">Description</label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-on-surface-variant resize-none"
                  placeholder="Task description (optional)"
                />
              </div>
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block text-label-md font-bold mb-xs">Priority</label>
                  <select
                    disabled={!canEdit}
                    value={editPriority}
                    onChange={e => setEditPriority(e.target.value)}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none disabled:bg-slate-50"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-label-md font-bold mb-xs">Status</label>
                  <select
                    disabled={!canEdit}
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value)}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none disabled:bg-slate-50"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block text-label-md font-bold mb-xs">Team</label>
                  {loadingFullData ? (
                    <div className="w-full h-[38px] bg-slate-100 animate-pulse rounded-lg border border-outline-variant/30" />
                  ) : (
                    <select
                      disabled={!canEdit}
                      value={editTeamId}
                      onChange={async (e) => {
                        const selectedTeamId = e.target.value;
                        setEditTeamId(selectedTeamId);
                        if (selectedTeamId) {
                          try {
                            const teamRes = await axiosLaravel.get(`/teams/${selectedTeamId}`);
                            setTeamMembers(teamRes.data?.result?.members || []);
                          } catch (_) {}
                        } else {
                          setTeamMembers([]);
                        }
                        setEditAssignedTo('');
                      }}
                      className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none disabled:bg-slate-50"
                    >
                      <option value="">Select Team</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-label-md font-bold mb-xs">Due Date</label>
                  {loadingFullData ? (
                    <div className="w-full h-[38px] bg-slate-100 animate-pulse rounded-lg border border-outline-variant/30" />
                  ) : (
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={editDueDate}
                      onChange={e => setEditDueDate(e.target.value)}
                      className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none disabled:bg-slate-50"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-label-md font-bold mb-xs">Assignee</label>
                {loadingFullData ? (
                  <div className="w-full h-[38px] bg-slate-100 animate-pulse rounded-lg border border-outline-variant/30" />
                ) : canEdit ? (
                  <SearchableDropdown
                    options={assigneeOptions}
                    value={editAssignedTo}
                    onChange={setEditAssignedTo}
                  />
                ) : (
                  <input
                    readOnly
                    value={task?.assignee?.name || 'Unassigned'}
                    className="w-full px-md py-sm rounded-lg border border-outline-variant bg-slate-50 text-body-sm text-on-surface-variant"
                  />
                )}
              </div>

              <div>
                <label className="block text-label-md font-bold mb-xs">Task Created Date</label>
                <input
                  readOnly
                  value={task?.created_at ? new Date(task.created_at).toLocaleString() : ''}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-slate-50 text-body-sm text-on-surface-variant cursor-not-allowed"
                />
              </div>
            </div>

            {canEdit && (
              <div className="flex justify-end pt-md border-t border-outline-variant/30">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-lg py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all disabled:opacity-60 flex items-center gap-2"
                >
                  {saving && <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>}
                  Save Changes
                </button>
              </div>
            )}
          </form>
        )}

        {/* ── Comments Tab ─────────────────────────────── */}
        {activeTab === 'comments' && (
          <div className="flex flex-col gap-lg">
            {/* Comment list */}
            <div className="space-y-md max-h-[480px] overflow-y-auto custom-scrollbar pr-xs">
              {loadingComments ? (
                <div className="text-center py-xl text-on-surface-variant flex flex-col items-center gap-sm">
                  <span className="material-symbols-outlined animate-spin text-[32px] text-primary">progress_activity</span>
                  <p className="text-body-sm">Loading comments...</p>
                </div>
              ) : comments.length === 0 ? (
                <div className="text-center py-xl text-on-surface-variant">
                  <span className="material-symbols-outlined text-[48px] block mb-sm opacity-30">chat</span>
                  <p className="text-body-sm">No comments yet. Be the first to leave a note!</p>
                </div>
              ) : (
                comments.map(comment => (
                  <div key={comment.id} className="flex gap-3 group">
                    <div className="shrink-0 w-9 h-9 rounded-full overflow-hidden border-2 border-primary-container">
                      <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(comment.author?.name || 'User')}&background=4648d4&color=fff&size=36`}
                        alt={comment.author?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2 mb-xs">
                        <span className="text-label-md font-bold text-on-surface">{comment.author?.name || 'Unknown'}</span>
                        <span className="text-label-xs text-on-surface-variant font-mono">
                          {new Date(comment.created_at).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-surface-container-low/60 rounded-xl px-md py-sm text-body-sm text-on-surface whitespace-pre-wrap break-words">
                        {comment.body}
                      </div>
                    </div>
                    {/* Delete button — own comment or admin */}
                    {(user?.id === comment.user_id || user?.role === 'admin') && (
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="shrink-0 self-start p-xs rounded hover:bg-error-container/20 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete comment"
                      >
                        <span className="material-symbols-outlined text-[16px] text-error">delete</span>
                      </button>
                    )}
                  </div>
                ))
              )}
              <div ref={commentsEndRef} />
            </div>

            {/* New comment form */}
            <form onSubmit={handleSubmitComment} className="border-t border-outline-variant/30 pt-md">
              <label className="block text-label-md font-bold mb-xs">Add a Comment</label>
              <textarea
                rows={3}
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmitComment(e); }}
                placeholder="Write a comment... (Ctrl+Enter to submit)"
                className="w-full px-md py-sm rounded-xl border border-outline-variant bg-white text-body-sm focus:outline-none focus:border-primary resize-none"
              />
              <div className="flex justify-end mt-sm">
                <button
                  type="submit"
                  disabled={submittingComment || !newComment.trim()}
                  className="px-lg py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all disabled:opacity-60 flex items-center gap-2"
                >
                  {submittingComment && <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>}
                  <span className="material-symbols-outlined text-[18px]">send</span>
                  Post Comment
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── History Tab ─────────────────────────────── */}
        {activeTab === 'history' && (
          <div className="space-y-sm max-h-[500px] overflow-y-auto custom-scrollbar">
            {loadingHistory ? (
              <p className="text-center text-slate-500 py-md">Loading history...</p>
            ) : taskHistory.length === 0 ? (
              <div className="text-center py-xl text-on-surface-variant">
                <span className="material-symbols-outlined text-[48px] block mb-sm opacity-30">history</span>
                <p className="text-body-sm">No history available.</p>
              </div>
            ) : (
              taskHistory.map(log => (
                <div key={log.id} className="p-sm bg-slate-50 rounded-xl border border-outline-variant/30 text-sm text-slate-700">
                  <div className="flex justify-between items-center mb-xs">
                    <span className="font-bold text-primary">{log.audited_user_name || 'System'}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-label-xs font-mono px-xs py-xxs rounded-full uppercase ${
                        log.category === 'CREATE' ? 'bg-emerald-50 text-emerald-600' :
                        log.category === 'UPDATE' ? 'bg-indigo-50 text-indigo-600' :
                        'bg-amber-50 text-amber-600'
                      }`}>{log.category}</span>
                      <span className="text-xs text-slate-500 font-mono">{new Date(log.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="whitespace-pre-line text-body-sm">{log.remarks || 'Task updated'}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
