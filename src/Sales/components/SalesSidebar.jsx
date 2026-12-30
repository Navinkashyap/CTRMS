import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Building2, BookUser, Layers, Users, LogOut, X } from "lucide-react";
import { logout, getCurrentUser } from "../../lib/authApi";
import { hasSalesPermission, isSalesManager } from "../lib/permissions";

const SalesSidebar = ({ isCollapsed = false, onClose }) => {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const navItems = [
    { label: "Dashboard", icon: LayoutDashboard, to: "/sales", end: true, show: true },
    { label: "Clients", icon: Building2, to: "/sales/clients", show: false },
    { label: "Client Contacts", icon: BookUser, to: "/sales/contacts", show: false },
    { label: "Projects", icon: Layers, to: "/sales/projects", show: hasSalesPermission("projects", "view") },
    { label: "Sales Managers", icon: Users, to: "/sales/users", show: !isSalesManager() },
  ];

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate("/login");
  };

  return (
    <aside className={`sticky top-0 h-screen flex-shrink-0 flex flex-col bg-[#0a0a0c] border-r border-white/5 text-slate-400 transition-all duration-300 ${isCollapsed ? "w-[72px]" : "w-[240px]"}`}>
      <div className={`pt-6 lg:pt-8 pb-6 flex items-center gap-2 ${isCollapsed ? "px-0 justify-center" : "px-5 justify-between"}`}>
        {isCollapsed ? (
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
            <span className="text-xs font-black tracking-tight text-white">SP</span>
          </div>
        ) : (
          <div>
            <p className="text-base font-black tracking-tight text-white leading-tight">SALES PORTAL</p>
            <p className="text-[9px] font-bold text-indigo-400/80 tracking-[0.2em] uppercase">Perfecttrans</p>
          </div>
        )}
        {onClose && !isCollapsed && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.filter((item) => item.show).map(({ label, icon: Icon, to, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            title={isCollapsed ? label : undefined}
            onClick={() => onClose?.()}
            className={({ isActive }) =>
              `flex items-center ${isCollapsed ? "justify-center px-0" : "gap-3 px-4"} h-11 rounded-xl text-[14px] font-semibold transition-colors ${
                isActive ? "text-white bg-white/5" : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.03]"
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            {!isCollapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className={`py-4 border-t border-white/5 ${isCollapsed ? "px-3 flex flex-col items-center" : "px-4"}`}>
        {!isCollapsed && (
          <>
            <p className="text-sm font-bold text-white truncate">{user?.name || user?.email}</p>
            <p className="text-[11px] text-slate-500 uppercase tracking-tight mb-3">
              {user?.role?.replace("_", " ")}
            </p>
          </>
        )}
        
      </div>
    </aside>
  );
};

export default SalesSidebar;
