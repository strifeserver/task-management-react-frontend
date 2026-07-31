import React from 'react';

export const FormModal = ({ showModal, setShowModal, editingId, form, setForm, handleSubmit }) => {
  if (!showModal) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-50 p-md">
      <div className="glass-card rounded-3xl p-xl w-full max-w-2xl shadow-xl bg-white max-h-[90vh] overflow-y-auto custom-scrollbar">
        <h3 className="text-headline-md font-bold text-primary mb-lg">
          {editingId ? 'Edit Email Template' : 'New Email Template'}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-md">
          <div className="grid grid-cols-2 gap-md">
            <div>
              <label className="block text-label-md font-bold mb-xs">
                Identifier {editingId ? '' : <span className="text-error">*</span>}
              </label>
              <input type="text" required={!editingId} value={form.identifier}
                disabled={!!editingId}
                onChange={(e) => setForm(f => ({ ...f, identifier: e.target.value }))}
                placeholder="e.g. task_assigned"
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono disabled:opacity-50 disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-label-md font-bold mb-xs">Display Name <span className="text-error">*</span></label>
              <input type="text" required value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-md">
            <div>
              <label className="block text-label-md font-bold mb-xs">Title <span className="text-error">*</span></label>
              <input type="text" required value={form.title}
                onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
            <div>
              <label className="block text-label-md font-bold mb-xs">Sender Email <span className="text-error">*</span></label>
              <input type="email" required value={form.email}
                onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <div>
            <label className="block text-label-md font-bold mb-xs">Subject <span className="text-error">*</span></label>
            <input type="text" required value={form.subject}
              onChange={(e) => setForm(f => ({ ...f, subject: e.target.value }))}
              placeholder="Use {{placeholders}} for dynamic content"
              className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div>
            <label className="block text-label-md font-bold mb-xs">Content <span className="text-error">*</span></label>
            <textarea required rows={6} value={form.content}
              onChange={(e) => setForm(f => ({ ...f, content: e.target.value }))}
              placeholder="HTML or plain text email body…"
              className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div className="flex items-center gap-xl">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.auto_reply}
                onChange={(e) => setForm(f => ({ ...f, auto_reply: e.target.checked }))}
                className="w-4 h-4 rounded text-primary" />
              <span className="text-label-md font-bold">Auto Reply</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_enabled}
                onChange={(e) => setForm(f => ({ ...f, is_enabled: e.target.checked }))}
                className="w-4 h-4 rounded text-primary" />
              <span className="text-label-md font-bold">Enabled</span>
            </label>
          </div>
          <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
            <button type="button" onClick={() => setShowModal(false)}
              className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50">Cancel</button>
            <button type="submit"
              className="px-md py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110">
              {editingId ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
