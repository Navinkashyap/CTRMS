import React, { useEffect } from "react";
import { HashRouter as Router, Routes, Route, Navigate, Link } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Country from "./pages/Country";
import State from "./pages/State";
import City from "./pages/City";
import Services from "./pages/Services";
import Tools from "./pages/Tools";
import Currency from "./pages/Currency";
import Languages from "./pages/Languages";
import MotherTongue from "./pages/MotherTongue";
import Specialization from "./pages/Specialization";
import Quality from "./pages/Quality";
import Deadline from "./pages/Deadline";
import Typelist from "./pages/Typelist";
import Membership from "./pages/Membership";
import Department from "./pages/Department";
import Designation from "./pages/Designation";
import Unit from "./pages/Unit";
import PayDuration from "./pages/PayDuration";
import InvoiceMaster from "./pages/invoicem";
import RoleAction from "./pages/RoleAction";
import Action from "./pages/Action";
import MangerRole from "./pages/MangerRole";
import RoleMenuPermission from "./pages/RoleMenuPermission";
import ClientList from "./pages/ClientList";
import ContactList from "./pages/ContactList";
import ProjectsList from "./pages/ProjectsList";
import VendorUsers from "./pages/VendorUsers";
import InvoiceList from "./pages/InvoiceList";
import AddInvoice from "./pages/AddInvoice";
import ViewInvoice from "./pages/ViewInvoice";
import UsersList from "./pages/UsersList";
import VendorList from "./pages/VendorList";
import AddVendor from "./pages/AddVendor";
import AddAdmin from "./pages/AddAdmin";
import AddClient from "./pages/AddClient";
import ViewClient from "./pages/ViewClient";
import AddContact from "./pages/AddContact";
import ViewContact from "./pages/ViewContact";
import AddProject from "./pages/AddProject";
import ViewProject from "./pages/ViewProject";
import Reports from "./pages/Reports";
import ReportClients from "./pages/ReportClients";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";

// Sales Portal — Sales Manager screens (Clients, Contacts, Projects), scoped
// by permission flags on the account. See src/Sales for everything.
import SalesLayout from "./Sales/components/SalesLayout";
import SalesDashboard from "./Sales/pages/SalesDashboard";
import SalesClientList from "./Sales/pages/ClientList";
import SalesClientForm from "./Sales/pages/ClientForm";
import SalesViewClient from "./Sales/pages/ViewClient";
import SalesContactList from "./Sales/pages/ContactList";
import SalesContactForm from "./Sales/pages/ContactForm";
import SalesViewContact from "./Sales/pages/ViewContact";
import SalesProjectsList from "./Sales/pages/ProjectsList";
import SalesProjectForm from "./Sales/pages/createsalesproject";
import SalesProjectView from "./Sales/pages/SalesProjectView";
import SalesUsersList from "./Sales/pages/SalesUsersList";
import SalesUserForm from "./Sales/pages/SalesUserForm";

// Generic placeholder for pages that have no screen of their own yet. It used to
// carry a "Create New Record" button that did nothing on every one of them (Menu
// Configuration, Master Data…), so it now only shows one when a page passes a
// real destination via `action`.
const PagePlaceholder = ({ title, icon, description, action }) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center bg-white rounded-2xl border border-zinc-200/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] min-h-[65vh] animate-in fade-in zoom-in-95 duration-500">
    <div className="relative mb-6">
      <div className="absolute inset-0 bg-[rgb(74,111,212)] blur-[30px] opacity-20 rounded-full"></div>
      <div className="w-24 h-24 bg-white rounded-2xl flex items-center justify-center shadow-xl shadow-zinc-200/50 border border-zinc-100 relative z-10 rotate-3 transition-transform hover:rotate-0">
        <i className={`fa-solid ${icon} text-4xl text-[rgb(74,111,212)]`}></i>
      </div>
    </div>
    <h1 className="text-3xl font-bold text-zinc-900 mb-3 tracking-tight">{title}</h1>
    <p className="text-zinc-500 max-w-md text-sm leading-relaxed">
      {description || `The ${title} module is not available yet.`}
    </p>
    {action && (
      <Link
        to={action.to}
        className="mt-8 px-6 py-2.5 bg-[rgb(74,111,212)] hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2"
      >
        {action.label}
      </Link>
    )}
  </div>
);

