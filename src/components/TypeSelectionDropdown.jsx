import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const DEFAULT_INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-white border border-slate-200/90 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-xs';

/**
 * Searchable / type-selection dropdown that supports both picking from
 * suggested options and entering custom values.
 */
export default function TypeSelectionDropdown({
  value,
  onChange,
  options = [],
  placeholder = '',
  className = '',
  inputClassName = DEFAULT_INPUT_CLASS,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState(value || '');
  const [isFiltering, setIsFiltering] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setTyped(value || '');
    setIsFiltering(false);
  }, [value]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsFiltering(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    if (!isFiltering) return options;
    const q = (typed || '').trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, typed, isFiltering]);

  const handleSelect = (val) => {
    onChange(val);
    setTyped(val);
    setIsFiltering(false);
    setIsOpen(false);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setTyped(val);
    setIsFiltering(true);
    onChange(val);
    setIsOpen(true);
  };

  return (
    <div className={`relative ${className}`} ref={wrapperRef}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={typed}
          onChange={handleInputChange}
          onFocus={() => {
            setIsFiltering(false);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          className={`${inputClassName} pr-9`}
        />
        <div
          onClick={() => {
            setIsFiltering(false);
            setIsOpen((prev) => !prev);
          }}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-0.5"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {isOpen && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-2xl border border-slate-100 z-50 overflow-hidden max-h-56 overflow-y-auto p-1 text-xs animate-in fade-in zoom-in-95 duration-100">
          {filtered.map((opt, idx) => (
            <button
              key={`${opt}-${idx}`}
              type="button"
              onClick={() => handleSelect(opt)}
              className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between transition-colors ${
                String(opt).toLowerCase() === (value || '').toLowerCase()
                  ? 'bg-indigo-50 text-indigo-700 font-bold'
                  : 'hover:bg-slate-50 text-slate-700 font-medium'
              }`}
            >
              <span>{opt}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
