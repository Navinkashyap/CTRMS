import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { createProject, getClients, getContacts } from "../lib/salesApi";

const SALES_PROJECT_DRAFT_KEY = "sales_project_simple_draft";

const getTodayDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const byNameAsc = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });
const byFirstNameAsc = (a, b) =>
  `${a.firstName || ""} ${a.lastName || ""}`.localeCompare(
    `${b.firstName || ""} ${b.lastName || ""}`,
    undefined,
    { sensitivity: "base" }
  );

const createEmptyProject = (clientId = "") => ({
  projectName: "",
  client: clientId,
  clientContact: "",
  jobType: "",
  priority: "Medium",
  startDate: getTodayDate(),
  deadline: "",
  amount: "",
  description: "",
});

const ProjectForm = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [clients, setClients] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [form, setForm] = useState(() => {
    const initial = createEmptyProject(searchParams.get("clientId") || "");
    const shouldRestore =
      location.state?.restoreProjectDraft ||
      location.state?.createdClientId ||
      location.state?.createdContactId;

    if (shouldRestore) {
      try {
        const raw = sessionStorage.getItem(SALES_PROJECT_DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          Object.assign(initial, parsed);
        }
      } catch {
        // ignore invalid draft JSON
      } finally {
        sessionStorage.removeItem(SALES_PROJECT_DRAFT_KEY);
      }
    } else {
      sessionStorage.removeItem(SALES_PROJECT_DRAFT_KEY);
    }

    if (location.state?.createdClientId) {
      initial.client = location.state.createdClientId;
      initial.clientContact = "";
    }
    if (location.state?.createdContact) {
      const contact = location.state.createdContact;
      initial.clientContact = contact._id || location.state.createdContactId || "";
      if (contact.clientId) initial.client = contact.clientId;
    } else if (location.state?.createdContactId) {
      initial.clientContact = location.state.createdContactId;
    }
    if (!initial.startDate) initial.startDate = getTodayDate();
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getClients()
      .then((list) => {
        const next = Array.isArray(list) ? list : [];
        const createdClient = location.state?.createdClient;
        if (createdClient?._id && !next.some((c) => c._id === createdClient._id)) {
          next.push(createdClient);
        }
        setClients(next);
      })
      .catch(() => {});
  }, [location.state?.createdClient]);

  useEffect(() => {
    if (!form.client) {
      setContacts([]);
      return;
    }
    getContacts({ clientId: form.client })
      .then((list) => {
        const next = Array.isArray(list) ? list : [];
        const createdContact = location.state?.createdContact;
        if (
          createdContact?._id &&
          (!createdContact.clientId || createdContact.clientId === form.client) &&
          !next.some((c) => c._id === createdContact._id)
        ) {
          next.push(createdContact);
        }
        setContacts(next);
      })
      .catch(() => {});
  }, [form.client, location.state?.createdContact]);

  const sortedClients = useMemo(() => {
    const normalizeClientKey = (value) =>
      String(value || "")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();

    const byId = new Map();
    for (const c of clients) {
      const id = c?._id || c?.id;
      if (id && !byId.has(id)) byId.set(id, c);
    }
    const byName = new Map();
    for (const c of byId.values()) {
      const nameKey = normalizeClientKey(c.name);
      if (!nameKey) continue;
      const existing = byName.get(nameKey);
      const id = c._id || c.id;
      if (!existing || id === form.client) {
        byName.set(nameKey, c);
      }
    }
    return [...byName.values()].sort((a, b) => byNameAsc(b, a));
  }, [clients, form.client]);
  const sortedContacts = useMemo(() => [...contacts].sort((a, b) => byFirstNameAsc(b, a)), [contacts]);

  const navigateToQuickCreate = (targetPath) => {
    try {
      sessionStorage.setItem(SALES_PROJECT_DRAFT_KEY, JSON.stringify(form));
    } catch {
      // ignore storage quota errors
    }
    navigate(targetPath, {
      state: { returnTo: `${location.pathname}${location.search}` },
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "client" && value === "__add_client__") {
      navigateToQuickCreate("/sales/clients/add");
      return;
    }
    if (name === "clientContact" && value === "__add_contact__") {
      const target = form.client
        ? `/sales/contacts/add?clientId=${encodeURIComponent(form.client)}`
        : "/sales/contacts/add";
      navigateToQuickCreate(target);
      return;
    }
    setForm((prev) => ({
      ...prev,
      [name]: value,
      // A different client invalidates whatever contact was picked before —
      // clear it so the dropdown never holds a value that isn't one of its
      // own options.
      ...(name === "client" && value !== prev.client ? { clientContact: "" } : {}),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await createProject({ ...form, clientContact: form.clientContact || undefined });
      sessionStorage.removeItem(SALES_PROJECT_DRAFT_KEY);
      navigate("/sales/projects");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create project");
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500";
  const labelCls = "block text-sm font-medium text-slate-700 mb-1";

  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-semibold text-slate-800 mb-5">Create Project</h2>

      {error && <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div>
          <label className={labelCls}>Project Name *</label>
          <input name="projectName" required value={form.projectName} onChange={handleChange} className={inputCls} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Client *</label>
            <select name="client" required value={form.client} onChange={handleChange} className={inputCls}>
              <option value="">Select client</option>
              <option value="__add_client__">+ Add a client</option>
              {sortedClients.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Client Contact</label>
            <select name="clientContact" value={form.clientContact} onChange={handleChange} className={inputCls}>
              <option value="">Select contact (optional)</option>
              <option value="__add_contact__">+ Add client contact</option>
              {sortedContacts.map((c) => (
                <option key={c._id} value={c._id}>{c.firstName} {c.lastName}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>Job Type</label>
            <input name="jobType" value={form.jobType} onChange={handleChange} className={inputCls} placeholder="e.g. Translation" />
          </div>
          <div>
            <label className={labelCls}>Priority</label>
            <select name="priority" value={form.priority} onChange={handleChange} className={inputCls}>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Start Date</label>
            <input type="date" name="startDate" value={form.startDate} onChange={handleChange} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Due Date</label>
            <input type="date" name="deadline" value={form.deadline} onChange={handleChange} className={inputCls} />
          </div>
        </div>

        <div>
          <label className={labelCls}>Estimated Amount</label>
          <input name="amount" value={form.amount} onChange={handleChange} className={inputCls} placeholder="e.g. 500 USD" />
        </div>

        <div>
          <label className={labelCls}>Description</label>
          <textarea name="description" rows={3} value={form.description} onChange={handleChange} className={inputCls} />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm rounded-lg bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60">
            {saving ? "Creating..." : "Create Project"}
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(SALES_PROJECT_DRAFT_KEY);
              navigate("/sales/projects");
            }}
            className="px-5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProjectForm;
