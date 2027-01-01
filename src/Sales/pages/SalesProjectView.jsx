import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MinusCircle, Plus, Trash2, FolderGit2, Eye, Download, Upload } from 'lucide-react';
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
  const [isEditing, setIsEditing] = useState(false);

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
        descriptionRef.current.style.height = `${Math.max(descriptionRef.current.scrollHeight, 28)}px`;
      }
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);
    return () => window.removeEventListener('resize', syncHeight);
  }, [formData.description, loading, isEditing]);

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
    { enabled: Boolean(project) && !isEditing && !Object.values(uploadingFiles).some(Boolean) }
  );

  const handleUpdate = async () => {
    if (formData.isProgramGroup && !formData.programName) {
      alert('Please select a program name.');
      return;
    }
    try {
      applySaved(await updateProject(id, preparePayload()), { force: true });
      setIsEditing(false);
      alert('Project updated successfully!');
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || 'Failed to update project');
    }
  };

  const handleCancelEdit = () => {
    if (project) {
      applySaved(project, { force: true });
    }
    setIsEditing(false);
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
                className="ap-file-chip flex-1 min-w-0 truncate px-3 py-2 border border-slate-200 rounded-lg text-[13px] bg-slate-50 text-indigo-600 hover:underline"
              >
                {file.name}
              </a>
            ) : (
              <span
                className="ap-file-chip flex-1 min-w-0 truncate px-3 py-2 border border-slate-200 rounded-lg text-[13px] bg-slate-50 text-slate-500"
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
            {isEditing && (
              <button
                type="button"
                onClick={() => handleFileRemove(field, idx)}
                disabled={busy}
                className="w-8 h-8 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-rose-500 flex items-center justify-center shrink-0 disabled:opacity-30 cursor-pointer transition-colors"
                title="Remove file"
              >
                <MinusCircle className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}

        {showPicker && isEditing && (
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
      <div className="space-y-5 animate-in fade-in duration-500">
        {/* ═══ TASK DETAILS CARD ═══ */}
        <section className="ap-card">
          <div className="ap-card-header">
            <div className="ap-card-header-left">
              <div>
                <h3 className="ap-card-title">Task Details</h3>
                
              </div>
            </div>
          </div>

          <div className="ap-card-body">
            {/* Tool / Subject Matter / Specialization / No. of Targets */}
            <div className="ap-meta-row">
              <div className="ap-meta-item">
                <span className="ap-meta-label-text">Tool</span>
                <select
                  value={formData.translationTool}
                  onChange={(e) => handleInputChange('translationTool', e.target.value)}
                  disabled={!isEditing}
                  className="ap-meta-select"
                >
                  <option value="">Select Tool</option>
                  {tools.map((t) => (
                    <option key={t._id} value={t.name}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="ap-meta-item">
                <span className="ap-meta-label-text">Subject Matter</span>
                <select
                  value={formData.subjectMatter}
                  onChange={(e) => handleInputChange('subjectMatter', e.target.value)}
                  disabled={!isEditing}
                  className="ap-meta-select"
                >
                  <option value="">Select Subject</option>
                  {specializations.map((s) => (
                    <option key={s._id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="ap-meta-item">
                <span className="ap-meta-label-text">Specialization</span>
                <select className="ap-meta-select" disabled>
                  <option>{formData.subjectMatter || '—'}</option>
                </select>
              </div>
              <div className="ap-meta-item ap-meta-item-targets">
                <span className="ap-meta-label-text">No. of Targets</span>
                <span className="ap-meta-value">{formData.targets.length}</span>
                {targetSummary.length > 0 && (
                  <span className="ap-meta-hint">({targetSummary.join(', ')})</span>
                )}
              </div>
            </div>

            {/* Target language blocks */}
            {formData.targets.map((target, idx) => {
              const targetName = getLangName(target.targetLanguage, languages);

              return (
                <div key={idx} className="ap-target-block">
                  <div className="ap-lang-row">
                    <div className="ap-lang-pair">
                      <span className="ap-lang-label">Source</span>
                      <select
                        value={target.sourceLanguage || ''}
                        onChange={(e) => handleTargetChange(idx, 'sourceLanguage', e.target.value)}
                        disabled={!isEditing}
                        className="ap-lang-select"
                      >
                        <option value="">Select Source</option>
                        {languages.map((l) => (
                          <option key={l._id} value={l._id}>
                            {l.localeCode || l.name}
                          </option>
                        ))}
                      </select>

                      <ArrowRight size={16} className="ap-lang-arrow" />

                      <span className="ap-lang-label">Target Language</span>
                      <select
                        value={target.targetLanguage}
                        onChange={(e) => handleTargetChange(idx, 'targetLanguage', e.target.value)}
                        disabled={!isEditing}
                        className="ap-lang-select"
                      >
                        <option value="">Select Target</option>
                        {languages.map((l) => (
                          <option key={l._id} value={l._id}>
                            {l.localeCode || l.name}
                          </option>
                        ))}
                      </select>
                      {targetName && (
                        <span className="ap-lang-name">({targetName})</span>
                      )}
                    </div>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => removeTarget(idx)}
                        className="ap-btn-remove-target"
                      >
                        Remove Target
                      </button>
                    )}
                  </div>

                  <div className="ap-task-table-wrap">
                    <table className="ap-task-table">
                      <thead>
                        <tr>
                          <th style={{ width: '22%' }}>Task</th>
                          <th style={{ width: '13%', textAlign: 'center' }}>Quantity</th>
                          <th style={{ width: '14%', textAlign: 'center' }}>Unit</th>
                          <th style={{ width: '13%', textAlign: 'center' }}>Rate</th>
                          <th style={{ width: '12%', textAlign: 'center' }}>Currency</th>
                          <th style={{ width: '14%', textAlign: 'center' }}>Fees</th>
                          {isEditing && <th style={{ width: '12%', textAlign: 'center' }}>Action</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {target.tasks.map((task, tIdx) => (
                          <tr key={tIdx}>
                            <td>
                              <select
                                value={task.taskName}
                                onChange={(e) => handleTaskChange(idx, tIdx, 'taskName', e.target.value)}
                                disabled={!isEditing}
                                className="ap-cell-select"
                              >
                                <option value="">Select Service</option>
                                {services.map((s) => (
                                  <option key={s._id} value={s.name}>{s.name}</option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                value={task.quantity}
                                onChange={(e) => handleTaskChange(idx, tIdx, 'quantity', e.target.value)}
                                disabled={!isEditing}
                                className="ap-cell-input"
                              />
                            </td>
                            <td>
                              <select
                                value={task.unit}
                                onChange={(e) => handleTaskChange(idx, tIdx, 'unit', e.target.value)}
                                disabled={!isEditing}
                                className="ap-cell-select"
                              >
                                {unitsList.length > 0 ? (
                                  unitsList.map(u => <option key={u._id} value={u.name}>{u.name}</option>)
                                ) : (
                                  <option value="Words">Words</option>
                                )}
                              </select>
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={task.rate}
                                onChange={(e) => handleTaskChange(idx, tIdx, 'rate', e.target.value)}
                                disabled={!isEditing}
                                className="ap-cell-input"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={task.currency || ''}
                                onChange={(e) => handleTaskChange(idx, tIdx, 'currency', e.target.value.toUpperCase())}
                                disabled={!isEditing}
                                className="ap-cell-input ap-cell-currency"
                                placeholder={clientCurrency}
                              />
                            </td>
                            <td className="ap-cell-fees">
                              {calcTaskFees(task.quantity, task.rate).toFixed(2)}
                            </td>
                            {isEditing && (
                              <td>
                                <div className="ap-cell-actions">
                                  <button
                                    type="button"
                                    onClick={() => addTask(idx)}
                                    className="ap-icon-btn ap-icon-btn-blue"
                                    title="Add row"
                                  >
                                    <Plus size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeTask(idx, tIdx)}
                                    disabled={target.tasks.length <= 1}
                                    className="ap-icon-btn ap-icon-btn-red"
                                    title="Remove row"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}

            {isEditing && (
              <button
                type="button"
                onClick={addTarget}
                className="ap-btn-add-target"
              >
                <Plus size={16} /> Add Target Language
              </button>
            )}
          </div>
        </section>

        {/* ═══ PAYMENT & BILLING CARD ═══ */}
        <section className="ap-card">
          <div className="ap-card-header">
            <div className="ap-card-header-left">
              <div>
                <h3 className="ap-card-title">Payment &amp; Billing</h3>
              </div>
            </div>
          </div>

          <div className="ap-card-body">
            <div className="ap-billing-layout">
              <div className="ap-billing-left">
                <label className="ap-label" style={{ fontWeight: 700, fontSize: '14px' }}>GST Applicable</label>
                <div className="ap-radio-group" style={{ marginTop: '8px' }}>
                  <label className="ap-radio-label">
                    <input
                      type="radio"
                      name="gstEnabled"
                      checked={formData.gstEnabled === true}
                      onChange={() => handleInputChange('gstEnabled', true)}
                      disabled={!isEditing}
                      className="ap-radio"
                    />
                    <span>Yes</span>
                  </label>
                  <label className="ap-radio-label">
                    <input
                      type="radio"
                      name="gstEnabled"
                      checked={formData.gstEnabled === false}
                      onChange={() => handleInputChange('gstEnabled', false)}
                      disabled={!isEditing}
                      className="ap-radio"
                    />
                    <span>No</span>
                  </label>
                </div>
                {formData.gstEnabled && (
                  <div className="ap-gst-inputs">
                    {!(formData.cgstSelected && formData.sgstSelected) && (
                      <label className="ap-gst-check-label">
                        <input
                          type="checkbox"
                          checked={Boolean(formData.igstSelected)}
                          onChange={() => handleGstOptionToggle('igst')}
                          disabled={!isEditing}
                          className="ap-checkbox"
                        />
                        <span>IGST (18%) Interstate</span>
                      </label>
                    )}
                    {!formData.igstSelected && (
                      <label className="ap-gst-check-label">
                        <input
                          type="checkbox"
                          checked={Boolean(formData.cgstSelected && formData.sgstSelected)}
                          onChange={() => handleGstOptionToggle('cgst_sgst')}
                          disabled={!isEditing}
                          className="ap-checkbox"
                        />
                        <span>CGST (9%) &amp; SGST (9%) Intrastate</span>
                      </label>
                    )}
                  </div>
                )}
              </div>

              <div className="ap-billing-right">
                <table className="ap-summary-table">
                  <tbody>
                    <tr>
                      <td className="ap-summary-label">Sub-Total</td>
                      <td className="ap-summary-value">{subTotal.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="ap-summary-label">
                        Tax{formatGstSummary(formData, sameState)}
                      </td>
                      <td className="ap-summary-value">
                        {formData.gstEnabled ? taxAmount.toFixed(2) : '0.00'}
                      </td>
                    </tr>
                    <tr>
                      <td className="ap-summary-label">Other</td>
                      <td className="ap-summary-value ap-summary-value-other">
                        <input
                          type="text"
                          value={formData.otherChargesLabel}
                          onChange={(e) => handleInputChange('otherChargesLabel', e.target.value)}
                          disabled={!isEditing}
                          className="ap-other-label-input"
                          placeholder="None"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.otherCharges}
                          onChange={(e) => handleInputChange('otherCharges', e.target.value)}
                          disabled={!isEditing}
                          className="ap-other-amount-input"
                        />
                      </td>
                    </tr>
                    <tr className="ap-summary-total-row">
                      <td className="ap-summary-total-label">Total</td>
                      <td className="ap-summary-total-value">
                        <span className="ap-currency-badge">{clientCurrency}</span>
                        <span className="ap-total-amount">{grandTotal.toFixed(2)}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ UPLOAD FILES CARD ═══ */}
        <section className="ap-card">
          <div className="ap-card-header">
            <div className="ap-card-header-left">
              <div>
                <h3 className="ap-card-title">Upload Files</h3>
              </div>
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

          <div className="ap-card-body space-y-4">
            {renderFileField('Reference files', 'referenceFiles')}
            {renderFileField('Working files', 'workingFiles')}
          </div>
        </section>

        {/* ═══ COMPLETED FILES CARD ═══ */}
        <section className="ap-card">
          <div className="ap-card-header">
            <div className="ap-card-header-left">
              <div>
                <h3 className="ap-card-title">Completed Files</h3>
                
              </div>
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

          <div className="ap-card-body space-y-4">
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
                  className="ap-note-readonly w-full min-h-[70px] px-3.5 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg shadow-2xs resize-none leading-relaxed overflow-hidden focus:outline-none cursor-default"
                />
              </div>
            </div>

            <div className="space-y-4">
              {renderFileField('Completed files', 'completedFiles')}
            </div>
          </div>
        </section>

      </div>
    );
  };

  const renderInstructionCard = () => (
    <section className="ap-card">
      <div className="ap-card-header">
        <div className="ap-card-header-left">
          <div>
            <h3 className="ap-card-title">Project Instruction</h3>
          </div>
        </div>
      </div>

      <div className="ap-card-body">
        <div className="ap-instruction-box">
          <textarea
            id="sales-view-instruction"
            ref={descriptionRef}
            rows={1}
            readOnly={!isEditing}
            placeholder="Enter project instruction..."
            value={formData.description}
            onChange={(e) => {
              handleInputChange('description', e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.max(e.target.scrollHeight, 28)}px`;
            }}
            className="ap-input ap-textarea ap-instruction-textarea"
          />
        </div>
      </div>
    </section>
  );

  const renderProjectDetailsColumn = () => {
    const activeStatus = formData.projectStatus || STATUS.ADDED;

    return (
        <div className="ap-right-col">
          <div className={`ap-status-bar ${
            activeStatus === STATUS.TO_INVOICE || activeStatus === STATUS.PAID
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : activeStatus === STATUS.DELIVERED || activeStatus === STATUS.IN_PROGRESS
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-red-50 text-red-700 border-red-200'
          }`}>
            <div className="ap-status-bar-top">
              <span className="ap-status-dot" />
              <span className="ap-status-value">{activeStatus}</span>
            </div>
          </div>

          <section className="ap-card">
            <div className="ap-card-header">
              <div className="ap-card-header-left">
                <div>
                  <h3 className="ap-card-title">Project Details</h3>
                </div>
              </div>
            </div>

            <div className="ap-card-body">
              <div className="ap-info-fields-card">
                <div className="ap-form-grid-2">
                  <div className="ap-field">
                    <label className="ap-label">Project ID</label>
                    <input
                      type="text"
                      value={formData.projectId || ''}
                      onChange={(e) => handleInputChange('projectId', e.target.value)}
                      disabled={!isEditing}
                      placeholder="e.g. PT25260050"
                      className="ap-input font-semibold"
                    />
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Project Code</label>
                    <input
                      type="text"
                      value={formData.projectCode}
                      onChange={(e) => handleInputChange('projectCode', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input"
                    />
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Status</label>
                    <div className="space-y-1">
                      <select
                        value={formData.projectStatus}
                        onChange={(e) => handleInputChange('projectStatus', e.target.value)}
                        disabled={!isEditing}
                        className="ap-input cursor-pointer"
                      >
                        {statusOptions(formData.projectStatus).map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      {project.pmDelivered && !isProjectDone(project.projectStatus) && (
                        <p className="m-0 text-xs font-medium text-emerald-700">
                          The PM has sent the files. Deliver them, then set this to Delivered to Client.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Client</label>
                    <select
                      value={formData.client}
                      onChange={(e) => handleInputChange('client', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input cursor-pointer"
                    >
                      <option value="">Select Client</option>
                      {clients.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Client Contact</label>
                    <select
                      value={formData.clientContact}
                      onChange={(e) => handleInputChange('clientContact', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input cursor-pointer"
                    >
                      <option value="">Select Contact</option>
                      {contacts.map(c => <option key={c._id} value={c._id}>{c.firstName} {c.lastName}</option>)}
                    </select>
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Start Date</label>
                    <input
                      type="date"
                      value={formData.startDate ? formData.startDate.slice(0, 10) : ''}
                      onChange={(e) => handleInputChange('startDate', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input"
                    />
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Due Date</label>
                    <input
                      type="date"
                      value={formData.dueDate ? formData.dueDate.slice(0, 10) : ''}
                      onChange={(e) => handleInputChange('dueDate', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input"
                    />
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Due Time</label>
                    {!isEditing ? (
                      <div className="text-[13px] font-medium text-[#0f172a] py-[7px]">
                        {formData.dueTime ? `${formData.dueTime} ${formData.dueTimeZone || 'IST'}` : '—'}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="time"
                          value={formData.dueTime || ''}
                          onChange={(e) => handleInputChange('dueTime', e.target.value)}
                          className="ap-input"
                          style={{ flex: 1, minWidth: 0 }}
                        />
                        <select
                          value={formData.dueTimeZone || 'IST'}
                          onChange={(e) => handleInputChange('dueTimeZone', e.target.value)}
                          className="ap-input"
                          style={{ width: '68px', flex: 'none' }}
                          aria-label="Due time zone"
                        >
                          <option value="IST">IST</option>
                          <option value="EST">EST</option>
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Client PO# / Client-PO</label>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={formData.clientPO}
                          onChange={(e) => handleInputChange('clientPO', e.target.value)}
                          disabled={!isEditing}
                          placeholder="e.g. PO#12345"
                          className="ap-input flex-1 min-w-0"
                        />
                        {isEditing && (
                          <label
                            className={`w-[38px] h-[38px] rounded-md bg-[#eef1ff] hover:bg-[#dce2ff] text-[#4361ee] border border-indigo-200/70 flex items-center justify-center shrink-0 transition-colors ${uploadingFiles.clientPOFiles ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            title={uploadingFiles.clientPOFiles ? 'Uploading...' : 'Upload Client-PO'}
                            aria-label="Upload Client-PO"
                          >
                            <Upload className="w-4 h-4" />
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
                        )}
                      </div>
                      {renderInlineFileList('clientPOFiles', '', { showPicker: false })}
                    </div>
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Client Project Code (CPC)</label>
                    <input
                      type="text"
                      value={formData.clientProjectCode}
                      onChange={(e) => handleInputChange('clientProjectCode', e.target.value)}
                      disabled={!isEditing}
                      className="ap-input"
                    />
                  </div>
                  <div className="ap-field">
                    <label className="ap-label">Program / Project Group</label>
                    <div className="flex items-center gap-6 py-1.5">
                      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="isProgramGroup"
                          checked={formData.isProgramGroup === true}
                          onChange={() => handleInputChange('isProgramGroup', true)}
                          disabled={!isEditing}
                          className="w-4 h-4 accent-indigo-600"
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="isProgramGroup"
                          checked={formData.isProgramGroup === false}
                          onChange={() => handleInputChange('isProgramGroup', false)}
                          disabled={!isEditing}
                          className="w-4 h-4 accent-indigo-600"
                        />
                        <span>No</span>
                      </label>
                    </div>
                  </div>
                  {formData.isProgramGroup && (
                    <div className="ap-field">
                      <label className="ap-label">
                        Program Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        list="sales-program-name-list"
                        required
                        disabled={!isEditing}
                        placeholder="Select or enter program name"
                        value={formData.programName}
                        onChange={(e) => handleInputChange('programName', e.target.value)}
                        className="ap-input"
                      />
                      <datalist id="sales-program-name-list">
                        {programNames.map((name) => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
    );
  };

  return (
    <div className={`ap-page text-slate-900 ${!isEditing ? 'ap-readonly' : ''}`}>
      {/* ── HEADER ── */}
      <header className="ap-header">
        <div className="ap-header-right">
          <button
            type="button"
            onClick={() => navigate('/sales/projects')}
            className="ap-back-btn"
          >
            <ArrowLeft size={14} /> Back to Projects
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="ap-page-title">{isEditing ? 'Update Project' : 'Project Details'} ({project.projectId})</h2>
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
          </div>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#4361ee] hover:bg-[#3651d4] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            Edit
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUpdate}
              className="px-4 py-2 text-sm bg-[#3f5d9a] hover:bg-[#344d7e] text-white rounded-lg font-bold shadow-sm transition-colors cursor-pointer"
            >
              Update
            </button>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-4 py-2 text-sm bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="ap-main">
        <div className="ap-top-split-75-25 animate-in fade-in duration-500">
          <div className="ap-left-col">
            {renderInstructionCard()}
            {renderTranslationsContent()}

            {isEditing && (
              <div className="flex gap-3 pt-1">
                <button onClick={handleUpdate} className="px-6 py-2.5 text-sm bg-[#3f5d9a] hover:bg-[#344d7e] text-white rounded-lg font-bold cursor-pointer">Update</button>
                <button onClick={handleCancelEdit} className="px-6 py-2.5 text-sm bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-bold cursor-pointer">Cancel</button>
              </div>
            )}
          </div>

          {renderProjectDetailsColumn()}
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap');
        .ap-page { font-family: 'Outfit', sans-serif; background: transparent; }
        .ap-page *, .ap-page *::before, .ap-page *::after { font-family: 'Outfit', sans-serif; box-sizing: border-box; }
        .ap-header {
          background: #fff;
          border-top: 3.5px solid #4361ee;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 14px 32px;
          box-shadow: 0 1px 4px rgba(0,0,0,0.04);
          position: sticky;
          top: 0;
          z-index: 20;
        }
        .ap-header-right { text-align: left; }
        .ap-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          color: #64748b;
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          margin-bottom: 2px;
          font-weight: 500;
        }
        .ap-back-btn:hover { color: #4361ee; }
        .ap-page-title { font-size: 20px; font-weight: 800; color: #1e293b; margin: 0; letter-spacing: -0.3px; }
        .ap-main { max-width: 100%; margin: 0; padding: 16px 24px 24px; display: flex; flex-direction: column; gap: 16px; }
        .ap-card { background: #fff; border-radius: 14px; box-shadow: 0 1px 6px rgba(0,0,0,0.05); border: 1px solid #f1f5f9; }
        .ap-card-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 16px 20px 0; }
        .ap-card-header-left { display: flex; align-items: flex-start; gap: 12px; }
        .ap-card-title { font-size: 15px; font-weight: 700; color: #1e293b; margin: 0; line-height: 1.3; }
        .ap-card-subtitle { font-size: 12px; color: #94a3b8; margin: 2px 0 0; font-weight: 400; }
        .ap-card-body { padding: 14px 20px 18px; }
        .ap-top-split-75-25 { display: grid; grid-template-columns: minmax(0, 75fr) minmax(0, 25fr); gap: 16px; align-items: start; }
        .ap-left-col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
        .ap-right-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
        .ap-right-col > .ap-card { display: flex; flex-direction: column; min-width: 0; }
        .ap-status-bar { border-width: 1px; border-style: solid; border-radius: 12px; padding: 10px 16px; display: flex; flex-direction: column; gap: 7px; box-shadow: 0 1px 4px rgba(0,0,0,0.04); }
        .ap-status-bar-top { display: flex; align-items: center; gap: 8px; font-size: 13px; }
        .ap-status-dot { width: 8px; height: 8px; border-radius: 9999px; background: currentColor; flex-shrink: 0; }
        .ap-status-value { font-weight: 700; }
        .ap-instruction-box { flex: 1; display: flex; flex-direction: column; gap: 6px; }
        .ap-instruction-textarea { min-height: 0; overflow: hidden; resize: none; }
        .ap-info-fields-card { min-width: 0; display: flex; flex-direction: column; }
        .ap-form-grid-2 { display: flex; flex-direction: column; gap: 10px; }
        .ap-info-fields-card .ap-field { display: grid; grid-template-columns: 115px minmax(0, 1fr); align-items: center; gap: 8px; }
        .ap-info-fields-card .ap-field > .ap-label { margin: 0; line-height: 1.3; font-size: 12.5px; font-weight: 600; color: #64748b; }
        .ap-input { width: 100%; padding: 7px 10px; border: 1.5px solid #e2e8f0; border-radius: 8px; font-size: 13px; color: #0f172a; background: #fff; outline: none; transition: border-color 0.15s, box-shadow 0.15s; }
        .ap-input:focus { border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .ap-input:disabled, .ap-input[readonly] { background: #f8fafc; color: #0f172a; cursor: default; opacity: 1; }
        .ap-meta-select:disabled, .ap-lang-select:disabled, .ap-cell-input:disabled, .ap-cell-select:disabled, .ap-other-label-input:disabled, .ap-other-amount-input:disabled { cursor: default; color: #0f172a; opacity: 1; }
        .ap-readonly .ap-input,
        .ap-readonly .ap-input:disabled,
        .ap-readonly .ap-input[readonly],
        .ap-readonly .ap-meta-select:disabled,
        .ap-readonly .ap-lang-select:disabled,
        .ap-readonly .ap-note-readonly,
        .ap-readonly .ap-file-chip {
          border-color: transparent !important;
          background: transparent !important;
          box-shadow: none !important;
          padding-left: 0;
          padding-right: 0;
          color: #0f172a;
          font-weight: 500;
        }
        .ap-readonly select.ap-input:disabled,
        .ap-readonly .ap-meta-select:disabled,
        .ap-readonly .ap-lang-select:disabled,
        .ap-readonly .ap-cell-select:disabled {
          appearance: none;
          -webkit-appearance: none;
          background-image: none;
        }
        .ap-readonly .ap-meta-row {
          border-color: transparent;
          background: transparent;
          margin-bottom: 10px;
        }
        .ap-readonly .ap-meta-item {
          border-right-color: #f1f5f9;
          padding: 6px 10px;
        }
        .ap-readonly .ap-summary-table,
        .ap-readonly .ap-summary-table td {
          border-color: #f1f5f9;
        }
        .ap-textarea { resize: vertical; min-height: 0; line-height: 1.5; }
        .ap-radio-group { display: flex; align-items: center; gap: 18px; }
        .ap-radio-label { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #475569; cursor: pointer; font-weight: 500; }
        .ap-radio { width: 15px; height: 15px; accent-color: #4361ee; cursor: pointer; }
        .ap-meta-row { display: flex; flex-wrap: wrap; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 14px; background: #fff; }
        .ap-meta-item { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-right: 1px solid #e2e8f0; font-size: 12.5px; color: #475569; flex: 1; min-width: 0; }
        .ap-meta-item:last-child { border-right: none; }
        .ap-meta-label-text { font-weight: 600; white-space: nowrap; font-size: 12px; color: #64748b; flex-shrink: 0; }
        .ap-meta-select { padding: 4px 7px; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 12.5px; background: #fff; color: #475569; min-width: 0; flex: 1; outline: none; cursor: pointer; }
        .ap-meta-select:focus { border-color: #4361ee; }
        .ap-meta-select:disabled { background: #f8fafc; color: #334155; cursor: default; }
        .ap-meta-value { font-weight: 700; color: #1e293b; font-size: 13px; }
        .ap-meta-hint { font-size: 11.5px; color: #94a3b8; font-weight: 400; }
        .ap-meta-item-targets { flex: 1.2; }
        .ap-target-block { margin-bottom: 14px; }
        .ap-lang-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f1f5f9; margin-bottom: 10px; }
        .ap-lang-pair { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .ap-lang-label { font-size: 12.5px; font-weight: 600; color: #475569; }
        .ap-lang-select { padding: 5px 8px; border: 1px solid #e2e8f0; border-radius: 7px; font-size: 12.5px; background: #f8fafc; color: #1e293b; font-weight: 600; outline: none; cursor: pointer; }
        .ap-lang-select:focus { border-color: #4361ee; box-shadow: 0 0 0 2px rgba(67,97,238,0.08); }
        .ap-lang-arrow { color: #94a3b8; flex-shrink: 0; }
        .ap-lang-name { font-size: 12.5px; color: #94a3b8; font-weight: 400; }
        .ap-btn-remove-target { padding: 6px 14px; border: 1.5px solid #ef4444; border-radius: 8px; background: #fff; color: #ef4444; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; white-space: nowrap; width: auto; }
        .ap-btn-remove-target:hover { background: #fef2f2; }
        .ap-task-table-wrap { overflow-x: auto; margin-bottom: 4px; }
        .ap-task-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        .ap-task-table thead th { background: #f8fafc; color: #64748b; font-weight: 600; font-size: 11.5px; padding: 8px 10px; text-align: left; border-bottom: 1.5px solid #e2e8f0; white-space: nowrap; }
        .ap-task-table tbody td { padding: 0; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
        .ap-cell-input { width: 100%; padding: 8px 10px; border: none; font-size: 12.5px; background: transparent; color: #1e293b; outline: none; text-align: center; }
        .ap-cell-input:focus { background: #f8fafc; }
        .ap-cell-select { width: 100%; padding: 8px 10px; border: none; font-size: 12.5px; background: transparent; color: #1e293b; outline: none; cursor: pointer; }
        .ap-cell-select:focus { background: #f8fafc; }
        .ap-cell-currency { font-weight: 600; text-align: center; }
        .ap-cell-fees { padding: 8px 10px; text-align: center; font-weight: 700; color: #1e293b; }
        .ap-cell-actions { display: flex; align-items: center; justify-content: center; gap: 4px; padding: 4px; }
        .ap-icon-btn { width: 28px; height: 28px; border-radius: 7px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: none; transition: all 0.15s; flex-shrink: 0; }
        .ap-icon-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .ap-icon-btn-blue { background: #eef1ff; color: #4361ee; }
        .ap-icon-btn-blue:hover:not(:disabled) { background: #dce2ff; }
        .ap-icon-btn-red { background: #fef2f2; color: #ef4444; }
        .ap-icon-btn-red:hover:not(:disabled) { background: #fee2e2; }
        .ap-btn-add-target { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border: 1.5px solid #e2e8f0; border-radius: 8px; background: #fff; color: #475569; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.15s; margin-top: 4px; width: auto; }
        .ap-btn-add-target:hover { background: #f8fafc; border-color: #4361ee; color: #4361ee; }
        .ap-billing-layout { display: flex; gap: 24px; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; }
        .ap-billing-left { flex: 0 0 auto; }
        .ap-billing-right { flex: 0 0 auto; min-width: 260px; }
        .ap-gst-inputs { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 10px; }
        .ap-gst-check-label { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: #334155; cursor: pointer; user-select: none; }
        .ap-checkbox { width: 14px; height: 14px; accent-color: #4361ee; cursor: pointer; }
        .ap-summary-table { width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
        .ap-summary-table td { padding: 8px 14px; border-bottom: 1px solid #e2e8f0; font-size: 12.5px; }
        .ap-summary-table tr:last-child td { border-bottom: none; }
        .ap-summary-label { color: #64748b; font-weight: 600; white-space: nowrap; }
        .ap-summary-value { text-align: right; color: #1e293b; font-weight: 600; }
        .ap-summary-value-other { display: flex; align-items: center; gap: 0; }
        .ap-other-label-input { width: 85px; padding: 4px 6px; border: none; border-right: 1px solid #e2e8f0; font-size: 12.5px; outline: none; color: #64748b; background: transparent; }
        .ap-other-amount-input { width: 75px; padding: 4px 8px; border: none; font-size: 12.5px; text-align: right; outline: none; color: #1e293b; font-weight: 600; background: transparent; }
        .ap-summary-total-row { background: #f0fdf4; }
        .ap-summary-total-label { font-weight: 800; color: #1e293b; font-size: 13.5px; }
        .ap-summary-total-value { text-align: right; display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
        .ap-currency-badge { display: inline-flex; align-items: center; padding: 2px 8px; background: #dcfce7; color: #16a34a; border-radius: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.3px; }
        .ap-total-amount { font-size: 17px; font-weight: 800; color: #16a34a; }
        @media (max-width: 1024px) { .ap-top-split-75-25 { grid-template-columns: 1fr; } }
        @media (max-width: 640px) { .ap-info-fields-card .ap-field { grid-template-columns: 1fr; gap: 6px; } }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}

