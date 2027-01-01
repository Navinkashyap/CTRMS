import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import ExportCsvButton from "../../components/ExportCsvButton";
import NotificationBell from "../../components/NotificationBell";
import { getCurrentUser, logout } from "../../lib/authApi";
import { getClients, getContacts, getProjects } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { buildSalesNotifications } from "../../lib/notifications";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const SalesHeader = ({ onToggleSidebar, onToggleMobileMenu }) => {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const displayName = user?.name || user?.email || "Sales User";
  const roleLabel = user?.role ? String(user.role).replace(/_/g, " ") : "Sales";
  const initials = getInitials(displayName);

  const [dropOpen, setDropOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef = useRef(null);
  const closeTimerRef = useRef(null);
  const notifScope = `sales_${user?.id || user?._id || user?.email || "default"}`;

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const [projRes, cliRes, ctRes] = await Promise.allSettled([
          hasSalesPermission("projects", "view") ? getProjects() : Promise.resolve([]),
          hasSalesPermission("clients", "view") ? getClients() : Promise.resolve([]),
          hasSalesPermission("contacts", "view") ? getContacts() : Promise.resolve([]),
        ]);
        if (!active) return;
        setNotifications(
          buildSalesNotifications({
            projects: projRes.status === "fulfilled" ? projRes.value : [],
            clients: cliRes.status === "fulfilled" ? cliRes.value : [],
            contacts: ctRes.status === "fulfilled" ? ctRes.value : [],
          })
        );
      } catch {
        // keep last known notifications
      }
    };
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    window.addEventListener("focus", loadNotifications);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", loadNotifications);
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseLeave = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setDropOpen(false);
    }, 2500);
  };

  const toggleDropdown = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setDropOpen((prev) => !prev);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        setDropOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const handleLogout = async () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setDropOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <header className="h-[64px] shrink-0 bg-white/70 backdrop-blur-xl border-b border-white flex items-center px-3 sm:px-4 md:px-8 gap-2 sm:gap-4 sticky top-0 z-[60] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)]">
      {/* Hamburger */}
      <button
        type="button"
        onClick={() => {
          if (window.innerWidth < 1024) {
            onToggleMobileMenu?.();
          } else {
            onToggleSidebar?.();
          }
        }}
        className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-200 outline-none flex items-center justify-center cursor-pointer"
        aria-label="Toggle sidebar"
      >
        <Menu size={18} />
      </button>

      <div className="flex-1" />

      <ExportCsvButton />

      <NotificationBell
        notifications={notifications}
        storageScope={notifScope}
        onOpenDropdown={() => setDropOpen(false)}
      />

      {/* User profile */}
      <div
        ref={dropdownRef}
        className="relative"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          onClick={toggleDropdown}
          className="flex items-center gap-3 p-1.5 pr-4 rounded-full hover:bg-white transition-all border border-transparent hover:border-slate-200 hover:shadow-sm outline-none cursor-pointer"
          aria-label="User menu"
          aria-expanded={dropOpen}
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-white text-[13px] font-extrabold shadow-inner ring-2 ring-white shrink-0">
            {initials}
          </div>
          <span className="text-sm font-bold text-slate-800 tracking-tight hidden sm:block max-w-[160px] truncate">
            {displayName}
          </span>
          <ChevronDown
            size={14}
            className={`text-slate-600 transition-transform duration-300 ${dropOpen ? "rotate-180" : ""}`}
          />
        </button>

        {dropOpen && (
          <div
            className="absolute right-0 top-[calc(100%+8px)] before:content-[''] before:absolute before:-top-3 before:left-0 before:right-0 before:h-3 bg-white/95 backdrop-blur-2xl border border-slate-100 rounded-2xl min-w-[210px] shadow-[0_12px_36px_rgba(0,0,0,0.12)] z-[200] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 origin-top-right"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-100">
              <p className="text-[13px] font-extrabold text-slate-800 m-0 leading-tight truncate">{displayName}</p>
              <p className="text-[11px] font-semibold text-indigo-600 m-0 mt-0.5 uppercase tracking-tight">{roleLabel}</p>
            </div>

            <div className="p-2 flex flex-col gap-1">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-xl transition-all outline-none border-none cursor-pointer text-left"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default SalesHeader;
