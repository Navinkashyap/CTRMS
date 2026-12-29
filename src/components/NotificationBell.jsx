import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BellOff,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";

const formatNotifTime = (ts) => {
  if (!ts) return "";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};

const ICON_CONFIG = {
  pm_accepted: { bg: "bg-emerald-100 text-emerald-600", Icon: CheckCircle2 },
  pm_delivered: { bg: "bg-emerald-100 text-emerald-600", Icon: CheckCircle2 },
  pm_rejected: { bg: "bg-rose-100 text-rose-600", Icon: XCircle },
  project_new: { bg: "bg-indigo-100 text-indigo-600", Icon: Briefcase },
  invoice_new: { bg: "bg-amber-100 text-amber-600", Icon: FileText },
  client_new: { bg: "bg-blue-100 text-blue-600", Icon: Building2 },
  contact_new: { bg: "bg-violet-100 text-violet-600", Icon: UserPlus },
};

export default function NotificationBell({
  notifications = [],
  storageScope = "default",
  onOpenDropdown,
}) {
  const navigate = useNavigate();
  const notifRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  const readStorageKey = `ctrms_notif_read_${storageScope}`;
  const deletedStorageKey = `ctrms_notif_deleted_${storageScope}`;

  const [readIds, setReadIds] = useState(() => {
    try {
      const saved = localStorage.getItem(readStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedIds, setDeletedIds] = useState(() => {
    try {
      const saved = localStorage.getItem(deletedStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const savedRead = localStorage.getItem(readStorageKey);
      setReadIds(savedRead ? JSON.parse(savedRead) : []);
      const savedDeleted = localStorage.getItem(deletedStorageKey);
      setDeletedIds(savedDeleted ? JSON.parse(savedDeleted) : []);
    } catch {
      setReadIds([]);
      setDeletedIds([]);
    }
  }, [readStorageKey, deletedStorageKey]);

  const markAsRead = useCallback(
    (ids) => {
      const idList = Array.isArray(ids) ? ids : [ids];
      setReadIds((prev) => {
        const next = [...new Set([...prev, ...idList])];
        if (next.length === prev.length) return prev;
        localStorage.setItem(readStorageKey, JSON.stringify(next));
        return next;
      });
    },
    [readStorageKey]
  );

  const deleteNotification = useCallback(
    (id) => {
      setDeletedIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        localStorage.setItem(deletedStorageKey, JSON.stringify(next));
        return next;
      });
    },
    [deletedStorageKey]
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const visibleNotifications = notifications.filter((n) => !deletedIds.includes(n.id));
  const unreadCount = visibleNotifications.filter((n) => !readIds.includes(n.id)).length;

  return (
    <div className="relative" ref={notifRef}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next && onOpenDropdown) onOpenDropdown();
            return next;
          });
        }}
        className="relative p-2 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-200 outline-none group cursor-pointer"
        aria-label="Notifications"
        aria-expanded={isOpen}
        title="Notifications"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 bg-indigo-500 text-white text-[10px] font-bold rounded-full border-2 border-white flex items-center justify-center leading-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-[calc(100%+10px)] w-[320px] sm:w-[370px] bg-white rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.12)] border border-slate-200 overflow-hidden z-[200] animate-in fade-in slide-in-from-top-2 duration-200 origin-top-right">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-bold text-slate-800">Notifications</span>
              {unreadCount > 0 && (
                <span className="bg-indigo-100 text-indigo-700 text-[11px] font-bold px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAsRead(visibleNotifications.map((n) => n.id))}
                className="text-[12px] font-semibold text-indigo-600 hover:text-indigo-700 bg-transparent border-none cursor-pointer p-0"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
            {visibleNotifications.length > 0 ? (
              visibleNotifications.map((item) => {
                const isRead = readIds.includes(item.id);
                const { bg, Icon } = ICON_CONFIG[item.type] || ICON_CONFIG.project_new;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      markAsRead(item.id);
                      setIsOpen(false);
                      if (item.route) {
                        navigate(item.route, item.routeState ? { state: item.routeState } : undefined);
                      }
                    }}
                    className={`p-3.5 transition-colors cursor-pointer ${
                      isRead ? "bg-white hover:bg-slate-50" : "bg-indigo-50/50 hover:bg-indigo-50/80"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${bg}`}
                      >
                        <Icon size={15} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`m-0 text-[13px] truncate ${
                              isRead ? "font-medium text-slate-700" : "font-bold text-slate-900"
                            }`}
                          >
                            {item.title}
                          </p>
                          {!isRead && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" title="Unread" />
                          )}
                        </div>
                        {item.summary && (
                          <p className="m-0 mt-0.5 text-[12px] text-slate-500 truncate">{item.summary}</p>
                        )}
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <span className="text-[11px] text-slate-400">{formatNotifTime(item.time)}</span>
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            {!isRead && (
                              <button
                                type="button"
                                onClick={() => markAsRead(item.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-300 cursor-pointer transition-colors"
                                title="Mark as read"
                              >
                                <Check size={11} /> Mark as read
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteNotification(item.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-300 cursor-pointer transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={11} /> Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-slate-400 text-[13px]">
                <BellOff size={22} className="mx-auto mb-2 opacity-60" />
                No notifications
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
