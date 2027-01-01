import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import SalesSidebar from "./SalesSidebar";
import SalesHeader from "./SalesHeader";

const SalesLayout = () => {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isFullBleedProjectForm =
    location.pathname.startsWith("/sales/projects/create") ||
    location.pathname.startsWith("/sales/projects/view");

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm lg:hidden animate-in fade-in duration-200"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-[70] lg:relative lg:z-auto transition-transform duration-300 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <SalesSidebar
          isCollapsed={mobileMenuOpen ? false : !sidebarOpen}
          onClose={() => setMobileMenuOpen(false)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#f1f5f9]">
        <SalesHeader
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        />

        <main className={`flex-1 overflow-y-auto ${isFullBleedProjectForm ? "p-0" : "p-3 sm:p-5 lg:p-6"}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default SalesLayout;
