import React, { useState, useMemo, useEffect } from 'react';
import { Save, ShieldCheck, CheckSquare, Square, Search, Filter, Info, FileDown, Star, UserSearch, Layers, CheckCircle, Trash2, PlusCircle, ClipboardCheck, Send, UserCog, Store, Eye, Zap, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { getRoles } from '../lib/roleApi';
import { getActions } from '../lib/actionApi';
import { getRolePermissions, saveRoleActionPermissions } from '../lib/rolePermissionApi';
import { usePersistentState } from '../lib/usePersistentState';

// Icons for the known actions; any action added later from the Action page
// falls back to a generic icon.
const ACTION_ICONS = {
    'Download Document': <FileDown className="w-4 h-4" />,
    'Preferred': <Star className="w-4 h-4" />,
    'View Profile From Search': <UserSearch className="w-4 h-4" />,
    'View Service From Search': <Layers className="w-4 h-4" />,
    'Translation Language Approve': <CheckCircle className="w-4 h-4" />,
    'Translation Language Delete': <Trash2 className="w-4 h-4" />,
    'Translation Language Add More': <PlusCircle className="w-4 h-4" />,
    'Translation References Check': <ClipboardCheck className="w-4 h-4" />,
    'Translation References Delete': <Trash2 className="w-4 h-4" />,
    'Translation References Add More': <PlusCircle className="w-4 h-4" />,
    'Translation Submit': <Send className="w-4 h-4" />,
    'Profile Edit': <UserCog className="w-4 h-4" />,
    'Vendor Profile Edit': <Store className="w-4 h-4" />,
    'View Vendor Profile From User List': <Eye className="w-4 h-4" />,
};

const permKey = (role, action) => `${role}::${action}`;

export default function RoleAction() {
    const [roles, setRoles] = useState([]);
    const [actions, setActions] = useState([]);
    const [permissions, setPermissions] = useState({});
    const [isLoading, setIsLoading] = useState(true);
    const [notification, setNotification] = useState(null);
    const [searchQuery, setSearchQuery] = usePersistentState('RoleAction.search', '', { session: true });
    const [isSaving, setIsSaving] = useState(false);
    const [sortConfig, setSortConfig] = usePersistentState('RoleAction.sort', { key: 'name', direction: 'asc' });

    const showNotification = (msg) => {
        setNotification(msg);
        setTimeout(() => setNotification(null), 3000);
    };

    useEffect(() => {
        const load = async () => {
            try {
                setIsLoading(true);
                const [rolesRes, actionsRes, permsRes] = await Promise.all([
                    getRoles(),
                    getActions(),
                    getRolePermissions(),
                ]);
                setRoles(rolesRes.filter(r => r.status !== 'Inactive').map(r => r.roleName));
                setActions(actionsRes.filter(a => a.status !== 'Inactive').map(a => ({
                    name: a.action,
                    icon: ACTION_ICONS[a.action] || <Zap className="w-4 h-4" />,
                })));
                const map = {};
                permsRes.forEach(row => (row.actions || []).forEach(action => {
                    map[permKey(row.role, action)] = true;
                }));
                setPermissions(map);
            } catch (error) {
                console.error('Error loading role action permissions:', error);
                showNotification('Failed to load permissions.');
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, []);

    const requestSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key) {
            if (sortConfig.direction === 'asc') direction = 'desc';
            else if (sortConfig.direction === 'desc') direction = null;
        }
        setSortConfig({ key: direction ? key : null, direction: direction || 'asc' });
    };

    const togglePermission = (role, action) => {
        const key = permKey(role, action);
        setPermissions(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    const handleUpdate = async () => {
        const payload = {};
        roles.forEach(role => {
            payload[role] = actions.filter(a => permissions[permKey(role, a.name)]).map(a => a.name);
        });
        try {
            setIsSaving(true);
            await saveRoleActionPermissions(payload);
            showNotification('Permissions updated successfully!');
        } catch (error) {
            console.error('Error saving role action permissions:', error);
            showNotification(error.response?.data?.message || 'Failed to update permissions.');
        } finally {
            setIsSaving(false);
        }
    };

    const filteredActions = useMemo(() => {
        let result = actions.filter(action =>
            action.name.toLowerCase().includes(searchQuery.toLowerCase())
        );

        if (sortConfig.key) {
            result = [...result].sort((a, b) => {
                let aVal = a[sortConfig.key];
                let bVal = b[sortConfig.key];

                if (aVal === null || aVal === undefined) return 1;
                if (bVal === null || bVal === undefined) return -1;

                const comp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true, sensitivity: 'base' });
                return sortConfig.direction === 'asc' ? comp : -comp;
            });
        }

        return result;
    }, [actions, searchQuery, sortConfig]);

    return (
        <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-700">
            <div className="max-w-[1400px] mx-auto space-y-3">

                {/* Modern Header Section (Sticky / Non-scrollable) */}
                <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                        <div className="space-y-1.5">
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                                Role Action Permission
                            </h1>
                            <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                                Manage access control matrix for all system roles
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 font-semibold text-[10px] uppercase tracking-wider">
                                    {filteredActions.length} ACTIONS
                                </span>
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="relative group w-full md:w-64">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                <input
                                    type="text"
                                    placeholder="Search actions..."
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all focus:bg-white"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <button className="inline-flex items-center justify-center w-10 h-10 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:bg-slate-50 transition-all shadow-xs" title="Filters">
                                <Filter className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Permission Matrix Card */}
                <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
                    <div className="overflow-auto max-h-[calc(100vh-260px)] custom-scrollbar">
                        <table className="w-full text-left text-[13px] border-collapse min-w-[1200px]">
                            <thead className="sticky top-0 z-20 shadow-xs">
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    <th
                                        onClick={() => requestSort('name')}
                                        className="px-4 sm:px-8 py-4 sm:py-6 font-black text-slate-600 uppercase tracking-[0.2em] text-[10px] bg-slate-50 md:sticky md:left-0 z-30 min-w-[180px] md:w-[280px] cursor-pointer select-none group/th hover:text-blue-600 transition-colors"
                                        title="Sort by Action"
                                    >
                                        <div className="inline-flex items-center gap-1.5">
                                            <span>Action</span>
                                            <span className={`transition-all duration-200 ${sortConfig.key === 'name' ? 'text-blue-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                                                {sortConfig.key === 'name' ? (
                                                    sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                                                ) : (
                                                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                                                )}
                                            </span>
                                        </div>
                                    </th>
                                    {roles.map(role => (
                                        <th key={role} className="px-4 py-6 font-black text-slate-900 text-center whitespace-nowrap min-w-[120px]">
                                            <div className="flex flex-col items-center gap-1">
                                                <span className="text-[11px] uppercase tracking-tighter text-blue-600 mb-1">{role.split(' ')[0]}</span>
                                                <span className="text-[13px] font-extrabold">{role}</span>
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {isLoading && (
                                    <tr>
                                        <td colSpan={roles.length + 1} className="px-8 py-10 text-center text-slate-400 font-medium italic">Loading permissions...</td>
                                    </tr>
                                )}
                                {!isLoading && filteredActions.length === 0 && (
                                    <tr>
                                        <td colSpan={roles.length + 1} className="px-8 py-10 text-center text-slate-400 font-medium italic">No actions found.</td>
                                    </tr>
                                )}
                                {!isLoading && filteredActions.map((action, idx) => (
                                    <tr key={action.name} className="group hover:bg-blue-50/30 transition-all duration-200">
                                        <td className="px-4 sm:px-8 py-4 sm:py-5 md:sticky md:left-0 z-10 bg-white/90 backdrop-blur-sm group-hover:bg-blue-50/50 transition-colors border-r border-slate-50 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.02)]">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-inner">
                                                    {action.icon}
                                                </div>
                                                <span className="font-bold text-slate-700 tracking-tight text-[14px]">{action.name}</span>
                                            </div>
                                        </td>
                                        {roles.map(role => {
                                            const isChecked = permissions[permKey(role, action.name)];
                                            return (
                                                <td key={role} className="px-4 py-5 text-center">
                                                    <button
                                                        onClick={() => togglePermission(role, action.name)}
                                                        className={`inline-flex items-center justify-center w-10 h-10 rounded-2xl transition-all duration-300 ${isChecked
                                                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-110'
                                                            : 'bg-slate-50 text-slate-300 hover:bg-slate-100 hover:text-slate-600'
                                                            }`}
                                                    >
                                                        {isChecked ? <CheckSquare className="w-5 h-5 fill-current" /> : <Square className="w-5 h-5" />}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer Info */}
                    <div className="px-10 py-6 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-slate-600 font-bold text-[11px] uppercase tracking-widest leading-none">
                            <Info className="w-4 h-4 text-blue-400 fill-blue-50" />
                            Click squares to toggle individual permissions for each role.
                        </div>
                        <div className="flex items-center gap-4 text-xs font-bold text-slate-600 uppercase tracking-tighter">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded bg-blue-600" />
                                <span>Permitted</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded bg-slate-200" />
                                <span>Restricted</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Floating Action Button */}
                <div className="fixed bottom-10 right-10 z-[50] group">
                    <button
                        onClick={handleUpdate}
                        disabled={isSaving || isLoading}
                        className={`flex items-center gap-3 px-8 py-5 rounded-[2.5rem] font-black text-[15px] shadow-2xl transition-all active:scale-95 ${isSaving
                            ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                            : 'bg-blue-600 text-white hover:bg-blue-700 hover:translate-y-[-4px] hover:shadow-blue-200/50'
                            }`}
                    >
                        {isSaving ? (
                            <>
                                <div className="w-5 h-5 border-4 border-slate-400 border-t-white rounded-full animate-spin" />
                                Updating...
                            </>
                        ) : (
                            <>
                                <Save className="w-6 h-6" />
                                Update Permissions
                            </>
                        )}
                    </button>
                </div>
            </div>

            {notification && (
                <div className="fixed bottom-32 right-10 z-[60] bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl text-sm font-bold">
                    {notification}
                </div>
            )}

            <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          height: 8px;
          background: #f1f5f9;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 20px;
          border: 2px solid #f1f5f9;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
        </div>
    );
}
