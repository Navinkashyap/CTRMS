import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MinusCircle, Plus, FolderGit2, Eye, Download, Upload } from 'lucide-react';
import { getProject, getProjects, updateProject, uploadProjectFiles, deleteProjectFile, projectFileHref, projectFileDownloadHref } from '../../lib/projectApi';
import { getClients } from '../../lib/clientApi';
import { getContacts } from '../../lib/contactApi';
import { getLanguages } from '../../lib/languageApi';
import { getTools } from '../../lib/toolApi';
import { getSpecializations } from '../../lib/specializationApi';
import { getUnits } from '../../lib/unitApi';
import { getServices } from '../../lib/serviceApi';
import { calcGst, formatGstSummary, isClientSameState, resolveGstSelection, toggleGstOption } from '../../lib/gst';
import { sortAlpha } from '../../lib/sortOptions';
import { useAutoRefresh } from '../../lib/useAutoRefresh';
import { STATUS, isProjectDone, statusOptions } from '../../lib/projectStatus';

const DEFAULT_TRANSLATION_TASKS = [
  { taskName: 'Translation', rate: 1 },
  { taskName: 'Editing', rate: 0.5 },
  { taskName: 'Proofreading', rate: 0.25 },
];

const getLangCode = (langId, languageList) => {
  const lang = languageList.find((l) => l._id === langId);
  if (!lang) return '';
  if (lang.localeCode) return lang.localeCode.toUpperCase();
  return lang.name?.slice(0, 3).toUpperCase() || '';
};

const getLangName = (langId, languageList) => {
  const lang = languageList.find((l) => l._id === langId);
  return lang?.name || '';
};

const calcTaskFees = (quantity, rate) =>
  (Number(quantity) || 0) * (Number(rate) || 0);

const normalizeTargets = (targets = []) =>
  targets.map((t) => ({
    sourceLanguage: t.sourceLanguage?._id || t.sourceLanguage || '',
    targetLanguage: t.targetLanguage?._id || t.targetLanguage || '',
    service: t.service?._id || t.service || '',
    tasks: (t.tasks || []).map((task) => ({
      taskName: task.taskName || '',
      unit: task.unit || 'Words',
      quantity: task.quantity ?? 0,
      rate: task.rate ?? 0,
      currency: task.currency || '',
      fees: task.fees ?? calcTaskFees(task.quantity, task.rate),
      startDate: task.startDate || '',
      endDate: task.endDate || '',
      status: task.status || 'Not Started',
    })),
  }));

const createDefaultTasks = (currency = 'INR', defaultUnit = 'Words') =>
  DEFAULT_TRANSLATION_TASKS.map((t) => ({
    taskName: t.taskName,
    unit: defaultUnit,
    quantity: 100,
    rate: t.rate,
    currency,
    fees: calcTaskFees(100, t.rate),
    startDate: '',
    endDate: '',
    status: 'Not Started',
  }));

const cellInput =
  'w-full min-w-0 px-2 py-1.5 bg-white border-0 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400';
const cellSelect =
  'w-full min-w-0 px-2 py-1.5 bg-white border-0 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer';

