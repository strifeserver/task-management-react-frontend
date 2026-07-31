export const topNavItems = [
  { name: 'Dashboard', path: '/dashboard', icon: 'dashboard', roles: ['admin'], permissionModule: 'Dashboard' },
  { name: 'Analytics', path: '/analytics', icon: 'analytics', roles: ['admin', 'manager'] },
  { name: 'Tasks', path: '/tasks', icon: 'assignment', roles: ['admin', 'manager', 'team_member'], permissionModule: 'Tasks' },
  { name: 'Teams', path: '/teams', icon: 'groups', roles: ['admin', 'manager'], permissionModule: 'Teams' },
  { name: 'My Account', path: '/my-account', icon: 'manage_accounts', roles: ['admin', 'manager', 'team_member'] },
];

export const navGroups = [
  {
    id: 'users-management',
    label: 'Users Management',
    items: [
      { name: 'Users', path: '/users', icon: 'person', roles: ['admin'], permissionModule: 'Users' },
      { name: 'Access Level', path: '/access-levels', icon: 'admin_panel_settings', roles: ['admin'], permissionModule: 'Access Levels' },
    ],
  },
  {
    id: 'emails-management',
    label: 'Emails Management',
    items: [
      { name: 'Email Templates', path: '/email-templates', icon: 'mark_email_read', roles: ['admin'], permissionModule: 'Email Templates' },
      { name: 'Email Outbox', path: '/email-outbox', icon: 'outbox', roles: ['admin', 'manager'], permissionModule: 'Email Outbox' },
    ],
  },
  {
    id: 'admin-tools',
    label: 'Admin Tools',
    items: [
      { name: 'Cron Manager', path: '/cron-manager', icon: 'schedule', roles: ['admin'] },
      { name: 'System Monitoring', path: '/debug-monitoring', icon: 'terminal', roles: ['admin'] },
      { name: 'Documentation', path: '/documentation', icon: 'description', roles: ['admin'] },
      { name: 'Settings', path: '/settings', icon: 'settings', roles: ['admin'], permissionModule: 'Settings' },
    ],
  },
];

/**
 * Resolve permissions object from user (supports snake_case or camelCase from API).
 */
export function getUserPermissions(user) {
  const accessLevel = user?.access_level || user?.accessLevel;
  return accessLevel?.permissions || null;
}

/**
 * Whether the current user can see a nav item (role + optional access-level module).
 */
export function canSeeNavItem(item, user) {
  if (!user) return false;
  if (item.roles && !item.roles.includes(user.role)) return false;

  if (item.permissionModule) {
    const permissions = getUserPermissions(user);
    if (permissions && permissions[item.permissionModule]) {
      return permissions[item.permissionModule].access === true;
    }
  }

  return true;
}

export function getVisibleNavItems(items, user) {
  return items.filter((item) => canSeeNavItem(item, user));
}

export function getVisibleNavGroups(user) {
  return navGroups
    .map((group) => ({
      ...group,
      items: getVisibleNavItems(group.items, user),
    }))
    .filter((group) => group.items.length > 0);
}
