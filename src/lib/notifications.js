const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

export const isRecent = (ts) => Boolean(ts) && Date.now() - new Date(ts).getTime() < RECENT_MS;

const clientLabel = (project) =>
  typeof project?.client === "object" ? project.client?.name || "" : project?.client || "";

const buildProjectNotifications = (projects = [], prefix = "adm", routeBase = "/projects/view-project") => {
  const list = [];
  (Array.isArray(projects) ? projects : []).forEach((p) => {
    if (!p?._id) return;
    const label = p.projectId || p.projectName || "Project";
    const clientName = clientLabel(p);
    const route = `${routeBase}/${p._id}`;

    if (p.pmStatus === "Accepted" && isRecent(p.pmStatusAt || p.updatedAt)) {
      list.push({
        id: `${prefix}_pm_accepted_${p._id}_${p.pmStatusAt || p.updatedAt}`,
        type: "pm_accepted",
        title: `PM Accepted: ${label}`,
        summary: [p.projectName, clientName].filter(Boolean).join(" • "),
        time: p.pmStatusAt || p.updatedAt,
        route,
      });
    }

    if (p.pmStatus === "Rejected" && isRecent(p.pmStatusAt || p.updatedAt)) {
      list.push({
        id: `${prefix}_pm_rejected_${p._id}_${p.pmStatusAt || p.updatedAt}`,
        type: "pm_rejected",
        title: `PM Rejected: ${label}`,
        summary: p.pmStatusNote || [p.projectName, clientName].filter(Boolean).join(" • "),
        time: p.pmStatusAt || p.updatedAt,
        route,
      });
    }

    if ((p.pmDelivered || p.pmDeliveredAt) && isRecent(p.pmDeliveredAt || p.updatedAt)) {
      list.push({
        id: `${prefix}_pm_delivered_${p._id}_${p.pmDeliveredAt || p.updatedAt}`,
        type: "pm_delivered",
        title: `Delivery Ready from PM: ${label}`,
        summary: [p.projectName, clientName].filter(Boolean).join(" • "),
        time: p.pmDeliveredAt || p.updatedAt,
        route,
      });
    }

    if (isRecent(p.createdAt)) {
      list.push({
        id: `${prefix}_project_new_${p._id}`,
        type: "project_new",
        title: `New Project: ${label}`,
        summary: [p.projectName, clientName, p.projectStatus || p.status].filter(Boolean).join(" • "),
        time: p.createdAt,
        route,
      });
    }
  });
  return list;
};

export const buildAdminNotifications = ({ projects = [], invoices = [], clients = [] }) => {
  const next = buildProjectNotifications(projects, "adm", "/projects/view-project");

  (Array.isArray(invoices) ? invoices : []).forEach((inv) => {
    if (!inv?._id || !isRecent(inv.createdAt)) return;
    const company = inv.billToCompany || (typeof inv.client === "object" ? inv.client?.name : "") || "";
    const amount = inv.totalAmount ? `${inv.currency || "INR"} ${Number(inv.totalAmount).toFixed(2)}` : "";
    next.push({
      id: `adm_invoice_new_${inv._id}`,
      type: "invoice_new",
      title: `New Invoice: ${inv.invoiceNumber || "Invoice"}`,
      summary: [company, amount].filter(Boolean).join(" • ") || "Invoice generated",
      time: inv.createdAt,
      route: `/invoice/view-invoice/${inv._id}`,
    });
  });

  (Array.isArray(clients) ? clients : []).forEach((c) => {
    if (!c?._id || !isRecent(c.createdAt)) return;
    next.push({
      id: `adm_client_new_${c._id}`,
      type: "client_new",
      title: `New Client: ${c.name || "Client"}`,
      summary: [c.membershipCode, c.country].filter(Boolean).join(" • ") || "Client added",
      time: c.createdAt,
      route: `/clients/view-client/${c._id}`,
    });
  });

  return next.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 40);
};

export const buildSalesNotifications = ({ projects = [], clients = [], contacts = [] }) => {
  const next = buildProjectNotifications(projects, "sales", "/sales/projects/view");

  (Array.isArray(clients) ? clients : []).forEach((c) => {
    if (!c?._id || !isRecent(c.createdAt)) return;
    next.push({
      id: `sales_client_new_${c._id}`,
      type: "client_new",
      title: `New Client: ${c.name || "Client"}`,
      summary: [c.membershipCode, c.country].filter(Boolean).join(" • ") || "Client added",
      time: c.createdAt,
      route: `/sales/clients/view/${c._id}`,
    });
  });

  (Array.isArray(contacts) ? contacts : []).forEach((ct) => {
    if (!ct?._id || !isRecent(ct.createdAt)) return;
    const name = [ct.firstName, ct.lastName].filter(Boolean).join(" ").trim() || ct.email || "Contact";
    next.push({
      id: `sales_contact_new_${ct._id}`,
      type: "contact_new",
      title: `New Contact: ${name}`,
      summary: [ct.company, ct.email].filter(Boolean).join(" • ") || "Contact added",
      time: ct.createdAt,
      route: `/sales/contacts/view/${ct._id}`,
    });
  });

  return next.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 40);
};