export default function SalesProjectView() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState(null);

  // Masters
  const [clients, setClients] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [tools, setTools] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [programNames, setProgramNames] = useState([]);
  const [unitsList, setUnitsList] = useState([]);
  const [services, setServices] = useState([]);

  const [formData, setFormData] = useState({
    projectName: '',
    projectId: '',
    projectCode: '',
    jobType: '',
    projectManager: '',
    source: 'Outsource',
    type: 'Non Extended',
    projectStatus: STATUS.ADDED,
    receivingDate: '',
    startDate: '',
    dueDate: '',
    dueTime: '',
    dueTimeZone: 'IST',
    dateOfDelivery: '',
    client: '',
    clientContact: '',
    clientPO: '',
    clientProjectCode: '',
    isProgramGroup: false,
    programName: '',
    amount: '',
    description: '',
    translationTool: '',
    subjectMatter: '',
    gstEnabled: false,
    igstSelected: false,
    cgstSelected: false,
    sgstSelected: false,
    cgstPercent: 9,
    sgstPercent: 9,
    igstPercent: 18,
    otherCharges: 0,
    otherChargesLabel: 'None',
    targets: [],
    referenceFiles: [],
    workingFiles: [],
    completedFiles: [],
    clientPOFiles: [],
    remark: '',
    pmNotes: ''
  });
  const [uploadingFiles, setUploadingFiles] = useState({});
  const descriptionRef = useRef(null);
  const pmNotesRef = useRef(null);

  useEffect(() => {
    const syncHeight = () => {
      if (descriptionRef.current) {
        descriptionRef.current.style.height = 'auto';
        descriptionRef.current.style.height = `${Math.max(descriptionRef.current.scrollHeight, 100)}px`;
      }
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);
    return () => window.removeEventListener('resize', syncHeight);
  }, [formData.description, loading]);

  useEffect(() => {
    if (pmNotesRef.current) {
      pmNotesRef.current.style.height = 'auto';
      pmNotesRef.current.style.height = `${Math.max(pmNotesRef.current.scrollHeight, 80)}px`;
    }
  }, [formData.pmNotes]);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);
        const [projRes, clientsRes, contactsRes, langsRes, allProjects, toolsRes, specsRes, unitsRes, servicesRes] = await Promise.all([
          getProject(id),
          getClients(),
          getContacts(),
          getLanguages(),
          getProjects(),
          getTools(),
          getSpecializations(),
          getUnits(),
          getServices(),
        ]);

        setProject(projRes);
        setClients(sortAlpha(clientsRes, (c) => c.name));
        setContacts(sortAlpha(contactsRes, (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim()));
        setLanguages(sortAlpha(langsRes, (l) => l.localeCode || l.name));
        setTools(sortAlpha(toolsRes.filter((t) => t.status === 'Active'), (t) => t.name));
        setSpecializations(sortAlpha(specsRes.filter((s) => s.status === 'Active'), (s) => s.name));
        setUnitsList(sortAlpha(unitsRes.filter((u) => u.status !== 'Inactive'), (u) => u.name));
        setServices(sortAlpha(servicesRes.filter((s) => s.status === 'Active'), (s) => s.name));

        const names = [
          ...new Set(
            allProjects
              .map((p) => p.programName)
              .filter(Boolean)
          ),
        ].sort((a, b) => b.localeCompare(a));
        setProgramNames(names);

        const toDatetimeLocal = (dateString) => {
          if (!dateString) return '';
          const d = new Date(dateString);
          return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        };

        setFormData({
          projectName: projRes.projectName || '',
          projectId: projRes.projectId || '',
          projectCode: projRes.projectCode || '',
          jobType: projRes.jobType || '',
          projectManager: projRes.projectManager?._id || projRes.projectManager || '',
          source: projRes.source || 'Outsource',
          type: projRes.type || 'Non Extended',
          projectStatus: projRes.projectStatus || STATUS.ADDED,
          receivingDate: toDatetimeLocal(projRes.receivingDate),
          startDate: projRes.startDate ? new Date(projRes.startDate).toISOString().slice(0, 10) : '',
          dueDate: toDatetimeLocal(projRes.dueDate),
          dueTime: projRes.dueTime || '',
          dueTimeZone: projRes.dueTimeZone || 'IST',
          dateOfDelivery: toDatetimeLocal(projRes.dateOfDelivery),
          client: projRes.client?._id || projRes.client || '',
          clientContact: projRes.clientContact?._id || projRes.clientContact || '',
          clientPO: projRes.clientPO || '',
          clientProjectCode: projRes.clientProjectCode || '',
          isProgramGroup: Boolean(projRes.isProgramGroup),
          programName: projRes.programName || '',
          amount: projRes.amount || '',
          description: projRes.description || '',
          translationTool: projRes.translationTool || '',
          subjectMatter: projRes.subjectMatter || '',
          gstEnabled: Boolean(projRes.gstEnabled),
          ...resolveGstSelection(projRes, isClientSameState(projRes.client)),
          cgstPercent: 9,
          sgstPercent: 9,
          igstPercent: 18,
          otherCharges: projRes.otherCharges ?? 0,
          otherChargesLabel: projRes.otherChargesLabel || 'None',
          targets: normalizeTargets(projRes.targets),
          referenceFiles: projRes.referenceFiles || [],
          workingFiles: projRes.workingFiles || [],
          clientPOFiles: projRes.clientPOFiles || [],
          completedFiles: (Array.isArray(projRes.completedFiles) && projRes.completedFiles.length > 0)
            ? projRes.completedFiles
            : (Array.isArray(projRes.deliveredFiles) && projRes.deliveredFiles.length > 0)
            ? projRes.deliveredFiles
            : (Array.isArray(projRes.salesDeliveredFiles) && projRes.salesDeliveredFiles.length > 0)
            ? projRes.salesDeliveredFiles
            : [],
          remark: projRes.remark || '',
          pmNotes: projRes.pmNotes || projRes.notesForSales || projRes.notesForPm || projRes.notes || ''
        });

      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchAll();
  }, [id]);

  // The status and files change from the PM and invoice side while this page is
  // open. Nothing the user is typing is touched, nor a status they have picked.
  const applySaved = (saved, { force = false } = {}) => {
    setFormData((prev) => ({
      ...prev,
      projectStatus: force || prev.projectStatus === project.projectStatus ? saved.projectStatus : prev.projectStatus,
    }));
    setProject((prev) => ({
      ...prev,
      projectStatus: saved.projectStatus,
      pmDelivered: saved.pmDelivered,
      pmStatus: saved.pmStatus,
    }));
  };

  useAutoRefresh(
    async () => {
      const latest = await getProject(id);
      applySaved(latest);
      applyFileResponse(latest);
    },
    { enabled: Boolean(project) && !Object.values(uploadingFiles).some(Boolean) }
  );

  const handleUpdate = async () => {
    if (!formData.clientPOFiles || formData.clientPOFiles.length === 0) {
      alert('Please upload Client-PO.');
      return;
    }
    if (formData.isProgramGroup && !formData.programName) {
      alert('Please select a program name.');
      return;
    }
    try {
      applySaved(await updateProject(id, preparePayload()), { force: true });
      alert('Project updated successfully!');
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || 'Failed to update project');
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'isProgramGroup' && !value) {
        next.programName = '';
      }
      if (field === 'gstEnabled' && !value) {
        next.igstSelected = false;
        next.cgstSelected = false;
        next.sgstSelected = false;
      }
      if (field === 'client') {
        const clientObj = clients.find((c) => c._id === value);
        const newCurrency = clientObj?.currency || 'INR';
        if (next.targets && next.targets.length > 0) {
          next.targets = next.targets.map((target) => ({
            ...target,
            tasks: target.tasks.map((task) => ({
              ...task,
              currency: newCurrency,
            })),
          }));
        }
      }
      return next;
    });
  };

  const handleGstOptionToggle = (option) => {
    setFormData((prev) => toggleGstOption(prev, option));
  };

  const selectedClient = clients.find((c) => c._id === formData.client);
  const clientCurrency = selectedClient?.currency || 'INR';
  // Same state as our GSTIN -> CGST + SGST, otherwise IGST (see lib/gst.js).
  const sameState = isClientSameState(selectedClient);

  const targetSummary = formData.targets
    .map((t) => getLangName(t.targetLanguage, languages))
    .filter(Boolean);

  const allTaskFees = formData.targets.reduce(
    (sum, target) =>
      sum +
      target.tasks.reduce(
        (tSum, task) => tSum + calcTaskFees(task.quantity, task.rate),
        0
      ),
    0
  );
  const subTotal = allTaskFees;
  const { taxAmount } = calcGst(subTotal, formData, sameState);
  const grandTotal = subTotal + taxAmount + (Number(formData.otherCharges) || 0);

  // Files upload straight away against their own endpoint — the project payload
  // no longer carries them, so a save can't clobber a newer upload.
  const applyFileResponse = (updated) =>
    setFormData((prev) => ({
      ...prev,
      referenceFiles: updated.referenceFiles || [],
      workingFiles: updated.workingFiles || [],
      clientPOFiles: updated.clientPOFiles || [],
      completedFiles: (updated.completedFiles && updated.completedFiles.length > 0 ? updated.completedFiles : (updated.deliveredFiles && updated.deliveredFiles.length > 0 ? updated.deliveredFiles : prev.completedFiles)) || [],
    }));

  const handleFileUpload = async (field, fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !id) return;
    setUploadingFiles((prev) => ({ ...prev, [field]: true }));
    try {
      applyFileResponse(await uploadProjectFiles(id, { [field]: files }));
    } catch (error) {
      alert(error?.response?.data?.message || 'Failed to upload file(s).');
    } finally {
      setUploadingFiles((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleFileRemove = async (field, index) => {
    if (!id || !window.confirm('Remove this file?')) return;
    setUploadingFiles((prev) => ({ ...prev, [field]: true }));
    try {
      applyFileResponse(await deleteProjectFile(id, field, index));
    } catch (error) {
      alert(error?.response?.data?.message || 'Failed to remove file.');
    } finally {
      setUploadingFiles((prev) => ({ ...prev, [field]: false }));
    }
  };

  const addTarget = () => {
    const hiIN = languages.find((l) => l.localeCode === 'hi-IN' || l.name === 'Hindi');
    const enUS = languages.find((l) => l.localeCode === 'en-US' || l.name === 'English' || l.name === 'English (US)');

    setFormData((prev) => ({
      ...prev,
      targets: [
        ...prev.targets,
        {
          sourceLanguage: enUS ? enUS._id : '',
          targetLanguage: hiIN ? hiIN._id : '',
          service: '',
          tasks: createDefaultTasks(
            clients.find((c) => c._id === prev.client)?.currency || 'INR',
            unitsList.length > 0 ? unitsList[0].name : 'Words'
          ),
        },
      ],
    }));
  };

  const removeTarget = (index) => {
    setFormData((prev) => ({
      ...prev,
      targets: prev.targets.filter((_, i) => i !== index)
    }));
  };

  const handleTargetChange = (index, field, value) => {
    const newTargets = [...formData.targets];
    newTargets[index][field] = value;
    if (field === 'targetLanguage' && value && newTargets[index].tasks.length === 0) {
      newTargets[index].tasks = createDefaultTasks(clientCurrency, unitsList.length > 0 ? unitsList[0].name : 'Words');
    }
    setFormData({ ...formData, targets: newTargets });
  };

  const addTask = (targetIndex) => {
    const newTargets = [...formData.targets];
    newTargets[targetIndex].tasks.push({
      taskName: '',
      unit: unitsList.length > 0 ? unitsList[0].name : 'Words',
      quantity: 100,
      rate: 0,
      currency: clientCurrency,
      fees: 0,
      startDate: '',
      endDate: '',
      status: 'Not Started',
    });
    setFormData({ ...formData, targets: newTargets });
  };

  const removeTask = (targetIndex, taskIndex) => {
    const newTargets = [...formData.targets];
    newTargets[targetIndex].tasks = newTargets[targetIndex].tasks.filter((_, i) => i !== taskIndex);
    setFormData({ ...formData, targets: newTargets });
  };

  const handleTaskChange = (targetIndex, taskIndex, field, value) => {
    const newTargets = [...formData.targets];
    const task = { ...newTargets[targetIndex].tasks[taskIndex], [field]: value };
    if (field === 'quantity' || field === 'rate') {
      task.fees = calcTaskFees(task.quantity, task.rate);
    }
    if (field === 'currency') {
      task.currency = value;
    }
    newTargets[targetIndex].tasks[taskIndex] = task;
    setFormData({ ...formData, targets: newTargets });
  };

  const handleDownloadAll = (fileList, emptyMessage) => {
    const withUrl = (fileList || []).filter((f) => f?.url);
    if (!withUrl.length) {
      alert(emptyMessage);
      return;
    }
    withUrl.forEach((f, idx) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = projectFileDownloadHref(f.url, f.name);
        a.download = f.name || 'download';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, idx * 150);
    });
  };

  const renderInlineFileList = (field, placeholder = 'Add file(s)...', { showPicker = true } = {}) => {
    const files = formData[field] || [];
    const busy = uploadingFiles[field];
    if (!showPicker && files.length === 0) return null;
    return (
      <div className="flex-1 flex flex-col gap-2">
        {files.map((file, idx) => (
          <div key={`${file.url || file.name}-${idx}`} className="flex items-center gap-2">
            {file.url ? (
              <a
                href={projectFileHref(file.url)}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-w-0 truncate px-3 py-2 border border-slate-200 rounded-lg text-[13px] bg-slate-50 text-indigo-600 hover:underline"
              >
                {file.name}
              </a>
            ) : (
              <span
                className="flex-1 min-w-0 truncate px-3 py-2 border border-slate-200 rounded-lg text-[13px] bg-slate-50 text-slate-500"
                title="Uploaded before file storage existed — re-upload to attach the actual file"
              >
                {file.name} (no file attached)
              </span>
            )}
            {file.url && (
              <>
                <a
                  href={projectFileHref(file.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-8 h-8 rounded-lg bg-[#eef1ff] hover:bg-[#dce2ff] text-[#4361ee] flex items-center justify-center shrink-0 transition-colors"
                  title={`View ${file.name || 'file'}`}
                >
                  <Eye className="w-4 h-4" />
                </a>
                <a
                  href={projectFileDownloadHref(file.url, file.name)}
                  download={file.name || 'download'}
                  className="w-8 h-8 rounded-lg bg-[#eef1ff] hover:bg-[#dce2ff] text-[#4361ee] flex items-center justify-center shrink-0 transition-colors"
                  title={`Download ${file.name || 'file'}`}
                >
                  <Download className="w-4 h-4" />
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => handleFileRemove(field, idx)}
              disabled={busy}
              className="w-8 h-8 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-rose-500 flex items-center justify-center shrink-0 disabled:opacity-30 cursor-pointer transition-colors"
              title="Remove file"
            >
              <MinusCircle className="w-4 h-4" />
            </button>
          </div>
        ))}

        {showPicker && (
          <label
            className={`flex items-center gap-2 ${busy ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            title={busy ? 'Uploading...' : placeholder}
            aria-label={busy ? 'Uploading...' : placeholder}
          >
            <span className="flex-1 px-3 py-2.5 border border-slate-200 rounded-lg text-[13px] bg-slate-50/70 text-slate-600 hover:border-indigo-300 transition-colors">
              {busy ? 'Uploading...' : placeholder}
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#eef1ff] hover:bg-[#dce2ff] text-[#4361ee] flex items-center justify-center shrink-0 transition-colors">
              <Upload className="w-4 h-4" />
            </span>
            <input
              type="file"
              multiple
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                handleFileUpload(field, e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
    );
  };

  const renderFileField = (label, field) => (
    <div className="flex flex-col md:flex-row md:items-start gap-4">
      <span className="w-32 shrink-0 text-[13px] font-semibold text-slate-600 pt-2.5">{label}</span>
      {renderInlineFileList(field)}
    </div>
  );

  const preparePayload = () => ({
    ...formData,
    // Files are owned by the upload/remove endpoints; leaving them out keeps a
    // save from overwriting an upload made since this form was loaded.
    referenceFiles: undefined,
    workingFiles: undefined,
    completedFiles: undefined,
    clientPOFiles: undefined,
    // Sent only when changed here, so saving an open form can't undo a change the
    // PM or an invoice made meanwhile.
    projectStatus: formData.projectStatus === project?.projectStatus ? undefined : formData.projectStatus,
    projectName: formData.projectName || formData.projectCode || 'Untitled Project',
    targets: formData.targets.map((target) => ({
      ...target,
      tasks: target.tasks.map((task) => ({
        ...task,
        currency: task.currency || clientCurrency,
        fees: calcTaskFees(task.quantity, task.rate),
      })),
    })),
  });

  if (loading) return <div className="text-center py-20">Loading...</div>;

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <FolderGit2 className="w-16 h-16 text-slate-300 mb-4" />
        <h2 className="text-xl font-bold text-slate-800">Project Not Found</h2>
        <p className="text-slate-500 mb-6">Could not find project details for ID: {id}</p>
        <button
          onClick={() => navigate('/sales/projects')}
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-semibold"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const renderTranslationsContent = () => {
    const th = 'border border-slate-300 bg-slate-100 px-2 py-2 text-xs font-bold text-slate-700 text-left';
    const td = 'border border-slate-300 p-0 align-middle';

    return (
      <div className="space-y-4 animate-in fade-in duration-500 mb-12">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-xl font-bold text-slate-800">Translations</h2>
        </div>

        {/* Header metadata */}
        <div className="border border-slate-300 rounded overflow-hidden text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3">
            <div className="flex border-b md:border-b-0 md:border-r border-slate-300">
              <span className="w-36 shrink-0 px-3 py-2 text-sm bg-slate-50 font-bold text-slate-700 border-r border-slate-300">Tool</span>
              <select
                value={formData.translationTool}
                onChange={(e) => handleInputChange('translationTool', e.target.value)}
                className={`flex-1 ${cellSelect}`}
              >
                <option value="">Select Tool</option>
                {tools.map((t) => (
                  <option key={t._id} value={t.name}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="flex border-b md:border-b-0 md:border-r border-slate-300">
              <span className="w-36 shrink-0 px-3 py-2 text-sm bg-slate-50 font-bold text-slate-700 border-r border-slate-300">Subject Matter</span>
              <select
                value={formData.subjectMatter}
                onChange={(e) => handleInputChange('subjectMatter', e.target.value)}
                className={`flex-1 ${cellSelect}`}
              >
                <option value="">Select Subject</option>
                {specializations.map((s) => (
                  <option key={s._id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="flex">
              <span className="w-36 shrink-0 px-3 py-2 text-sm bg-slate-50 font-bold text-slate-700 border-r border-slate-300">No. of Targets</span>
              <div className="flex-1 px-3 py-2 text-sm bg-white text-slate-800 font-medium">
                {formData.targets.length === 0
                  ? '0'
                  : `${formData.targets.length} (${targetSummary.join(', ') || '—'})`}
              </div>
            </div>
          </div>
        </div>

        {/* Task tables per target */}
        <div className="space-y-6">
          {formData.targets.map((target, idx) => {
            const targetCode = getLangCode(target.targetLanguage, languages);
            const targetName = getLangName(target.targetLanguage, languages);

            return (
              <div key={idx} className="border border-slate-300 rounded overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border-b border-slate-300 px-4 py-2">
                  <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-slate-800">
                    <div className="flex items-center gap-2">
                      <span>Source:</span>
                      <select
                        value={target.sourceLanguage || ''}
                        onChange={(e) => handleTargetChange(idx, 'sourceLanguage', e.target.value)}
                        className="px-2 py-1 border border-slate-300 rounded bg-white text-sm font-semibold"
                      >
                        <option value="">Select Source</option>
                        {languages.map((l) => (
                          <option key={l._id} value={l._id}>
                            {l.localeCode || l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>Target:</span>
                      <select
                        value={target.targetLanguage}
                        onChange={(e) => handleTargetChange(idx, 'targetLanguage', e.target.value)}
                        className="px-2 py-1 border border-slate-300 rounded bg-white text-sm font-semibold"
                      >
                        <option value="">Select Target</option>
                        {languages.map((l) => (
                          <option key={l._id} value={l._id}>
                            {l.localeCode || l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {targetName && (
                      <span className="text-slate-500 font-medium">({targetName})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTarget(idx)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    Remove Target
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse min-w-[900px] text-sm">
                    <thead>
                      <tr>
                        <th className={th}>Task</th>
                        <th className={th}>Quantity</th>
                        <th className={th}>Unit</th>
                        <th className={th}>Rate</th>
                        <th className={th}>Currency</th>
                        <th className={th}>Fees</th>
                        <th className={`${th} w-20 text-center`}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {target.tasks.map((task, tIdx) => (
                        <tr key={tIdx} className="bg-white">
                          <td className={td}>
                            <select
                              value={task.taskName}
                              onChange={(e) => handleTaskChange(idx, tIdx, 'taskName', e.target.value)}
                              className={cellSelect}
                            >
                              <option value="">Select Service</option>
                              {services.map((s) => (
                                <option key={s._id} value={s.name}>{s.name}</option>
                              ))}
                            </select>
                          </td>
                          <td className={td}>
                            <input
                              type="number"
                              min="0"
                              value={task.quantity}
                              onChange={(e) => handleTaskChange(idx, tIdx, 'quantity', e.target.value)}
                              className={`${cellInput} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <select
                              value={task.unit}
                              onChange={(e) => handleTaskChange(idx, tIdx, 'unit', e.target.value)}
                              className={cellSelect}
                            >
                              {unitsList.length > 0 ? (
                                unitsList.map(u => <option key={u._id} value={u.name}>{u.name}</option>)
                              ) : (
                                <option value="Words">Words</option>
                              )}
                            </select>
                          </td>
                          <td className={td}>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={task.rate}
                              onChange={(e) => handleTaskChange(idx, tIdx, 'rate', e.target.value)}
                              className={`${cellInput} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              type="text"
                              value={task.currency || ''}
                              onChange={(e) => handleTaskChange(idx, tIdx, 'currency', e.target.value.toUpperCase())}
                              className={`${cellInput} text-center font-semibold text-slate-700`}
                              placeholder={clientCurrency}
                            />
                          </td>
                          <td className={`${td} text-center font-bold text-slate-800 bg-amber-50/40`}>
                            {calcTaskFees(task.quantity, task.rate).toFixed(2)}
                          </td>
                          <td className={`${td} text-center`}>
                            <div className="flex items-center justify-center gap-1 py-1">
                              <button
                                type="button"
                                onClick={() => addTask(idx)}
                                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-indigo-50 text-indigo-600 font-bold flex items-center justify-center cursor-pointer"
                                title="Add row"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeTask(idx, tIdx)}
                                disabled={target.tasks.length <= 1}
                                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-rose-50 text-rose-600 font-bold flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                title="Remove row"
                              >
                                <MinusCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={addTarget}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Target Language
          </button>
        </div>

        {/* Totals footer */}
        <div className="flex flex-col lg:flex-row gap-8 justify-between items-start pt-4 border-t border-slate-200">
          <div className="space-y-3">
            <label className="block text-sm font-bold text-slate-700">GST Applicable</label>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="gstEnabled"
                  checked={formData.gstEnabled === true}
                  onChange={() => handleInputChange('gstEnabled', true)}
                  className="w-4 h-4 accent-indigo-600"
                />
                <span className="text-sm font-medium">Yes</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="gstEnabled"
                  checked={formData.gstEnabled === false}
                  onChange={() => handleInputChange('gstEnabled', false)}
                  className="w-4 h-4 accent-indigo-600"
                />
                <span className="text-sm font-medium">No</span>
              </label>
            </div>
            {formData.gstEnabled && (
              <div className="flex flex-wrap items-center gap-4 mt-2">
                {!(formData.cgstSelected && formData.sgstSelected) && (
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.igstSelected)}
                      onChange={() => handleGstOptionToggle('igst')}
                      className="w-4 h-4 accent-indigo-600 cursor-pointer"
                    />
                    <span>IGST (18%)</span>
                  </label>
                )}
                {!formData.igstSelected && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.cgstSelected)}
                        onChange={() => handleGstOptionToggle('cgst')}
                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                      />
                      <span>CGST (9%)</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.sgstSelected)}
                        onChange={() => handleGstOptionToggle('sgst')}
                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                      />
                      <span>SGST (9%)</span>
                    </label>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="w-full max-w-sm border border-slate-300 rounded overflow-hidden text-sm ml-auto">
            <table className="w-full border-collapse">
              <tbody>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-4 py-2 font-bold text-slate-700">Sub-Total</td>
                  <td className="border border-slate-300 px-4 py-2 text-right font-semibold">{subTotal.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-4 py-2 font-bold text-slate-700">
                    Tax{formatGstSummary(formData, sameState)}
                  </td>
                  <td className="border border-slate-300 px-4 py-2 text-right font-semibold">
                    {formData.gstEnabled ? taxAmount.toFixed(2) : '0.00'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-4 py-2 font-bold text-slate-700">Other</td>
                  <td className="border border-slate-300 p-0">
                    <div className="flex">
                      <input
                        type="text"
                        value={formData.otherChargesLabel}
                        onChange={(e) => handleInputChange('otherChargesLabel', e.target.value)}
                        className="w-1/2 px-2 py-2 border-0 border-r border-slate-200 text-sm"
                        placeholder="None"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.otherCharges}
                        onChange={(e) => handleInputChange('otherCharges', e.target.value)}
                        className="w-1/2 px-2 py-2 border-0 text-sm text-right"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="bg-slate-100">
                  <td className="border border-slate-300 px-4 py-2.5 font-black text-slate-900">Total</td>
                  <td className="border border-slate-300 px-4 py-2.5 text-right font-black text-lg text-slate-900">
                    {grandTotal.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Upload files section */}
        <div className="space-y-4 pt-6 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-slate-800">Upload files</h3>
            </div>
            <button
              type="button"
              onClick={() =>
                handleDownloadAll(
                  [...(formData.referenceFiles || []), ...(formData.workingFiles || [])],
                  'No reference or working files available to download.'
                )
              }
              disabled={![...(formData.referenceFiles || []), ...(formData.workingFiles || [])].some((f) => f?.url)}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Download all Reference & Working files"
              title="Download all Reference & Working files"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download All</span>
            </button>
          </div>

          <div className="space-y-4">
            {renderFileField('Reference files', 'referenceFiles')}
            {renderFileField('Working files', 'workingFiles')}
          </div>
        </div>

        {/* Completed files section */}
        <div className="space-y-4 pt-6 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-slate-800">Completed Files</h3>
              <p className="text-sm font-medium text-slate-500">Delivered or completed files</p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleDownloadAll(
                  formData.completedFiles,
                  'No completed files available to download.'
                )
              }
              disabled={!(formData.completedFiles || []).some((f) => f?.url)}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Download all Completed files"
              title="Download all Completed files"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download All</span>
            </button>
          </div>

          {/* Note (Non-editable, auto-height, matching completed files width) */}
          <div className="flex flex-col md:flex-row md:items-start gap-4">
            <span className="w-32 shrink-0 font-bold text-slate-700 pt-2">Note</span>
            <div className="flex-1">
              <textarea
                ref={pmNotesRef}
                readOnly
                rows={3}
                placeholder="Note..."
                value={formData.pmNotes || ''}
                className="w-full min-h-[80px] px-3.5 py-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg shadow-2xs resize-none leading-relaxed overflow-hidden focus:outline-none cursor-default"
              />
            </div>
          </div>

          <div className="space-y-4">
            {renderFileField('Completed files', 'completedFiles')}
          </div>
        </div>

      </div>
    );
  };

  const renderCompanyContent = () => {
    const fieldWrap = 'w-full lg:inline-block lg:w-[49.9%] lg:px-3.5 align-top space-y-2 mb-4 text-sm';

    return (
      <div className="animate-in fade-in duration-500 py-4 lg:-mx-3.5 lg:text-[0px] after:content-[''] after:block after:clear-both">
        {/* Left — Instruction Box (auto-sized to text; fields sit beside it on right and 2-per-row below it) */}
        <div className="w-full lg:float-left lg:w-1/2 lg:px-3.5 mb-4 space-y-2 text-sm">
          <label className="block text-sm font-bold text-slate-700" htmlFor="sales-view-instruction">
            Instruction
          </label>
          <textarea
            id="sales-view-instruction"
            ref={descriptionRef}
            rows={3}
            placeholder="Enter project instruction..."
            value={formData.description}
            onChange={(e) => {
              handleInputChange('description', e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.max(e.target.scrollHeight, 100)}px`;
            }}
            className="w-full min-h-[100px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20 resize-y overflow-hidden"
          />
        </div>

        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Project ID</label>
          <input
            type="text"
            value={formData.projectId || ''}
            onChange={(e) => handleInputChange('projectId', e.target.value)}
            placeholder="e.g. PT25260050"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20 font-semibold"
          />
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Project Code</label>
          <input
            type="text"
            value={formData.projectCode}
            onChange={(e) => handleInputChange('projectCode', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Status</label>
          <select
            value={formData.projectStatus}
            onChange={(e) => handleInputChange('projectStatus', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
          >
            {statusOptions(formData.projectStatus).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {project.pmDelivered && !isProjectDone(project.projectStatus) && (
            <p className="m-0 text-xs font-medium text-emerald-700">
              The PM has sent the files. Deliver them, then set this to Delivered to Client.
            </p>
          )}
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Client</label>
          <select
            value={formData.client}
            onChange={(e) => handleInputChange('client', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
          >
            <option value="">Select Client</option>
            {clients.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Client Contact</label>
          <select
            value={formData.clientContact}
            onChange={(e) => handleInputChange('clientContact', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
          >
            <option value="">Select Contact</option>
            {contacts.map(c => <option key={c._id} value={c._id}>{c.firstName} {c.lastName}</option>)}
          </select>
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Start Date</label>
          <input
            type="date"
            value={formData.startDate ? formData.startDate.slice(0, 10) : ''}
            onChange={(e) => handleInputChange('startDate', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Due Date</label>
          <input
            type="date"
            value={formData.dueDate ? formData.dueDate.slice(0, 10) : ''}
            onChange={(e) => handleInputChange('dueDate', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Due Time</label>
          <div className="flex gap-2">
            <input
              type="time"
              value={formData.dueTime || ''}
              onChange={(e) => handleInputChange('dueTime', e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
            />
            <select
              value={formData.dueTimeZone || 'IST'}
              onChange={(e) => handleInputChange('dueTimeZone', e.target.value)}
              className="w-[84px] px-2 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
              aria-label="Due time zone"
            >
              <option value="IST">IST</option>
              <option value="EST">EST</option>
            </select>
          </div>
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">
            Client PO# / Client-PO <span className="text-red-500">*</span>
          </label>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={formData.clientPO}
                onChange={(e) => handleInputChange('clientPO', e.target.value)}
                placeholder="e.g. PO#12345"
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
              />
              <label
                className={`h-[38px] px-3 rounded-md bg-[#eef1ff] hover:bg-[#dce2ff] text-[#4361ee] border border-indigo-200/70 flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 transition-colors ${uploadingFiles.clientPOFiles ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                title="Upload Client-PO *"
              >
                <Upload className="w-4 h-4" />
                <span>{uploadingFiles.clientPOFiles ? 'Uploading...' : 'Client-PO'}</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  disabled={uploadingFiles.clientPOFiles}
                  onChange={(e) => {
                    handleFileUpload('clientPOFiles', e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {renderInlineFileList('clientPOFiles', '', { showPicker: false })}
          </div>
        </div>
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Client Project Code (CPC)</label>
          <input
            type="text"
            value={formData.clientProjectCode}
            onChange={(e) => handleInputChange('clientProjectCode', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        {/* Program / Project Group */}
        <div className={fieldWrap}>
          <label className="block text-sm font-bold text-slate-700">Program / Project Group</label>
          <div className="flex items-center gap-6 py-1.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="isProgramGroup"
                checked={formData.isProgramGroup === true}
                onChange={() => handleInputChange('isProgramGroup', true)}
                className="w-5 h-5 accent-indigo-600"
              />
              <span>Yes</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="isProgramGroup"
                checked={formData.isProgramGroup === false}
                onChange={() => handleInputChange('isProgramGroup', false)}
                className="w-5 h-5 accent-indigo-600"
              />
              <span>No</span>
            </label>
          </div>
        </div>
        {formData.isProgramGroup && (
          <div className={fieldWrap}>
            <label className="block text-sm font-bold text-slate-700">
              Program Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              list="sales-program-name-list"
              required
              placeholder="Select or enter program name"
              value={formData.programName}
              onChange={(e) => handleInputChange('programName', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
            />
            <datalist id="sales-program-name-list">
              {programNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-20">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
        <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 flex-wrap">
          Update Project ({project.projectId})
          {project.pmStatus === 'Rejected' && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-200">
              Rejected by PM{project.pmStatusNote ? `: "${project.pmStatusNote}"` : ''}
            </span>
          )}
          {project.pmStatus === 'Accepted' && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
              Accepted by PM
            </span>
          )}
        </h1>
        <div className="min-h-[400px] space-y-5">
          {renderCompanyContent()}
          {renderTranslationsContent()}
          <div className="flex gap-3 pt-6 border-t border-slate-200">
            <button onClick={handleUpdate} className="px-6 py-2.5 text-sm bg-[#3f5d9a] hover:bg-[#344d7e] text-white rounded-lg font-bold cursor-pointer">Update</button>
            <button onClick={() => navigate('/sales/projects')} className="px-6 py-2.5 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold cursor-pointer">Cancel</button>
          </div>
        </div>
      </div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap');
        * { font-family: 'Outfit', sans-serif; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}

