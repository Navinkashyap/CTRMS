import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookUser,
  Briefcase,
  Building2,
  Layers,
  Plus,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { getClients, getProjects, getSalesSummary } from "../lib/salesApi";
import { getCurrentUser } from "../../lib/authApi";
import { isProjectDone } from "../../lib/projectStatus";
import { hasSalesPermission, isSalesManager } from "../lib/permissions";

const STATS_GRID_COLS = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
};

const QUICK_ACTIONS_GRID_COLS = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
};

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
    const completed = projectsList.filter((p) => isProjectDone(p.status)).length;
    const pending = projectsList.length - completed;
    return { completed, pending };
  }, [projectsList]);

  const clientBreakdown = useMemo(() => {
    const activeClients = clientsList.filter((c) => ["Active", "Client"].includes(c.status)).length;
    const prospects = clientsList.length - activeClients;
    return { activeClients, prospects };
  }, [clientsList]);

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
      subLeft: { dot: "bg-emerald-500", text: `${projectBreakdown.completed} Delivered` },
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
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-900 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 bg-clip-text text-transparent italic pr-2">
            Welcome back, {user?.name || user?.email || "Sales Manager"}
          </h1>
          <p className="text-slate-500 font-medium flex items-center gap-2 text-sm">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            Sales Manager
          </p>
        </div>

        {hasSalesPermission("projects", "create") && (
          <button
            type="button"
            onClick={() => navigate("/sales/projects/create")}
            aria-label="New Project"
            title="New Project"
            className="flex items-center gap-2 px-3.5 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 hover:-translate-y-0.5 transition-all shadow-xl shadow-indigo-200 active:scale-95 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Project</span>
          </button>
        )}
      </div>

      {/* Stats Grid */}
      {stats.length > 0 && (
        <div className={`grid ${STATS_GRID_COLS[Math.min(stats.length, 4)]} gap-6`}>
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
      )}

      {/* Quick Actions Grid */}
      {quickActions.length > 0 && (
        <div className={`grid ${QUICK_ACTIONS_GRID_COLS[Math.min(quickActions.length, 4)]} gap-6`}>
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
    </div>
  );
}
