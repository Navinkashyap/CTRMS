import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookUser,
  Briefcase,
  Building2,
  Clock,
  Layers,
  Plus,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { getClients, getProjects, getSalesSummary } from "../lib/salesApi";
import { getCurrentUser } from "../../lib/authApi";
import { hasSalesPermission, isSalesManager } from "../lib/permissions";

const Sparkline = ({ color, data }) => (
  <svg viewBox="0 0 100 30" className="w-16 h-8 overflow-visible" preserveAspectRatio="none">
    <path
      d={data}
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="drop-shadow-md"
    />
  </svg>
);

export default function SalesDashboard() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [summary, setSummary] = useState(null);
  const [clientsList, setClientsList] = useState([]);
  const [projectsList, setProjectsList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const canViewClients = hasSalesPermission("clients", "view");
        const canViewProjects = hasSalesPermission("projects", "view");

        const [summaryRes, clientsRes, projectsRes] = await Promise.all([
          getSalesSummary().catch(() => ({ clients: 0, contacts: 0, projects: 0 })),
          canViewClients ? getClients().catch(() => []) : Promise.resolve([]),
          canViewProjects ? getProjects().catch(() => []) : Promise.resolve([]),
        ]);

        if (!active) return;
        setSummary(summaryRes || { clients: 0, contacts: 0, projects: 0 });
        setClientsList(Array.isArray(clientsRes) ? clientsRes : []);
        setProjectsList(Array.isArray(projectsRes) ? projectsRes : []);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const projectBreakdown = useMemo(() => {
    const completed = projectsList.filter((p) => p.status === "Completed").length;
    const pending = projectsList.length - completed;
    const upcomingDeadlines = projectsList
      .filter((p) => p.deadline && p.status !== "Completed")
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5);
    return { completed, pending, upcomingDeadlines };
  }, [projectsList]);

  const clientBreakdown = useMemo(() => {
    const activeClients = clientsList.filter((c) => ["Active", "Client"].includes(c.status)).length;
    const prospects = clientsList.length - activeClients;
    const recentClients = [...clientsList]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
    return { activeClients, prospects, recentClients };
  }, [clientsList]);

  const recentProjects = useMemo(
    () =>
      [...projectsList]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 5),
    [projectsList]
  );

  const stats = [
    hasSalesPermission("clients", "view") && {
      label: "Total Clients",
      value: (summary?.clients ?? clientsList.length ?? 0).toLocaleString(),
      trend: "Accounts",
      color: "#6366f1",
      data: "M0 25 L 20 20 L 40 22 L 60 10 L 80 15 L 100 5",
      icon: Building2,
      gradient: "from-indigo-500 to-blue-600",
      path: "/sales/clients",
      subLeft: { dot: "bg-emerald-500", text: `${clientBreakdown.activeClients} Clients` },
      subRight: { dot: "bg-cyan-500", text: `${clientBreakdown.prospects} Prospects` },
    },
    hasSalesPermission("contacts", "view") && {
      label: "Client Contacts",
      value: (summary?.contacts ?? 0).toLocaleString(),
      trend: "Directory",
      color: "#06b6d4",
      data: "M0 20 Q 20 5, 40 15 T 70 20 T 100 5",
      icon: BookUser,
      gradient: "from-cyan-500 to-blue-500",
      path: "/sales/contacts",
      subLeft: { dot: "bg-cyan-500", text: "Active Directory" },
      subRight: null,
    },
    hasSalesPermission("projects", "view") && {
      label: "Total Projects",
      value: (summary?.projects ?? projectsList.length ?? 0).toLocaleString(),
      trend: "Pipeline",
      color: "#8b5cf6",
      data: "M0 25 Q 15 20, 30 25 T 60 15 T 80 5 T 100 10",
      icon: Layers,
      gradient: "from-purple-500 to-violet-600",
      path: "/sales/projects",
      subLeft: { dot: "bg-emerald-500", text: `${projectBreakdown.completed} Completed` },
      subRight: { dot: "bg-amber-500", text: `${projectBreakdown.pending} Pending` },
    },
    !isSalesManager() && {
      label: "Sales Team",
      value: "Manage",
      trend: "Admin Access",
      color: "#ec4899",
      data: "M0 10 Q 20 25, 40 15 T 70 5 T 100 20",
      icon: UserCheck,
      gradient: "from-pink-500 to-rose-600",
      path: "/sales/users",
      subLeft: { dot: "bg-rose-500", text: "Permissions & Roles" },
      subRight: null,
    },
  ].filter(Boolean);

  const quickActions = [
    hasSalesPermission("clients", "add") && {
      name: "Add Client",
      icon: Plus,
      color: "bg-blue-600",
      shadow: "shadow-blue-200",
      path: "/sales/clients/add",
    },
    hasSalesPermission("contacts", "add") && {
      name: "Add Contact",
      icon: BookUser,
      color: "bg-indigo-600",
      shadow: "shadow-indigo-200",
      path: "/sales/contacts/add",
    },
    hasSalesPermission("projects", "create") && {
      name: "Create Project",
      icon: Briefcase,
      color: "bg-purple-600",
      shadow: "shadow-purple-200",
      path: "/sales/projects/create",
    },
    !isSalesManager() && {
      name: "Sales Managers",
      icon: Users,
      color: "bg-slate-700",
      shadow: "shadow-slate-300",
      path: "/sales/users",
    },
  ].filter(Boolean);

  return (
    <div className="font-sans text-slate-900 w-full space-y-6 animate-in fade-in duration-700">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight text-slate-900 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 bg-clip-text text-transparent italic">
            Sales Overview
          </h1>
          <p className="text-slate-500 font-medium flex items-center gap-2 text-sm">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            Welcome back, {user?.name || user?.email} — real-time overview of your accounts and pipeline.
          </p>
        </div>

        {hasSalesPermission("projects", "create") && (
          <button
            type="button"
            onClick={() => navigate("/sales/projects/create")}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 hover:-translate-y-0.5 transition-all shadow-xl shadow-indigo-200 active:scale-95 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div
            key={i}
            onClick={() => navigate(stat.path)}
            className="group relative bg-white/80 backdrop-blur-xl rounded-[2.5rem] p-6 border border-white shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:shadow-indigo-100 hover:-translate-y-1 hover:border-indigo-300 transition-all duration-500 cursor-pointer overflow-hidden"
          >
            <div
              className={`absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-10 blur-2xl transition-opacity duration-700`}
            />

            <div className="relative z-10">
              <div className="flex justify-between items-start mb-6">
                <div
                  className={`p-3.5 rounded-2xl bg-gradient-to-br ${stat.gradient} text-white shadow-lg shadow-slate-100 group-hover:scale-110 transition-transform duration-500`}
                >
                  <stat.icon className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                    <TrendingUp className="w-3 h-3" />
                    {stat.trend}
                  </span>
                  <div
                    title={`Open ${stat.label}`}
                    className="w-7 h-7 shrink-0 rounded-xl bg-white/80 border border-slate-100 text-slate-400 flex items-center justify-center opacity-70 group-hover:opacity-100 group-hover:text-indigo-600 group-hover:border-indigo-200 group-hover:bg-white group-hover:translate-x-0.5 transition-all shadow-sm"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              <h3 className="text-slate-600 text-[11px] font-black uppercase tracking-[0.2em] mb-1 pl-1">
                {stat.label}
              </h3>
              <div className="flex items-end justify-between px-1">
                <p className="text-3xl font-black text-slate-800 tracking-tight">
                  {loading ? "..." : stat.value}
                </p>
                <div className="transition-all duration-500 translate-x-2 group-hover:translate-x-0 opacity-0 group-hover:opacity-100">
                  <Sparkline color={stat.color} data={stat.data} />
                </div>
              </div>

              {(stat.subLeft || stat.subRight) && !loading && (
                <div className="flex justify-between mt-4 px-1 pt-3 border-t border-slate-100/60">
                  {stat.subLeft && (
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full ${stat.subLeft.dot}`} />
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {stat.subLeft.text}
                      </span>
                    </div>
                  )}
                  {stat.subRight && (
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full ${stat.subRight.dot}`} />
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {stat.subRight.text}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions Grid */}
      {quickActions.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {quickActions.map((action, i) => (
            <button
              key={i}
              type="button"
              onClick={() => navigate(action.path)}
              className="group flex flex-col items-center justify-center p-7 bg-white/80 backdrop-blur-xl border border-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 hover:border-indigo-100 hover:shadow-2xl hover:shadow-indigo-50 hover:-translate-y-1 transition-all duration-300 outline-none cursor-pointer"
            >
              <div
                className={`w-14 h-14 rounded-2xl ${action.color} flex items-center justify-center text-white mb-4 shadow-xl ${action.shadow} group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500`}
              >
                <action.icon className="w-6 h-6" />
              </div>
              <span className="text-sm font-black text-slate-700 tracking-tight">{action.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Lower Analytics & Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Deadlines + Recent Projects */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Upcoming Deadlines */}
          {hasSalesPermission("projects", "view") && (
            <div className="bg-white/90 backdrop-blur-2xl rounded-[3rem] border border-white shadow-2xl shadow-slate-200/60 p-8 relative overflow-hidden">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl shadow-inner">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-black text-slate-900 tracking-tight italic">
                  Upcoming Deadlines
                </h3>
              </div>
              {projectBreakdown.upcomingDeadlines.length === 0 ? (
                <p className="text-sm font-bold text-slate-400 text-center py-6">
                  No upcoming project deadlines.
                </p>
              ) : (
                <div className="space-y-3">
                  {projectBreakdown.upcomingDeadlines.map((p) => {
                    const date = new Date(p.deadline);
                    const isOverdue = date < new Date();
                    return (
                      <div
                        key={p._id}
                        onClick={() => navigate(`/sales/projects/view/${p._id}`)}
                        className="flex justify-between items-center p-4 bg-slate-50/70 rounded-2xl border border-slate-100 hover:bg-white hover:shadow-lg hover:shadow-amber-100/60 transition-all cursor-pointer"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-black text-slate-800 truncate">
                            {p.projectName || p.projectId}
                          </p>
                          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-1">
                            Due: {date.toLocaleDateString()}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                            isOverdue
                              ? "bg-rose-100 text-rose-600"
                              : "bg-amber-100 text-amber-600"
                          }`}
                        >
                          {isOverdue ? "Overdue" : "Upcoming"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Recent Projects */}
          {hasSalesPermission("projects", "view") && (
            <div className="bg-white/90 backdrop-blur-2xl rounded-[3rem] border border-white shadow-2xl shadow-slate-200/60 p-8 relative overflow-hidden">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl shadow-inner">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight italic">
                    Recent Projects
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/sales/projects")}
                  className="text-indigo-600 text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1.5 bg-indigo-50 rounded-xl hover:bg-slate-900 hover:text-white transition-all cursor-pointer"
                >
                  View All
                </button>
              </div>
              {recentProjects.length === 0 ? (
                <p className="text-sm font-bold text-slate-400 text-center py-6">
                  No projects created yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentProjects.map((p) => (
                    <div
                      key={p._id}
                      onClick={() => navigate(`/sales/projects/view/${p._id}`)}
                      className="flex justify-between items-center p-4 bg-slate-50/70 rounded-2xl border border-slate-100 hover:bg-white hover:shadow-lg hover:shadow-indigo-100/60 transition-all cursor-pointer"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-black text-slate-800 truncate">
                          {p.projectName || p.projectId}
                        </p>
                        <p className="text-[11px] font-bold text-slate-500 mt-0.5 truncate">
                          {p.client?.name || p.projectId || "Client Project"}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-600 shrink-0">
                        {p.status || "Not Started"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent Clients (Dark Card matching Admin Top Clients) */}
        {hasSalesPermission("clients", "view") && (
          <div className="bg-[#1a1c31] backdrop-blur-2xl rounded-[3rem] border border-white/5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] p-8 relative overflow-hidden group">
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl group-hover:bg-cyan-500/20 transition-colors duration-1000" />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-cyan-500/20 text-cyan-400 rounded-2xl border border-cyan-500/20 shadow-inner">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-black text-white tracking-tight italic">
                    Recent Clients
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/sales/clients")}
                  className="text-cyan-300 text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1.5 bg-white/5 rounded-xl hover:bg-white/15 transition-all cursor-pointer"
                >
                  View All
                </button>
              </div>

              {clientBreakdown.recentClients.length === 0 ? (
                <p className="text-sm font-bold text-slate-400 text-center py-6">
                  No client data available.
                </p>
              ) : (
                <div className="space-y-3">
                  {clientBreakdown.recentClients.map((client, i) => (
                    <div
                      key={client._id || i}
                      onClick={() => navigate(`/sales/clients/view/${client._id}`)}
                      className="flex items-center justify-between group/item p-3 rounded-2xl hover:bg-white/5 transition-all cursor-pointer border border-transparent hover:border-white/10"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shadow-lg shrink-0 ${
                            i === 0
                              ? "bg-amber-400 text-amber-900"
                              : i === 1
                              ? "bg-slate-300 text-slate-800"
                              : i === 2
                              ? "bg-orange-300 text-orange-900"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          #{i + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-slate-200 group-hover/item:text-cyan-400 transition-colors truncate">
                            {client.name || "Unknown Client"}
                          </p>
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 truncate">
                            {client.domain || client.country || "Client"}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 text-[10px] font-bold uppercase tracking-wider shrink-0 ml-2">
                        {client.status || "Client"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
