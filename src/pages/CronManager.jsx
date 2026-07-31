import React, { useEffect, useState } from 'react';
import axiosNode from '../api/axiosNode';
import Swal from 'sweetalert2';

const JOB_META = {
  'daily-digest':        { icon: 'inbox',  accent: '#4648d4', badgeBg: '#eef0ff', badgeText: '#4648d4' },
  'deadline-reminders':  { icon: 'alarm',  accent: '#d97706', badgeBg: '#fffbeb', badgeText: '#b45309' },
};
const defaultMeta = { icon: 'bolt', accent: '#4648d4', badgeBg: '#eef0ff', badgeText: '#4648d4' };

/* ─── Preview / Confirm Modal ─────────────────────────────────────── */
const DispatchPreviewModal = ({ job, recipients, onConfirm, onCancel }) => {
  const meta = JOB_META[job.name] || defaultMeta;
  const [activeTab, setActiveTab] = useState('main');
  const [schedules, setSchedules] = useState([]);
  const [newScheduleDate, setNewScheduleDate] = useState('');
  const [loadingSchedules, setLoadingSchedules] = useState(false);

  useEffect(() => {
    if (activeTab === 'scheduled') {
      fetchSchedules();
    }
  }, [activeTab]);

  const fetchSchedules = async () => {
    setLoadingSchedules(true);
    try {
      const res = await axiosNode.get(`/system/cron/schedules/${job.name}`);
      setSchedules(res.data?.result || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleAddSchedule = async () => {
    if (!newScheduleDate) return;
    try {
      // Convert the local datetime string from the input into a full UTC ISO string
      const isoDate = new Date(newScheduleDate).toISOString();
      
      await axiosNode.post('/system/cron/schedules', {
        jobName: job.name,
        scheduledAt: isoDate
      });
      setNewScheduleDate('');
      fetchSchedules();
      Swal.fire('Success', 'Job scheduled successfully.', 'success');
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to schedule job.', 'error');
    }
  };

  const handleRemoveSchedule = async (id) => {
    try {
      await axiosNode.delete(`/system/cron/schedules/${id}`);
      fetchSchedules();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to remove schedule.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-md">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden"
           style={{ maxHeight: '85vh', minHeight: '60vh' }}>

        {/* ── Header ── */}
        <div className="px-xl pt-xl pb-md" style={{ borderTop: `4px solid ${meta.accent}` }}>
          <div className="flex items-center gap-md mb-sm">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
                 style={{ background: meta.badgeBg }}>
              <span className="material-symbols-outlined text-[22px]" style={{ color: meta.accent }}>
                {meta.icon}
              </span>
            </div>
            <div>
              <p className="text-label-xs text-on-surface-variant uppercase font-mono tracking-widest">Dispatch Preview</p>
              <h3 className="text-headline-md font-bold text-on-surface leading-tight">{job.name}</h3>
            </div>
          </div>
          
          <div className="flex gap-4 mt-4 border-b border-outline-variant/30">
            <button
              onClick={() => setActiveTab('main')}
              className={`pb-2 font-bold transition-colors ${activeTab === 'main' ? 'text-primary border-b-2 border-primary' : 'text-on-surface-variant hover:text-primary/70'}`}
            >
              Main
            </button>
            <button
              onClick={() => setActiveTab('scheduled')}
              className={`pb-2 font-bold transition-colors ${activeTab === 'scheduled' ? 'text-primary border-b-2 border-primary' : 'text-on-surface-variant hover:text-primary/70'}`}
            >
              Scheduled Run
            </button>
          </div>
        </div>

        {/* ── Tab Content ── */}
        {activeTab === 'main' ? (
          <>
            <div className="flex-1 overflow-y-auto px-xl py-lg custom-scrollbar">
              <div className="flex items-center justify-between mb-md">
                <h4 className="text-body-md font-bold text-on-surface">
                  Users who will receive an email
                </h4>
                {recipients.length > 0 && (
                  <span
                    className="text-label-sm font-bold px-sm py-xs rounded-full"
                    style={{ background: meta.badgeBg, color: meta.badgeText }}
                  >
                    {recipients.length} {recipients.length === 1 ? 'user' : 'users'}
                  </span>
                )}
              </div>

              {recipients.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-xl text-center gap-md">
                  <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[24px] text-amber-500">inbox</span>
                  </div>
                  <div>
                    <p className="text-body-sm font-bold text-on-surface">No recipients found</p>
                    <p className="text-body-xs text-on-surface-variant mt-xs">
                      No users match the current criteria — no emails would be sent.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-sm">
                  {recipients.map((r, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-md px-md py-sm rounded-xl border border-outline-variant/30 bg-surface hover:bg-slate-50 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-label-sm font-bold text-white flex-shrink-0" style={{ background: meta.accent }}>
                        {r.name?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-body-sm font-bold text-on-surface truncate">{r.name}</p>
                        <p className="text-[11px] text-on-surface-variant font-mono truncate">{r.email}</p>
                      </div>
                      <div className="hidden sm:block text-right flex-shrink-0">
                        <p className="text-[10px] text-on-surface-variant truncate max-w-[160px]">{r.bodyPreview}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="border-t border-outline-variant/20 px-xl py-lg bg-white">
              <div className="flex flex-col gap-sm">
                <div className="flex justify-end gap-sm">
                  <button onClick={onCancel} className="px-lg py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50 text-body-sm transition-all">
                    Cancel
                  </button>
                  <button onClick={() => onConfirm('async')} disabled={recipients.length === 0} className="px-lg py-sm rounded-xl font-bold text-body-sm border-2 hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-sm" style={{ borderColor: meta.accent, color: meta.accent }}>
                    <span className="material-symbols-outlined text-[16px]">rocket_launch</span>
                    Dispatch (Async)
                  </button>
                  <button onClick={() => onConfirm('sync')} disabled={recipients.length === 0} className="px-lg py-sm rounded-xl font-bold text-white text-body-sm hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-sm" style={{ background: meta.accent }}>
                    <span className="material-symbols-outlined text-[16px]">send</span>
                    {recipients.length === 0 ? 'Nothing to dispatch' : `Dispatch (Sync)`}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-xl border-b border-outline-variant/20 bg-slate-50/30">
              <div className="mb-4 p-3 rounded-xl bg-blue-50 border border-blue-100/50 flex gap-3">
                <span className="material-symbols-outlined text-blue-500">schedule</span>
                <div>
                  <h5 className="text-body-sm font-bold text-blue-900">Main Cron Schedule: <span className="font-mono bg-blue-100 px-1 rounded">{job.schedule}</span></h5>
                  <p className="text-xs text-blue-800 mt-1">{job.description}</p>
                </div>
              </div>

              <label className="text-body-sm font-bold text-on-surface block mb-2">Schedule new one-off run</label>
              <div className="flex gap-2">
                <input 
                  type="datetime-local" 
                  value={newScheduleDate}
                  onChange={(e) => setNewScheduleDate(e.target.value)}
                  className="flex-1 border border-outline-variant/50 rounded-xl px-sm py-xs text-sm"
                />
                <button 
                  onClick={handleAddSchedule}
                  disabled={!newScheduleDate}
                  className="px-md py-xs rounded-xl font-bold text-white text-body-sm hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-1"
                  style={{ background: meta.accent }}
                >
                  <span className="material-symbols-outlined text-[16px]">add</span> Add
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-xl bg-slate-50/50 custom-scrollbar">
              <h4 className="text-body-md font-bold text-on-surface mb-md">Upcoming Scheduled Runs</h4>
              {loadingSchedules ? (
                <p className="text-sm opacity-60 text-center py-4">Loading...</p>
              ) : schedules.length === 0 ? (
                <div className="text-center py-xl">
                  <span className="material-symbols-outlined text-4xl text-outline-variant/50 mb-2">event_busy</span>
                  <p className="text-body-sm text-on-surface-variant">No custom runs scheduled.</p>
                </div>
              ) : (
                <div className="space-y-sm">
                  {schedules.map(s => (
                    <div key={s.id} className="flex justify-between items-center bg-white p-sm rounded-xl border border-outline-variant/30 shadow-sm">
                      <div>
                        <p className="text-body-sm font-bold">{new Date(s.scheduledAt).toLocaleString()}</p>
                        <p className="text-xs text-on-surface-variant mt-1 font-mono">ID: {s.id}</p>
                      </div>
                      <button 
                        onClick={() => handleRemoveSchedule(s.id)}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors flex items-center justify-center"
                        title="Remove schedule"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="border-t border-outline-variant/20 px-xl py-md bg-white text-right">
              <button onClick={onCancel} className="px-lg py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50 text-body-sm transition-all">
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


/* ─── Main Page ───────────────────────────────────────────────────── */
export const CronManager = () => {
  const [jobs, setJobs]             = useState([]);
  const [logs, setLogs]             = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [runningJob, setRunningJob] = useState(null);

  // Preview modal state
  const [previewJob, setPreviewJob]           = useState(null);
  const [previewRecipients, setPreviewRecipients] = useState([]);
  const [previewLoading, setPreviewLoading]   = useState(null); // job name being previewed

  useEffect(() => { fetchJobs(); fetchLogs(); }, []);

  const fetchJobs = async () => {
    try {
      const res = await axiosNode.get('/system/cron/jobs');
      setJobs(res.data?.result || []);
    } catch (err) { console.error(err); }
    finally { setLoadingJobs(false); }
  };

  const fetchLogs = async () => {
    try {
      const res = await axiosNode.get('/system/cron/log');
      setLogs(res.data?.result || []);
    } catch (err) { console.error(err); }
  };

  /* Step 1: Dispatch button clicked → fetch preview → open modal */
  const handleDispatchClick = async (job) => {
    setPreviewLoading(job.name);
    try {
      const res = await axiosNode.get(`/system/cron/preview/${job.name}`);
      setPreviewRecipients(res.data?.result?.recipients || []);
      setPreviewJob(job);
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Preview Failed',
        text: err.response?.data?.message || 'Could not load dispatch preview.',
      });
    } finally {
      setPreviewLoading(null);
    }
  };

  /* Step 2: Confirmed inside modal → actually dispatch */
  const handleConfirmDispatch = async (mode = 'sync') => {
    const job = previewJob;
    setPreviewJob(null);
    setPreviewRecipients([]);

    if (mode === 'async') {
      // Async: fire immediately, don't block UI
      try {
        const res = await axiosNode.post('/system/cron/run', { name: job.name, mode: 'async' });
        Swal.fire({
          icon: 'info',
          title: 'Queued!',
          text: res.data?.message || `Job '${job.name}' is running in the background.`,
          timer: 2500,
          showConfirmButton: false,
        });
        fetchJobs();
        fetchLogs();
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Failed to queue cron job.', 'error');
      }
      return;
    }

    // Sync: show spinner, wait for completion
    setRunningJob(job.name);
    try {
      const res = await axiosNode.post('/system/cron/run', { name: job.name, mode: 'sync' });
      Swal.fire({
        icon: 'success',
        title: 'Dispatched!',
        text: res.data?.message || `Job '${job.name}' executed successfully.`,
        timer: 2500,
        showConfirmButton: false,
      });
      fetchJobs();
      fetchLogs();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to trigger cron job.', 'error');
    } finally {
      setRunningJob(null);
    }
  };

  const handleCancelDispatch = () => {
    setPreviewJob(null);
    setPreviewRecipients([]);
  };

  return (
    <div className="space-y-lg">
      <div>
        <h2 className="text-headline-lg font-bold text-on-surface">Cron Job Manager</h2>
        <p className="text-body-md text-on-surface-variant">View and manually dispatch background workers.</p>
      </div>

      {loadingJobs ? (
        <div className="flex justify-center py-xl">
          <span className="text-primary font-bold">Querying cron registry...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">

          {/* ── Jobs List ── */}
          <div className="lg:col-span-2 space-y-md">
            <div className="glass-card p-lg rounded-3xl bg-white shadow-sm space-y-md">
              <h3 className="text-headline-md font-bold mb-xs">Background Cron Jobs</h3>
              <div className="space-y-md">
                {jobs.map((job) => {
                  const meta      = JOB_META[job.name] || defaultMeta;
                  const isRunning = runningJob === job.name;
                  const isPreviewing = previewLoading === job.name;
                  const isBusy    = runningJob !== null || previewLoading !== null;

                  return (
                    <div key={job.name}
                         className="p-md rounded-2xl border border-outline-variant/30 bg-surface flex flex-col sm:flex-row justify-between sm:items-center gap-md">
                      <div className="flex items-start gap-sm">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-xs"
                             style={{ background: meta.badgeBg }}>
                          <span className="material-symbols-outlined text-[20px]" style={{ color: meta.accent }}>
                            {meta.icon}
                          </span>
                        </div>
                        <div>
                          <h4 className="text-body-sm font-bold font-mono" style={{ color: meta.accent }}>{job.name}</h4>
                          <p className="text-body-xs text-on-surface-variant mt-xs">{job.description}</p>
                          <div className="flex flex-wrap gap-md mt-sm text-[10px] font-mono text-on-surface-variant">
                            <span>Schedule: {job.schedule}</span>
                            <span>Runs: {job.runCount}</span>
                            <span>Last Run: {job.lastRun ? new Date(job.lastRun).toLocaleString() : 'never'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-sm flex-shrink-0">
                        <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase ${
                          job.lastStatus === 'success' ? 'bg-emerald-50 text-emerald-600' :
                          job.lastStatus === 'failed'  ? 'bg-rose-50 text-rose-600' :
                                                         'bg-slate-100 text-slate-600'
                        }`}>
                          {job.lastStatus}
                        </span>

                        <button
                          onClick={() => handleDispatchClick(job)}
                          disabled={isBusy}
                          className="px-md py-xs font-bold rounded-xl text-xs text-white hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-xs"
                          style={{ background: meta.accent }}
                        >
                          {isRunning ? (
                            <><span className="material-symbols-outlined text-[14px] animate-spin">progress_activity</span> Running…</>
                          ) : isPreviewing ? (
                            <><span className="material-symbols-outlined text-[14px] animate-spin">progress_activity</span> Loading…</>
                          ) : (
                            <><span className="material-symbols-outlined text-[14px]">send</span> Dispatch</>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Execution Log ── */}
          <div className="glass-card p-lg rounded-3xl bg-white shadow-sm space-y-md">
            <h3 className="text-headline-md font-bold">Execution Logs</h3>
            <div className="space-y-sm max-h-[calc(100vh-270px)] overflow-y-auto custom-scrollbar pr-xs">
              {logs.length === 0 ? (
                <p className="text-body-sm opacity-60">No runs logged yet.</p>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className="p-sm rounded-xl border border-outline-variant/25 text-body-xs font-mono bg-surface space-y-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-primary">{log.name}</span>
                      <span className={`text-label-xs px-xs py-xxs rounded uppercase ${
                        log.status === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                      }`}>{log.status}</span>
                    </div>
                    <div className="opacity-70">{new Date(log.timestamp).toLocaleString()}</div>
                    {log.error && <div className="text-error text-[10px] mt-xs break-words">Error: {log.error}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Dispatch Preview Modal ── */}
      {previewJob && (
        <DispatchPreviewModal
          job={previewJob}
          recipients={previewRecipients}
          onConfirm={handleConfirmDispatch}
          onCancel={handleCancelDispatch}
        />
      )}
    </div>
  );
};
