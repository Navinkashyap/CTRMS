import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  Search,
  Settings,
  Plus,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Calendar,
  Layers,
  X,
  User,
  Trash2,
  Pencil,
  Building2,
  Eye,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { getProjects, deleteProject, updateProject, getProject } from '../lib/projectApi';
import { getContacts } from '../lib/contactApi';
import { getClients } from '../lib/clientApi';
import { getServices } from '../lib/serviceApi';
import { isClientSameState, resolveGstSelection } from '../lib/gst';
import { sortAlpha } from '../lib/sortOptions';
import { usePersistentState } from '../lib/usePersistentState';
import { useAutoRefresh } from '../lib/useAutoRefresh';
import { isProjectDone, projectStatusStyle, statusOptions } from '../lib/projectStatus';

const OVERRIDE_ELIGIBLE_PROJECT_IDS = ['PT25260002'];

const formatProject = (project, managerMap = {}) => {
  const { igstSelected, cgstSelected, sgstSelected } = project.gstEnabled
    ? resolveGstSelection(project, isClientSameState(project.client))
    : { igstSelected: false, cgstSelected: false, sgstSelected: false };
  return {
    ...project,
    id: project._id,
    client:
      typeof project.client === 'object'
        ? project.client?.name
        : project.client || '—',
    service:
      typeof project.service === 'object'
        ? project.service?.name
        : project.service || '—',
    manager: managerMap[project.manager] || project.manager || '—',
    deadline: project.deadline
      ? new Date(project.deadline).toISOString().split('T')[0]
      : '—',
    cgst: cgstSelected && project.cgstPercent ? `${project.cgstPercent}%` : '—',
    sgst: sgstSelected && project.sgstPercent ? `${project.sgstPercent}%` : '—',
    igst: igstSelected && project.igstPercent ? `${project.igstPercent}%` : '—',
  };
};

const allColumns = [
  { id: 'projectName', label: 'Project Name' },
  { id: 'client', label: 'Client' },
  { id: 'clientPO', label: 'Client PO' },
  { id: 'service', label: 'Service' },
  { id: 'manager', label: 'Manager' },
  { id: 'cgst', label: 'CGST' },
  { id: 'sgst', label: 'SGST' },
  { id: 'igst', label: 'IGST' },
  { id: 'priority', label: 'Priority' },
  { id: 'deadline', label: 'Deadline' },
  { id: 'progress', label: 'Progress' },
  { id: 'status', label: 'Status' },
];

const DEFAULT_COLUMNS = ['projectName', 'client', 'clientPO', 'service', 'deadline', 'progress', 'status'];

// Column choices saved before Client PO existed: keep them and add the new column.
const initialColumns = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem('adm:ProjectsList.columns'));
    if (Array.isArray(saved)) return [...new Set([...saved, 'clientPO'])];
  } catch {
    /* unreadable value: use the defaults */
  }
  return DEFAULT_COLUMNS;
};

