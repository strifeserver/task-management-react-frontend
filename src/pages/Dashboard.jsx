import React, { useEffect, useState } from 'react';
import axiosLaravel from '../api/axiosLaravel';
import axiosNode from '../api/axiosNode';
import Swal from 'sweetalert2';

import { io } from 'socket.io-client';

export const Dashboard = () => {
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [summary, setSummary] = useState(null);
  const [productivity, setProductivity] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeams();
    fetchLogs();
  }, []);

  useEffect(() => {
    if (!selectedTeam) return;

    fetchAnalytics(selectedTeam);

    const socketUrl = import.meta.env.VITE_NODE_SERVICE_URL.replace('/api', '');
    const socket = io(socketUrl);

    socket.on('connect', () => {
      socket.emit('joinTeam', selectedTeam);
    });

    const handleUpdate = () => fetchAnalytics(selectedTeam);

    socket.on('task_created', handleUpdate);
    socket.on('task_updated', handleUpdate);
    socket.on('task_deleted', handleUpdate);

    return () => {
      socket.disconnect();
    };
  }, [selectedTeam]);

  const fetchTeams = async () => {
    try {
      const res = await axiosLaravel.get('/teams');
      const teamList = res.data?.result?.data || [];
      setTeams(teamList);
      // Default to "all"
      setSelectedTeam('all');
      if (teamList.length === 0) {
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await axiosLaravel.get('/system/activity-logs?per_page=5');
      setLogs(res.data?.result?.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAnalytics = async (teamId) => {
    setLoading(true);
    try {
      const res = await axiosLaravel.get(`/dashboard/analytics?team_id=${teamId}`);
      const data = res.data?.result || {};
      
      setSummary(data.summary || null);
      setProductivity(data.productivity || []);
      setDeadlines(data.deadlines || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-headline-lg font-bold text-on-surface">Dashboard</h2>
          <p className="text-body-md text-on-surface-variant">Real-time statistics & productivity log.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-label-md font-bold text-on-surface-variant">Active Team:</label>
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="px-md py-sm rounded-lg border border-outline-variant/50 bg-white text-label-md font-bold focus:outline-none focus:border-primary"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse space-y-lg">
          {/* Skeleton Metric Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="glass-card p-lg rounded-3xl h-36 flex flex-col justify-between shadow-sm">
                <div className="h-10 w-10 bg-outline-variant/20 rounded-lg"></div>
                <div className="mt-md space-y-2">
                  <div className="h-4 bg-outline-variant/20 rounded w-1/2"></div>
                  <div className="h-8 bg-outline-variant/20 rounded w-1/4"></div>
                </div>
              </div>
            ))}
          </section>

          {/* Skeleton Grid Layout for details */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">
            {/* Skeleton Team Productivity */}
            <div className="glass-card p-lg rounded-3xl lg:col-span-2 shadow-sm">
              <div className="h-8 bg-outline-variant/20 rounded w-1/3 mb-sm"></div>
              <div className="h-4 bg-outline-variant/20 rounded w-1/2 mb-xl"></div>
              <div className="space-y-lg">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-xs">
                    <div className="flex justify-between">
                      <div className="h-5 bg-outline-variant/20 rounded w-1/4"></div>
                      <div className="h-5 bg-outline-variant/20 rounded w-1/4"></div>
                    </div>
                    <div className="h-2 bg-outline-variant/20 rounded-full w-full"></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skeleton Upcoming Deadlines */}
            <div className="glass-card p-lg rounded-3xl shadow-sm">
              <div className="h-8 bg-outline-variant/20 rounded w-1/2 mb-sm"></div>
              <div className="h-4 bg-outline-variant/20 rounded w-2/3 mb-xl"></div>
              <div className="space-y-md">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-outline-variant/20 rounded-xl w-full"></div>
                ))}
              </div>
            </div>
          </div>
          
          {/* Skeleton Activity Logs */}
          <div className="glass-card p-lg rounded-3xl shadow-sm">
            <div className="h-8 bg-outline-variant/20 rounded w-1/4 mb-sm"></div>
            <div className="h-4 bg-outline-variant/20 rounded w-1/3 mb-xl"></div>
            <div className="space-y-md">
              <div className="h-10 bg-outline-variant/20 rounded w-full"></div>
              <div className="h-10 bg-outline-variant/20 rounded w-full"></div>
              <div className="h-10 bg-outline-variant/20 rounded w-full"></div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Metric Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
            <div className="glass-card p-lg rounded-3xl flex flex-col justify-between shadow-sm">
              <div className="p-sm bg-primary-container/10 text-primary w-fit rounded-lg">
                <span className="material-symbols-outlined">assignment</span>
              </div>
              <div className="mt-md">
                <h3 className="text-label-md text-on-surface-variant uppercase tracking-wide">Total Tasks</h3>
                <p className="text-headline-lg text-on-surface mt-xs">{summary?.total_tasks || 0}</p>
              </div>
            </div>

            <div className="glass-card p-lg rounded-3xl flex flex-col justify-between shadow-sm">
              <div className="p-sm bg-secondary-container/10 text-secondary w-fit rounded-lg">
                <span className="material-symbols-outlined">pending</span>
              </div>
              <div className="mt-md">
                <h3 className="text-label-md text-on-surface-variant uppercase tracking-wide">In Progress</h3>
                <p className="text-headline-lg text-on-surface mt-xs">{summary?.in_progress_tasks || 0}</p>
              </div>
            </div>

            <div className="glass-card p-lg rounded-3xl flex flex-col justify-between shadow-sm">
              <div className="p-sm bg-emerald-50 text-emerald-600 w-fit rounded-lg">
                <span className="material-symbols-outlined">task_alt</span>
              </div>
              <div className="mt-md">
                <h3 className="text-label-md text-on-surface-variant uppercase tracking-wide">Completed</h3>
                <p className="text-headline-lg text-on-surface mt-xs">{summary?.completed_tasks || 0}</p>
              </div>
            </div>

            <div className="glass-card p-lg rounded-3xl flex flex-col justify-between shadow-sm">
              <div className="p-sm bg-amber-50 text-amber-600 w-fit rounded-lg">
                <span className="material-symbols-outlined">schedule</span>
              </div>
              <div className="mt-md">
                <h3 className="text-label-md text-on-surface-variant uppercase tracking-wide">Avg Resolution</h3>
                <p className="text-headline-lg text-on-surface mt-xs">{summary?.avg_completion_time || '0.0 days'}</p>
              </div>
            </div>
          </section>

          {/* Grid Layout for details */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">
            {/* Team Productivity */}
            <div className="glass-card p-lg rounded-3xl lg:col-span-2 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-headline-md font-bold text-on-surface mb-sm">Team Productivity</h3>
                <p className="text-body-sm text-on-surface-variant mb-md">Task completion rates per team member.</p>
                <div className="space-y-md">
                  {productivity.length === 0 ? (
                    <p className="text-body-sm opacity-60">No productivity details available.</p>
                  ) : (
                    productivity.map((p) => (
                      <div key={p.user_id} className="space-y-xs">
                        <div className="flex justify-between text-body-sm font-medium">
                          <span>{p.user_name}</span>
                          <span>{p.completion_rate} ({p.completed}/{p.total} tasks)</span>
                        </div>
                        <div className="w-full bg-surface-container rounded-full h-2">
                          <div
                            className="bg-primary h-2 rounded-full"
                            style={{ width: p.completion_rate }}
                          ></div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Upcoming Deadlines */}
            <div className="glass-card p-lg rounded-3xl shadow-sm">
              <h3 className="text-headline-md font-bold text-on-surface mb-sm">Upcoming Deadlines</h3>
              <p className="text-body-sm text-on-surface-variant mb-md">Due in the next 7 days.</p>
              <div className="space-y-md">
                {deadlines.length === 0 ? (
                  <p className="text-body-sm opacity-60">No upcoming deadlines.</p>
                ) : (
                  deadlines.map((task) => (
                    <div key={task.id} className="flex justify-between items-center p-sm rounded-xl border border-outline-variant/30 bg-white shadow-xs">
                      <div>
                        <h4 className="text-body-sm font-bold text-on-surface">{task.title}</h4>
                        <span className="text-label-sm text-on-surface-variant font-mono">
                          Due: {new Date(task.due_date).toLocaleDateString()}
                        </span>
                      </div>
                      <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase ${
                        task.priority === 'high' ? 'bg-error-container text-error' : 'bg-secondary-container text-secondary'
                      }`}>
                        {task.priority}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Activity Logs (Audit Trail) */}
          <div className="glass-card p-lg rounded-3xl shadow-sm">
            <h3 className="text-headline-md font-bold text-on-surface mb-sm">System Audit Feed</h3>
            <p className="text-body-sm text-on-surface-variant mb-md">Chronological trail of workspace modifications.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead>
                  <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold">
                    <th className="py-sm">Timestamp</th>
                    <th className="py-sm">Module</th>
                    <th className="py-sm">Category</th>
                    <th className="py-sm">Performed By</th>
                    <th className="py-sm">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-outline-variant/10 hover:bg-surface-container-low/20">
                      <td className="py-md font-mono text-label-sm">{new Date(log.created_at).toLocaleString()}</td>
                      <td className="py-md">{log.module_name}</td>
                      <td className="py-md">
                        <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase ${
                          log.category === 'CREATE' ? 'bg-emerald-50 text-emerald-600' :
                          log.category === 'UPDATE' ? 'bg-indigo-50 text-indigo-600' :
                          'bg-amber-50 text-amber-600'
                        }`}>
                          {log.category}
                        </span>
                      </td>
                      <td className="py-md">{log.audited_user_name}</td>
                      <td className="py-md text-on-surface-variant">{log.remarks || 'No details'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
