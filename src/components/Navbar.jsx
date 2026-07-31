import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../utils/swalLoading';
import {
  topNavItems,
  getVisibleNavItems,
  getVisibleNavGroups,
} from '../config/navigation';

const NavLink = ({ item, isActive }) => (
  <Link
    to={item.path}
    className={`flex items-center gap-3 px-3 py-2.5 transition-all rounded-lg group ${isActive
        ? 'text-primary font-bold bg-primary-container/10'
        : 'text-on-surface-variant hover:bg-primary-container/5 hover:translate-x-1 duration-200'
      }`}
  >
    <span
      className="material-symbols-outlined text-[20px]"
      style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
    >
      {item.icon}
    </span>
    <span className="text-label-md font-label-md">{item.name}</span>
  </Link>
);

const NavGroup = ({ group, isExpanded, onToggle, location, indent = false }) => {
  const groupActive = group.items.some((item) => location.pathname.startsWith(item.path));

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg transition-all text-left ${groupActive
            ? 'text-primary font-bold bg-primary-container/5'
            : 'text-on-surface-variant hover:bg-primary-container/5'
          }`}
      >
        <span className="text-label-md font-bold tracking-wide">{group.label}</span>
        <span
          className={`material-symbols-outlined text-[18px] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''
            }`}
        >
          expand_more
        </span>
      </button>

      {isExpanded && (
        <div className={`space-y-0.5 ${indent ? 'pl-2' : ''}`}>
          {group.items.map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2 ml-2 rounded-lg transition-all group border-l-2 ${isActive
                    ? 'text-primary font-bold bg-primary-container/10 border-primary'
                    : 'text-on-surface-variant hover:bg-primary-container/5 hover:translate-x-1 duration-200 border-transparent'
                  }`}
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                >
                  {item.icon}
                </span>
                <span className="text-label-md">{item.name}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const Navbar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [expandedGroups, setExpandedGroups] = useState({});

  const visibleTopItems = getVisibleNavItems(topNavItems, user);
  const visibleGroups = getVisibleNavGroups(user);

  useEffect(() => {
    setExpandedGroups((prev) => {
      const next = { ...prev };
      visibleGroups.forEach((group) => {
        const isActiveGroup = group.items.some((item) => location.pathname.startsWith(item.path));
        if (isActiveGroup) {
          next[group.id] = true;
        }
      });
      return next;
    });
  }, [location.pathname, user?.id]);

  const toggleGroup = (groupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleLogout = async () => {
    const confirm = await Swal.fire({
      title: 'Sign Out?',
      text: 'Are you sure you want to log out?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#4648d4',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, sign out',
      cancelButtonText: 'Cancel',
    });

    if (!confirm.isConfirmed) return;

    showLoading('Signing out...');
    try {
      await logout();
      hideLoading();
      navigate('/login');
    } catch (err) {
      hideLoading();
      Swal.fire('Error', 'Failed to sign out. Please try again.', 'error');
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar Navigation */}
      <aside className="hidden md:flex flex-col h-full w-64 bg-surface-container-low border-r border-outline-variant/50 p-md z-50">
        <div className="flex items-center gap-3 px-2 mb-6 shrink-0">
          <div className="w-10 h-10 bg-primary-container rounded-lg flex items-center justify-center text-on-primary-container">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>dataset</span>
          </div>
          <div>
            <h2 className="text-body-lg font-headline-md font-black text-on-surface leading-none">Task Management</h2>

          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto custom-scrollbar pr-1">
          {/* Top-level links */}
          {visibleTopItems.map((item) => (
            <NavLink
              key={item.path}
              item={item}
              isActive={location.pathname.startsWith(item.path)}
            />
          ))}

          {/* Collapsible groups */}
          {visibleGroups.length > 0 && visibleTopItems.length > 0 && (
            <div className="my-3 border-t border-outline-variant/20" />
          )}

          {visibleGroups.map((group) => (
            <NavGroup
              key={group.id}
              group={group}
              location={location}
              isExpanded={expandedGroups[group.id] ?? false}
              onToggle={() => toggleGroup(group.id)}
            />
          ))}
        </nav>

        <div className="pt-4 border-t border-outline-variant/20 space-y-1 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-error hover:bg-error-container/20 transition-all rounded-lg hover:translate-x-1"
          >
            <span className="material-symbols-outlined">logout</span>
            <span className="text-label-md font-label-md">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="sticky top-0 z-40 flex justify-between items-center w-full px-lg py-md bg-surface/80 backdrop-blur-md border-b border-outline-variant/50">
          <div className="flex items-center gap-4">
            <h1 className="text-headline-md font-headline-md font-bold text-primary">Task Management & Analytics Platform</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 pl-2">
              <div className="hidden sm:block text-right mr-2">
                <span className="text-label-md font-label-md font-bold text-on-surface block leading-none">{user?.name}</span>
                <span className="text-xs text-on-surface-variant opacity-70 uppercase tracking-wider">{user?.role}</span>
              </div>
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary-container">
                <img
                  className="w-full h-full object-cover"
                  src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || '')}&background=4648d4&color=fff`}
                  alt={user?.name}
                />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto custom-scrollbar bg-background p-lg">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
