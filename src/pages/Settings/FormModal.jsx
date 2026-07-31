import React from 'react';

export const FormModal = ({ showModal, setShowModal, editingId, form, setForm, handleSubmit }) => {
  if (!showModal) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-50 p-md">
      <div className="glass-card rounded-3xl p-xl w-full max-w-md shadow-xl bg-white">
        <h3 className="text-headline-md font-bold text-primary mb-lg">
          {editingId ? 'Modify Setting' : 'New Setting'}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-md">
          {!editingId && (
            <div>
              <label className="block text-label-md font-bold mb-xs">
                Setting Key <span className="text-error">*</span>
              </label>
              <input type="text" required value={form.setting_name}
                onChange={(e) => setForm(f => ({ ...f, setting_name: e.target.value }))}
                placeholder="e.g. max_tasks_per_user"
                className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
              <p className="text-xs text-on-surface-variant mt-xs">Spaces are auto-converted to underscores.</p>
            </div>
          )}
          
          <div>
            <label className="block text-label-md font-bold mb-xs">
              {editingId ? 'Setting Value' : 'Value'} <span className="text-error">*</span>
            </label>
            <input type="text" required value={form.setting_value}
              onChange={(e) => setForm(f => ({ ...f, setting_value: e.target.value }))}
              className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          
          <div>
            <label className="block text-label-md font-bold mb-xs">Description</label>
            <textarea rows={3} value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder={editingId ? '' : 'Optional — what does this setting control?'}
              className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          
          <div className="flex justify-end gap-sm pt-md border-t border-outline-variant/30">
            <button type="button" onClick={() => setShowModal(false)}
              className="px-md py-sm rounded-xl font-bold border border-outline-variant/50 hover:bg-slate-50">Cancel</button>
            <button type="submit"
              className="px-md py-sm rounded-xl font-bold bg-primary text-on-primary hover:brightness-110">
              {editingId ? 'Save Changes' : 'Create Setting'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
