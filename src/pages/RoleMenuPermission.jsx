import React, { useState, useEffect } from 'react';
import {
  Save,
  Lock,
  CheckSquare,
  Square,
  Search,
  Filter,
  LayoutDashboard,
  Database,
  Globe,
  Map,
  MapPin,
  Mic2,
  Settings2,
  Wrench,
  Coins,
  Languages,
  Lightbulb,
  Star,
  Layers,
  Clock,
  Tag,
  IdCard,
  ShieldCheck,
  UserCog,
  Zap,
  Menu,
  SlidersHorizontal,
  Link,
  Users,
  Store,
  ListTodo,
  CheckCircle2,
  Building2,
  Contact,
  Briefcase,
  Receipt,
  TrendingUp,
  LineChart
} from 'lucide-react';
import { getRoles } from '../lib/roleApi';
import { getRolePermissions, saveRoleMenuPermissions } from '../lib/rolePermissionApi';

// Sidebar menu structure (lives in code, like the sidebar itself).
const menus = [
  { name: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { name: 'Master', icon: <Database className="w-4 h-4" /> },
  { name: 'City', icon: <MapPin className="w-4 h-4" />, indent: true },
  { name: 'Country', icon: <Globe className="w-4 h-4" />, indent: true },
  { name: 'Currency', icon: <Coins className="w-4 h-4" />, indent: true },
  { name: 'Deadline', icon: <Clock className="w-4 h-4" />, indent: true },
  { name: 'District', icon: <Layers className="w-4 h-4" />, indent: true },
  { name: 'Language', icon: <Languages className="w-4 h-4" />, indent: true },
  { name: 'Membership', icon: <IdCard className="w-4 h-4" />, indent: true },
  { name: 'Mother Tongue', icon: <Mic2 className="w-4 h-4" />, indent: true },
  { name: 'Quality', icon: <Star className="w-4 h-4" />, indent: true },
  { name: 'Services', icon: <Settings2 className="w-4 h-4" />, indent: true },
  { name: 'Specialization', icon: <Lightbulb className="w-4 h-4" />, indent: true },
  { name: 'State', icon: <Map className="w-4 h-4" />, indent: true },
  { name: 'Tool', icon: <Wrench className="w-4 h-4" />, indent: true },
  { name: 'Type', icon: <Tag className="w-4 h-4" />, indent: true },
  { name: 'Role', icon: <ShieldCheck className="w-4 h-4" /> },
  { name: 'Manage Role', icon: <UserCog className="w-4 h-4" />, indent: true },
  { name: 'Action', icon: <Zap className="w-4 h-4" />, indent: true },
  { name: 'Role Action Mapping', icon: <Link className="w-4 h-4" />, indent: true },
  { name: 'Menu', icon: <Menu className="w-4 h-4" /> },
  { name: 'Manage Menu', icon: <SlidersHorizontal className="w-4 h-4" />, indent: true },
  { name: 'Role Menu Permission', icon: <Lock className="w-4 h-4" />, indent: true },
  { name: 'Setting', icon: <Settings2 className="w-4 h-4" /> },
  { name: 'Assign Services', icon: <Link className="w-4 h-4" />, indent: true },
  { name: 'Manage Users', icon: <Users className="w-4 h-4" />, indent: true },
  { name: 'Vendor', icon: <Store className="w-4 h-4" /> },
  { name: 'Manage Vendors', icon: <Store className="w-4 h-4" />, indent: true },
  { name: 'Vendor Profile', icon: <UserCog className="w-4 h-4" />, indent: true },
  { name: 'Available Tasks', icon: <ListTodo className="w-4 h-4" /> },
  { name: 'Assigned Tasks', icon: <CheckCircle2 className="w-4 h-4" /> },
  { name: 'Clients', icon: <Building2 className="w-4 h-4" /> },
  { name: 'Contacts', icon: <Contact className="w-4 h-4" /> },
  { name: 'Projects', icon: <Briefcase className="w-4 h-4" /> },
  { name: 'Invoice', icon: <Receipt className="w-4 h-4" /> },
  { name: 'Report', icon: <TrendingUp className="w-4 h-4" /> },
];

const permKey = (role, menuName) => `${role}::${menuName}`;

export default function RoleMenuPermission() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true);
        const [rolesRes, permsRes] = await Promise.all([getRoles(), getRolePermissions()]);
        setRoles(rolesRes.filter(r => r.status !== 'Inactive').map(r => r.roleName));
        const map = {};
        permsRes.forEach(row => (row.menus || []).forEach(menu => {
          map[permKey(row.role, menu)] = true;
        }));
        setPermissions(map);
      } catch (error) {
        console.error('Error loading role menu permissions:', error);
        showNotification('Failed to load permissions.');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const togglePermission = (role, menuName) => {
    const key = permKey(role, menuName);
    setPermissions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleUpdate = async () => {
    const payload = {};
    roles.forEach(role => {
      payload[role] = menus.filter(m => permissions[permKey(role, m.name)]).map(m => m.name);
    });
    try {
      setIsSaving(true);
      await saveRoleMenuPermissions(payload);
      showNotification('Permissions updated successfully!');
    } catch (error) {
      console.error('Error saving role menu permissions:', error);
      showNotification(error.response?.data?.message || 'Failed to update permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredMenus = menus.filter(menu =>
    menu.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="font-sans text-slate-900 px-4 sm:px-8 pt-3 pb-10 animate-in fade-in duration-700">
      <div className="max-w-[1200px] mx-auto space-y-8">

        {/* Modern Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 bg-white p-4 sm:p-6 rounded-3xl border border-white/60 shadow-sm">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent italic">
              Role Menu Permission
            </h1>
            <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
              Configure sidebar visibility and operational reach for each role.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="relative group flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-indigo-500 transition-colors" />
              <input
                type="text"
                placeholder="Search menus..."
                className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm w-full sm:w-64"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button type="button" className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
              <Filter className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Permission Matrix Card */}
        <div className="bg-white border border-slate-100 rounded-[2rem] shadow-xl shadow-slate-200/60 overflow-hidden relative border-t-4 border-t-indigo-600">
          <div data-no-export className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-[13px] border-collapse min-w-[1280px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-4 sm:px-8 py-4 sm:py-6 font-black text-slate-600 uppercase tracking-[0.2em] text-[10px] bg-slate-50 md:sticky md:left-0 z-20 min-w-[160px] md:w-[240px]">Menu Hierarchy</th>
                  {roles.map((role, idx) => (
                    <th key={`${role}-${idx}`} className="px-4 py-6 font-black text-slate-900 text-center whitespace-nowrap min-w-[110px]">
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] uppercase tracking-tighter text-indigo-600 mb-1 leading-none">{role.split(' ')[0]}</span>
                        <span className="text-[12px] font-extrabold tracking-tight">{role}</span>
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
                {!isLoading && filteredMenus.map((menu, mIdx) => (
                  <tr key={menu.name} className="group hover:bg-indigo-50/40">
                    <td className={`px-4 sm:px-8 py-4 sm:py-5 md:sticky md:left-0 z-10 bg-white group-hover:bg-indigo-50 border-r border-slate-100 ${menu.indent ? 'pl-8 sm:pl-14' : ''}`}>
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${menu.indent ? 'bg-slate-50 text-slate-600' : 'bg-indigo-600 text-white'}`}>
                          {menu.icon}
                        </div>
                        <span className={`font-bold tracking-tight text-[14px] ${menu.indent ? 'text-slate-600 group-hover:text-indigo-700' : 'text-slate-900'}`}>{menu.name}</span>
                      </div>
                    </td>
                    {roles.map((role, rIdx) => {
                      const isChecked = permissions[permKey(role, menu.name)];
                      return (
                        <td key={`${role}-${rIdx}`} className={`px-4 py-5 text-center ${!menu.indent ? 'bg-amber-50/40' : ''}`}>
                          <button
                            type="button"
                            onClick={() => togglePermission(role, menu.name)}
                            className={`inline-flex items-center justify-center w-9 h-9 rounded-xl ${isChecked
                                ? 'bg-indigo-600 text-white'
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

          {/* Legend Footer */}
          <div className="px-4 sm:px-10 py-4 sm:py-6 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-[11px] font-black uppercase tracking-widest text-slate-600">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-indigo-600 shadow-sm" />
                <span>Visible</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-slate-200" />
                <span>Hidden</span>
              </div>
              <div className="flex items-center gap-2 ml-4 px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-[9px] border border-amber-200">
                <Database className="w-3 h-3" />
                <span>Parent Module</span>
              </div>
            </div>
            <div className="text-[11px] font-bold text-slate-600 italic">
              Total: {menus.length} Menu Items • {roles.length} Roles Defined
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pr-4">
          <button
            type="button"
            onClick={handleUpdate}
            disabled={isSaving || isLoading}
            className={`flex items-center gap-3 px-10 py-4 rounded-3xl font-black text-[15px] shadow-2xl transition-all active:scale-95 ${isSaving
                ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:translate-y-[-2px] hover:shadow-indigo-200/50'
              }`}
          >
            {isSaving ? (
              <>
                <div className="w-5 h-5 border-4 border-slate-400 border-t-white rounded-full animate-spin" />
                Updating Permissions...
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
        <div className="fixed bottom-10 right-10 z-[60] bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl text-sm font-bold">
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