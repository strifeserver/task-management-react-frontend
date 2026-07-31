import React, { useEffect, useState } from 'react';
import axiosLaravel from '../api/axiosLaravel';
import axiosNode from '../api/axiosNode';
import Swal from 'sweetalert2';

export const Analytics = () => {
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [summary, setSummary] = useState(null);
  const [productivity, setProductivity] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter Date states
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    fetchTeams();
  }, []);

  useEffect(() => {
    if (selectedTeam) {
      fetchAnalytics(selectedTeam);
    }
  }, [selectedTeam, dateFrom, dateTo]);

  const fetchTeams = async () => {
    try {
      const res = await axiosLaravel.get('/teams');
      const teamList = res.data?.result?.data || [];
      setTeams(teamList);
      setSelectedTeam('all');
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAnalytics = async (teamId) => {
    setLoading(true);
    try {
      let sumUrl = `/dashboard/analytics?team_id=${teamId}`;
      if (dateFrom) sumUrl += `&date_from=${dateFrom}`;
      if (dateTo) sumUrl += `&date_to=${dateTo}`;

      const res = await axiosLaravel.get(sumUrl);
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
          <h2 className="text-headline-lg font-bold text-on-surface">Analytics Workspace</h2>
          <p className="text-body-md text-on-surface-variant">View performance and deadline metrics.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-label-md font-bold">Team:</label>
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="px-md py-sm rounded-lg border border-outline-variant bg-white text-label-md font-bold"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Date Filters Card */}
      <div className="glass-card p-md rounded-2xl flex flex-wrap gap-md items-center bg-white shadow-xs">
        <div className="flex items-center gap-xs">
          <label className="text-label-sm font-bold text-on-surface-variant">Date From:</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-sm py-xs rounded-lg border border-outline-variant text-body-sm bg-white"
          />
        </div>
        <div className="flex items-center gap-xs">
          <label className="text-label-sm font-bold text-on-surface-variant">Date To:</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-sm py-xs rounded-lg border border-outline-variant text-body-sm bg-white"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => { setDateFrom(''); setDateTo(''); }}
            className="text-label-sm text-error font-bold"
          >
            Clear Date Range
          </button>
        )}
      </div>

      {loading ? (
        <div className="animate-pulse grid grid-cols-1 lg:grid-cols-3 gap-gutter">
          {/* Skeleton Main Stats Column */}
          <div className="lg:col-span-2 space-y-lg">
            {/* Skeleton Task Summary Details */}
            <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
              <div className="h-8 bg-outline-variant/20 rounded w-1/3 mb-md"></div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-md">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-md rounded-2xl border border-outline-variant/20 h-24 flex flex-col items-center justify-center space-y-2">
                    <div className="h-4 bg-outline-variant/20 rounded w-1/2"></div>
                    <div className="h-8 bg-outline-variant/20 rounded w-1/3 mt-xs"></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skeleton Team Productivity List */}
            <div className="glass-card p-lg rounded-3xl shadow-sm bg-white">
              <div className="h-8 bg-outline-variant/20 rounded w-1/3 mb-xl"></div>
              <div className="space-y-lg">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-xs">
                    <div className="flex justify-between">
                      <div className="h-5 bg-outline-variant/20 rounded w-1/4"></div>
                      <div className="h-5 bg-outline-variant/20 rounded w-1/4"></div>
                    </div>
                    <div className="h-2.5 bg-outline-variant/20 rounded-full w-full"></div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Skeleton Side Column for Deadlines */}
          <div className="glass-card p-lg rounded-3xl shadow-sm bg-white">
            <div className="h-8 bg-outline-variant/20 rounded w-1/2 mb-sm"></div>
            <div className="h-4 bg-outline-variant/20 rounded w-2/3 mb-xl"></div>
            <div className="space-y-md">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-md rounded-2xl border border-outline-variant/20 h-28 space-y-2">
                  <div className="flex justify-between">
                    <div className="h-5 bg-outline-variant/20 rounded w-1/2"></div>
                    <div className="h-5 bg-outline-variant/20 rounded w-1/6"></div>
                  </div>
                  <div className="h-4 bg-outline-variant/20 rounded w-full"></div>
                  <div className="h-3 bg-outline-variant/20 rounded w-1/3 mt-sm"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">
          {/* Main Stats Column */}
          <div className="lg:col-span-2 space-y-lg">
            {/* Task Summary Details */}
            <div className="glass-card p-lg rounded-3xl shadow-sm bg-white space-y-md">
              <h3 className="text-headline-md font-bold">Task Metrics</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-md">
                <div className="p-md rounded-2xl bg-surface border border-outline-variant/30 text-center">
                  <span className="text-label-sm text-on-surface-variant block uppercase">Total Tasks</span>
                  <span className="text-headline-lg font-bold block mt-xs">{summary?.total_tasks || 0}</span>
                </div>
                <div className="p-md rounded-2xl bg-surface border border-outline-variant/30 text-center">
                  <span className="text-label-sm text-on-surface-variant block uppercase">Completed</span>
                  <span className="text-headline-lg font-bold text-emerald-600 block mt-xs">{summary?.completed_tasks || 0}</span>
                </div>
                <div className="p-md rounded-2xl bg-surface border border-outline-variant/30 text-center">
                  <span className="text-label-sm text-on-surface-variant block uppercase">Avg Completion</span>
                  <span className="text-headline-lg font-bold text-amber-600 block mt-xs">{summary?.avg_completion_time || '0.0 days'}</span>
                </div>
              </div>
            </div>

            {/* Team Productivity List */}
            <div className="glass-card p-lg rounded-3xl shadow-sm bg-white">
              <h3 className="text-headline-md font-bold mb-md">Productivity Rankings</h3>
              <div className="space-y-md">
                {productivity.map((p) => (
                  <div key={p.user_id} className="space-y-xs">
                    <div className="flex justify-between text-body-sm font-medium">
                      <span>{p.user_name}</span>
                      <span>{p.completion_rate} ({p.completed}/{p.total} completed)</span>
                    </div>
                    <div className="w-full bg-surface-container rounded-full h-2.5">
                      <div
                        className="bg-primary h-2.5 rounded-full"
                        style={{ width: p.completion_rate }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Side Column for Deadlines */}
          <div className="glass-card p-lg rounded-3xl shadow-sm bg-white">
            <h3 className="text-headline-md font-bold mb-sm">7-Day Deadline Feed</h3>
            <p className="text-body-sm text-on-surface-variant mb-md">Immediate deliverables due soon.</p>
            <div className="space-y-md">
              {deadlines.length === 0 ? (
                <p className="text-body-sm opacity-60">No pending task deadlines for the next 7 days.</p>
              ) : (
                deadlines.map((task) => (
                  <div key={task.id} className="p-md rounded-2xl border border-outline-variant/30 bg-surface shadow-xs space-y-sm">
                    <div className="flex justify-between items-start gap-xs">
                      <h4 className="text-body-sm font-bold text-on-surface">{task.title}</h4>
                      <span className="text-label-xs font-mono bg-error-container text-error px-xs py-xxs rounded uppercase">
                        {task.priority}
                      </span>
                    </div>
                    <p className="text-body-xs text-on-surface-variant line-clamp-1">{task.description}</p>
                    <div className="text-[10px] text-on-surface-variant font-mono">
                      Due Date: {new Date(task.due_date).toLocaleDateString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
