import React, { useState, useEffect } from 'react';
import axiosLaravel from '../../api/axiosLaravel';
import Swal from 'sweetalert2';

export const TestEmailModal = ({ testModal, setTestModal }) => {
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [useCustomEmail, setUseCustomEmail] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    if (testModal) {
      setSelectedUserId('');
      setCustomEmail('');
      setUseCustomEmail(true);
      
      const fetchUsers = async () => {
        setUsersLoading(true);
        try {
          const res = await axiosLaravel.get('/users?paginate=false&per_page=200');
          const list = res.data?.result?.data || res.data?.result || [];
          setUsers(Array.isArray(list) ? list : []);
        } catch (err) {
          console.error('Failed to load users:', err);
          setUsers([]);
        } finally {
          setUsersLoading(false);
        }
      };

      fetchUsers();
    }
  }, [testModal]);

  if (!testModal) return null;

  const handleSendTest = async (mode = 'sync') => {
    let targetEmail = '';
    const payload = {};

    if (useCustomEmail) {
      if (!customEmail) {
        Swal.fire('Input required', 'Please type a custom email address.', 'warning');
        return;
      }
      targetEmail = customEmail;
      payload.custom_email = customEmail;
    } else {
      if (!selectedUserId) {
        Swal.fire('Select a user', 'Please select a recipient before sending.', 'warning');
        return;
      }
      const recipient = users.find((u) => String(u.id) === String(selectedUserId));
      targetEmail = recipient?.email || '';
      payload.user_id = selectedUserId;
    }

    if (mode === 'async') {
      setTestModal(null);
      Swal.fire({
        icon: 'info',
        title: 'Queued!',
        html: `Test email for <strong>${testModal.name}</strong> is being sent to <strong>${targetEmail}</strong> in the background.`,
        timer: 2500,
        showConfirmButton: false,
      });
      axiosLaravel.post(`/system/email-templates/${testModal.id}/send-test`, payload).catch(() => {});
      return;
    }

    const { isConfirmed } = await Swal.fire({
      title: 'Send Test Email?',
      html: `A test email for <strong>${testModal.name}</strong> will be sent to<br><strong>${targetEmail}</strong>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, send it!',
      confirmButtonColor: '#6366f1',
    });
    if (!isConfirmed) return;

    setSendingTest(true);
    try {
      const res = await axiosLaravel.post(`/system/email-templates/${testModal.id}/send-test`, payload);
      setTestModal(null);
      Swal.fire({
        title: 'Sent!',
        html: res.data?.message || 'Test email dispatched successfully.',
        icon: 'success',
      });
    } catch (err) {
      Swal.fire('Error', err.response?.data?.message || 'Failed to send test email.', 'error');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-50 p-md">
      <div className="glass-card rounded-3xl p-xl w-full max-w-md shadow-xl bg-white">
        {/* Header */}
        <div className="flex items-start gap-3 mb-lg">
          <div className="w-10 h-10 rounded-2xl bg-indigo-100 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-indigo-600 text-[22px]">send</span>
          </div>
          <div>
            <h3 className="text-headline-md font-bold text-on-surface">Send Test Email</h3>
            <p className="text-body-sm text-on-surface-variant mt-xs">
              Template: <span className="font-mono font-bold text-primary">{testModal.identifier}</span>
            </p>
          </div>
        </div>

        {/* Selector Type Toggle Tabs — Custom Email first */}
        <div className="flex border-b border-outline-variant/30 mb-md">
          <button
            type="button"
            onClick={() => setUseCustomEmail(true)}
            className={`flex-1 py-sm font-bold text-xs border-b-2 transition-all ${
              useCustomEmail ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant/60'
            }`}
          >
            Custom Email Address
          </button>
          <button
            type="button"
            onClick={() => setUseCustomEmail(false)}
            className={`flex-1 py-sm font-bold text-xs border-b-2 transition-all ${
              !useCustomEmail ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant/60'
            }`}
          >
            Select System User
          </button>
        </div>

        {/* Recipient Form Field */}
        {!useCustomEmail ? (
          <div className="space-y-xs mb-lg">
            <label className="block text-label-md font-bold">Recipient User <span className="text-error">*</span></label>
            {usersLoading ? (
              <div className="flex items-center gap-2 py-sm text-on-surface-variant text-sm">
                <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                Loading users…
              </div>
            ) : (
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">— Select a user —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="space-y-xs mb-lg">
            <label className="block text-label-md font-bold">Email Address <span className="text-error">*</span></label>
            <input
              type="email"
              value={customEmail}
              onChange={(e) => setCustomEmail(e.target.value)}
              placeholder="e.g. hello@example.com"
              className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        )}

        {/* Placeholder preview */}
        <div className="bg-slate-50 border border-outline-variant/30 rounded-2xl p-md mb-lg">
          <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-xs">Sample data that will be used</p>
          <div className="grid grid-cols-2 gap-xs text-xs font-mono text-on-surface-variant">
            {[
              ['user_name', useCustomEmail ? 'Test Recipient' : "Selected user's name"],
              ['title', 'Sample Task Title'],
              ['priority', 'high'],
              ['due_date', 'Now + 3 days'],
              ['old_status', 'pending'],
              ['new_status', 'in_progress'],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-1 text-[11px]">
                <span className="text-primary font-bold">{'{{' + k + '}}'}</span>
                <span className="opacity-60">→ {v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer buttons */}
        <div className="flex flex-col gap-sm border-t border-outline-variant/30 pt-md">
          <div className="flex items-center gap-xs text-[10px] text-on-surface-variant/70 font-mono">
            <span className="material-symbols-outlined text-[13px]">info</span>
            <span><strong>Sync</strong>: waits for result &nbsp;|&nbsp; <strong>Async</strong>: fires immediately, runs in background</span>
          </div>
          <div className="flex justify-end gap-sm">
            <button
              type="button"
              onClick={() => setTestModal(null)}
              disabled={sendingTest}
              className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSendTest('async')}
              disabled={sendingTest || (!useCustomEmail && !selectedUserId) || (useCustomEmail && !customEmail)}
              className="flex items-center gap-2 px-md py-sm rounded-xl font-bold border-2 border-indigo-600 text-indigo-600 hover:brightness-110 disabled:opacity-50 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">rocket_launch</span>
              Send Test Email (Async)
            </button>
            <button
              type="button"
              onClick={() => handleSendTest('sync')}
              disabled={sendingTest || (!useCustomEmail && !selectedUserId) || (useCustomEmail && !customEmail)}
              className="flex items-center gap-2 px-md py-sm rounded-xl font-bold border-2 border-indigo-600 bg-indigo-600 text-white hover:brightness-110 disabled:opacity-50 transition-all shadow-md shadow-indigo-600/20"
            >
              <span className="material-symbols-outlined text-[18px]">send</span>
              {sendingTest ? 'Sending…' : 'Send Test Email (Sync)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
