import React, { useState, useMemo, useEffect } from 'react';
import { Plus, SquarePen, Trash2, X, Search, Filter, MoreHorizontal, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { usePersistentState } from '../lib/usePersistentState';

// The Language and Mother Tongue masters are the same record (name, ISO/locale
// codes, status) and are kept in sync by the API, so both pages render this one
// component. `api` = { list, create, update, remove }; `labels` names the entity.
export default function LanguageMaster({ api, labels, showIso639_1 = true }) {
  const { title, tagline, singular, plural, placeholder, Icon } = labels;
  const [languages, setLanguages] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLanguage, setEditingLanguage] = useState(null);
  const [formData, setFormData] = useState({ name: '', iso639_1: '', twoLetterCode: '', threeLetterCode: '', localeCode: '', status: 'Active' });
  const [notification, setNotification] = useState(null);
  const [searchQuery, setSearchQuery] = usePersistentState(`${singular}Master.search`, '', { session: true });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchLanguages();
  }, []);

  const fetchLanguages = async () => {
    try {
      setIsLoading(true);
      const data = await api.list();
      setLanguages(data);
    } catch (error) {
      console.error(`Error fetching ${plural.toLowerCase()}:`, error);
      showNotification(`Failed to fetch ${plural.toLowerCase()}.`);
    } finally {
      setIsLoading(false);
    }
  };

  const [sortConfig, setSortConfig] = usePersistentState(`${singular}Master.sort`, { key: 'name', direction: 'asc' });

  const requestSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        if (prev.direction === 'asc') return { key, direction: 'desc' };
        return { key: null, direction: 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const filteredLanguages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const result = languages.filter(l =>
      (l.name || '').toLowerCase().includes(query) ||
      (showIso639_1 && l.iso639_1 && l.iso639_1.toLowerCase().includes(query)) ||
      (l.twoLetterCode && l.twoLetterCode.toLowerCase().includes(query)) ||
      (l.threeLetterCode && l.threeLetterCode.toLowerCase().includes(query)) ||
      (l.localeCode && l.localeCode.toLowerCase().includes(query))
    );

    if (!sortConfig.key) return result;

    return [...result].sort((a, b) => {
      const aVal = (a[sortConfig.key] ?? '').toString().trim();
      const bVal = (b[sortConfig.key] ?? '').toString().trim();
      const cmp = aVal.localeCompare(bVal, undefined, { numeric: true, sensitivity: 'base' });
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
  }, [languages, searchQuery, sortConfig, showIso639_1]);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleAddClick = () => {
    setEditingLanguage(null);
    setFormData({ name: '', iso639_1: '', twoLetterCode: '', threeLetterCode: '', localeCode: '', status: 'Active' });
    setIsModalOpen(true);
  };

  const handleEditClick = (language) => {
    setEditingLanguage(language);
    setFormData({ name: language.name, iso639_1: language.iso639_1 || '', twoLetterCode: language.twoLetterCode || '', threeLetterCode: language.threeLetterCode || '', localeCode: language.localeCode || '', status: language.status });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingLanguage) {
        await api.update(editingLanguage._id, formData);
        showNotification(`Updated ${formData.name} successfully!`);
      } else {
        await api.create(formData);
        showNotification(`Added ${formData.name} successfully!`);
      }
      fetchLanguages();
      setIsModalOpen(false);
    } catch (error) {
      console.error(`Error saving ${singular.toLowerCase()}:`, error);
      showNotification(`Failed to save ${singular.toLowerCase()}.`);
    }
  };

  const handleDeleteClick = async (id) => {
    if (window.confirm(`Are you sure you want to delete this ${singular.toLowerCase()}?`)) {
      try {
        await api.remove(id);
        showNotification(`${singular} deleted successfully!`);
        fetchLanguages();
      } catch (error) {
        console.error(`Error deleting ${singular.toLowerCase()}:`, error);
        showNotification(`Failed to delete ${singular.toLowerCase()}.`);
      }
    }
  };

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-700">
      <div className="max-w-[1400px] mx-auto space-y-3">

        {/* Modern Header Section (Sticky / Non-scrollable) */}
        <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                {title}
              </h1>
              <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                {tagline}
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 font-semibold text-[10px] uppercase tracking-wider">
                  {filteredLanguages.length} {plural.toUpperCase()}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative group w-full md:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  type="text"
                  placeholder={`Search ${singular.toLowerCase()}...`}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all focus:bg-white"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <button
                className="inline-flex items-center justify-center w-10 h-10 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:bg-slate-50 transition-all shadow-xs"
                title="Filters"
              >
                <Filter className="w-4 h-4" />
              </button>
              <button
                onClick={handleAddClick}
                aria-label={`Add ${singular}`}
                title={`Add ${singular}`}
                className="group relative flex items-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="relative w-4 h-4" />
                <span className="hidden sm:inline relative">Add {singular}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Premium Table Card */}
        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
          <div className="overflow-auto max-h-[calc(100vh-260px)] custom-scrollbar">
            <table className="w-full text-left text-[14px] border-collapse min-w-[900px]">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="px-6 py-5 font-bold text-slate-500 uppercase tracking-widest text-[11px] w-16 text-center">#</th>
                  {(() => {
                    const renderSortableHeader = (key, label, className = '') => {
                      const isSorted = sortConfig.key === key;
                      return (
                        <th
                          key={key}
                          onClick={() => requestSort(key)}
                          className={`px-6 py-5 font-bold uppercase tracking-widest text-[11px] cursor-pointer select-none group/th transition-all ${
                            isSorted ? 'text-blue-600 bg-blue-50/40' : 'text-slate-500 hover:text-blue-600'
                          } ${className}`}
                          title={`Sort by ${label} (${
                            isSorted
                              ? sortConfig.direction === 'asc'
                                ? 'Ascending - click for Descending'
                                : 'Descending - click to clear'
                              : 'Click to sort'
                          })`}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>{label}</span>
                            {isSorted ? (
                              sortConfig.direction === 'asc' ? (
                                <ArrowUp className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 opacity-60 group-hover/th:opacity-100 group-hover/th:text-slate-400 transition-all shrink-0" />
                            )}
                          </div>
                        </th>
                      );
                    };

                    return [
                      renderSortableHeader('name', singular),
                      showIso639_1 ? renderSortableHeader('iso639_1', 'ISO639-1') : null,
                      renderSortableHeader('twoLetterCode', 'Two Letter Code'),
                      renderSortableHeader('threeLetterCode', 'Three Letter Code'),
                      renderSortableHeader('localeCode', 'Locale Code'),
                      renderSortableHeader('status', 'Status', 'w-32'),
                    ];
                  })()}
                  <th className="px-6 py-5 font-bold text-slate-500 uppercase tracking-widest text-[11px] w-24 text-center">
                    <MoreHorizontal className="w-4 h-4 mx-auto" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredLanguages.map((lang, index) => (
                  <tr key={lang._id} className="group hover:bg-blue-50/40 transition-all duration-300 ease-out cursor-default">
                    <td className="px-6 py-5 text-center">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 text-slate-500 font-mono text-xs font-bold group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-slate-50 text-slate-600 group-hover:bg-white group-hover:text-blue-600 transition-all border border-transparent group-hover:border-blue-100 shadow-sm">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors tracking-tight">{lang.name}</span>
                      </div>
                    </td>
                    {showIso639_1 && (
                      <td className="px-6 py-5">
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-semibold font-mono border border-slate-200">
                          {lang.iso639_1 || '-'}
                        </span>
                      </td>
                    )}
                    <td className="px-6 py-5">
                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-semibold font-mono border border-slate-200">
                        {lang.twoLetterCode || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-semibold font-mono border border-slate-200">
                        {lang.threeLetterCode || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-semibold font-mono border border-slate-200">
                        {lang.localeCode || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide border ${lang.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                          : 'bg-rose-50 text-rose-600 border-rose-100'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${lang.status === 'Active' ? 'bg-emerald-500' : 'bg-rose-500'} animate-pulse`} />
                        {lang.status}
                      </div>
                    </td>
                    <td className="px-6 py-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleEditClick(lang)}
                          className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 active:scale-95 transition-all outline-none"
                        >
                          <SquarePen className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(lang._id)}
                          className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition-all outline-none"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-8 py-5 flex items-center justify-between border-t border-slate-50 text-xs font-bold text-slate-600 tracking-wider uppercase">
            <span>Showing {filteredLanguages.length} of {languages.length} entries</span>
            <div className="flex items-center gap-2">
              <button className="p-2 hover:text-slate-600 transition-colors disabled:opacity-30" disabled><ChevronLeft className="w-4 h-4" /></button>
              <button className="p-2 hover:text-slate-600 transition-colors disabled:opacity-30" disabled><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-start sm:items-center justify-center px-4 py-8 sm:py-10 overflow-y-auto animate-in fade-in duration-300">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm my-auto max-h-[calc(100vh-4rem)] overflow-y-auto border border-white/20 animate-in zoom-in-95 duration-400">
            <div className="relative px-7 pt-7 pb-8">
              <div className="flex justify-between items-start mb-5">
                <div className="space-y-1">
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                    {editingLanguage ? `Edit ${singular}` : `Add ${singular}`}
                  </h2>
                  <p className="text-slate-500 text-sm font-medium">{labels.modalHint}</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 rounded-full bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all flex items-center justify-center">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2 group">
                    <label className="text-xs font-black text-slate-600 uppercase tracking-widest pl-1">{singular} Name</label>
                    <input
                      required autoFocus type="text"
                      className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold"
                      value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder={placeholder}
                    />
                  </div>

                  {showIso639_1 && (
                    <div className="space-y-2 group">
                      <label className="text-xs font-black text-slate-600 uppercase tracking-widest pl-1">ISO639-1</label>
                      <input
                        type="text"
                        className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold"
                        value={formData.iso639_1} onChange={(e) => setFormData({ ...formData, iso639_1: e.target.value })}
                        placeholder="e.g. fr"
                      />
                    </div>
                  )}

                  <div className="space-y-2 group">
                    <label className="text-xs font-black text-slate-600 uppercase tracking-widest pl-1">Two Letter Code</label>
                    <input
                      type="text"
                      className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold"
                      value={formData.twoLetterCode} onChange={(e) => setFormData({ ...formData, twoLetterCode: e.target.value })}
                      placeholder="e.g. FR"
                    />
                  </div>

                  <div className="space-y-2 group">
                    <label className="text-xs font-black text-slate-600 uppercase tracking-widest pl-1">Three Letter Code</label>
                    <input
                      type="text"
                      className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold"
                      value={formData.threeLetterCode} onChange={(e) => setFormData({ ...formData, threeLetterCode: e.target.value })}
                      placeholder="e.g. FRA"
                    />
                  </div>

                  <div className="space-y-2 group">
                    <div className="flex justify-between items-center pl-1">
                      <label className="text-xs font-black text-slate-600 uppercase tracking-widest">Locale Code</label>
                      <a href="https://simplelocalize.io/data/locales/" target="_blank" rel="noreferrer" className="text-[10px] font-bold text-blue-500 hover:text-blue-600 hover:underline">Reference</a>
                    </div>
                    <input
                      type="text"
                      className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold"
                      value={formData.localeCode} onChange={(e) => setFormData({ ...formData, localeCode: e.target.value })}
                      placeholder="e.g. fr-FR"
                    />
                  </div>

                  <div className="space-y-2 font-black text-slate-600 uppercase tracking-widest text-[11px]">
                    <label className="pl-1">Select Status</label>
                    <select
                      className="w-full px-5 py-3 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-[15px] font-bold appearance-none cursor-pointer"
                      value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3.5 rounded-2xl text-[15px] font-black transition-all shadow-lg active:scale-[0.98]">
                  {editingLanguage ? 'Save Changes' : `Create ${singular}`}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Notification */}
      {notification && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-8 py-4 rounded-[2rem] shadow-2xl flex items-center gap-4 z-[100] animate-in fade-in slide-in-from-bottom-8 duration-500">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)] animate-pulse" />
          <span className="text-sm font-black tracking-wide uppercase">{notification}</span>
        </div>
      )}
    </div>
  );
}
