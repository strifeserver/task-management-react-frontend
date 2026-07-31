import React, { useEffect, useState } from 'react';
import axiosLaravel from '../../api/axiosLaravel';
import Swal from 'sweetalert2';
import { showLoading, hideLoading } from '../../utils/swalLoading';
import { useAuth } from '../../context/AuthContext';
import { getUserPermissions } from '../../config/navigation';

export const Teams = () => {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [teamDetail, setTeamDetail] = useState(null);
  const [allUsers, setAllUsers] = useState([]);

  // Check permissions
  const permissions = getUserPermissions(user) || {};
  const canCreateTeam = user?.role === 'admin' || permissions['Teams']?.create;

  // Form State
  const [newTeamName, setNewTeamName] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [memberRole, setMemberRole] = useState('member');

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    showLoading('Loading teams...');
    try {
      const [teamsRes, usersRes] = await Promise.all([
        axiosLaravel.get('/teams'),
        axiosLaravel.get('/users?paginate=false&per_page=1000'),
      ]);

      const list = teamsRes.data?.result?.data || [];
      setTeams(list);
      setAllUsers(usersRes.data?.result?.data || []);

      if (list.length > 0) {
        const firstId = list[0].id;
        setActiveTeamId(firstId);
        const detailRes = await axiosLaravel.get(`/teams/${firstId}`);
        setTeamDetail(detailRes.data?.result || null);
      }
    } catch (err) {
      console.error(err);
      Swal.fire('Error', 'Failed to load teams data.', 'error');
    } finally {
      hideLoading();
    }
  };

  const fetchTeamDetail = async (id) => {
    showLoading('Loading team...');
    try {
      const res = await axiosLaravel.get(`/teams/${id}`);
      setTeamDetail(res.data?.result || null);
    } catch (err) {
      console.error(err);
      Swal.fire('Error', 'Failed to load team details.', 'error');
    } finally {
      hideLoading();
    }
  };

  const selectTeam = async (id) => {
    setActiveTeamId(id);
    await fetchTeamDetail(id);
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!newTeamName) return;

    showLoading('Creating team...');
    try {
      const res = await axiosLaravel.post('/teams', { name: newTeamName });
      setNewTeamName('');

      const teamsRes = await axiosLaravel.get('/teams');
      const updated = teamsRes.data?.result?.data || [];
      setTeams(updated);

      const newId = res.data?.result?.id;
      if (newId) {
        setActiveTeamId(newId);
        const detailRes = await axiosLaravel.get(`/teams/${newId}`);
        setTeamDetail(detailRes.data?.result || null);
      }

      hideLoading();
      Swal.fire('Success', 'Team created successfully.', 'success');
    } catch (err) {
      hideLoading();
      Swal.fire('Failed', err.response?.data?.message || 'Error creating team.', 'error');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;

    showLoading('Adding member...');
    try {
      await axiosLaravel.post(`/teams/${activeTeamId}/members`, {
        user_id: selectedUser,
        role: memberRole
      });
      hideLoading();
      Swal.fire('Success', 'User added to team.', 'success');
      setSelectedUser('');
      setUserSearch('');
      setMemberRole('member');
      await fetchTeamDetail(activeTeamId);
    } catch (err) {
      hideLoading();
      Swal.fire('Failed', err.response?.data?.message || 'Error adding user.', 'error');
    }
  };

  const handleRemoveMember = async (memberId) => {
    const confirm = await Swal.fire({
      title: 'Remove Member?',
      text: 'Are you sure you want to remove this user from the team?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#4648d4',
      cancelButtonColor: '#ba1a1a',
      confirmButtonText: 'Yes, remove!'
    });

    if (confirm.isConfirmed) {
      showLoading('Removing member...');
      try {
        await axiosLaravel.delete(`/teams/${activeTeamId}/members/${memberId}`);
        hideLoading();
        Swal.fire('Removed!', 'User has been removed.', 'success');
        await fetchTeamDetail(activeTeamId);
      } catch (err) {
        hideLoading();
        Swal.fire('Failed!', err.response?.data?.message || 'Error removing user.', 'error');
      }
    }
  };

  const existingMemberIds = teamDetail?.members?.map(m => m.id) || [];
  const availableUsers = allUsers.filter(u => !existingMemberIds.includes(u.id));

  return (
    <div className="space-y-lg">
      <div>
        <h2 className="text-headline-lg font-bold text-on-surface">Teams Management</h2>
        <p className="text-body-md text-on-surface-variant">Administer teams and configure member profiles.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">
        {/* Teams List Column */}
        <div className="space-y-md">
          {/* Create Team Card */}
          {canCreateTeam && (
            <div className="glass-card p-lg rounded-3xl shadow-sm">
              <h3 className="text-headline-md font-bold mb-xs">New Team</h3>
              <form onSubmit={handleCreateTeam} className="space-y-sm mt-sm">
                <input
                  type="text"
                  required
                  placeholder="Team name, e.g. QA"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full px-md py-sm rounded-lg border border-outline-variant bg-white"
                />
                <button type="submit" className="w-full bg-primary text-on-primary py-sm rounded-lg font-bold hover:brightness-110 active:scale-95 transition-all">
                  Create Team
                </button>
              </form>
            </div>
          )}

          {/* Teams List Card */}
          <div className="glass-card p-lg rounded-3xl shadow-sm flex flex-col max-h-[350px]">
            <h3 className="text-headline-md font-bold mb-sm shrink-0">Workspace Teams</h3>
            <div className="space-y-sm overflow-y-auto flex-1 min-h-0 custom-scrollbar pr-xs">
              {teams.length === 0 ? (
                <p className="text-body-sm opacity-60">No teams created yet.</p>
              ) : (
                teams.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => selectTeam(t.id)}
                    className={`w-full text-left px-md py-sm rounded-xl border transition-all ${
                      activeTeamId === t.id
                        ? 'border-primary bg-primary-container/10 text-primary font-bold shadow-sm'
                        : 'border-outline-variant/30 bg-white hover:bg-slate-50'
                    }`}
                  >
                    {t.name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Team Members Column */}
        <div className="lg:col-span-2 space-y-md">
          {teamDetail ? (
            <div className="glass-card p-lg rounded-3xl shadow-sm space-y-lg">
              <div className="flex justify-between items-center border-b border-outline-variant/30 pb-sm">
                <div>
                  <h3 className="text-headline-md font-bold text-on-surface">{teamDetail.name}</h3>
                  <p className="text-body-sm text-on-surface-variant">Created by {teamDetail.creator?.name || 'System'}</p>
                </div>
              </div>

              {/* Add Member Form */}
              <div className="bg-surface-container-low/50 p-md rounded-2xl border border-outline-variant/30">
                <h4 className="text-body-sm font-bold text-on-surface mb-sm">Add Team Member</h4>
                <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-sm items-end">
                  <div className="flex-1 w-full relative">
                    <label className="block text-[11px] font-bold text-on-surface-variant mb-xs">Select User</label>
                    <input
                      type="text"
                      placeholder="Type to search user..."
                      value={userSearch}
                      onChange={(e) => {
                        setUserSearch(e.target.value);
                        setSelectedUser(''); // Reset selection if typing
                        setShowDropdown(true);
                      }}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                      className="w-full px-md py-[6px] rounded-lg border border-outline-variant bg-white text-body-sm"
                    />
                    {showDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-outline-variant rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {availableUsers.filter(u => 
                          u.name.toLowerCase().includes(userSearch.toLowerCase()) || 
                          u.email.toLowerCase().includes(userSearch.toLowerCase())
                        ).length === 0 ? (
                          <div className="px-md py-xs text-body-sm text-on-surface-variant italic">No users found</div>
                        ) : (
                          availableUsers.filter(u => 
                            u.name.toLowerCase().includes(userSearch.toLowerCase()) || 
                            u.email.toLowerCase().includes(userSearch.toLowerCase())
                          ).map(u => (
                            <div
                              key={u.id}
                              className="px-md py-xs hover:bg-slate-100 cursor-pointer text-body-sm"
                              onClick={() => {
                                setSelectedUser(u.id);
                                setUserSearch(`${u.name} (${u.email})`);
                                setShowDropdown(false);
                              }}
                            >
                              {u.name} ({u.email})
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <div className="w-full sm:w-40">
                    <label className="block text-[11px] font-bold text-on-surface-variant mb-xs">Role in Team</label>
                    <select
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value)}
                      className="w-full px-md py-xs rounded-lg border border-outline-variant bg-white text-body-sm"
                    >
                      <option value="member">Member</option>
                      <option value="lead">Lead</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="px-lg py-xs bg-primary text-on-primary rounded-xl font-bold hover:brightness-110 h-[38px] w-full sm:w-auto"
                  >
                    Add
                  </button>
                </form>
              </div>

              {/* Members List Table */}
              <div>
                <h4 className="text-body-sm font-bold text-on-surface mb-sm">Members ({teamDetail.members?.length || 0})</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body-sm">
                    <thead>
                      <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold">
                        <th className="py-sm">Name</th>
                        <th className="py-sm">Email</th>
                        <th className="py-sm">Role in Team</th>
                        <th className="py-sm text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamDetail.members?.map((m) => (
                        <tr key={m.id} className="border-b border-outline-variant/10 hover:bg-slate-50">
                          <td className="py-md font-bold">{m.name}</td>
                          <td className="py-md">{m.email}</td>
                          <td className="py-md">
                            <span className={`text-label-sm font-mono px-sm py-xs rounded-full uppercase ${
                              m.pivot.role === 'lead' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {m.pivot.role}
                            </span>
                          </td>
                          <td className="py-md text-right">
                            <button
                              onClick={() => handleRemoveMember(m.id)}
                              className="p-xs hover:bg-error-container/20 text-error rounded"
                              title="Remove Member"
                            >
                              <span className="material-symbols-outlined text-[18px]">person_remove</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card p-lg rounded-3xl text-center text-body-md opacity-60">
              Select a team to display its membership.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
