import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Building2,
  Sparkles,
  Users,
  DollarSign,
  Cpu,
  TrendingUp,
  Ban,
  CheckCircle2,
  AlertCircle,
  Plus,
  Edit,
  Trash2,
  ArrowLeft,
  BookOpen,
  MessageSquare,
  Award,
  UserPlus,
  Mail,
  Key,
  Send,
  X
} from "lucide-react";
import { Card } from "../ui/Card";
import { SubTabs } from "../ui/SubTabs";
import { Pill } from "../ui/Pill";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import { api } from "../../services/api";

function KpiCard({ icon: Icon, label, value, delta, tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-500 mb-1.5 font-medium text-[11px] uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-slate-900 tracking-tight">
            {value}
          </p>
        </div>
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${tone}`}>
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
      {delta && (
        <p className="mt-3 text-xs text-emerald-600 font-medium flex items-center gap-1">
          <TrendingUp className="h-3 w-3" /> {delta}
        </p>
      )}
    </Card>
  );
}

export const SuperAdminDashboard = ({ tab }) => {
  const [workspaces, setWorkspaces] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [analytics, setAnalytics] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Workspace creation form states
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [selectedTierId, setSelectedTierId] = useState("");

  // Tier creation form states
  const [showCreateTier, setShowCreateTier] = useState(false);
  const [tierName, setTierName] = useState("");
  const [tierMaxStudents, setTierMaxStudents] = useState(50);
  const [tierPrice, setTierPrice] = useState("29.99");

  // User management states
  const [selectedWorkspaceForUsers, setSelectedWorkspaceForUsers] = useState(null);
  const [workspaceUsers, setWorkspaceUsers] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editPassword, setEditPassword] = useState("");

  // Member invitation states (Resend email dispatch)
  const [showInviteMemberModal, setShowInviteMemberModal] = useState(false);
  const [inviteMemberEmail, setInviteMemberEmail] = useState("");
  const [inviteMemberRole, setInviteMemberRole] = useState("Teacher");
  const [inviteMemberPassword, setInviteMemberPassword] = useState("");
  const [invitingMember, setInvitingMember] = useState(false);
  const [inviteMemberResult, setInviteMemberResult] = useState(null);
  const [inviteMemberError, setInviteMemberError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const wList = await api.workspaces.list();
      setWorkspaces(wList);

      const tList = await api.workspaces.listTiers();
      setTiers(tList);

      const aList = await api.workspaces.getAnalytics();
      setAnalytics(aList);
    } catch (err) {
      setError(err.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectWorkspaceForUsers = async (workspace) => {
    setSelectedWorkspaceForUsers(workspace);
    setWorkspaceUsers([]);
    setEditingUser(null);
    setEditEmail("");
    setEditRole("");
    setEditPassword("");
    await loadWorkspaceUsers(workspace.id);
  };

  const loadWorkspaceUsers = async (workspaceId) => {
    try {
      const usersList = await api.workspaces.getUsers(workspaceId);
      setWorkspaceUsers(usersList);
    } catch (err) {
      setError(err.message || "Failed to load workspace users");
    }
  };

  const handleStartEditUser = (user) => {
    setEditingUser(user);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditPassword("");
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser || !selectedWorkspaceForUsers) return;
    try {
      const updateData = {
        email: editEmail,
        role: editRole,
      };
      if (editPassword.trim() !== "") {
        updateData.password = editPassword;
      }
      await api.workspaces.updateUser(selectedWorkspaceForUsers.id, editingUser.id, updateData);
      setEditingUser(null);
      setEditEmail("");
      setEditRole("");
      setEditPassword("");
      await loadWorkspaceUsers(selectedWorkspaceForUsers.id);
    } catch (err) {
      setError(err.message || "Failed to update user");
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!selectedWorkspaceForUsers) return;
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) return;
    try {
      await api.workspaces.deleteUser(selectedWorkspaceForUsers.id, userId);
      await loadWorkspaceUsers(selectedWorkspaceForUsers.id);
    } catch (err) {
      setError(err.message || "Failed to delete user");
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!selectedWorkspaceForUsers) return;
    setInvitingMember(true);
    setInviteMemberError("");
    setInviteMemberResult(null);

    try {
      if (!inviteMemberEmail || !inviteMemberEmail.includes("@")) {
        setInviteMemberError("Please enter a valid email address");
        setInvitingMember(false);
        return;
      }

      const res = await api.workspaces.inviteUser(
        inviteMemberEmail.trim(),
        inviteMemberRole,
        selectedWorkspaceForUsers.id,
        inviteMemberPassword.trim() || null
      );
      setInviteMemberResult(res);
      setInviteMemberEmail("");
      setInviteMemberPassword("");
      await loadWorkspaceUsers(selectedWorkspaceForUsers.id);
    } catch (err) {
      setInviteMemberError(err.message || "Failed to invite user");
    } finally {
      setInvitingMember(false);
    }
  };

  const toggleSuspend = async (id, currentStatus) => {
    const nextStatus = currentStatus === "Active" ? "Suspended" : "Active";
    try {
      await api.workspaces.updateStatus(id, nextStatus);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update workspace status");
    }
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!newWorkspaceName || !selectedTierId) return;
    try {
      await api.workspaces.create(newWorkspaceName, selectedTierId);
      setNewWorkspaceName("");
      setSelectedTierId("");
      setShowCreateWorkspace(false);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to create workspace");
    }
  };

  const handleCreateTier = async (e) => {
    e.preventDefault();
    if (!tierName || !tierPrice) return;
    try {
      await api.workspaces.createTier(tierName, parseInt(tierMaxStudents), parseFloat(tierPrice));
      setTierName("");
      setTierMaxStudents(50);
      setTierPrice("29.99");
      setShowCreateTier(false);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to create subscription tier");
    }
  };

  const getTierName = (tierId) => {
    const tier = tiers.find(t => t.id === tierId);
    return tier ? tier.name : "Custom";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
          Super Admin Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1">
          Platform-wide oversight across every school and subscription tier on SocraticMind.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === "overview" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <KpiCard
            icon={Building2}
            label="Total Workspaces"
            value={workspaces.length}
            delta="+2 this month"
            tone="bg-indigo-50 text-indigo-600"
          />
          <KpiCard
            icon={DollarSign}
            label="Active Tiers"
            value={tiers.length}
            delta="Configured"
            tone="bg-amber-50 text-amber-600"
          />
          <KpiCard
            icon={Users}
            label="Total Students Limit"
            value={workspaces.reduce((acc, curr) => acc + (tiers.find(t => t.id === curr.tier_id)?.max_students || 0), 0)}
            delta="Available"
            tone="bg-emerald-50 text-emerald-600"
          />
          <KpiCard
            icon={Cpu}
            label="Total API Usage"
            value="Active"
            delta="Healthy"
            tone="bg-slate-100 text-slate-600"
          />
        </div>
      )}

      {tab === "workspaces" && (
        selectedWorkspaceForUsers ? (
          <Card className="p-0 overflow-hidden">
            <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-slate-100">
              <div>
                <h2 className="font-semibold text-slate-900 text-sm">
                  Workspace Membership: {selectedWorkspaceForUsers.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  {workspaceUsers.length} total users in workspace
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PrimaryButton
                  onClick={() => {
                    setShowInviteMemberModal(true);
                    setInviteMemberResult(null);
                    setInviteMemberError("");
                  }}
                  className="text-xs py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" /> + Invite Member
                </PrimaryButton>
                <SecondaryButton onClick={() => setSelectedWorkspaceForUsers(null)}>
                  <ArrowLeft className="h-3.5 w-3.5 mr-1.5 inline-block" /> Back to Workspaces
                </SecondaryButton>
              </div>
            </div>

            {editingUser && (
              <form onSubmit={handleUpdateUser} className="p-6 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="w-[180px]">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Role
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Teacher">Teacher</option>
                    <option value="WorkspaceStudent">Workspace Student</option>
                    <option value="SuperAdmin">Super Admin</option>
                    <option value="IndividualStudent">Individual Student</option>
                  </select>
                </div>
                <div className="flex-grow min-w-[180px]">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Reset Password (Optional)
                  </label>
                  <input
                    type="password"
                    placeholder="New password (min 6 chars)"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex gap-2">
                  <PrimaryButton type="submit">Save</PrimaryButton>
                  <SecondaryButton type="button" onClick={() => setEditingUser(null)}>Cancel</SecondaryButton>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              {workspaceUsers.length === 0 ? (
                <p className="text-center py-8 text-sm text-slate-400">No users found in this workspace.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/60">
                      <th className="px-6 py-3 font-medium">User Email</th>
                      <th className="px-6 py-3 font-medium">Role</th>
                      <th className="px-6 py-3 font-medium">User ID</th>
                      <th className="px-6 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workspaceUsers.map((u) => (
                      <tr
                        key={u.id}
                        className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors duration-150"
                      >
                        <td className="px-6 py-3.5 font-medium text-slate-800">
                          {u.email}
                        </td>
                        <td className="px-6 py-3.5">
                          <Pill tone={u.role === "SuperAdmin" ? "purple" : u.role === "Teacher" ? "indigo" : "slate"}>
                            {u.role}
                          </Pill>
                        </td>
                        <td className="px-6 py-3.5 font-mono text-[10px] text-slate-500">
                          {u.id}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleStartEditUser(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all duration-200"
                              title="Edit User Details"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all duration-200"
                              title="Delete User"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-slate-100">
              <div>
                <h2 className="font-semibold text-slate-900 text-sm">Workspace Manager</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {workspaces.length} workspaces total
                </p>
              </div>
              <SecondaryButton onClick={() => setShowCreateWorkspace(!showCreateWorkspace)}>
                <Plus className="h-3.5 w-3.5" /> New Workspace
              </SecondaryButton>
            </div>

            {showCreateWorkspace && (
              <form onSubmit={handleCreateWorkspace} className="p-6 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Workspace Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Greenwood Academy"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Subscription Tier
                  </label>
                  <select
                    required
                    value={selectedTierId}
                    onChange={(e) => setSelectedTierId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Choose Tier --</option>
                    {tiers.map(t => (
                      <option key={t.id} value={t.id}>{t.name} (Max {t.max_students} students)</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <PrimaryButton type="submit">Create</PrimaryButton>
                  <SecondaryButton type="button" onClick={() => setShowCreateWorkspace(false)}>Cancel</SecondaryButton>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              {workspaces.length === 0 ? (
                <p className="text-center py-8 text-sm text-slate-400">No workspaces registered on platform.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/60">
                      <th className="px-6 py-3 font-medium">Workspace</th>
                      <th className="px-6 py-3 font-medium">Tier</th>
                      <th className="px-6 py-3 font-medium">Workspace ID</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workspaces.map((w) => (
                      <tr
                        key={w.id}
                        className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors duration-150"
                      >
                        <td className="px-6 py-3.5 font-medium text-slate-800">
                          {w.name}
                        </td>
                        <td className="px-6 py-3.5">
                          <Pill tone="indigo">{getTierName(w.tier_id)}</Pill>
                        </td>
                        <td className="px-6 py-3.5 font-mono text-[10px] text-slate-500">
                          {w.id}
                        </td>
                        <td className="px-6 py-3.5">
                          <Pill tone={w.status === "Active" ? "green" : "red"}>
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                w.status === "Active" ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                            />
                            {w.status}
                          </Pill>
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleSelectWorkspaceForUsers(w)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all duration-200"
                              title="Manage Workspace Users"
                            >
                              <Users className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => toggleSuspend(w.id, w.status)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all duration-200"
                              title={w.status === "Active" ? "Suspend Workspace" : "Activate Workspace"}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        )
      )}

      {tab === "tiers" && (
        <Card className="p-0 overflow-hidden">
          <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-slate-100">
            <div>
              <h2 className="font-semibold text-slate-900 text-sm">Subscription Tiers</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tiers.length} subscription levels defined
              </p>
            </div>
            <SecondaryButton onClick={() => setShowCreateTier(!showCreateTier)}>
              <Plus className="h-3.5 w-3.5" /> Create Tier
            </SecondaryButton>
          </div>

          {showCreateTier && (
            <form onSubmit={handleCreateTier} className="p-6 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Tier Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Premium"
                  value={tierName}
                  onChange={(e) => setTierName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex-1 min-w-[120px]">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Max Students
                </label>
                <input
                  type="number"
                  required
                  value={tierMaxStudents}
                  onChange={(e) => setTierMaxStudents(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex-1 min-w-[120px]">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Monthly Price ($)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 49.99"
                  value={tierPrice}
                  onChange={(e) => setTierPrice(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-2">
                <PrimaryButton type="submit">Add Tier</PrimaryButton>
                <SecondaryButton type="button" onClick={() => setShowCreateTier(false)}>Cancel</SecondaryButton>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/60">
                  <th className="px-6 py-3 font-medium">Tier Name</th>
                  <th className="px-6 py-3 font-medium">Max Students</th>
                  <th className="px-6 py-3 font-medium">Monthly Price</th>
                  <th className="px-6 py-3 font-medium">Tier ID</th>
                </tr>
              </thead>
              <tbody>
                {tiers.map((t) => (
                  <tr
                    key={t.id}
                    className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors duration-150"
                  >
                    <td className="px-6 py-3.5 font-semibold text-slate-800">
                      {t.name}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {t.max_students}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      ${parseFloat(t.monthly_price).toFixed(2)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-[10px] text-slate-500">
                      {t.id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "analytics" && (
        <Card className="p-0 overflow-hidden">
          <div className="px-6 pt-5 pb-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900 text-sm">Platform Usage Analytics</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live database metrics on learning activities and AI interactions.
            </p>
          </div>

          <div className="overflow-x-auto">
            {analytics.length === 0 ? (
              <p className="text-center py-8 text-sm text-slate-400">No analytics data available.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/60">
                    <th className="px-6 py-3 font-medium">Workspace</th>
                    <th className="px-6 py-3 font-medium">Tier</th>
                    <th className="px-6 py-3 font-medium">Total Users</th>
                    <th className="px-6 py-3 font-medium">Assignments</th>
                    <th className="px-6 py-3 font-medium">Practice Submissions</th>
                    <th className="px-6 py-3 font-medium">Avg Accuracy</th>
                    <th className="px-6 py-3 font-medium">AI Socratic Chats</th>
                    <th className="px-6 py-3 font-medium">Total Chat Msgs</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.map((a) => (
                    <tr
                      key={a.workspace_id}
                      className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors duration-150"
                    >
                      <td className="px-6 py-3.5 font-semibold text-slate-800">
                        {a.workspace_name}
                      </td>
                      <td className="px-6 py-3.5">
                        <Pill tone="indigo">{a.tier_name}</Pill>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {a.total_users} <span className="text-xs text-slate-400">({a.total_teachers}T / {a.total_students}S)</span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 font-medium">
                        {a.total_assignments}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {a.total_submissions}
                      </td>
                      <td className="px-6 py-3.5">
                        <Pill tone={a.accuracy_rate >= 70 ? "green" : a.accuracy_rate >= 40 ? "amber" : "slate"}>
                          {a.accuracy_rate}%
                        </Pill>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 font-medium">
                        {a.socratic_conversations}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {a.total_chat_messages}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      )}

      {/* Invite Member Modal (Resend Automated Email Dispatch) */}
      {showInviteMemberModal && selectedWorkspaceForUsers && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <UserPlus className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Invite Member to Workspace</h3>
                  <p className="text-[11px] text-slate-500">Adding to {selectedWorkspaceForUsers.name}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowInviteMemberModal(false);
                  setInviteMemberResult(null);
                  setInviteMemberError("");
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resend notification */}
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>Login credentials will be automatically emailed to the user via <strong>Resend</strong>.</span>
            </div>

            {inviteMemberError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inviteMemberError}</span>
              </div>
            )}

            {inviteMemberResult ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>{inviteMemberResult.message || "Member Invited Successfully!"}</span>
                  </div>

                  {inviteMemberResult.temporary_password && (
                    <div className="mt-2 p-3 bg-white border border-emerald-200 rounded-lg text-xs space-y-1">
                      <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block">Generated Credentials:</span>
                      <p className="text-slate-700"><strong>Email:</strong> {inviteMemberResult.email}</p>
                      <p className="text-slate-700"><strong>Temporary Password:</strong> <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-indigo-600 font-bold">{inviteMemberResult.temporary_password}</code></p>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <PrimaryButton
                    onClick={() => {
                      setShowInviteMemberModal(false);
                      setInviteMemberResult(null);
                    }}
                    className="text-xs"
                  >
                    Done
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInviteMember} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={inviteMemberEmail}
                    onChange={(e) => setInviteMemberEmail(e.target.value)}
                    placeholder="e.g. teacher@school.org"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Role in Workspace</label>
                  <select
                    value={inviteMemberRole}
                    onChange={(e) => setInviteMemberRole(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Teacher">Teacher (Classroom Manager)</option>
                    <option value="WorkspaceStudent">Workspace Student</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Temporary Password <span className="font-normal text-slate-400">(Optional — auto-generated if left blank)</span>
                  </label>
                  <input
                    type="text"
                    value={inviteMemberPassword}
                    onChange={(e) => setInviteMemberPassword(e.target.value)}
                    placeholder="Leave blank to auto-generate"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <SecondaryButton
                    type="button"
                    onClick={() => setShowInviteMemberModal(false)}
                    className="text-xs"
                  >
                    Cancel
                  </SecondaryButton>
                  <PrimaryButton
                    type="submit"
                    disabled={invitingMember}
                    className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
                  >
                    {invitingMember ? (
                      <span>Inviting & Sending Email...</span>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" /> Send Invitation Email
                      </>
                    )}
                  </PrimaryButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
