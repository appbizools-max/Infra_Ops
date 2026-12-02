import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Calendar, MapPin, Users, Layers, Briefcase,
  FileText, CheckCircle2, AlertCircle,
  TrendingUp, TrendingDown, Wallet, ShieldCheck,
  Building2, Search, ArrowUpRight, ArrowDownLeft,
  Copy, Check, HardHat, RefreshCw, User, Route,
  Truck, Train, Ship, Plane, ArrowRight, Scale,
  Clock, Wrench, Filter, Activity, Warehouse, Package, UserCheck
} from 'lucide-react';
interface WorkOrderDossier {
  id: number;
  orderNumber: string;
  title: string;
  description: string;
  notes: string;
  projectId: string;
  worksiteName: string;
  assignedStaffName: string;
  divisionName: string;
  priority: string;
  status: string;
  startDate: string;
  dueDate: string;
  endDate: string;
  estimatedCost: string | number;
  actualCost: string | number;
  clientName: string;
  clientCode: string;
  projectLocationAddress: string;
  loadingLocation?: string;
  unloadingLocation?: string;
  transportModes?: string;
  isLossApplicable?: boolean;
  allowedLossPercent?: number;
  rateType?: string;
  ratePerUnit?: number;
  paymentTerms?: string;
  commodity: string;
  contractQuantity: string;
  contractQuantityUnit: string;
  createdAt: string;
}

interface FinancialSummary {
  estimatedBudget: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfitLoss: number;
  isNetProfit: boolean;
  profitMargin: number;
  budgetUtilization: number;
  expenseBreakdown: Array<{
    category: string;
    amount: number;
    percentage: number;
  }>;
}

interface ProjectTransaction {
  id: string;
  date: string;
  type: string;
  category: string;
  amount: number | string;
  partyName: string;
  entryFlow: 'debit' | 'credit';
  voucherNo: string;
  note: string;
  status: string;
  source: string;
  createdAt?: string;
}

interface AssignedHead {
  name: string;
  role: string;
  division: string;
}

interface ProjectTeamMember {
  id: string;
  name: string;
  role: string;
  email?: string;
  mobile?: string;
  assignedAt?: string;
}
interface Project {
  id: string;
  projectId: string;
  name: string;
  location: string;
  locationBlock: string;
  customer: string;
  commodity: string;
  contractQuantity: string;
  contractQuantityUnit: string;
  contractStartDate: string;
  contractEndDate: string;
  otherData?: string;
  status: 'Active' | 'Completed' | 'Planning' | 'On Hold';
  is_pinned?: boolean;
  customFields?: Record<string, any>;
  createdAt?: string;
  workOrder?: WorkOrderDossier | null;
  financialSummary?: FinancialSummary;
  transactions?: ProjectTransaction[];
  assignedHead?: AssignedHead;
  teamMembers?: ProjectTeamMember[];
  corridors?: any[];
  assignedVehicles?: any[];
  assignedEquipment?: any[];
  fuelLogs?: any[];
  fuelSummary?: { totalLiters: number; totalFuelCost: number; totalKm: number; totalTrips: number };
  dispatchPassports?: any[];
  crewRoster?: any[];
  equipmentUtilization?: ProjectEquipmentUtilization[];
  equipmentUtilizationSummary?: {
    totalHours: number;
    totalOperations: number;
    totalQuantity: number;
    distinctEquipmentCount: number;
  };
}

export interface ProjectEquipmentUtilization {
  id: number;
  stockyardId: number;
  stockyardName: string;
  projectId: string;
  projectName: string;
  transactionId?: number;
  shiftId?: string;
  equipmentId: string;
  equipmentNumber: string;
  equipmentName?: string;
  equipmentType: string;
  operationType: 'UNLOADING' | 'LOADING' | 'INTERNAL_SHIFT' | 'OTHER';
  materialName?: string;
  quantity?: number;
  unit?: string;
  sourceRackName?: string;
  destinationRackName?: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  operatorName?: string;
  operatorPhone?: string;
  status: string;
  remarks?: string;
  recordedBy?: string;
  createdAt?: string;
}

