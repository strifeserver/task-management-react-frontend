import React, { useState, useEffect } from 'react';
import axiosLaravel from '../api/axiosLaravel';
import Swal from 'sweetalert2';

export const Documentation = () => {
  const [activeTab, setActiveTab] = useState('api');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEndpoint, setSelectedEndpoint] = useState(null);

  // Testing Sandbox State
  const [pathParams, setPathParams] = useState({});
  const [queryParams, setQueryParams] = useState({});
  const [requestBodyText, setRequestBodyText] = useState('');
  const [testingResponse, setTestingResponse] = useState(null);
  const [sendingRequest, setSendingRequest] = useState(false);

  // Grouped API Endpoints definitions based on current active routes
  const endpoints = [
    {
      group: 'Authentication',
      items: [
        {
          method: 'POST',
          path: '/api/auth/login',
          summary: 'Login to the system',
          description: 'Authenticate user credentials and retrieve a JWT bearer token.',
          requestBody: {
            email: 'admin@test.com',
            password: 'password123'
          },
          response: {
            status: 'success',
            message: 'Login successful',
            result: {
              access_token: 'eyJhbGciOiJIUzI1NiIsIn...',
              token_type: 'bearer',
              expires_in: 3600,
              user: {
                id: 1,
                name: 'Admin User',
                email: 'admin@test.com',
                role: 'admin'
              }
            }
          }
        },
        {
          method: 'GET',
          path: '/api/auth/me',
          summary: 'Get current user profile',
          description: 'Retrieve details of the currently authenticated session.',
          response: {
            status: 'success',
            message: 'User profile retrieved',
            result: {
              id: 1,
              name: 'Admin User',
              email: 'admin@test.com',
              role: 'admin',
              is_active: true
            }
          }
        }
      ]
    },
    {
      group: 'Task Management',
      items: [
        {
          method: 'GET',
          path: '/api/teams/{team_id}/tasks',
          summary: 'Get tasks for a team',
          description: 'Fetch all tasks scoped to a specific team, with optional query parameters. Use team_id = "all" to retrieve tasks across all teams.',
          parameters: [
            { name: 'team_id', type: 'path', required: true, description: 'ID of the team, or "all" to retrieve across all teams' },
            { name: 'status', type: 'query', required: false, description: 'Filter by status (pending, in_progress, completed, cancelled)' },
            { name: 'priority', type: 'query', required: false, description: 'Filter by priority (low, medium, high)' },
            { name: 'assigned_to', type: 'query', required: false, description: 'Filter by assignee ID or "unassigned"' },
            { name: 'search', type: 'query', required: false, description: 'Text search query matching titles or descriptions' }
          ],
          response: {
            status: 'success',
            message: 'Tasks list fetched',
            result: {
              data: [
                {
                  id: 2,
                  title: 'Write API docs',
                  description: 'Document all REST endpoints and JSON payloads.',
                  status: 'pending',
                  priority: 'medium',
                  due_date: '2026-08-04T00:00:00.000000Z',
                  assigned_to: 4,
                  created_by: 1,
                  team_id: 1,
                  assignee: { id: 4, name: 'John Doe' },
                  team: { id: 1, name: 'Engineering' }
                }
              ]
            }
          }
        },
        {
          method: 'POST',
          path: '/api/teams/{team_id}/tasks',
          summary: 'Create a task in a team',
          description: 'Create a new task within the specified team. Generates system activities and email notifications for assignees.',
          parameters: [
            { name: 'team_id', type: 'path', required: true, description: 'Parent team ID' }
          ],
          requestBody: {
            title: 'Implement OAuth Login',
            description: 'Integrate passport or social login with the auth server.',
            priority: 'high',
            due_date: '2026-08-10',
            assigned_to: 4
          },
          response: {
            status: 'success',
            message: 'Task created successfully',
            result: {
              id: 5,
              title: 'Implement OAuth Login',
              description: 'Integrate passport or social login.',
              status: 'pending',
              priority: 'high',
              due_date: '2026-08-10',
              assigned_to: 4,
              team_id: 1,
              created_by: 1
            }
          }
        },
        {
          method: 'GET',
          path: '/api/tasks/{id}',
          summary: 'Get task details',
          description: 'Fetch details, assignee, creator, and parent team info for a specific task.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Task ID' }
          ],
          response: {
            status: 'success',
            message: 'Task details retrieved',
            result: {
              id: 2,
              title: 'Write API docs',
              description: 'Document all REST endpoints.',
              status: 'pending',
              priority: 'medium',
              due_date: '2026-08-04T00:00:00.000000Z',
              assigned_to: 4,
              team_id: 1,
              assignee: { id: 4, name: 'John Doe' },
              team: { id: 1, name: 'Engineering' }
            }
          }
        },
        {
          method: 'PATCH',
          path: '/api/tasks/{id}',
          summary: 'Update task details',
          description: 'Modify any field on a task including title, description, priority, due date, status, assignee, and team.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Task ID' }
          ],
          requestBody: {
            title: 'Write API docs V2',
            priority: 'high',
            team_id: 2
          },
          response: {
            status: 'success',
            message: 'Task updated successfully',
            result: {
              id: 2,
              title: 'Write API docs V2',
              priority: 'high',
              team_id: 2
            }
          }
        },
        {
          method: 'DELETE',
          path: '/api/tasks/{id}',
          summary: 'Delete task',
          description: 'Delete a task permanently. Dispatches deletion notifications to connected WebSockets.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Task ID' }
          ],
          response: {
            status: 'success',
            message: 'Task deleted successfully'
          }
        },
        {
          method: 'PATCH',
          path: '/api/tasks/{id}/status',
          summary: 'Update task status',
          description: 'Quick action to transition a task status in the board view.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Task ID' }
          ],
          requestBody: {
            status: 'in_progress'
          },
          response: {
            status: 'success',
            message: 'Status updated successfully'
          }
        },
        {
          method: 'POST',
          path: '/api/tasks/batch',
          summary: 'Batch task operations',
          description: 'Offload bulk actions (change status, reassign, delete) to background queues asynchronously with Socket.io progress updates.',
          requestBody: {
            ids: [2, 3, 5],
            action: 'status',
            status: 'completed',
            assignee_id: null
          },
          response: {
            status: 'success',
            message: 'Batch task operations successfully queued for processing.'
          }
        }
      ]
    },
    {
      group: 'Task Comments',
      items: [
        {
          method: 'GET',
          path: '/api/tasks/{taskId}/comments',
          summary: 'Get comments list',
          description: 'Fetch all comment logs left on a task card.',
          parameters: [
            { name: 'taskId', type: 'path', required: true, description: 'Task ID' }
          ],
          response: {
            status: 'success',
            message: 'Comments retrieved',
            result: [
              {
                id: 1,
                task_id: 2,
                body: 'I will finish writing this document by Tuesday.',
                user: { id: 4, name: 'John Doe' },
                created_at: '2026-07-30T10:15:00Z'
              }
            ]
          }
        },
        {
          method: 'POST',
          path: '/api/tasks/{taskId}/comments',
          summary: 'Add a comment',
          description: 'Create a comment on the task card.',
          parameters: [
            { name: 'taskId', type: 'path', required: true, description: 'Task ID' }
          ],
          requestBody: {
            body: 'Let me know if you need any resources.'
          },
          response: {
            status: 'success',
            message: 'Comment added successfully'
          }
        },
        {
          method: 'DELETE',
          path: '/api/tasks/{taskId}/comments/{commentId}',
          summary: 'Delete comment',
          description: 'Remove a comment from a task.',
          parameters: [
            { name: 'taskId', type: 'path', required: true, description: 'Task ID' },
            { name: 'commentId', type: 'path', required: true, description: 'Comment ID' }
          ],
          response: {
            status: 'success',
            message: 'Comment deleted successfully'
          }
        }
      ]
    },
    {
      group: 'Teams Management',
      items: [
        {
          method: 'GET',
          path: '/api/teams',
          summary: 'Get list of teams',
          description: 'Retrieve a list of all active teams.',
          response: {
            status: 'success',
            result: {
              data: [
                { id: 1, name: 'Engineering', created_by: 1 },
                { id: 2, name: 'Marketing', created_by: 1 }
              ]
            }
          }
        },
        {
          method: 'POST',
          path: '/api/teams',
          summary: 'Create a new team',
          description: 'Create a new team (requires Admin or Manager roles). Automatically assigns the creator as team lead.',
          requestBody: {
            name: 'QA & Testing'
          },
          response: {
            status: 'success',
            result: {
              id: 4,
              name: 'QA & Testing',
              created_by: 1
            }
          }
        },
        {
          method: 'GET',
          path: '/api/teams/{id}',
          summary: 'Get team details',
          description: 'Retrieve a specific team along with all its members and roles.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Team ID' }
          ],
          response: {
            status: 'success',
            result: {
              id: 1,
              name: 'Engineering',
              members: [
                { id: 3, name: 'Manager User', role: 'lead' },
                { id: 4, name: 'John Doe', role: 'member' }
              ]
            }
          }
        },
        {
          method: 'POST',
          path: '/api/teams/{id}/members',
          summary: 'Add team member',
          description: 'Attach a user to the team with a specific role.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Team ID' }
          ],
          requestBody: {
            user_id: 5,
            role: 'member'
          },
          response: {
            status: 'success',
            message: 'Member added successfully'
          }
        },
        {
          method: 'DELETE',
          path: '/api/teams/{id}/members/{user_id}',
          summary: 'Remove team member',
          description: 'Detach a user from the team roster.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'Team ID' },
            { name: 'user_id', type: 'path', required: true, description: 'User ID to remove' }
          ],
          response: {
            status: 'success',
            message: 'Member removed successfully'
          }
        }
      ]
    },
    {
      group: 'Users Management',
      items: [
        {
          method: 'GET',
          path: '/api/users',
          summary: 'Get list of users',
          description: 'Get all users list with pagination options.',
          parameters: [
            { name: 'paginate', type: 'query', required: false, description: 'Boolean flag to toggle pagination' },
            { name: 'per_page', type: 'query', required: false, description: 'Number of rows per page' }
          ],
          response: {
            status: 'success',
            result: {
              data: [
                { id: 1, name: 'Admin User', email: 'admin@test.com', role: 'admin', is_active: true }
              ]
            }
          }
        },
        {
          method: 'POST',
          path: '/api/users',
          summary: 'Create a new user',
          description: 'Create a user login profile and assign roles.',
          requestBody: {
            name: 'Sarah Connor',
            email: 'sarah@test.com',
            password: 'password123',
            role: 'team_member',
            access_level_id: 3
          },
          response: {
            status: 'success',
            message: 'User created'
          }
        },
        {
          method: 'PATCH',
          path: '/api/users/{id}/status',
          summary: 'Toggle user status',
          description: 'Enable or disable a user login access profile.',
          parameters: [
            { name: 'id', type: 'path', required: true, description: 'User ID' }
          ],
          response: {
            status: 'success',
            message: 'User status updated successfully'
          }
        }
      ]
    },
    {
      group: 'System Monitoring & Developer Tools',
      items: [
        {
          method: 'GET',
          path: '/api/system/activity-logs',
          summary: 'Audit Activity Logs',
          description: 'Query user activity audit trails, logs, updates, and creation history.',
          parameters: [
            { name: 'table_name', type: 'query', required: false, description: 'Filter by DB table name (e.g. tasks, users)' },
            { name: 'record_id', type: 'query', required: false, description: 'Filter by exact DB row ID' }
          ],
          response: {
            status: 'success',
            result: {
              data: [
                {
                  id: 120,
                  user: { name: 'Admin User' },
                  action_type: 'UPDATE',
                  description: 'Updated task: Write API docs V2',
                  created_at: '2026-07-30T16:41:39Z'
                }
              ]
            }
          }
        },
        {
          method: 'GET',
          path: '/api/system/api-logs',
          summary: 'Query Request/Response Logs',
          description: 'Read the parsed route-segregated logs captured by ApiLogMiddleware.',
          response: {
            status: 'success',
            result: [
              {
                file_name: 'api_teams_tasks.log',
                size_bytes: 4056,
                last_modified: '2026-07-30T16:51:13Z'
              }
            ]
          }
        },
        {
          method: 'GET',
          path: '/api/system/jobs',
          summary: 'System Jobs Monitor',
          description: 'Retrieve details on database queue logs, pending execution states, and failed processing jobs.',
          response: {
            status: 'success',
            result: {
              pending_jobs_count: 0,
              failed_jobs_count: 0
            }
          }
        }
      ]
    }
  ];

  // Initialize testing variables when endpoint changes
  useEffect(() => {
    if (!selectedEndpoint) return;
    setTestingResponse(null);

    // Extract path params e.g. {team_id}
    const pathMatches = selectedEndpoint.path.match(/\{[^}]+\}/g) || [];
    const initialPaths = {};
    pathMatches.forEach(m => {
      const clean = m.replace(/[{}]/g, '');
      initialPaths[clean] = '';
    });
    setPathParams(initialPaths);

    // Query parameters
    const initialQueries = {};
    (selectedEndpoint.parameters || []).forEach(p => {
      if (p.type === 'query') {
        initialQueries[p.name] = '';
      }
    });
    setQueryParams(initialQueries);

    // Request body text
    if (selectedEndpoint.requestBody) {
      setRequestBodyText(JSON.stringify(selectedEndpoint.requestBody, null, 2));
    } else {
      setRequestBodyText('');
    }
  }, [selectedEndpoint]);

  const handleSelectEndpoint = (item) => {
    setSelectedEndpoint(item);
  };

  const runApiTest = async () => {
    if (!selectedEndpoint) return;
    setSendingRequest(true);
    setTestingResponse(null);

    const startTime = Date.now();

    try {
      // 1. Resolve path parameter variables
      let finalPath = selectedEndpoint.path;
      Object.keys(pathParams).forEach(key => {
        finalPath = finalPath.replace(`{${key}}`, pathParams[key]);
      });

      if (finalPath.startsWith('/api')) {
        finalPath = finalPath.replace(/^\/api/, '');
      }

      // 2. Resolve query parameters
      const activeQueries = {};
      Object.keys(queryParams).forEach(key => {
        if (queryParams[key] !== '') {
          activeQueries[key] = queryParams[key];
        }
      });

      // 3. Resolve request body
      let payload = null;
      if (requestBodyText.trim()) {
        try {
          payload = JSON.parse(requestBodyText);
        } catch (_) {
          Swal.fire('JSON Error', 'The request body is not valid JSON.', 'error');
          setSendingRequest(false);
          return;
        }
      }

      // 4. Send Request using axiosLaravel instance
      const response = await axiosLaravel.request({
        method: selectedEndpoint.method.toLowerCase(),
        url: finalPath,
        params: activeQueries,
        data: payload
      });

      const duration = Date.now() - startTime;

      setTestingResponse({
        status: response.status,
        statusText: response.statusText,
        duration: `${duration} ms`,
        headers: response.headers,
        data: response.data
      });
    } catch (err) {
      const duration = Date.now() - startTime;
      console.error(err);
      setTestingResponse({
        status: err.response?.status || 'Error',
        statusText: err.response?.statusText || err.message,
        duration: `${duration} ms`,
        headers: err.response?.headers || {},
        data: err.response?.data || { error: err.message }
      });
    } finally {
      setSendingRequest(false);
    }
  };

  const filteredEndpoints = endpoints.map(group => {
    const items = group.items.filter(item => 
      item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.method.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return { ...group, items };
  }).filter(group => group.items.length > 0);

  const getMethodBadgeClass = (method) => {
    switch (method) {
      case 'GET': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'POST': return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'PATCH': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'PUT': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'DELETE': return 'bg-rose-50 text-rose-700 border-rose-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-lg">
      <div>
        <h2 className="text-headline-lg font-bold text-on-surface">System Documentation</h2>
        <p className="text-body-md text-on-surface-variant">Access API endpoints, developer catalogs, and configurations.</p>
      </div>

      {/* Tabs Layout */}
      <div className="flex border-b border-outline-variant/30 gap-sm">
        <button
          onClick={() => setActiveTab('api')}
          className={`flex items-center gap-2 py-sm px-md font-bold text-body-sm transition-all border-b-2 ${
            activeTab === 'api'
              ? 'border-primary text-primary'
              : 'border-transparent text-on-surface-variant hover:text-primary hover:border-primary/30'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">api</span>
          API Reference & Test Sandbox
        </button>
      </div>

      {/* Tab Content */}
      <div className="glass-card rounded-3xl p-xl bg-white shadow-sm min-h-[500px]">
        {activeTab === 'api' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
            {/* Sidebar List */}
            <div className="lg:col-span-4 border-r border-outline-variant/20 pr-md space-y-md">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
                <input
                  type="text"
                  placeholder="Filter endpoints..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-xl pr-md py-sm rounded-xl border border-outline-variant bg-surface-container-low text-body-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-lg overflow-y-auto max-h-[700px] pr-xs">
                {filteredEndpoints.map((group, gIdx) => (
                  <div key={gIdx} className="space-y-sm">
                    <h4 className="text-label-sm font-bold text-on-surface-variant/70 uppercase tracking-wider pl-xs">{group.group}</h4>
                    <div className="space-y-xs">
                      {group.items.map((item, iIdx) => (
                        <button
                          key={iIdx}
                          onClick={() => handleSelectEndpoint(item)}
                          className={`w-full text-left p-sm rounded-xl border transition-all flex items-start gap-sm ${
                            selectedEndpoint?.path === item.path && selectedEndpoint?.method === item.method
                              ? 'border-primary/40 bg-primary/5'
                              : 'border-outline-variant/30 hover:bg-slate-50'
                          }`}
                        >
                          <span className={`text-[10px] font-mono font-bold px-xs py-xxs border rounded ${getMethodBadgeClass(item.method)}`}>
                            {item.method}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-label-sm font-bold text-on-surface truncate">{item.summary}</p>
                            <p className="text-[10px] font-mono text-on-surface-variant/80 truncate mt-xxs">{item.path}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Content Details & Test Form */}
            <div className="lg:col-span-8 space-y-lg overflow-y-auto max-h-[850px] pr-xs">
              {selectedEndpoint ? (
                <div className="space-y-lg">
                  {/* Route Title info */}
                  <div className="space-y-md">
                    <div className="flex flex-wrap items-center gap-md">
                      <span className={`text-label-sm font-mono font-bold px-sm py-xs border rounded-lg ${getMethodBadgeClass(selectedEndpoint.method)}`}>
                        {selectedEndpoint.method}
                      </span>
                      <span className="text-body-md font-mono font-bold text-on-surface bg-surface-container-high px-md py-xs rounded-lg select-all">
                        {selectedEndpoint.path}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-title-lg font-bold text-on-surface">{selectedEndpoint.summary}</h3>
                      <p className="text-body-sm text-on-surface-variant mt-xs leading-relaxed">{selectedEndpoint.description}</p>
                    </div>
                  </div>

                  {/* Sandbox Run Block */}
                  <div className="border border-indigo-100 rounded-3xl p-lg bg-indigo-50/20 space-y-md">
                    <div className="flex items-center justify-between">
                      <h4 className="text-title-sm font-bold text-indigo-900 flex items-center gap-sm">
                        <span className="material-symbols-outlined text-[20px] text-indigo-700">science</span>
                        API Test Sandbox
                      </h4>
                      <button
                        onClick={runApiTest}
                        disabled={sendingRequest}
                        className="bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-indigo-300 px-lg py-sm rounded-xl text-label-md font-bold transition-all flex items-center gap-sm shadow-sm"
                      >
                        {sendingRequest ? (
                          <>
                            <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                            Sending...
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                            Run API Test
                          </>
                        )}
                      </button>
                    </div>

                    {/* Path Parameters inputs */}
                    {Object.keys(pathParams).length > 0 && (
                      <div className="space-y-xs">
                        <span className="text-label-sm font-bold text-indigo-800 uppercase tracking-wide">Path Parameters</span>
                        <div className="grid grid-cols-2 gap-sm">
                          {Object.keys(pathParams).map((paramName) => (
                            <div key={paramName} className="space-y-xs">
                              <label className="text-body-xs font-mono font-bold text-on-surface-variant">{paramName}*</label>
                              <input
                                type="text"
                                required
                                value={pathParams[paramName]}
                                onChange={(e) => setPathParams(prev => ({ ...prev, [paramName]: e.target.value }))}
                                placeholder={`Enter ${paramName}`}
                                className="w-full px-md py-sm rounded-lg border border-indigo-200/50 bg-white text-body-sm focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Query parameters inputs */}
                    {Object.keys(queryParams).length > 0 && (
                      <div className="space-y-xs">
                        <span className="text-label-sm font-bold text-indigo-800 uppercase tracking-wide">Query Parameters</span>
                        <div className="grid grid-cols-2 gap-sm">
                          {Object.keys(queryParams).map((paramName) => (
                            <div key={paramName} className="space-y-xs">
                              <label className="text-body-xs font-mono font-bold text-on-surface-variant">{paramName}</label>
                              <input
                                type="text"
                                value={queryParams[paramName]}
                                onChange={(e) => setQueryParams(prev => ({ ...prev, [paramName]: e.target.value }))}
                                placeholder={`Enter ${paramName} (optional)`}
                                className="w-full px-md py-sm rounded-lg border border-indigo-200/50 bg-white text-body-sm focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Request Body input */}
                    {selectedEndpoint.requestBody && (
                      <div className="space-y-xs">
                        <span className="text-label-sm font-bold text-indigo-800 uppercase tracking-wide">Request Body JSON</span>
                        <textarea
                          rows={6}
                          value={requestBodyText}
                          onChange={(e) => setRequestBodyText(e.target.value)}
                          className="w-full p-md rounded-xl border border-indigo-200/50 bg-slate-900 text-emerald-400 text-body-xs font-mono focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Test Response output */}
                    {testingResponse && (
                      <div className="pt-md border-t border-indigo-100 space-y-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-label-sm font-bold text-indigo-800 uppercase tracking-wide">Response Code</span>
                          <div className="flex gap-md text-body-xs font-bold font-mono">
                            <span className={testingResponse.status >= 200 && testingResponse.status < 300 ? 'text-emerald-600' : 'text-rose-600'}>
                              STATUS: {testingResponse.status} {testingResponse.statusText}
                            </span>
                            <span className="text-indigo-600">TIME: {testingResponse.duration}</span>
                          </div>
                        </div>
                        <pre className="p-md rounded-2xl bg-slate-950 text-slate-100 text-body-xs font-mono overflow-x-auto max-h-[300px] select-all">
                          {JSON.stringify(testingResponse.data, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Standard Static Documentation references below the Sandbox */}
                  {selectedEndpoint.parameters && (
                    <div className="space-y-sm">
                      <h4 className="text-label-md font-bold text-on-surface">Parameter Specifications</h4>
                      <div className="border border-outline-variant/35 rounded-2xl overflow-hidden bg-surface-container-lowest">
                        <table className="w-full text-left text-body-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-outline-variant/35 text-label-sm font-bold">
                              <th className="p-md">Name</th>
                              <th className="p-md">Type</th>
                              <th className="p-md">Required</th>
                              <th className="p-md">Description</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedEndpoint.parameters.map((param, idx) => (
                              <tr key={idx} className="border-b border-outline-variant/20 last:border-0">
                                <td className="p-md font-mono text-primary font-bold">{param.name}</td>
                                <td className="p-md text-on-surface-variant">{param.type}</td>
                                <td className="p-md">
                                  {param.required ? (
                                    <span className="bg-rose-50 text-rose-700 text-[10px] font-bold px-sm py-xxs border border-rose-100 rounded">Yes</span>
                                  ) : (
                                    <span className="text-on-surface-variant/60 text-[10px]">No</span>
                                  )}
                                </td>
                                <td className="p-md text-on-surface-variant">{param.description}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {selectedEndpoint.response && (
                    <div className="space-y-sm">
                      <h4 className="text-label-md font-bold text-on-surface">Sample Response Specification</h4>
                      <pre className="p-md rounded-2xl bg-slate-900 text-slate-300 text-body-xs font-mono overflow-x-auto">
                        {JSON.stringify(selectedEndpoint.response, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-xl space-y-md text-on-surface-variant/60">
                  <span className="material-symbols-outlined text-[64px]" style={{ fontVariationSettings: "'FILL' 0" }}>description</span>
                  <div>
                    <h4 className="text-title-md font-bold text-on-surface">Select an Endpoint</h4>
                    <p className="text-body-sm">Choose an API endpoint from the sidebar catalog to view specifications, request parameters, and run live API sandbox tests.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