export default function ProjectsList() {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = usePersistentState('ProjectsList.search', '', { session: true });
  const [projectCategory, setProjectCategory] = usePersistentState('ProjectsList.category', 'In Progress', { session: true });
  const [isSettingsModalOpen, setIsSettingsModalOpen] =
    useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [menuPos, setMenuPos] = useState(null);

  const [visibleColumns, setVisibleColumns] = usePersistentState('ProjectsList.columns.v2', initialColumns);

  const [tempVisibleColumns, setTempVisibleColumns] =
    useState(visibleColumns);

  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideProjectId, setOverrideProjectId] = useState(null);
  const [overrideForm, setOverrideForm] = useState(null);
  const [overrideSaving, setOverrideSaving] = useState(false);

  // silent: background refresh — no spinner, and the list stays if it fails.
  const loadProjects = async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setErrorMessage('');
    }

    try {
      const [projectsData, contactsData] = await Promise.all([
        getProjects(),
        getContacts(),
      ]);

      const managerMap = Object.fromEntries(
        contactsData.map((c) => [
          c._id,
          `${c.firstName} ${c.lastName}`.trim(),
        ])
      );

      setProjects(
        projectsData.map((p) => formatProject(p, managerMap))
      );
    } catch (error) {
      if (silent) return;
      setErrorMessage(
        error.response?.data?.message || 'Could not load projects.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);

    window.addEventListener('click', handleClickOutside);

    return () =>
      window.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!activeMenuId) return;
    const close = () => setActiveMenuId(null);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [activeMenuId]);

  useEffect(() => {
    const loadMasters = async () => {
      try {
        const [clientsData, servicesData, contactsData] = await Promise.all([
          getClients(),
          getServices(),
          getContacts(),
        ]);
        setClients(sortAlpha(clientsData, (c) => c.name));
        setServices(
          sortAlpha(
            servicesData.filter((s) => s.status === 'Active'),
            (s) => s.name
          )
        );
        setContacts(
          sortAlpha(contactsData, (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim())
        );
      } catch (error) {
        console.error('Failed to load master data:', error);
      }
    };

    loadMasters();
    loadProjects();
  }, []);

  useAutoRefresh(() => loadProjects({ silent: true }), { enabled: !isOverrideModalOpen });

  const [sortConfig, setSortConfig] = usePersistentState('ProjectsList.sort', { key: 'projectName', direction: 'asc' });

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || 'asc' });
  };

  const isCompletedProject = (project) =>
    isProjectDone(project.status) || /^completed$/i.test(project.status || '');

  const activeCategory = projectCategory === 'Completed' ? 'Completed' : 'In Progress';

  const categoryCounts = React.useMemo(() => {
    let inProgress = 0;
    let completed = 0;
    projects.forEach((p) => {
      if (isCompletedProject(p)) completed += 1;
      else inProgress += 1;
    });
    return { inProgress, completed };
  }, [projects]);

  const filteredProjects = React.useMemo(() => {
    const query = searchQuery.toLowerCase();
    let result = projects.filter((project) => {
      const matchesCategory = activeCategory === 'Completed'
        ? isCompletedProject(project)
        : !isCompletedProject(project);
      if (!matchesCategory) return false;
      return (
        (project.projectName || '').toLowerCase().includes(query) ||
        (project.client || '').toLowerCase().includes(query) ||
        (project.clientPO || '').toLowerCase().includes(query) ||
        (project.service || '').toLowerCase().includes(query) ||
        (project.projectId || '').toLowerCase().includes(query)
      );
    });

    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
        }

        const comp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true, sensitivity: 'base' });
        return sortConfig.direction === 'asc' ? comp : -comp;
      });
    }

    return result;
  }, [projects, searchQuery, sortConfig, activeCategory]);

  const handleDelete = async (id) => {
    if (
      !window.confirm(
        'Are you sure you want to delete this project?'
      )
    )
      return;

    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (error) {
      alert(
        error.response?.data?.message || 'Failed to delete project.'
      );
    }
  };

  const handleEdit = (project) => {
    navigate('/projects/add-project', {
      state: { project },
    });
  };

  const handleView = (project) => {
    navigate(`/projects/view-project/${project.id}`, {
      state: { project },
    });
  };

  const toggleActionMenu = (e, projectId) => {
    e.stopPropagation();
    if (activeMenuId === projectId) {
      setActiveMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = 160;
    const openUpwards = window.innerHeight - rect.bottom < estimatedHeight + 12;
    setMenuPos({
      openUpwards,
      top: rect.bottom + 6,
      bottom: window.innerHeight - rect.top + 6,
      left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
    });
    setActiveMenuId(projectId);
  };

  const canShowOverrideOption = (project) =>
    OVERRIDE_ELIGIBLE_PROJECT_IDS.includes(project.projectId);

  const handleOpenOverride = async (project) => {
    setActiveMenuId(null);
    try {
      const full = await getProject(project.id);
      setOverrideProjectId(project.id);
      setOverrideForm({
        projectId: full.projectId || '',
        projectName: full.projectName || '',
        client: full.client?._id || full.client || '',
        service: full.service?._id || full.service || '',
        manager: full.manager || full.projectManager?._id || '',
        budget: full.budget || '',
        priority: full.priority || 'Medium',
        deadline: full.deadline
          ? new Date(full.deadline).toISOString().split('T')[0]
          : '',
        progress: full.progress ?? 0,
        status: full.status,
      });
      setIsOverrideModalOpen(true);
    } catch (error) {
      alert(
        error.response?.data?.message || 'Could not load project for override.'
      );
    }
  };

  const handleSaveOverride = async () => {
    if (!overrideProjectId || !overrideForm) return;

    setOverrideSaving(true);
    try {
      await updateProject(overrideProjectId, overrideForm);
      setIsOverrideModalOpen(false);
      setOverrideForm(null);
      setOverrideProjectId(null);
      await loadProjects();
    } catch (error) {
      alert(
        error.response?.data?.message || 'Failed to save override changes.'
      );
    } finally {
      setOverrideSaving(false);
    }
  };

  const handleAdd = () => {
    navigate('/projects/add-project');
  };

  const toggleColumnSelection = (colId) => {
    setTempVisibleColumns((prev) =>
      prev.includes(colId)
        ? prev.filter((id) => id !== colId)
        : [...prev, colId]
    );
  };

  const applyColumnSettings = () => {
    setVisibleColumns(tempVisibleColumns);
    setIsSettingsModalOpen(false);
  };

  const getPriorityStyles = (priority) => {
    switch (priority) {
      case 'High':
        return 'bg-red-50 text-red-600 border-red-100';
      case 'Medium':
        return 'bg-amber-50 text-amber-600 border-amber-100';
      default:
        return 'bg-sky-50 text-sky-600 border-sky-100';
    }
  };

  const renderSortableHeader = (id, label) => {
    const isSorted = sortConfig.key === id;
    return (
      <th
        key={id}
        onClick={() => requestSort(id)}
        className="px-6 py-4 font-semibold text-slate-500 text-xs uppercase tracking-wider cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
        title={`Sort by ${label}`}
      >
        <div className="inline-flex items-center gap-1.5">
          <span>{label}</span>
          <span className={`transition-all duration-200 ${isSorted ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
            {isSorted ? (
              sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
            )}
          </span>
        </div>
      </th>
    );
  };

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-700">
      <div className="max-w-[1400px] mx-auto space-y-3">
        {/* Modern Header Section (Sticky / Non-scrollable) */}
        <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white py-3 px-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                Projects List
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                {filteredProjects.length} PROJECTS
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative group w-full md:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                <button
                  onClick={() => {
                    setTempVisibleColumns(visibleColumns);
                    setIsSettingsModalOpen(true);
                  }}
                  className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-center shadow-xs"
                >
                  <Settings className="w-5 h-5" />
                </button>

                <div className="w-px h-6 bg-slate-200 hidden md:block" />

                <button
                  onClick={handleAdd}
                  aria-label="Add Project"
                  title="Add Project"
                  className="flex items-center justify-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Add Project</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700 shadow-sm">
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Filter by category">
              {[
                ['In Progress', categoryCounts.inProgress],
                ['Completed', categoryCounts.completed],
              ].map(([category, count]) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={activeCategory === category}
                  onClick={() => setProjectCategory(category)}
                  className={`rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                    activeCategory === category ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {category}
                  <span className="ml-1.5 tabular-nums font-medium text-slate-400">{count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-auto max-h-[calc(100vh-300px)] custom-scrollbarThin">
            <table className="w-full text-left text-sm border-collapse min-w-[900px]">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-6 py-4 font-semibold text-slate-500 text-xs uppercase tracking-wider">S.No.</th>
                  {visibleColumns.includes('projectName') && renderSortableHeader('projectName', 'Project Name')}
                  {visibleColumns.includes('client') && renderSortableHeader('client', 'Client')}
                  {visibleColumns.includes('clientPO') && renderSortableHeader('clientPO', 'Client PO')}
                  {visibleColumns.includes('service') && renderSortableHeader('service', 'Service')}
                  {visibleColumns.includes('manager') && renderSortableHeader('manager', 'Manager')}
                  {visibleColumns.includes('cgst') && renderSortableHeader('cgst', 'CGST')}
                  {visibleColumns.includes('sgst') && renderSortableHeader('sgst', 'SGST')}
                  {visibleColumns.includes('igst') && renderSortableHeader('igst', 'IGST')}
                  {visibleColumns.includes('priority') && renderSortableHeader('priority', 'Priority')}
                  {visibleColumns.includes('deadline') && renderSortableHeader('deadline', 'Deadline')}
                  {visibleColumns.includes('progress') && renderSortableHeader('progress', 'Progress')}
                  {visibleColumns.includes('status') && renderSortableHeader('status', 'Status')}
                  <th className="px-6 py-4 font-semibold text-slate-500 text-xs uppercase tracking-wider text-center border-l border-slate-100">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100/80">
                {loading && (
                  <tr>
                    <td colSpan={visibleColumns.length + 2} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <p className="font-medium text-slate-500">Loading projects...</p>
                      </div>
                    </td>
                  </tr>
                )}

                {!loading && filteredProjects.length === 0 && (
                  <tr>
                    <td colSpan={visibleColumns.length + 2} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <Search className="w-12 h-12 text-slate-200" />
                        <p className="font-medium text-slate-500">
                          {searchQuery ? 'No projects found matching your search.' : `No ${activeCategory.toLowerCase()} projects found.`}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}

                {!loading && filteredProjects.map((project, idx) => (
                  <tr
                    key={project.id}
                    onClick={() => handleView(project)}
                    className="group hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >

                    <td className="px-6 py-4">
                      <span className="text-slate-400 font-medium text-sm">{idx + 1}</span>
                    </td>

                    {visibleColumns.includes('projectName') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">

                          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <FolderGit2 className="w-5 h-5" />
                          </div>

                          <div>
                            <span className="font-semibold text-slate-900 block group-hover:text-indigo-600 transition-colors">
                              {project.projectName}
                            </span>
                            {(project.projectCode || project.projectId) && (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {project.projectCode || project.projectId}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('client') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Building2 className="w-4 h-4 text-indigo-400" />
                          {project.client}
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('clientPO') && (
                      <td className="px-6 py-4 text-slate-600">{project.clientPO || '—'}</td>
                    )}

                    {visibleColumns.includes('service') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <Layers className="w-4 h-4" />
                          {project.service}
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('manager') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <User className="w-4 h-4" />
                          {project.manager}
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('cgst') && (
                      <td className="px-6 py-4 text-slate-600">
                        {project.cgst}
                      </td>
                    )}

                    {visibleColumns.includes('sgst') && (
                      <td className="px-6 py-4 text-slate-600">
                        {project.sgst}
                      </td>
                    )}

                    {visibleColumns.includes('igst') && (
                      <td className="px-6 py-4 text-slate-600">
                        {project.igst}
                      </td>
                    )}

                    {visibleColumns.includes('priority') && (
                      <td className="px-6 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-medium border ${getPriorityStyles(
                            project.priority
                          )}`}
                        >
                          {project.priority}
                        </span>
                      </td>
                    )}

                    {visibleColumns.includes('deadline') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <Calendar className="w-4 h-4" />
                          {project.deadline}
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('progress') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">

                          <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-600 transition-all duration-700"
                              style={{
                                width: `${project.progress}%`,
                              }}
                            />
                          </div>

                          <span className="text-xs font-medium text-slate-500 w-10">
                            {project.progress}%
                          </span>
                        </div>
                      </td>
                    )}

                    {visibleColumns.includes('status') && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-2 border ${projectStatusStyle(
                              project.status
                            )}`}
                          >
                            <div className="w-2 h-2 rounded-full bg-current opacity-70" />
                            {project.status}
                          </span>
                          {project.pmDelivered && !isProjectDone(project.status) && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100"
                              title="The PM has sent the files. Deliver them, then set the status to Delivered to Client."
                            >
                              PM Delivered
                            </span>
                          )}
                          {project.pmStatus === 'Rejected' && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-600 border border-red-100"
                              title={project.pmStatusNote || 'Rejected by the assigned Project Manager'}
                            >
                              PM Rejected
                            </span>
                          )}
                        </div>
                      </td>
                    )}

                    <td className="px-6 py-4 text-center bg-white group-hover:bg-slate-50 transition-colors border-l border-slate-100">
                      <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => toggleActionMenu(e, project.id)}
                          className={`p-2 rounded-xl transition-all cursor-pointer ${activeMenuId === project.id
                            ? 'bg-indigo-50 text-indigo-600 shadow-inner'
                            : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
                            }`}
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {activeMenuId === project.id &&
                          menuPos &&
                          createPortal(
                            <div
                              style={{
                                position: 'fixed',
                                ...(menuPos.openUpwards ? { bottom: `${menuPos.bottom}px` } : { top: `${menuPos.top}px` }),
                                left: `${menuPos.left}px`,
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="w-44 bg-white rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] border border-slate-100 py-2 z-[9999]"
                            >
                              <div className="px-4 py-1.5 mb-1 border-b border-slate-50">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Actions</p>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  handleEdit(project);
                                  setActiveMenuId(null);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group/item cursor-pointer"
                              >
                                <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover/item:bg-white flex items-center justify-center transition-colors">
                                  <Pencil className="w-4 h-4" />
                                </div>
                                Edit Project
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  handleDelete(project.id);
                                  setActiveMenuId(null);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-all group/item cursor-pointer"
                              >
                                <div className="w-8 h-8 rounded-lg bg-rose-50 group-hover/item:bg-white flex items-center justify-center transition-colors">
                                  <Trash2 className="w-4 h-4" />
                                </div>
                                Delete
                              </button>
                            </div>,
                            document.body
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Showing <span className="text-slate-900 font-semibold">{filteredProjects.length}</span> of <span className="text-slate-900 font-semibold">{projects.length}</span> projects
            </p>
            <div className="flex items-center gap-1">
              <button className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors disabled:opacity-30 cursor-not-allowed">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-semibold text-sm shadow-sm shadow-indigo-200">1</button>
              <button className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {isOverrideModalOpen && overrideForm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => !overrideSaving && setIsOverrideModalOpen(false)}
          />

          <div className="relative bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="bg-violet-700 px-6 py-4 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-white text-lg font-semibold tracking-tight">Override Project</h2>
                <p className="text-violet-200 text-xs mt-0.5">Change values as per your requirement</p>
              </div>
              <button
                onClick={() => !overrideSaving && setIsOverrideModalOpen(false)}
                className="text-violet-200 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Project ID</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                  value={overrideForm.projectId}
                  onChange={(e) => setOverrideForm({ ...overrideForm, projectId: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Project Name</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                  value={overrideForm.projectName}
                  onChange={(e) => setOverrideForm({ ...overrideForm, projectName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Client</label>
                  <select
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                    value={overrideForm.client}
                    onChange={(e) => setOverrideForm({ ...overrideForm, client: e.target.value })}
                  >
                    <option value="">Select Client</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Service</label>
                  <select
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                    value={overrideForm.service}
                    onChange={(e) => setOverrideForm({ ...overrideForm, service: e.target.value })}
                  >
                    <option value="">Select Service</option>
                    {services.map((s) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Manager</label>
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                  value={overrideForm.manager}
                  onChange={(e) => setOverrideForm({ ...overrideForm, manager: e.target.value })}
                >
                  <option value="">Select Manager</option>
                  {contacts.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Priority</label>
                  <select
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                    value={overrideForm.priority}
                    onChange={(e) => setOverrideForm({ ...overrideForm, priority: e.target.value })}
                  >
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Deadline</label>
                  <input
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                    value={overrideForm.deadline}
                    onChange={(e) => setOverrideForm({ ...overrideForm, deadline: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</label>
                  <select
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                    value={overrideForm.status}
                    onChange={(e) => setOverrideForm({ ...overrideForm, status: e.target.value })}
                  >
                    {statusOptions(overrideForm.status).map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Progress ({overrideForm.progress}%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  className="w-full accent-violet-600"
                  value={overrideForm.progress}
                  onChange={(e) => setOverrideForm({ ...overrideForm, progress: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="p-6 pt-2 border-t border-slate-100 flex gap-3 shrink-0">
              <button
                onClick={() => setIsOverrideModalOpen(false)}
                disabled={overrideSaving}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-semibold text-sm transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveOverride}
                disabled={overrideSaving}
                className="flex-[2] py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-semibold text-sm transition-all disabled:opacity-50"
              >
                {overrideSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsSettingsModalOpen(false)} />

          <div className="relative bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden border border-slate-100">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
              <h2 className="text-white text-lg font-semibold tracking-tight">Choose Columns</h2>
              <button onClick={() => setIsSettingsModalOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="space-y-0.5">
                {allColumns.map((col) => (
                  <label key={col.id} className="flex items-center gap-3 px-6 py-3 hover:bg-slate-50 cursor-pointer transition-colors group">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        className="peer h-5 w-5 appearance-none rounded border-2 border-slate-200 checked:bg-indigo-600 checked:border-indigo-600 transition-all cursor-pointer"
                        checked={tempVisibleColumns.includes(col.id)}
                        onChange={() => toggleColumnSelection(col.id)}
                      />
                      <svg className="absolute h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none left-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="p-6 pt-2 border-t border-slate-100 flex justify-end">
              <button
                onClick={applyColumnSettings}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm transition-all active:scale-95 shadow-lg shadow-indigo-500/10"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbarThin::-webkit-scrollbar { height: 4px; }
        .custom-scrollbarThin::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      `}</style>
    </div>
  );
}