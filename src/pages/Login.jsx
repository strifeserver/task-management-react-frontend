import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../utils/swalLoading';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      Swal.fire({ icon: 'warning', title: 'Required Fields', text: 'Please fill in all credentials.' });
      return;
    }

    showLoading('Signing in...');
    try {
      const userData = await login(email, password);
      hideLoading();
      Swal.fire({
        icon: 'success',
        title: 'Welcome back!',
        text: 'Login successful.',
        timer: 1500,
        showConfirmButton: false,
      });
      // Redirect based on role
      if (userData?.role === 'admin') {
        navigate('/dashboard');
      } else if (userData?.role === 'manager') {
        navigate('/analytics');
      } else {
        navigate('/tasks');
      }
    } catch (err) {
      hideLoading();
      const status = err.response?.status;
      let errorMsg = 'An unexpected error occurred. Please try again later.';
      
      if (status === 401) {
        errorMsg = 'Incorrect email or password. Please check your credentials and try again.';
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      } else if (err.message) {
        errorMsg = err.message;
      }

      Swal.fire({
        icon: 'error',
        title: 'Sign In Failed',
        text: errorMsg,
      });
    }
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background px-md">
      <div className="glass-card p-xl rounded-3xl w-full max-w-md shadow-lg">
        <div className="flex items-center gap-3 justify-center mb-lg">
          <div className="w-12 h-12 bg-primary-container rounded-xl flex items-center justify-center text-on-primary-container">
            <span className="material-symbols-outlined text-[28px]" style={{ fontVariationSettings: "'FILL' 1" }}>dataset</span>
          </div>
          <div>
            <h2 className="text-headline-md font-bold text-primary">Task Management</h2>
            <p className="text-label-sm opacity-60">Analytics Platform</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-md">
          <div>
            <label className="block text-label-md font-bold text-on-surface mb-sm">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-md py-sm rounded-lg border border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20 bg-white"
              placeholder="e.g. admin@test.com"
            />
          </div>
          <div>
            <label className="block text-label-md font-bold text-on-surface mb-sm">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-md py-sm rounded-lg border border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20 bg-white"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-lg py-md px-lg bg-primary text-on-primary rounded-xl font-bold hover:brightness-110 active:scale-[0.98] transition-all shadow-md flex items-center justify-center"
          >
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
};
