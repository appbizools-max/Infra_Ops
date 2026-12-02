import React, { useState, useEffect } from 'react';
import {
  Trash2, Edit3, Check, X, Search, AlertCircle, Eye, EyeOff, Plus
} from 'lucide-react';
import {
  CAPTURE_SECTIONS,
  CAPTURE_TYPE_OPTIONS,
  type CaptureFieldTemplate,
  type CustomAccordionSection
} from '../tenant/roles/CaptureFieldsPage';

interface AdminCaptureField extends CaptureFieldTemplate {
  company_name?: string | null;
  is_hidden?: boolean;
}

type RouteTab =
  | 'ALL'
  | 'ROAD_INWARD'
  | 'ROAD_OUTWARD'
  | 'RAIL_INWARD'
  | 'RAIL_OUTWARD'
  | 'COMMON';

export default function SaasCaptureFieldsPage() {
  const [fields, setFields] = useState<AdminCaptureField[]>([]);
  const [customSections, setCustomSections] = useState<CustomAccordionSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [routeTab, setRouteTab] = useState<RouteTab>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'GLOBAL' | 'TENANT'>('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form (TOP)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [sectionKey, setSectionKey] = useState('');
  const [transportMode, setTransportMode] = useState<'Road' | 'Rail' | 'Both'>('Both');
  const [operationType, setOperationType] = useState<'Inward' | 'Outward' | 'Both'>('Both');
  const [fieldLabel, setFieldLabel] = useState('');
  const [captureType, setCaptureType] = useState<'mixed' | 'number' | 'text' | 'date'>('mixed');
  const [placeholder, setPlaceholder] = useState('');
  const [isDefaultChecked, setIsDefaultChecked] = useState(true);

  // Create New Global Accordion
  const [showNewAccordion, setShowNewAccordion] = useState(false);
  const [newAccordionName, setNewAccordionName] = useState('');
  const [newAccordionMode, setNewAccordionMode] = useState<'Road' | 'Rail' | 'Both'>('Both');
  const [newAccordionOp, setNewAccordionOp] = useState<'Inward' | 'Outward' | 'Both'>('Both');
  const [creatingAccordion, setCreatingAccordion] = useState(false);

  const getApiHost = () => {
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    return baseUrl.startsWith('http://localhost:3001') ? 'http://localhost:5000' : baseUrl;
  };

  const allSections = [
    ...CAPTURE_SECTIONS,
    ...customSections.map(cs => ({
      key: cs.section_key,
      label: cs.section_label,
      mode: cs.transport_mode
    }))
  ];

  const loadData = async () => {
    setLoading(true);
    try {
      const [fieldsRes, sectionsRes] = await Promise.all([
        fetch(`${getApiHost()}/api/admin/capture-fields`),
        fetch(`${getApiHost()}/api/admin/capture-sections`)
      ]);
      if (fieldsRes.ok) {
        const data = await fieldsRes.json();
        setFields(Array.isArray(data) ? data : []);
      }
      if (sectionsRes.ok) {
        const sData = await sectionsRes.json();
        setCustomSections(Array.isArray(sData) ? sData : []);
      }
    } catch (err) {
      console.error('Error loading admin capture fields:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSectionChange = (key: string) => {
    setSectionKey(key);
    const sec = allSections.find(s => s.key === key);
    if (sec) setTransportMode(sec.mode as 'Road' | 'Rail' | 'Both');
  };

  const resetForm = () => {
    setEditingId(null);
    setSectionKey('');
    setTransportMode('Both');
    setOperationType('Both');
    setFieldLabel('');
    setPlaceholder('');
    setCaptureType('mixed');
    setIsDefaultChecked(true);
  };

  const handleCreateAccordion = async () => {
    if (!newAccordionName.trim()) return;
    setCreatingAccordion(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`${getApiHost()}/api/admin/capture-sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section_label: newAccordionName.trim(),
          transport_mode: newAccordionMode,
          operation_type: newAccordionOp
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to create global accordion');
        return;
      }
      setCustomSections(prev => [...prev, data]);
      setSectionKey(data.section_key);
      setTransportMode(data.transport_mode);
      setOperationType(data.operation_type);
      setNewAccordionName('');
      setShowNewAccordion(false);
      setSuccessMsg(`Created Global Accordion "${data.section_label}" for all companies.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error');
    } finally {
      setCreatingAccordion(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionKey || !fieldLabel.trim()) return;
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const url = editingId
        ? `${getApiHost()}/api/admin/capture-fields/${editingId}`
        : `${getApiHost()}/api/admin/capture-fields`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section_key: sectionKey,
          transport_mode: transportMode,
          operation_type: operationType,
          field_label: fieldLabel.trim(),
          capture_type: captureType,
          placeholder: placeholder.trim() || null,
          allow_symbols: captureType === 'mixed',
          is_default_checked: isDefaultChecked
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to save global field');
        return;
      }

      setSuccessMsg(
        editingId
          ? `Updated field "${fieldLabel.trim()}".`
          : `Published Global field "${fieldLabel.trim()}" for all companies.`
      );
      resetForm();
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (f: AdminCaptureField) => {
    setEditingId(f.id);
    setSectionKey(f.section_key);
    setTransportMode(f.transport_mode);
    setOperationType((f.operation_type as any) || 'Both');
    setFieldLabel(f.field_label);
    setCaptureType((f.capture_type as any) || 'mixed');
    setPlaceholder(f.placeholder || '');
    setIsDefaultChecked(Boolean(f.is_default_checked));
    setErrorMsg('');
    setSuccessMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleVisibility = async (f: AdminCaptureField) => {
    const nextHidden = !f.is_hidden;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`${getApiHost()}/api/admin/capture-fields/${f.id}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_hidden: nextHidden })
      });
      if (res.ok) {
        setFields(prev => prev.map(item => (item.id === f.id ? { ...item, is_hidden: nextHidden } : item)));
        setSuccessMsg(`${nextHidden ? 'Globally hidden' : 'Globally shown'} "${f.field_label}".`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update visibility');
    }
  };

  const handleToggleDefault = async (f: AdminCaptureField) => {
    const nextDef = !f.is_default_checked;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`${getApiHost()}/api/admin/capture-fields/${f.id}/default`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_default_checked: nextDef })
      });
      if (res.ok) {
        setFields(prev =>
          prev.map(item => (item.id === f.id ? { ...item, is_default_checked: nextDef } : item))
        );
        setSuccessMsg(`"${f.field_label}" ${nextDef ? 'set as Default' : 'set as Optional'} globally.`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update default');
    }
  };

  const handleDelete = async (f: AdminCaptureField) => {
    if (!window.confirm(`Delete field "${f.field_label}" (${f.scope})?`)) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`${getApiHost()}/api/admin/capture-fields/${f.id}`, { method: 'DELETE' });
      if (res.ok) {
        setSuccessMsg(`Deleted "${f.field_label}".`);
        await loadData();
      } else {
        const d = await res.json();
        setErrorMsg(d.error || 'Failed to delete field');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete field');
    }
  };

  const filteredFields = fields.filter(f => {
    const mode = f.transport_mode || 'Both';
    const op = f.operation_type || 'Both';

    if (routeTab === 'ROAD_INWARD') {
      if (!(mode === 'Road' || mode === 'Both') || !(op === 'Inward' || op === 'Both')) return false;
    } else if (routeTab === 'ROAD_OUTWARD') {
      if (!(mode === 'Road' || mode === 'Both') || !(op === 'Outward' || op === 'Both')) return false;
    } else if (routeTab === 'RAIL_INWARD') {
      if (!(mode === 'Rail' || mode === 'Both') || !(op === 'Inward' || op === 'Both')) return false;
    } else if (routeTab === 'RAIL_OUTWARD') {
      if (!(mode === 'Rail' || mode === 'Both') || !(op === 'Outward' || op === 'Both')) return false;
    } else if (routeTab === 'COMMON') {
      if (mode !== 'Both') return false;
    }

    const matchScope = scopeFilter === 'ALL' || f.scope === scopeFilter;
    const matchSec = sectionFilter === 'ALL' || f.section_key === sectionFilter;
    const q = searchQuery.toLowerCase();
    const matchQuery =
      !q ||
      f.field_label.toLowerCase().includes(q) ||
      (f.company_name || '').toLowerCase().includes(q) ||
      (f.placeholder || '').toLowerCase().includes(q) ||
      f.section_key.toLowerCase().includes(q);
    return matchScope && matchSec && matchQuery;
  });

  const globalCount = fields.filter(f => f.scope === 'GLOBAL').length;
  const tenantCount = fields.filter(f => f.scope === 'TENANT').length;

  return (
    <div className="w-full space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#0F172A] p-5 text-white shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 mb-1">
            SaaS Platform Governance
          </div>
          <h1 className="text-xl font-black tracking-tight text-white">
            Global Capture Fields &amp; Accordions
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Publish Global Default fields &amp; accordions for all tenant companies, configure Road/Rail &amp; Inward/Outward rules, and manage or delete any tenant field.
          </p>
        </div>
      </div>

      {/* Feedback */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <Check size={15} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TOP: Add Global Capture Field + New Accordion */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-black text-slate-900">
              {editingId ? 'Edit Field' : 'Add Global Capture Field (All Companies)'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Fields published here become available across all tenant companies
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewAccordion(prev => !prev)}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#00705a] border border-emerald-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus size={13} />
              <span>{showNewAccordion ? 'Close New Accordion' : 'New Accordion'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 cursor-pointer inline-flex items-center gap-1"
              >
                <X size={13} />
                <span>Cancel Edit</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Create Global Accordion Box */}
        {showNewAccordion && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-emerald-200 space-y-3">
            <div className="text-xs font-black text-slate-900">
              Create New Global Accordion Section
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="md:col-span-2">
                <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                  Accordion Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Safety & PPE Check, Fuel & Toll, Lab Quality"
                  value={newAccordionName}
                  onChange={e => setNewAccordionName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 font-medium focus:outline-none focus:border-[#00705a]"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                  Transport Mode
                </label>
                <select
                  value={newAccordionMode}
                  onChange={e => setNewAccordionMode(e.target.value as any)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-[#00705a]"
                >
                  <option value="Both">Both (Road &amp; Rail)</option>
                  <option value="Road">Road Only</option>
                  <option value="Rail">Rail Only</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                  Operation
                </label>
                <div className="flex gap-2">
                  <select
                    value={newAccordionOp}
                    onChange={e => setNewAccordionOp(e.target.value as any)}
                    className="flex-1 px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-[#00705a]"
                  >
                    <option value="Both">Inward &amp; Outward</option>
                    <option value="Inward">Inward (Unload)</option>
                    <option value="Outward">Outward (Load)</option>
                  </select>
                  <button
                    type="button"
                    disabled={creatingAccordion || !newAccordionName.trim()}
                    onClick={handleCreateAccordion}
                    className="px-3.5 py-2 bg-[#00705a] hover:bg-[#005a48] disabled:opacity-50 text-white rounded-xl font-bold text-xs cursor-pointer shrink-0"
                  >
                    {creatingAccordion ? 'Creating...' : 'Create'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="font-bold text-slate-700 block mb-1.5 text-[11px]">
                Accordion Section <span className="text-emerald-600">*</span>
              </label>
              <select
                required
                value={sectionKey}
                onChange={e => handleSectionChange(e.target.value)}
                className={`w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00705a]/20 focus:border-[#00705a] ${
                  !sectionKey ? 'text-slate-400' : 'text-slate-900'
                }`}
              >
                <option value="">-- Select Accordion Section --</option>
                {allSections.map(sec => (
                  <option key={sec.key} value={sec.key} className="text-slate-900">
                    {sec.label} ({sec.mode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5 text-[11px]">
                Field Name <span className="text-emerald-600">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Vehicle Fitness Cert No"
                value={fieldLabel}
                onChange={e => setFieldLabel(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00705a]/20 focus:border-[#00705a]"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5 text-[11px]">
                Placeholder <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Enter certificate number..."
                value={placeholder}
                onChange={e => setPlaceholder(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00705a]/20 focus:border-[#00705a]"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5 text-[11px]">
                Input Type
              </label>
              <div className="grid grid-cols-4 gap-1">
                {CAPTURE_TYPE_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCaptureType(opt.value as any)}
                    className={`py-2 px-1.5 rounded-xl font-bold text-[10.5px] border text-center transition-all cursor-pointer ${
                      captureType === opt.value
                        ? 'bg-emerald-50 text-[#00705a] border-[#00705a]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600">Mode:</span>
                <div className="flex gap-1">
                  {(['Road', 'Rail', 'Both'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTransportMode(m)}
                      className={`py-1 px-2.5 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                        transportMode === m
                          ? 'bg-[#00705a] text-white border-[#00705a]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600">Operation:</span>
                <div className="flex gap-1">
                  {([
                    { val: 'Inward', label: 'Inward (Unload)' },
                    { val: 'Outward', label: 'Outward (Load)' },
                    { val: 'Both', label: 'Both' }
                  ] as const).map(op => (
                    <button
                      key={op.val}
                      type="button"
                      onClick={() => setOperationType(op.val)}
                      className={`py-1 px-2.5 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                        operationType === op.val
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={isDefaultChecked}
                  onChange={e => setIsDefaultChecked(e.target.checked)}
                  className="rounded text-[#00705a] focus:ring-[#00705a]"
                />
                <span className="font-semibold text-[11px]">Set as Default for all tenants</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || !sectionKey || !fieldLabel.trim()}
              className="px-5 py-2 bg-[#00705a] hover:bg-[#005a48] disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer transition-colors shrink-0"
            >
              {submitting ? 'Saving...' : editingId ? 'Update Field' : 'Publish for All Companies'}
            </button>
          </div>
        </form>
      </div>

      {/* BOTTOM: Configured Capture Fields Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                All Platform &amp; Company Fields
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {globalCount} Global Defaults &middot; {tenantCount} Company Fields &middot; {customSections.length} Custom Accordions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search fields or company..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#00705a]"
                />
              </div>
              <select
                value={scopeFilter}
                onChange={e => setScopeFilter(e.target.value as any)}
                className="py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#00705a]"
              >
                <option value="ALL">All Scopes</option>
                <option value="GLOBAL">Global Only</option>
                <option value="TENANT">Company Only</option>
              </select>
              <select
                value={sectionFilter}
                onChange={e => setSectionFilter(e.target.value)}
                className="py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#00705a]"
              >
                <option value="ALL">All Accordions</option>
                {allSections.map(sec => (
                  <option key={sec.key} value={sec.key}>{sec.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Road / Rail & Inward / Outward Separation Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {([
              { id: 'ALL', label: 'All Fields' },
              { id: 'ROAD_INWARD', label: 'Road · Inward (Unload)' },
              { id: 'ROAD_OUTWARD', label: 'Road · Outward (Load)' },
              { id: 'RAIL_INWARD', label: 'Rail · Inward (Unload)' },
              { id: 'RAIL_OUTWARD', label: 'Rail · Outward (Load)' },
              { id: 'COMMON', label: 'Common (Road & Rail)' }
            ] as const).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRouteTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  routeTab === tab.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading capture fields...</div>
        ) : filteredFields.length === 0 ? (
          <div className="py-12 text-center space-y-1">
            <p className="text-xs font-bold text-slate-600">No capture fields match this filter</p>
            <p className="text-[11px] text-slate-400">Add a global field above or switch tabs to view all fields.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Field Name</th>
                  <th className="py-2.5 px-3">Accordion</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Inward / Outward</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Scope</th>
                  <th className="py-2.5 px-3">Default</th>
                  <th className="py-2.5 px-3">Visibility</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredFields.map(f => {
                  const sec = allSections.find(s => s.key === f.section_key);
                  const typeObj = CAPTURE_TYPE_OPTIONS.find(t => t.value === f.capture_type);
                  const isHidden = Boolean(f.is_hidden);
                  const isDefault = Boolean(f.is_default_checked);
                  const opLabel = f.operation_type || 'Both';
                  return (
                    <tr key={f.id} className={`hover:bg-slate-50/70 transition-colors ${isHidden ? 'opacity-60 bg-slate-50/40' : ''}`}>
                      <td className="py-3 px-4">
                        <div className={`font-bold ${isHidden ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {f.field_label}
                        </div>
                        {f.placeholder && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Placeholder: {f.placeholder}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        {sec?.label || f.section_key}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          f.transport_mode === 'Road'
                            ? 'bg-emerald-50 text-[#00705a]'
                            : f.transport_mode === 'Rail'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}>
                          {f.transport_mode}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          opLabel === 'Inward'
                            ? 'bg-blue-50 text-blue-700'
                            : opLabel === 'Outward'
                              ? 'bg-purple-50 text-purple-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}>
                          {opLabel === 'Inward' ? 'Inward (Unload)' : opLabel === 'Outward' ? 'Outward (Load)' : 'Both'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {typeObj?.short || f.capture_type}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {f.scope === 'GLOBAL' ? (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200/70 text-[10px] font-bold">
                            Global
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#00705a] border border-emerald-200/70 text-[10px] font-bold">
                            {f.company_name || `Tenant #${f.tenant_id}`}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => handleToggleDefault(f)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                            isDefault
                              ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                              : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                          }`}
                          title={isDefault ? 'Default globally. Click to make Optional.' : 'Optional. Click to Set as Default.'}
                        >
                          {isDefault ? 'Default' : 'Optional'}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => handleToggleVisibility(f)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                            isHidden
                              ? 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                              : 'bg-emerald-50 text-[#00705a] border-emerald-200 hover:bg-emerald-100'
                          }`}
                          title={isHidden ? 'Show globally' : 'Hide globally'}
                        >
                          {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                          <span>{isHidden ? 'Hidden' : 'Shown'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(f)}
                            className="p-1.5 text-slate-400 hover:text-[#00705a] hover:bg-emerald-50 rounded-lg cursor-pointer transition-colors"
                            title="Edit"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(f)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