export default function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'overview';
  // 360 Operations Tabs: overview, corridor, fleet, crew, fuel, waybills, transactions, equipment
  const [viewMode, setViewMode] = useState<'overview' | 'corridor' | 'fleet' | 'crew' | 'fuel' | 'waybills' | 'transactions' | 'equipment'>(initialTab);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Transaction filters
  const [txFilter, setTxFilter] = useState<'all' | 'credit' | 'debit' | 'vendor' | 'petty'>('all');
  const [txSearch, setTxSearch] = useState('');

  // Equipment Utilization filters
  const [eqOpFilter, setEqOpFilter] = useState<'ALL' | 'UNLOADING' | 'LOADING' | 'INTERNAL_SHIFT' | 'OTHER'>('ALL');
  const [eqYardFilter, setEqYardFilter] = useState<string>('ALL');

  // Associated Stockyards
  const [projectStockyards, setProjectStockyards] = useState<any[]>([]);
  const [eqTypeFilter, setEqTypeFilter] = useState<string>('ALL');
  const [eqMachineFilter, setEqMachineFilter] = useState<string>('ALL');
  const [eqSearch, setEqSearch] = useState<string>('');
  const [eqStartDate, setEqStartDate] = useState<string>('');
  const [eqEndDate, setEqEndDate] = useState<string>('');

  const host = (() => {
    const b = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    return b.startsWith('http://localhost:3001') ? 'http://localhost:5000' : b;
  })();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const formatINR = (val: number | string | undefined | null) => {
    const num = typeof val === 'number' ? val : parseFloat(String(val || '0')) || 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  };

  const fetchProjectData = async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      let currentProject: Project | null = null;
      const res = await fetch(`${host}/api/tenant/project/${id}`);
      if (res.ok) {
        const data: Project = await res.json();
        currentProject = data;
        setProject(data);
      } else {
        console.error('Failed to fetch project details');
      }

      // Also fetch corridors directly from operations-corridors to ensure real-time corridor sync
      try {
        const corrRes = await fetch(`${host}/api/tenant/operations-corridors`);
        if (corrRes.ok) {
          const allCorrs = await corrRes.json();
          if (Array.isArray(allCorrs)) {
            const matchedCorrs = allCorrs.filter((c: any) =>
              String(c.projectId) === String(id) ||
              (currentProject && String(c.projectId) === String(currentProject.id)) ||
              (currentProject && String(c.projectId) === String(currentProject.projectId)) ||
              (currentProject?.name && (c.projectName || '').toLowerCase() === currentProject.name.toLowerCase()) ||
              (currentProject?.name && (c.name || '').toLowerCase().includes(currentProject.name.toLowerCase()))
            );
            if (matchedCorrs.length > 0) {
              setProject(prev => prev ? {
                ...prev,
                corridors: matchedCorrs
              } : prev);
            }
          }
        }
      } catch (cErr) {
        console.warn('Could not sync operations corridors:', cErr);
      }

      // Also fetch associated stockyards
      try {
        const syRes = await fetch(`${host}/api/tenant/projects/${id}/stockyards`);
        if (syRes.ok) {
          const syData = await syRes.json();
          setProjectStockyards(Array.isArray(syData) ? syData : []);
        }
      } catch (syErr) {
        console.warn('Could not load associated project stockyards:', syErr);
      }
    } catch (err) {
      console.error('Error fetching project:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (id) fetchProjectData();
  }, [id]);

  const handleCopyProjectId = () => {
    if (!project) return;
    navigator.clipboard.writeText(project.projectId || project.id);
    setCopiedId(true);
    showToast('Project ID copied');
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    if (!project?.transactions) return [];
    return project.transactions.filter(t => {
      if (txFilter === 'credit' && t.entryFlow !== 'credit') return false;
      if (txFilter === 'debit' && t.entryFlow !== 'debit') return false;
      if (txFilter === 'vendor' && !t.source.toLowerCase().includes('vendor') && !t.type.toLowerCase().includes('vendor')) return false;
      if (txFilter === 'petty' && !t.source.toLowerCase().includes('petty') && !t.category.toLowerCase().includes('petty')) return false;

      if (txSearch.trim()) {
        const q = txSearch.toLowerCase();
        const vch = (t.voucherNo || '').toLowerCase();
        const party = (t.partyName || '').toLowerCase();
        const note = (t.note || '').toLowerCase();
        const cat = (t.category || '').toLowerCase();
        const typ = (t.type || '').toLowerCase();
        return vch.includes(q) || party.includes(q) || note.includes(q) || cat.includes(q) || typ.includes(q);
      }
      return true;
    });
  }, [project?.transactions, txFilter, txSearch]);

  // Distinct filter options from equipment records
  const availableStockyards = useMemo(() => {
    if (!project?.equipmentUtilization) return [];
    const map = new Map<number, string>();
    project.equipmentUtilization.forEach(u => {
      if (u.stockyardId && u.stockyardName) map.set(u.stockyardId, u.stockyardName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [project?.equipmentUtilization]);

  const availableEquipmentTypes = useMemo(() => {
    if (!project?.equipmentUtilization) return [];
    const types = new Set<string>();
    project.equipmentUtilization.forEach(u => {
      if (u.equipmentType) types.add(u.equipmentType);
    });
    return Array.from(types).sort();
  }, [project?.equipmentUtilization]);

  const availableMachines = useMemo(() => {
    if (!project?.equipmentUtilization) return [];
    const map = new Map<string, { id: string; number: string; name?: string; type: string }>();
    project.equipmentUtilization.forEach(u => {
      const key = u.equipmentNumber || u.equipmentId;
      if (key && !map.has(key)) {
        map.set(key, {
          id: u.equipmentId,
          number: u.equipmentNumber,
          name: u.equipmentName,
          type: u.equipmentType
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.number.localeCompare(b.number));
  }, [project?.equipmentUtilization]);

  // Filtered Equipment Utilization
  const filteredEquipmentUtilization = useMemo(() => {
    if (!project?.equipmentUtilization) return [];
    return project.equipmentUtilization.filter(u => {
      if (eqOpFilter !== 'ALL' && u.operationType !== eqOpFilter) return false;
      if (eqYardFilter !== 'ALL' && String(u.stockyardId) !== eqYardFilter) return false;
      if (eqTypeFilter !== 'ALL' && u.equipmentType !== eqTypeFilter) return false;
      if (eqMachineFilter !== 'ALL' && u.equipmentNumber !== eqMachineFilter && u.equipmentId !== eqMachineFilter) return false;

      if (eqStartDate) {
        const itemDate = new Date(u.startTime).getTime();
        const filterDate = new Date(eqStartDate).getTime();
        if (itemDate < filterDate) return false;
      }
      if (eqEndDate) {
        const itemDate = new Date(u.endTime || u.startTime).getTime();
        const filterDate = new Date(eqEndDate).getTime() + 86400000;
        if (itemDate > filterDate) return false;
      }

      if (eqSearch.trim()) {
        const q = eqSearch.toLowerCase();
        const num = (u.equipmentNumber || '').toLowerCase();
        const name = (u.equipmentName || '').toLowerCase();
        const typ = (u.equipmentType || '').toLowerCase();
        const op = (u.operatorName || '').toLowerCase();
        const rack = (u.sourceRackName || '').toLowerCase() + ' ' + (u.destinationRackName || '').toLowerCase();
        const mat = (u.materialName || '').toLowerCase();
        const rem = (u.remarks || '').toLowerCase();
        const shift = (u.shiftId || '').toLowerCase();
        return num.includes(q) || name.includes(q) || typ.includes(q) || op.includes(q) || rack.includes(q) || mat.includes(q) || rem.includes(q) || shift.includes(q);
      }
      return true;
    });
  }, [project?.equipmentUtilization, eqOpFilter, eqYardFilter, eqTypeFilter, eqMachineFilter, eqStartDate, eqEndDate, eqSearch]);

  const eqActiveSummary = useMemo(() => {
    let totalHours = 0;
    let totalQty = 0;
    const machines = new Set<string>();
    filteredEquipmentUtilization.forEach(u => {
      totalHours += Number(u.durationHours) || 0;
      totalQty += Number(u.quantity) || 0;
      machines.add(u.equipmentNumber || u.equipmentId);
    });
    return {
      totalHours: parseFloat(totalHours.toFixed(2)),
      totalOperations: filteredEquipmentUtilization.length,
      totalQuantity: parseFloat(totalQty.toFixed(2)),
      distinctEquipmentCount: machines.size
    };
  }, [filteredEquipmentUtilization]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="w-9 h-9 border-4 border-[#1E3A8A] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider animate-pulse">Loading Project Details...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-md mx-auto py-16 text-center bg-white border border-slate-200 rounded-3xl shadow-sm p-8">
        <AlertCircle size={36} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-black text-slate-900">Project Not Found</h2>
        <p className="text-xs text-slate-500 mt-1">This project does not exist or has been removed.</p>
        <button
          onClick={() => navigate('/tenant/project-management')}
          className="mt-5 px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-wider"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const fin = project.financialSummary || {
    estimatedBudget: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    netProfitLoss: 0,
    isNetProfit: true,
    profitMargin: 0,
    budgetUtilization: 0,
    expenseBreakdown: []
  };

  const wo = project.workOrder;
  const head = project.assignedHead || {
    name: wo?.assignedStaffName || 'Unassigned',
    role: 'Project Head',
    division: wo?.divisionName || project.locationBlock || 'Operations'
  };

  const durationDays = project.contractStartDate && project.contractEndDate
    ? Math.max(0, Math.ceil((new Date(project.contractEndDate).getTime() - new Date(project.contractStartDate).getTime()) / 86400000))
    : 0;

  return (
    <div className="animate-in fade-in duration-200 pb-16 space-y-6">

      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-xl border border-slate-700 animate-in slide-in-from-top-2">
          <CheckCircle2 size={15} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        {/* Navigation & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigate('/tenant/project-management')}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Projects</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchProjectData(true)}
              title="Refresh project data"
              className="p-1.5 text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Project Title & Status */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-t border-slate-100 pt-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {project.name}
              </h1>

              {/* Status Badge */}
              <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${project.status === 'Completed'
                  ? 'bg-blue-50 text-blue-700 border-blue-200/80'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                }`}>
                {project.status === 'Completed' ? 'Completed' : 'Active'}
              </span>

              {wo && (
                <span className="px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200/80">
                  WO #{wo.orderNumber}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 font-medium mt-1.5">
              <button
                onClick={handleCopyProjectId}
                className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded font-mono text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                title="Click to copy Project ID"
              >
                <span>ID: {project.projectId}</span>
                {copiedId ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} className="text-slate-400" />}
              </button>

              <div className="flex items-center gap-1.5 text-slate-600">
                <Building2 size={13} className="text-[#00705a]" />
                <span>Client: <strong className="text-slate-800">{project.customer || 'Direct Client'}</strong></span>
              </div>

              <div className="flex items-center gap-1.5 text-slate-600">
                <MapPin size={13} className="text-slate-400" />
                <span>{project.location} {project.locationBlock ? `(${project.locationBlock})` : ''}</span>
              </div>
            </div>
          </div>

          {/* Operations Command Tabs Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70 text-xs font-semibold self-start md:self-auto">
            <button
              onClick={() => setViewMode('overview')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'overview' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Overview & Work Order
            </button>
            <button
              onClick={() => setViewMode('corridor')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'corridor' ? 'bg-white text-[#00705a] shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Corridor ({project.corridors?.length || 0})
            </button>
            <button
              onClick={() => setViewMode('transactions')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'transactions' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Financials & Ledger ({project.transactions?.length || 0})
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1: OVERVIEW & DETAILS (Work Order Notes, Scope, People Assigned) */}
      {viewMode === 'overview' && (
        <div className="space-y-6">

          {/* 1. Origin Work Order Master Contract Dossier */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold shadow-2xs">
                  <FileText size={17} className="text-[#46B351]" />
                </div>
                <div>
                  <h3 className="text-[14px] font-bold text-slate-900 tracking-tight">Work Order & Contract Specifications</h3>
                  <p className="text-[11px] text-slate-400 font-medium">Core operational scope, corridor transit, and approved commercial terms</p>
                </div>
              </div>

              {wo && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Work Order:</span>
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-800 font-mono text-xs font-bold rounded-lg border border-slate-200/80">
                    {wo.orderNumber}
                  </span>
                </div>
              )}
            </div>

            <div className="p-6 space-y-6">
              {/* Corridor & Route Visual Timeline Banner */}
              {(wo?.loadingLocation || wo?.unloadingLocation || wo?.transportModes) && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Route size={13} className="text-[#00705a]" />
                      Transit Corridor & Mode
                    </span>
                    {wo.transportModes && (
                      <div className="flex items-center gap-1.5">
                        {wo.transportModes.split(',').map(m => m.trim()).filter(Boolean).map(mode => (
                          <span key={mode} className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white text-slate-700 px-2.5 py-0.5 rounded-md border border-slate-200/80 shadow-2xs">
                            {mode.toLowerCase().includes('rail') ? <Train size={12} className="text-amber-600" /> : <Truck size={12} className="text-emerald-600" />}
                            {mode}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 bg-white p-3 rounded-lg border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Origin (Loading Site)</span>
                      <span className="font-bold text-slate-900 text-xs mt-0.5 block">{wo.loadingLocation || 'Designated Loading Depot'}</span>
                    </div>

                    <div className="hidden sm:flex items-center justify-center px-1 text-slate-400">
                      <ArrowRight size={16} />
                    </div>

                    <div className="flex-1 bg-white p-3 rounded-lg border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Destination (Unloading Site)</span>
                      <span className="font-bold text-slate-900 text-xs mt-0.5 block">{wo.unloadingLocation || project.location || 'Project Delivery Site'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* 4 Clean Key Data Sections in 2x2 Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Client & Division */}
                <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-3">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                    Client & Organizational Alignment
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Client Name</span>
                      <span className="font-bold text-slate-900 text-[13px] block mt-0.5">
                        {wo?.clientName || project.customer || 'Direct Client'}
                      </span>
                      {wo?.clientCode && (
                        <span className="inline-block mt-1 text-[10px] font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200/60">
                          {wo.clientCode}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Division</span>
                      <span className="font-bold text-slate-900 text-[13px] block mt-0.5">
                        {wo?.divisionName || project.locationBlock || 'General Division'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Commodity & Volume */}
                <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-3">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                    Commodity & Contract Volume
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Material / Cargo</span>
                      <div className="font-bold text-slate-900 text-[13px] flex items-center gap-1.5 mt-0.5">
                        <Package size={14} className="text-amber-500 shrink-0" />
                        <span>{project.commodity || 'Aggregates'}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Total Contract Quantity</span>
                      <span className="font-bold text-slate-900 text-[13px] block mt-0.5 tabular-nums">
                        {project.contractQuantity ? `${Number(project.contractQuantity).toLocaleString('en-IN')} ${project.contractQuantityUnit || 'MT'}` : 'Open Volume'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Commercial Rate & Terms */}
                <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-3">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                    Financial Rates & Settlement Terms
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Agreed Rate</span>
                      <span className="font-extrabold text-slate-900 text-[13.5px] block mt-0.5 tabular-nums">
                        {wo && Number(wo.ratePerUnit) > 0 ? `₹${Number(wo.ratePerUnit).toLocaleString('en-IN')}` : 'Fixed Lumsum'}
                        {wo && Number(wo.ratePerUnit) > 0 && <span className="text-[11px] text-slate-400 font-medium"> / {wo.rateType || 'MT'}</span>}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Payment Terms</span>
                      <span className="font-bold text-slate-800 text-xs block mt-0.5">
                        {wo?.paymentTerms || 'Net 30 Days'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Schedule & Loss Tolerance */}
                <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-3">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                    Timeline & Quality Tolerance
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Contract Duration</span>
                      <span className="font-bold text-slate-900 text-xs block mt-0.5">
                        {project.contractStartDate ? new Date(project.contractStartDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'Start'}
                        {' → '}
                        {project.contractEndDate ? new Date(project.contractEndDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'End'}
                      </span>
                      <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">({durationDays} Days Total)</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Permitted Loss Clause</span>
                      <span className={`font-bold text-xs block mt-0.5 ${wo?.isLossApplicable ? 'text-amber-700' : 'text-slate-800'}`}>
                        {wo?.isLossApplicable ? `${wo.allowedLossPercent || 0}% Allowed Shrinkage` : 'Zero Loss Allowed'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scope of Work */}
              <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Scope of Work & Operational Objective</span>
                <p className="text-xs text-slate-700 font-normal leading-relaxed">
                  {wo?.description || project.otherData || 'Operational scope includes site mobilization, transport logistics, material inspections, and milestone delivery.'}
                </p>
              </div>

              {/* Special Directives */}
              <div className="p-4 rounded-xl border border-emerald-200/70 bg-emerald-50/30 space-y-1.5">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-[#00705a]" />
                  Directives & Safety Instructions
                </span>
                <p className="text-xs text-slate-700 font-normal leading-relaxed">
                  {wo?.notes && wo.notes.trim()
                    ? wo.notes
                    : 'Mandatory PPE (helmets, safety shoes, reflective vests) must be worn at worksite. All cargo receipts and delivery waybills must be verified by the assigned Project Head.'}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Operations Lead & Team Staff */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-xs font-bold text-slate-900">Project Operations Personnel</h3>
                <p className="text-[11px] text-slate-400 font-medium">Assigned leadership & on-site operational workforce</p>
              </div>
              <HardHat size={16} className="text-[#00705a]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/70 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {head.name ? head.name.charAt(0).toUpperCase() : 'P'}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{head.name || 'Assigned Lead'}</h4>
                  <p className="text-[11px] text-[#00705a] font-semibold">{head.role || 'Project Head'}</p>
                  <p className="text-[10px] text-slate-400">Division: {head.division}</p>
                </div>
              </div>

              <div className="md:col-span-2">
                {project.teamMembers && project.teamMembers.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {project.teamMembers.map(member => (
                      <div key={member.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/60 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{member.name}</span>
                        <span className="text-[10px] text-slate-500">{member.role}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center p-3 text-center text-slate-400 text-xs font-medium bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    Lead is directly managing this project. No additional sub-crew assigned.
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* VIEW: OPERATIONS CORRIDOR SKETCH */}
      {viewMode === 'corridor' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-6">
              <div>
                <h3 className="text-base font-black text-slate-900">Multi-Modal Operations Corridor Blueprint</h3>
                <p className="text-xs text-slate-500 font-medium">Route topology, loading worksites, intermediate stockyards & destination delivery</p>
              </div>
              <button
                onClick={() => navigate('/tenant/operations-corridors')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00705a] hover:bg-[#005a48] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <Route size={14} />
                <span>Open Operations Sketch Studio</span>
              </button>
            </div>

            {(!project.corridors || project.corridors.length === 0) ? (
              <div className="py-12 text-center">
                <Route size={32} className="text-slate-300 mx-auto mb-2" />
                <h4 className="text-xs font-bold text-slate-700">No Operations Corridor Linked Yet</h4>
                <p className="text-[11px] text-slate-400 mt-1">Design an operations sketch linking worksites, road/rail legs, and stockyards for this project.</p>
                <button
                  onClick={() => navigate('/tenant/operations-corridors')}
                  className="mt-4 px-4 py-2 bg-[#00705a] hover:bg-[#005a48] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  Create Operations Sketch
                </button>
              </div>
            ) : (
              project.corridors.map((c: any) => {
                // Ensure stops array exists (from stops, stopsData, or reconstructed from legs)
                let cStops = Array.isArray(c.stops) && c.stops.length > 0 ? c.stops : [];
                if (cStops.length === 0 && c.stopsData) {
                  try {
                    cStops = typeof c.stopsData === 'string' ? JSON.parse(c.stopsData) : c.stopsData;
                  } catch (e) { }
                }
                if ((!cStops || cStops.length === 0) && Array.isArray(c.legs) && c.legs.length > 0) {
                  const l0 = c.legs[0];
                  cStops = [{
                    id: 'stop-start',
                    sequenceLetter: 'A',
                    name: l0.originName,
                    locationType: l0.originType || 'PROJECT_SITE',
                    activity: 'LOADING',
                    transportModeToNext: l0.transportMode || 'Road',
                    supervisor: c.originSupervisor,
                    supervisorPhone: c.originSupervisorPhone
                  }];
                  c.legs.forEach((leg: any, idx: number) => {
                    const letter = String.fromCharCode(66 + idx);
                    const isLast = idx === c.legs.length - 1;
                    cStops.push({
                      id: `stop-${idx + 1}`,
                      sequenceLetter: letter,
                      name: leg.destinationName,
                      locationType: isLast ? 'PROJECT_SITE' : (leg.isStockyard ? 'STOCKYARD' : 'PROJECT_SITE'),
                      activity: 'UNLOADING',
                      stockyardId: leg.stockyardId,
                      stockyardCode: leg.stockyardCode,
                      transportModeToNext: isLast ? undefined : (c.legs[idx + 1]?.transportMode || 'Road'),
                      supervisor: isLast ? c.destinationSupervisor : '',
                      supervisorPhone: isLast ? c.destinationSupervisorPhone : ''
                    });
                  });
                }

                const legsCount = Math.max(0, cStops.length - 1);

                return (
                  <div key={c.id} className="space-y-4 mb-8 last:mb-0">
                    {/* Corridor Identity Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {c.corridorCode}
                          </span>
                          <h4 className="text-sm font-black text-slate-900">{c.name}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#00705a] border border-emerald-200">
                            Active Corridor
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {c.description || (cStops.length > 0 ? `${cStops[0]?.name} ➔ ${cStops[cStops.length - 1]?.name}` : 'Multi-Modal Logistics Corridor')}
                        </p>
                      </div>

                      <button
                        onClick={() => navigate('/tenant/operations-corridors')}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                      >
                        <Wrench size={13} className="text-[#00705a]" />
                        <span>Edit in Sketch Studio</span>
                      </button>
                    </div>

                    {/* Step 2: Build Your Route (Sequential Flowchart Diagram) */}
                    <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                          <Activity size={14} className="text-[#00705a]" />
                          <span>Sequential Route Flowchart ({cStops.length} Locations · {legsCount} Travel Legs)</span>
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Multi-Modal Logistics Flow
                        </span>
                      </div>

                      {/* Single-Line Sequential Flowchart Layout */}
                      <div className="w-full overflow-x-auto pb-2">
                        <div className="flex items-center gap-1.5 w-full justify-between min-w-max py-1">
                          {cStops.map((stop: any, sIdx: number) => {
                            const isFirst = sIdx === 0;
                            const isLast = sIdx === cStops.length - 1;

                            return (
                              <React.Fragment key={stop.id || sIdx}>
                                {/* Location Node Chip */}
                                <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs min-w-[150px] max-w-[210px] space-y-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="w-5 h-5 rounded-full text-white font-black text-[10px] flex items-center justify-center font-mono bg-slate-900">
                                      {stop.sequenceLetter || String.fromCharCode(65 + sIdx)}
                                    </span>
                                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                      {isFirst ? 'Origin' : isLast ? 'Destination' : 'Stockyard'}
                                    </span>
                                  </div>

                                  <div className="font-bold text-xs text-slate-900 truncate" title={stop.name}>
                                    {stop.name}
                                  </div>

                                  <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100">
                                    <span>{isFirst ? 'Origin Worksite' : isLast ? 'Destination Worksite' : (stop.locationType === 'STOCKYARD' || stop.stockyardId ? 'Stockyard Hub' : 'Intermediate Stop')}</span>
                                    {stop.supervisor && (
                                      <span className="text-[#00705a] font-semibold truncate ml-1 flex items-center gap-0.5" title={stop.supervisor}>
                                        <UserCheck size={10} />
                                        <span>{stop.supervisor}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Connecting Transit Mode Badge & Arrow Line */}
                                {!isLast && (
                                  <div className="flex flex-col items-center justify-center shrink-0 px-1">
                                    <span className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold border shadow-2xs ${
                                      (stop.transportModeToNext || 'Road') === 'Rail'
                                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                                        : 'bg-emerald-50 text-[#00705a] border-emerald-300'
                                    }`}>
                                      {(stop.transportModeToNext || 'Road') === 'Rail' ? <Train size={11} /> : <Truck size={11} />}
                                      <span>{(stop.transportModeToNext || 'Road')}</span>
                                    </span>

                                    <div className="flex items-center my-1">
                                      <div className={`h-0.5 w-6 ${
                                        (stop.transportModeToNext || 'Road') === 'Rail'
                                          ? 'border-t-2 border-dashed border-blue-400'
                                          : 'bg-emerald-500'
                                      }`} />
                                      <ArrowRight size={13} className={
                                        (stop.transportModeToNext || 'Road') === 'Rail' ? 'text-blue-600' : 'text-emerald-600'
                                      } />
                                    </div>

                                    <span className="text-[8px] font-bold text-slate-400">
                                      Leg {sIdx + 1}
                                    </span>
                                  </div>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Detailed Stop-by-Stop Configuration Roster */}
                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-800">
                        Stop-by-Stop Logistics Breakdown
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {cStops.map((stop: any, sIdx: number) => {
                          const isFirst = sIdx === 0;
                          const isLast = sIdx === cStops.length - 1;
                          const nextStop = cStops[sIdx + 1];

                          return (
                            <div key={stop.id || sIdx} className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
                              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full text-white font-black text-[10px] flex items-center justify-center font-mono bg-slate-900">
                                    {stop.sequenceLetter || String.fromCharCode(65 + sIdx)}
                                  </span>
                                  <span className="text-xs font-bold text-slate-900">
                                    {isFirst ? 'Starting Location (Origin Worksite)' : isLast ? 'Ending Location (Destination Worksite)' : 'Intermediate Stockyard'}
                                  </span>
                                </div>
                                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border bg-slate-100 text-slate-700 border-slate-200">
                                  {isFirst ? 'Loading' : isLast ? 'Unloading' : 'Load & Unload'}
                                </span>
                              </div>

                              <div className="space-y-1">
                                <div className="text-xs font-bold text-slate-900">{stop.name}</div>
                                <div className="text-[11px] text-slate-500">
                                  {stop.stockyardCode ? `Stockyard Code: ${stop.stockyardCode}` : (stop.locationType || 'PROJECT_SITE').replace('_', ' ')}
                                </div>
                              </div>

                              {/* Travel Leg info if not last */}
                              {!isLast && nextStop && (
                                <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                                  <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                                    <ArrowRight size={12} className="text-[#00705a]" />
                                    <span>Next Leg: Stop {nextStop.sequenceLetter || String.fromCharCode(66 + sIdx)}</span>
                                  </span>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                                    (stop.transportModeToNext || 'Road') === 'Rail'
                                      ? 'bg-blue-100 text-blue-700'
                                      : 'bg-emerald-100 text-[#00705a]'
                                  }`}>
                                    {(stop.transportModeToNext || 'Road') === 'Rail' ? <Train size={11} /> : <Truck size={11} />}
                                    <span>{(stop.transportModeToNext || 'Road')} Transport</span>
                                  </span>
                                </div>
                              )}

                              {/* Supervisor info */}
                              {stop.supervisor ? (
                                <div className="text-[11px] text-slate-600 flex items-center gap-1.5 pt-1">
                                  <UserCheck size={12} className="text-[#00705a]" />
                                  <span>Supervisor: <strong className="text-slate-800">{stop.supervisor}</strong> {stop.supervisorPhone ? `(${stop.supervisorPhone})` : ''}</span>
                                </div>
                              ) : (
                                <div className="text-[10px] text-slate-400 italic">No supervisor assigned to this stop</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Associated Stockyards & Intermediate Buffers */}
            <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Warehouse size={16} className="text-[#00705a]" />
                    <span>Associated Stockyards & Intermediate Buffers ({projectStockyards.length})</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Stockyards linked as intermediate stops in this project's corridor routes
                  </p>
                </div>
                <button
                  onClick={() => navigate('/tenant/stockyard')}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#00705a] hover:underline"
                >
                  <span>Open Stockyard Hub</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {projectStockyards.length === 0 ? (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                  <p className="text-xs text-slate-500">
                    No stockyards currently linked to this project route. Add a stockyard stop in the Operations Sketch Studio.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projectStockyards.map((sy, sIdx) => (
                    <div key={sy.id || sIdx} className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-100 text-[#00705a] border border-emerald-300">
                              {sy.stockyardCode}
                            </span>
                            <span className="font-black text-xs text-slate-900">{sy.stockyardName}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                            <MapPin size={11} className="text-slate-400" />
                            <span>{sy.location || 'Central Stockyard Hub'}</span>
                            <span className="text-slate-300">·</span>
                            <span>{sy.divisionName || 'Infrastructure Division'}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => navigate('/tenant/stockyard')}
                          className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[#00705a] hover:bg-emerald-50 text-[11px] font-bold shadow-2xs"
                        >
                          View Yard ➔
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-2 pt-2 border-t border-emerald-200/60 text-center">
                        <div className="bg-white p-2 rounded-xl border border-emerald-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Planned</span>
                          <span className="text-xs font-black text-slate-900">{(sy.plannedQuantity || 0).toLocaleString()} MT</span>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-emerald-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Received</span>
                          <span className="text-xs font-bold text-emerald-700">{(sy.actualReceived || 0).toLocaleString()} MT</span>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-emerald-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Issued</span>
                          <span className="text-xs font-bold text-blue-700">{(sy.actualIssued || 0).toLocaleString()} MT</span>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-emerald-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Available</span>
                          <span className="text-xs font-black text-slate-900">{(sy.currentAvailable || 0).toLocaleString()} MT</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW: ASSIGNED FLEET & HEAVY MACHINERY */}
      {viewMode === 'fleet' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Committed Fleet & Heavy Equipment</h3>
                <p className="text-xs text-slate-500 font-medium">Commercial trucks, haulage tippers, and earthmoving machinery assigned to this project</p>
              </div>
              <button
                onClick={() => navigate('/tenant/vehicle-master')}
                className="flex items-center gap-1.5 text-xs font-bold text-[#00705a] hover:underline"
              >
                <span>Fleet Hub</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Trucks & Commercial Vehicles */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Truck size={14} className="text-[#00705a]" />
                <span>Commercial Trucks & Tippers ({project.assignedVehicles?.length || 0})</span>
              </h4>

              {(!project.assignedVehicles || project.assignedVehicles.length === 0) ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-400 font-semibold">
                  No haulage trucks currently assigned to this project.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {project.assignedVehicles.map((v: any) => (
                    <div key={v.id} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-slate-900 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                          {v.vehicleNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {v.status || 'Active'}
                        </span>
                      </div>
                      <div className="text-xs font-black text-slate-800">{v.vehicleType} · {v.make} {v.model}</div>
                      <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
                        <span>Payload: {v.tonCapacity || '—'} MT</span>
                        <span className="font-bold text-slate-700">Driver: {v.assignedDriverName || 'Unassigned'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Heavy Earthmoving Equipment */}
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <HardHat size={14} className="text-amber-600" />
                <span>Heavy Earthmoving Machinery & Cranes ({project.assignedEquipment?.length || 0})</span>
              </h4>

              {(!project.assignedEquipment || project.assignedEquipment.length === 0) ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-400 font-semibold">
                  No heavy machinery currently deployed on this project.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {project.assignedEquipment.map((eq: any) => (
                    <div key={eq.id} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-slate-900 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                          {eq.equipmentNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          {eq.status || 'Active'}
                        </span>
                      </div>
                      <div className="text-xs font-black text-slate-800">{eq.equipmentType} · {eq.make} {eq.model}</div>
                      <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
                        <span>HMR: {eq.hourMeterReading || 0} Hrs</span>
                        <span className="font-bold text-slate-700">Operator: {eq.assignedOperatorName || 'Unassigned'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW: STAFF & CREW ROSTER */}
      {viewMode === 'crew' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Project Staff & Crew Roster</h3>
                <p className="text-xs text-slate-500 font-medium">Leadership, site supervisors, licensed drivers and certified machinery operators</p>
              </div>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-xl">
                {project.crewRoster?.length || 0} Personnel
              </span>
            </div>

            {(!project.crewRoster || project.crewRoster.length === 0) ? (
              <div className="py-12 text-center text-xs text-slate-400 font-semibold">
                No personnel roster configured yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {project.crewRoster.map((c: any, cIdx: number) => (
                  <div key={cIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-700 shadow-xs">
                      <User size={18} />
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-500 font-medium">{c.role}</div>
                      <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.2 rounded bg-slate-200/70 text-slate-700">
                        {c.category}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW: FUEL & RUNNING EXPENSE LEDGER */}
      {viewMode === 'fuel' && (
        <div className="space-y-6">
          {/* Fuel Rollup Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Total Fuel Issued</div>
              <div className="text-2xl font-black text-slate-900">
                {(project.fuelSummary?.totalLiters || 0).toLocaleString()} <span className="text-sm font-bold text-slate-500">Ltrs</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Diesel top-up records</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Total Fuel Expenses</div>
              <div className="text-2xl font-black text-rose-600">
                {formatINR(project.fuelSummary?.totalFuelCost || 0)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Automated project P&L debit</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Total Distance Run</div>
              <div className="text-2xl font-black text-slate-900">
                {(project.fuelSummary?.totalKm || 0).toLocaleString()} <span className="text-sm font-bold text-slate-500">KM</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Logged across fleet tippers</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Trips Completed</div>
              <div className="text-2xl font-black text-emerald-700">
                {project.fuelSummary?.totalTrips || 0}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Corridor haulage cycles</p>
            </div>
          </div>

          {/* Fuel Log Entries Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-base font-black text-slate-900">Project Daily Fuel & Running Logs</h3>
            {(!project.fuelLogs || project.fuelLogs.length === 0) ? (
              <div className="py-12 text-center text-xs text-slate-400 font-semibold">
                No fuel logs recorded yet for this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-black uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Asset / Vehicle</th>
                      <th className="py-3 px-4">Driver</th>
                      <th className="py-3 px-4">Fuel Station</th>
                      <th className="py-3 px-4 text-right">Fuel (Liters)</th>
                      <th className="py-3 px-4 text-right">Total Cost</th>
                      <th className="py-3 px-4 text-right">Distance (KM)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    {project.fuelLogs.map((fl: any) => (
                      <tr key={fl.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-600">{fl.logDate}</td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{fl.assetNumber}</td>
                        <td className="py-3.5 px-4 font-bold text-slate-800">{fl.driverName}</td>
                        <td className="py-3.5 px-4 text-slate-500">{fl.fuelStation || 'Site Bowzer'}</td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900">{fl.fuelFilledLiters} L</td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-rose-600">{formatINR(fl.fuelTotalCost)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700">{fl.distanceRun} KM</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW: MATERIAL PASSPORTS & DISPATCH SLIPS */}
      {viewMode === 'waybills' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Project Material Passports & Dispatch Slips</h3>
                <p className="text-xs text-slate-500 font-medium">Digital weighbridge slips, outward & delivery receipts under this project</p>
              </div>
              <button
                onClick={() => navigate('/tenant/dispatch-waybills')}
                className="flex items-center gap-1.5 text-xs font-bold text-[#00705a] hover:underline"
              >
                <span>Dispatch Manager</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {(!project.dispatchPassports || project.dispatchPassports.length === 0) ? (
              <div className="py-12 text-center text-xs text-slate-400 font-semibold">
                No dispatch waybills issued under this project yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-black uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Waybill #</th>
                      <th className="py-3 px-4">Material & Grade</th>
                      <th className="py-3 px-4">From ➔ To</th>
                      <th className="py-3 px-4">Vehicle & Pilot</th>
                      <th className="py-3 px-4 text-right">Net Weight</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    {project.dispatchPassports.map((wb: any) => (
                      <tr key={wb.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{wb.waybillNumber}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{wb.materialName}</div>
                          <div className="text-[10px] text-slate-400">{wb.grade}</div>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-600">
                          {wb.originYardName} ➔ {wb.destinationYardName}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-900">{wb.vehicleNumber}</div>
                          <div className="text-[11px] text-slate-500">{wb.driverName}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900">{wb.netWeight} MT</td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${wb.status === 'Delivered'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}>
                            {wb.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: ALL TRANSACTIONS (UNIFIED LEDGER) */}
      {viewMode === 'transactions' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-black text-slate-900">All Project Financial Transactions</h3>
            <p className="text-xs text-slate-400 font-medium">Complete unified ledger of invoices, vendor bills, and petty cash</p>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-50 rounded-2xl border border-slate-100 overflow-x-auto">
              {[
                { id: 'all', label: `All (${project.transactions?.length || 0})` },
                { id: 'credit', label: 'Revenue / Inflows' },
                { id: 'debit', label: 'Expenses / Outflows' },
                { id: 'vendor', label: 'Vendor Bills' },
                { id: 'petty', label: 'Petty Cash' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setTxFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${txFilter === f.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px]">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>
          </div>

          {/* Transactions Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-black uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Voucher #</th>
                    <th className="py-3 px-4">Type / Category</th>
                    <th className="py-3 px-4">Party / Payee</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filteredTransactions.length > 0 ? (
                    filteredTransactions.map(tx => {
                      const isCredit = tx.entryFlow === 'credit';
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-600">
                            {tx.date}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="bg-slate-100 px-2 py-0.5 rounded font-mono font-bold text-[11px] text-slate-800">
                              {tx.voucherNo || '—'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${isCredit ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}>
                              {tx.type}
                            </span>
                            <span className="block text-[10px] text-slate-400 font-semibold mt-0.5">{tx.category}</span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                            {tx.partyName || '—'}
                          </td>
                          <td className="py-3.5 px-4 max-w-[280px] truncate text-slate-500" title={tx.note}>
                            {tx.note || '—'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                              {tx.source}
                            </span>
                          </td>
                          <td className={`py-3.5 px-4 text-right font-black whitespace-nowrap text-sm ${isCredit ? 'text-emerald-600' : 'text-slate-900'
                            }`}>
                            {isCredit ? '+' : '-'}{formatINR(tx.amount)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold">
                        No transactions found for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: HEAVY EQUIPMENT & MACHINERY UTILIZATION */}
      {viewMode === 'equipment' && (
        <div className="space-y-6">
          {/* Section Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Total Operating Hours</span>
                <Clock size={15} className="text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {eqActiveSummary.totalHours} <span className="text-xs font-bold text-slate-400">hours</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                Active machinery run time on project
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Machinery Deployed</span>
                <Wrench size={15} className="text-blue-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {eqActiveSummary.distinctEquipmentCount} <span className="text-xs font-bold text-slate-400">units</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                Distinct heavy machinery recorded
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Operations Executed</span>
                <Activity size={15} className="text-indigo-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {eqActiveSummary.totalOperations} <span className="text-xs font-bold text-slate-400">tasks</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                Unloading, loading & internal shifting
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Total Cargo Handled</span>
                <Scale size={15} className="text-purple-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {eqActiveSummary.totalQuantity.toLocaleString()} <span className="text-xs font-bold text-slate-400">MT</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                Material handled across stockyards
              </div>
            </div>
          </div>

          {/* Main Card with Ledger & Filters */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Heavy Equipment Utilization Ledger</h3>
                <p className="text-xs text-slate-400 font-medium">Traceable log of heavy equipment (JCBs, loaders, excavators) deployed for this project</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                  Showing {filteredEquipmentUtilization.length} of {project.equipmentUtilization?.length || 0} Records
                </span>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              {/* Row 1: Operation Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                  <Filter size={12} /> Operation:
                </span>
                {(['ALL', 'UNLOADING', 'LOADING', 'INTERNAL_SHIFT', 'OTHER'] as const).map(op => (
                  <button
                    key={op}
                    onClick={() => setEqOpFilter(op)}
                    className={`px-3 py-1 rounded-xl text-xs font-black transition-all ${eqOpFilter === op
                        ? op === 'UNLOADING'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : op === 'LOADING'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : op === 'INTERNAL_SHIFT'
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                      }`}
                  >
                    {op === 'ALL' ? 'All Operations' : op === 'INTERNAL_SHIFT' ? 'Internal Shifting' : op === 'UNLOADING' ? 'Unloading' : op === 'LOADING' ? 'Loading' : 'Other Handling'}
                  </button>
                ))}
              </div>

              {/* Row 2: Dropdowns & Date & Search */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
                {/* Stockyard Filter */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    Stockyard
                  </label>
                  <select
                    value={eqYardFilter}
                    onChange={e => setEqYardFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ALL">All Stockyards</option>
                    {availableStockyards.map(y => (
                      <option key={y.id} value={String(y.id)}>{y.name}</option>
                    ))}
                  </select>
                </div>

                {/* Equipment Type Filter */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    Equipment Type
                  </label>
                  <select
                    value={eqTypeFilter}
                    onChange={e => setEqTypeFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ALL">All Equipment Types</option>
                    {availableEquipmentTypes.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {/* Machine Filter */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    Individual Machine
                  </label>
                  <select
                    value={eqMachineFilter}
                    onChange={e => setEqMachineFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ALL">All Machines</option>
                    {availableMachines.map(m => (
                      <option key={m.number} value={m.number}>
                        {m.number} ({m.type})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date Range */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={eqStartDate}
                    onChange={e => setEqStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={eqEndDate}
                    onChange={e => setEqEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Row 3: Search Bar */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by equipment ID, operator name, rack location, shift ID, remarks..."
                  value={eqSearch}
                  onChange={e => setEqSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 text-[10px]">
                    <th className="py-3 px-4">Equipment & ID</th>
                    <th className="py-3 px-4">Operation</th>
                    <th className="py-3 px-4">Stockyard & Location</th>
                    <th className="py-3 px-4">Material & Qty</th>
                    <th className="py-3 px-4">Operating Window</th>
                    <th className="py-3 px-4 text-right">Duration</th>
                    <th className="py-3 px-4">Assigned Operator</th>
                    <th className="py-3 px-4">Linked Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredEquipmentUtilization.length > 0 ? (
                    filteredEquipmentUtilization.map(u => {
                      const sDate = new Date(u.startTime);
                      const eDate = new Date(u.endTime);
                      const dateStr = !isNaN(sDate.getTime()) ? sDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
                      const timeStr = !isNaN(sDate.getTime()) && !isNaN(eDate.getTime())
                        ? `${sDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${eDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : '—';

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-black text-xs shrink-0 border border-emerald-200">
                                <Wrench size={14} />
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 block">{u.equipmentNumber || u.equipmentId}</span>
                                <span className="text-[10px] text-slate-400 block">{u.equipmentType || u.equipmentName}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${u.operationType === 'UNLOADING' ? 'bg-emerald-100 text-emerald-800' :
                                u.operationType === 'LOADING' ? 'bg-blue-100 text-blue-800' :
                                  u.operationType === 'INTERNAL_SHIFT' ? 'bg-indigo-100 text-indigo-800' :
                                    'bg-slate-100 text-slate-800'
                              }`}>
                              {u.operationType === 'INTERNAL_SHIFT' ? 'Internal Shift' : u.operationType}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block text-xs">{u.stockyardName}</span>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                              {u.operationType === 'INTERNAL_SHIFT' ? (
                                <>
                                  <span className="font-semibold text-slate-700">{u.sourceRackName || 'Rack A'}</span>
                                  <ArrowRight size={10} className="text-slate-400" />
                                  <span className="font-semibold text-indigo-700">{u.destinationRackName || 'Rack B'}</span>
                                </>
                              ) : (
                                <span>{u.destinationRackName || u.sourceRackName || 'Designated Bay'}</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block">{u.materialName || 'Material'}</span>
                            {Number(u.quantity) > 0 && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                {u.quantity} {u.unit || 'MT'}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block text-xs">{dateStr}</span>
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Clock size={10} />
                              {timeStr}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <span className="font-black text-slate-900 text-sm block">
                              {u.durationHours} <span className="text-[10px] font-bold text-slate-500">hrs</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block text-xs">{u.operatorName || 'Assigned Operator'}</span>
                            {u.operatorPhone && (
                              <span className="text-[10px] text-slate-400 block font-mono">{u.operatorPhone}</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            {u.shiftId ? (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold border border-indigo-200 block w-fit">
                                {u.shiftId}
                              </span>
                            ) : u.transactionId ? (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold border border-slate-200 block w-fit">
                                TX #{u.transactionId}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[10px]">Direct Log</span>
                            )}
                            {u.remarks && (
                              <span className="text-[9px] text-slate-400 block mt-0.5 max-w-[150px] truncate" title={u.remarks}>
                                {u.remarks}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="max-w-sm mx-auto space-y-2">
                          <Wrench size={32} className="text-slate-300 mx-auto" />
                          <h4 className="text-sm font-bold text-slate-800">No Equipment Utilization Records Found</h4>
                          <p className="text-xs text-slate-400">
                            No heavy machinery operations matched your filter criteria for this project.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