const App = () => {
  useEffect(() => {
    if (!document.querySelector('#fontawesome-css')) {
      const link = document.createElement('link');
      link.id = 'fontawesome-css';
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    const style = document.createElement('style');
    style.innerHTML = `
      .custom-scrollbar::-webkit-scrollbar { width: 5px; }
      .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
      .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.2); border-radius: 10px; }
      .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.4); }
      
      /* Smooth intro animations */
      @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
      @keyframes slide-in-from-bottom-4 { from { transform: translateY(1rem); } to { transform: translateY(0); } }
      @keyframes zoom-in-95 { from { transform: scale(0.95); } to { transform: scale(1); } }
      
      .animate-in { animation-duration: 0.5s; animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); animation-fill-mode: forwards; }
      .fade-in { animation-name: fade-in; }
      .slide-in-from-bottom-4 { animation-name: slide-in-from-bottom-4; }
      .zoom-in-95 { animation-name: zoom-in-95; }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>

          <Route index element={<Dashboard />} />
          <Route path="add-admin" element={<AddAdmin />} />
          <Route path="master" element={<PagePlaceholder title="Master Data" icon="fa-cart-shopping" description="Pick a master list (Country, Language, Currency…) from the Master menu on the left." />} />
          <Route path="master/country" element={<Country />} />
          <Route path="master/state" element={<State />} />
          <Route path="master/city" element={<City />} />
          <Route path="master/district" element={<PagePlaceholder title="District Master" icon="fa-cube" description="District management is coming soon." />} />
          <Route path="master/mother-tongue" element={<MotherTongue />} />
          <Route path="master/services" element={<Services />} />
          <Route path="master/tool" element={<Tools />} />
          <Route path="master/currency" element={<Currency />} />
          <Route path="master/language" element={<Languages />} />
          <Route path="master/specialization" element={<Specialization />} />
          <Route path="master/quality" element={<Quality />} />
          <Route path="master/deadline" element={<Deadline />} />
          <Route path="master/type" element={<Typelist />} />
          <Route path="master/membership" element={<Membership />} />
          <Route path="master/department" element={<Department />} />
          <Route path="master/designation" element={<Designation />} />
          <Route path="master/unit" element={<Unit />} />
          <Route path="master/pay-duration" element={<PayDuration />} />
          <Route path="master/invoice" element={<InvoiceMaster />} />
          <Route path="master/invoice-master" element={<InvoiceMaster />} />
          <Route path="master/invoicem" element={<InvoiceMaster />} />
          <Route path="master/invoicem.jsx" element={<InvoiceMaster />} />
          <Route path="invoicem" element={<InvoiceMaster />} />
          <Route path="invoicem.jsx" element={<InvoiceMaster />} />
          <Route path="invoice-master" element={<InvoiceMaster />} />

          <Route path="roles/manage-role" element={<MangerRole />} />

          <Route path="roles/action" element={<Action />} />
          <Route path="roles/role-action-mapping" element={<RoleAction />} />
          <Route path="menus" element={<PagePlaceholder title="Menu Configuration" icon="fa-bars-staggered" description="Menu permissions are managed under Role Menu Permission." action={{ label: "Open Role Menu Permission", to: "/menus/role-menu-permission" }} />} />
          <Route path="menus/role-menu-permission" element={<RoleMenuPermission />} />
          <Route path="users" element={<UsersList />} />
          <Route path="vendors" element={<VendorList />} />
          <Route path="vendors/add-vendor" element={<AddVendor />} />
          <Route path="vendors/manage-vendors" element={<VendorList />} />
          <Route path="vendors/vendor-users" element={<VendorUsers />} />
          <Route path="clients">
            <Route index element={<ClientList />} />
            <Route path="add-client" element={<AddClient />} />
            <Route path="view-client/:id" element={<ViewClient />} />
          </Route>
          <Route path="contacts" element={<ContactList />} />
          <Route path="contacts/add-contact" element={<AddContact />} />
          <Route path="contacts/view-contact/:id" element={<ViewContact />} />
          <Route path="projects">
            <Route index element={<ProjectsList />} />
            <Route path="add-project" element={<AddProject />} />
            <Route path="view-project/:id" element={<ViewProject />} />
          </Route>
          <Route path="invoice">
            <Route index element={<InvoiceList />} />
            <Route path="add-invoice" element={<AddInvoice />} />
            <Route path="view-invoice/:id" element={<ViewInvoice />} />
            <Route path="master" element={<InvoiceMaster />} />
            <Route path="invoicem" element={<InvoiceMaster />} />
          </Route>
          <Route path="report" element={<Reports />} />
          <Route path="report/clients/:status" element={<ReportClients />} />
          <Route path="logout" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<PagePlaceholder title="Page Not Found" icon="fa-circle-exclamation" description="The page you are looking for does not exist." action={{ label: "Back to Dashboard", to: "/" }} />} />
        </Route>

        {/* Sales Portal — separate layout/sidebar, same login */}
        <Route path="/sales" element={<ProtectedRoute salesOnly><SalesLayout /></ProtectedRoute>}>
          <Route index element={<SalesDashboard />} />
          <Route path="clients">
            <Route index element={<SalesClientList />} />
            <Route path="add" element={<SalesClientForm />} />
            <Route path="edit/:id" element={<SalesClientForm />} />
            <Route path="view/:id" element={<SalesViewClient />} />
          </Route>
          <Route path="contacts">
            <Route index element={<SalesContactList />} />
            <Route path="add" element={<SalesContactForm />} />
            <Route path="edit/:id" element={<SalesContactForm />} />
            <Route path="view/:id" element={<SalesViewContact />} />
          </Route>
          <Route path="projects">
            <Route index element={<SalesProjectsList />} />
            <Route path="create" element={<SalesProjectForm />} />
            <Route path="view/:id" element={<SalesProjectView />} />
          </Route>
          <Route path="users">
            <Route index element={<SalesUsersList />} />
            <Route path="add" element={<SalesUserForm />} />
            <Route path="edit/:id" element={<SalesUserForm />} />
          </Route>
        </Route>
      </Routes>
    </Router>
  );
};

export default App;
