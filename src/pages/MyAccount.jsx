import React, { useState } from 'react';
import axiosLaravel from '../api/axiosLaravel';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';

export const MyAccount = () => {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password && password !== passwordConfirmation) {
      return Swal.fire('Error', 'Passwords do not match.', 'error');
    }

    Swal.fire({ title: 'Saving...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
    try {
      const payload = { name };
      if (password) {
        payload.password = password;
        payload.password_confirmation = passwordConfirmation;
      }
      
      const res = await axiosLaravel.patch('/auth/profile', payload);
      setUser(res.data.result);
      setPassword('');
      setPasswordConfirmation('');
      Swal.fire('Success', 'Profile updated successfully.', 'success');
    } catch (err) {
      Swal.fire('Failed', err.response?.data?.message || 'Error updating profile.', 'error');
    }
  };

  return (
    <div className="space-y-lg max-w-2xl mx-auto">
      <div>
        <h2 className="text-headline-lg font-bold text-on-surface">My Account</h2>
        <p className="text-body-md text-on-surface-variant">Update your personal information and change your password.</p>
      </div>

      <div className="glass-card p-xl rounded-3xl shadow-sm bg-white">
        <form onSubmit={handleSubmit} className="space-y-xl">
          
          <div className="space-y-md">
            <h3 className="text-title-lg font-bold border-b pb-sm border-outline-variant/30">Profile Information</h3>
            <div>
              <label className="block text-label-md font-bold mb-xs text-on-surface">Email Address</label>
              <input type="email" disabled value={user?.email || ''} 
                className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-100 text-body-md opacity-70 cursor-not-allowed" />
              <p className="text-xs text-on-surface-variant mt-1">Email cannot be changed.</p>
            </div>
            <div>
              <label className="block text-label-md font-bold mb-xs text-on-surface">Full Name <span className="text-error">*</span></label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-50 text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
            </div>
          </div>

          <div className="space-y-md pt-md">
            <h3 className="text-title-lg font-bold border-b pb-sm border-outline-variant/30">Change Password</h3>
            <p className="text-sm text-on-surface-variant mb-4">Leave blank if you don't want to change your password.</p>
            <div>
              <label className="block text-label-md font-bold mb-xs text-on-surface">New Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-50 text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
            </div>
            <div>
              <label className="block text-label-md font-bold mb-xs text-on-surface">Confirm New Password</label>
              <input type="password" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)}
                className="w-full px-md py-sm rounded-xl border border-outline-variant bg-slate-50 text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
            </div>
          </div>

          <div className="flex justify-end pt-md border-t border-outline-variant/30">
            <button type="submit"
              className="px-xl py-md rounded-xl font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
