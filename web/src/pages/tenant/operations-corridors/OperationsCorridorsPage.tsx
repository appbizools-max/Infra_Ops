import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Route, Milestone, MapPin, Truck, Train, Box, Plus, Search,
  RefreshCw, CheckCircle2, ArrowRight, ArrowRightLeft, ArrowLeft, Users, HardHat,
  ChevronRight, ChevronLeft, ChevronDown, Calendar, AlertCircle, Info, X, ShieldCheck, Gauge,
  Activity, Layers, Building2, Package, Sparkles, Trash2, UserCheck,
  Fuel, Navigation, Compass, Sliders, Settings2, ArrowUpRight, Check,
  Warehouse, ArrowUp, ArrowDown, Scale, FileText, Phone, UserPlus,
  Eye, Filter, CheckSquare, Square, Clock, Lock
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { apiFetch } from '../../../lib/api';

export interface CustomCaptureField {
  id: string;
  name: string;
  enabled: boolean;
  sectionKey?: string;
  captureType?: 'mixed' | 'number' | 'text' | 'date' | 'boolean';
  placeholder?: string;
  scope?: 'GLOBAL' | 'TENANT' | 'LOCAL';
}

export interface LibraryCaptureField {
  id: number;
  tenant_id: string | null;
  scope: 'GLOBAL' | 'TENANT';
  section_key: string;
  transport_mode: 'Road' | 'Rail' | 'Both';
  operation_type?: 'Inward' | 'Outward' | 'Both';
  field_key: string;
  field_label: string;
  capture_type: 'mixed' | 'number' | 'text' | 'date' | 'boolean';
  placeholder: string | null;
  allow_symbols: boolean;
  is_default_checked: boolean;
  effective_default?: boolean;
  created_by?: string | null;
}

export interface CustomAccordionSection {
  id: number;
  section_key: string;
  section_label: string;
  transport_mode: 'Road' | 'Rail' | 'Both';
  operation_type: 'Inward' | 'Outward' | 'Both';
}

export interface StationCaptureProtocol {
  captureVehicleNo?: boolean;
  captureVehicleCount?: boolean;
  captureSpeedometer?: boolean;
  prohibitTemporaryVehicles?: boolean;
  requireHeavyEquipment?: boolean;
  captureDriverDetails?: boolean;
  captureWeighbridgeWeights?: boolean;
  captureDimensions?: boolean;
  captureEwayBill?: boolean;
  recordGateInTime?: boolean;
  recordGateOutTime?: boolean;
  recordTurnaroundTime?: boolean;
  captureRakeDetails?: boolean;
  captureWagonNumbers?: boolean;
  captureRailReceipt?: boolean;
  captureLabourCount?: boolean;
  captureHelpersCount?: boolean;
  captureHelperGangDetails?: boolean;
  requireVisualInspection?: boolean;
  requireDigitalSignoff?: boolean;
  [key: string]: boolean | undefined;
}

export interface RouteStop {
  id: string;
  sequenceLetter: string;
  name: string;
  locationType: 'PROJECT_SITE' | 'STOCKYARD' | 'RAIL_TERMINAL' | 'OTHER';
  activity: 'LOADING' | 'UNLOADING';
  // Project Site reference
  worksiteId?: string;
  // Stockyard reference
  stockyardId?: number;
  stockyardCode?: string;
  stockyardLocation?: string;
  plannedMaterial?: string;
  // Stockpoint / Siding Bay reference
  stockPointId?: string | number;
  stockPointCode?: string;
  stockPointName?: string;
  // Rail Terminal reference
  railStationName?: string;
  railTerminalCode?: string;
  // Supervisor assignment
  supervisor?: string;
  supervisorPhone?: string;
  supervisorRole?: string;
  // Travel Leg to Next Stop (Road or Rail)
  transportModeToNext?: 'Road' | 'Rail';
  leadTransporter?: string;
  notes?: string;
  // Fields to Capture: Loading & Unloading Specifications
  captureProtocol?: StationCaptureProtocol;
  unloadingProtocol?: StationCaptureProtocol; // For intermediate Stockyards where Inward Unloading occurs
  customFields?: CustomCaptureField[];
}

export interface TravelLegConfig {
  id: string;
  legSequence: number;
  originLetter: string;
  destinationLetter: string;
  transportMode: 'Road' | 'Rail';
  activity: 'LOADING' | 'UNLOADING' | 'BOTH';
  // Loading Location (Origin)
  loadingLocationName: string;
  loadingLocationType: 'PROJECT_SITE' | 'STOCKYARD';
  loadingStockyardId?: number;
  loadingStockyardCode?: string;
  // Unloading Location (Destination)
  unloadingLocationName: string;
  unloadingLocationType: 'PROJECT_SITE' | 'STOCKYARD';
  unloadingStockyardId?: number;
  unloadingStockyardCode?: string;
  // Supervisor
  supervisor: string;
  supervisorPhone: string;
}

interface CorridorLeg {
  id: number;
  corridorId: number;
  legSequence: number;
  legName: string;
  originName: string;
  originType: string;
  destinationName: string;
  destinationType: string;
  transportMode: 'Road' | 'Rail' | 'Conveyor' | 'Waterway';
  distanceKm: number;
  estimatedTatHours: number;
  transshipmentRequired: boolean;
  leadTransporter?: string;
  isStockyard?: boolean;
  stockyardId?: number;
  stockyardCode?: string;
  stockyardLocation?: string;
  divisionName?: string;
  plannedMaterial?: string;
  plannedQuantity?: number;
  plannedUnit?: string;
}

interface OperationsCorridor {
  id: number;
  corridorCode: string;
  name: string;
  projectId: string;
  projectName: string;
  projectHead?: string;
  siteManager?: string;
  originSupervisor?: string;
  originSupervisorPhone?: string;
  destinationSupervisor?: string;
  destinationSupervisorPhone?: string;
  topologyType: string;
  description: string;
  originSummary: string;
  destinationSummary: string;
  transshipmentHub: string;
  totalDistanceKm: number;
  estimatedCycleTimeHours: number;
  status: string;
  createdAt: string;
  legsCount?: number;
  legs?: CorridorLeg[];
  stopsData?: any;
}

export default function OperationsCorridorsPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [corridors, setCorridors] = useState<OperationsCorridor[]>([]);
  const [selectedCorridor, setSelectedCorridor] = useState<OperationsCorridor | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modals & Notifications
  const [isCreateCorridorOpen, setIsCreateCorridorOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Studio Lists for Dropdowns
  const [divisionsList, setDivisionsList] = useState<any[]>([]);
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [worksitesList, setWorksitesList] = useState<any[]>([]);
  const [stockyardsList, setStockyardsList] = useState<any[]>([]);
  const [teamList, setTeamList] = useState<any[]>([]);
  const [submittingBlueprint, setSubmittingBlueprint] = useState(false);

  // Step 1: Project Reference, Division & Corridor Identity
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>('ALL');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedProjectName, setSelectedProjectName] = useState('');
  const [corridorCode, setCorridorCode] = useState('');
  const [topologyType, setTopologyType] = useState('RELAY_MULTIMODAL');
  const [projectHead, setProjectHead] = useState('');
  const [siteManager, setSiteManager] = useState('');

  // Step 2: Multi-Modal Route Diagram & Configuration
  const [selectedStopId, setSelectedStopId] = useState<string | null>('stop-origin');
  const [insertingModeAtIndex, setInsertingModeAtIndex] = useState<number | 'TOP' | 'SIDE_BY_SIDE' | null>(null);

  // Horizontal scroll container references
  const flowchartScrollRef = useRef<HTMLDivElement>(null);
  const stationsScrollRef = useRef<HTMLDivElement>(null);

  const scrollContainer = (ref: React.RefObject<HTMLDivElement | null>, direction: 'left' | 'right') => {
    if (ref.current) {
      const scrollAmount = 280;
      ref.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  // Dynamic Route Stops: Strictly Start (A) and Stop (B) by default (No default Road or Rail - user selects mode)
  const [routeStops, setRouteStops] = useState<RouteStop[]>([
    {
      id: 'stop-origin',
      sequenceLetter: 'A',
      name: 'Project Worksite A (Origin)',
      locationType: 'PROJECT_SITE',
      activity: 'LOADING',
      supervisor: '',
      supervisorPhone: '',
      transportModeToNext: undefined,
      captureProtocol: {
        captureVehicleNo: true,
        captureDriverDetails: true,
        captureWeighbridgeWeights: true,
        recordGateOutTime: true,
        captureEwayBill: true
      }
    },
    {
      id: 'stop-destination',
      sequenceLetter: 'B',
      name: 'Project Worksite B (Destination)',
      locationType: 'PROJECT_SITE',
      activity: 'UNLOADING',
      supervisor: '',
      supervisorPhone: '',
      captureProtocol: {
        captureVehicleNo: true,
        captureWeighbridgeWeights: true,
        recordGateInTime: true,
        requireVisualInspection: true,
        requireDigitalSignoff: true
      }
    }
  ]);

  // Stockpoints cache by yard ID: Record<yardId, StockPoint[]>
  const [yardStockPoints, setYardStockPoints] = useState<Record<string, any[]>>({});

  const fetchStockPointsForYard = async (yardId: string | number) => {
    if (!yardId || yardStockPoints[String(yardId)]) return;
    try {
      const res = await apiFetch(`/api/tenant/stockyards/${yardId}/stock-points`);
      if (res.ok) {
        const data = await res.json();
        setYardStockPoints(prev => ({
          ...prev,
          [String(yardId)]: Array.isArray(data) ? data : []
        }));
      }
    } catch (err) {
      console.warn('Error fetching stock points for yard:', err);
    }
  };

  // Active sub-tab for Stockyards ('UNLOAD' vs 'LOAD')
  const [stockyardOpTabs, setStockyardOpTabs] = useState<Record<string, 'UNLOAD' | 'LOAD'>>({});
  // Quick custom field inputs by stopId
  const [newCustomFieldName, setNewCustomFieldName] = useState<Record<string, string>>({});

  // Global + Company-scoped Capture Fields Library & Custom Accordions
  const [libraryCaptureFields, setLibraryCaptureFields] = useState<LibraryCaptureField[]>([]);
  const [customAccordionSections, setCustomAccordionSections] = useState<CustomAccordionSection[]>([]);
  // Accordion open/closed state keyed by `${stopId}:${sectionKey}`
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  // Inline "+ Add Field" inside any accordion
  const [inlineAddTarget, setInlineAddTarget] = useState<{
    stopId: string;
    sectionKey: string;
    mode: 'Road' | 'Rail' | 'Both';
    isUnloadingOp: boolean;
  } | null>(null);
  const [inlineFieldName, setInlineFieldName] = useState('');
  const [inlineCaptureType, setInlineCaptureType] = useState<'mixed' | 'number' | 'text' | 'date'>('mixed');
  const [inlinePlaceholder, setInlinePlaceholder] = useState('');
  const [inlineSaveToCompany, setInlineSaveToCompany] = useState(true);
  const [inlineSubmitting, setInlineSubmitting] = useState(false);

  const isAccordionOpen = (stopId: string, sectionKey: string) => {
    const key = `${stopId}:${sectionKey}`;
    if (openAccordions[key] !== undefined) return openAccordions[key];
    return sectionKey === 'vehicle_driver' || sectionKey === 'rakes_wagons';
  };

  const toggleAccordion = (stopId: string, sectionKey: string) => {
    const key = `${stopId}:${sectionKey}`;
    setOpenAccordions(prev => ({ ...prev, [key]: !isAccordionOpen(stopId, sectionKey) }));
  };

  const handleInlineAddField = async () => {
    if (!inlineAddTarget || !inlineFieldName.trim()) return;
    const { stopId, sectionKey, mode, isUnloadingOp } = inlineAddTarget;
    const label = inlineFieldName.trim();
    setInlineSubmitting(true);

    try {
      if (inlineSaveToCompany && currentUser) {
        const res = await apiFetch('/api/tenant/capture-fields', {
          method: 'POST',
          body: JSON.stringify({
            userUid: currentUser.uid,
            section_key: sectionKey,
            transport_mode: mode,
            field_label: label,
            capture_type: inlineCaptureType,
            placeholder: inlinePlaceholder.trim() || null,
            allow_symbols: inlineCaptureType === 'mixed',
            is_default_checked: true
          })
        });
        if (res.ok) {
          const created: LibraryCaptureField = await res.json();
          setLibraryCaptureFields(prev => [...prev, created]);
          setRouteStops(prev => prev.map(s => {
            if (s.id !== stopId) return s;
            const targetKey = isUnloadingOp ? 'unloadingProtocol' : 'captureProtocol';
            return {
              ...s,
              [targetKey]: {
                ...(s[targetKey] || {}),
                [created.field_key]: true
              }
            };
          }));
          showToast(`Added "${label}" to company library & enabled!`);
        } else {
          const err = await res.json().catch(() => ({}));
          alert(err.error || 'Could not save field to company library');
          return;
        }
      } else {
        setRouteStops(prev => prev.map(s => {
          if (s.id !== stopId) return s;
          const list = s.customFields || [];
          return {
            ...s,
            customFields: [
              ...list,
              {
                id: 'cf-' + Date.now(),
                name: label,
                enabled: true,
                sectionKey,
                captureType: inlineCaptureType,
                placeholder: inlinePlaceholder.trim() || undefined,
                scope: 'LOCAL'
              }
            ]
          };
        }));
        showToast(`Added "${label}" to this station!`);
      }

      setInlineAddTarget(null);
      setInlineFieldName('');
      setInlinePlaceholder('');
      setInlineCaptureType('mixed');
    } catch (err) {
      console.error('Error adding inline field:', err);
    } finally {
      setInlineSubmitting(false);
    }
  };

  const handleProtocolToggle = (
    stopId: string,
    protocolKey: keyof StationCaptureProtocol,
    isUnloading = false
  ) => {
    setRouteStops(prev => prev.map(s => {
      if (s.id !== stopId) return s;
      const targetKey = isUnloading ? 'unloadingProtocol' : 'captureProtocol';
      const current = s[targetKey] || {};
      return {
        ...s,
        [targetKey]: {
          ...current,
          [protocolKey]: !current[protocolKey]
        }
      };
    }));
  };

  const handleApplyProtocolsToAll = (sourceProtocol: StationCaptureProtocol, isUnload = false) => {
    setRouteStops(prev => prev.map(s => ({
      ...s,
      [isUnload ? 'unloadingProtocol' : 'captureProtocol']: { ...sourceProtocol }
    })));
  };

  const handleAddCustomField = (stopId: string) => {
    const text = (newCustomFieldName[stopId] || '').trim();
    if (!text) return;
    setRouteStops(prev => prev.map(s => {
      if (s.id !== stopId) return s;
      const list = s.customFields || [];
      return {
        ...s,
        customFields: [...list, { id: 'cf-' + Date.now(), name: text, enabled: true }]
      };
    }));
    setNewCustomFieldName(prev => ({ ...prev, [stopId]: '' }));
  };

  const handleToggleCustomField = (stopId: string, fieldId: string) => {
    setRouteStops(prev => prev.map(s => {
      if (s.id !== stopId) return s;
      return {
        ...s,
        customFields: (s.customFields || []).map(cf => cf.id === fieldId ? { ...cf, enabled: !cf.enabled } : cf)
      };
    }));
  };

  const handleRemoveCustomField = (stopId: string, fieldId: string) => {
    setRouteStops(prev => prev.map(s => {
      if (s.id !== stopId) return s;
      return {
        ...s,
        customFields: (s.customFields || []).filter(cf => cf.id !== fieldId)
      };
    }));
  };

  // Bulk Supervisor Assignment Modal State
  const [isSupervisorModalOpen, setIsSupervisorModalOpen] = useState(false);
  const [bulkSupervisorName, setBulkSupervisorName] = useState('');
  const [bulkSupervisorPhone, setBulkSupervisorPhone] = useState('');
  const [bulkSelectedStopIds, setBulkSelectedStopIds] = useState<string[]>([]);

  // Table Search & Filter State
  const [corridorSearch, setCorridorSearch] = useState('');
  const [corridorProjectFilter, setCorridorProjectFilter] = useState('ALL');

  // Load existing corridors from database
  const fetchCorridors = async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await apiFetch('/api/tenant/operations-corridors');
      if (res.ok) {
        const data = await res.json();
        setCorridors(data || []);
        if (data && data.length > 0 && !selectedCorridor) {
          selectCorridor(data[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching operations corridors:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const selectCorridor = async (c: OperationsCorridor) => {
    try {
      const res = await apiFetch(`/api/tenant/operations-corridors/${c.id}`);
      if (res.ok) {
        const full = await res.json();
        setSelectedCorridor(full);
      } else {
        setSelectedCorridor(c);
      }
    } catch (_) {
      setSelectedCorridor(c);
    }
  };

  // Load divisions, projects, worksites, stockyards, and team members
  const loadStudioData = async () => {
    try {
      const [divRes, projRes, workRes, yardRes, teamRes] = await Promise.all([
        apiFetch('/api/tenant/divisions').catch(() => null),
        apiFetch('/api/tenant/projects').catch(() => null),
        apiFetch('/api/tenant/worksites').catch(() => null),
        apiFetch('/api/tenant/stockyards').catch(() => null),
        apiFetch('/api/tenant/team').catch(() => null)
      ]);

      if (divRes?.ok) {
        const dData = await divRes.json();
        setDivisionsList(Array.isArray(dData) ? dData : []);
      }
      if (projRes?.ok) {
        const pData = await projRes.json();
        const pList = Array.isArray(pData) ? pData : [];
        setProjectsList(pList);
        if (pList.length > 0 && !selectedProjectId) {
          handleProjectSelect(pList[0].project_id || pList[0].id.toString(), pList);
        }
      }
      if (workRes?.ok) {
        const wData = await workRes.json();
        setWorksitesList(Array.isArray(wData) ? wData : []);
      }
      if (yardRes?.ok) {
        const yData = await yardRes.json();
        setStockyardsList(Array.isArray(yData) ? yData : []);
      }
      if (teamRes?.ok) {
        const tData = await teamRes.json();
        setTeamList(Array.isArray(tData) ? tData : []);
      }
    } catch (err) {
      console.error('Error loading master data for corridor studio:', err);
    }
  };

  useEffect(() => {
    fetchCorridors();
    loadStudioData();
  }, []);

  useEffect(() => {
    const uid = currentUser?.uid || '';
    apiFetch(`/api/tenant/capture-fields?userUid=${encodeURIComponent(uid)}`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setLibraryCaptureFields(data);
      })
      .catch(() => {});
    apiFetch(`/api/tenant/capture-sections?userUid=${encodeURIComponent(uid)}`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setCustomAccordionSections(data);
      })
      .catch(() => {});
  }, [currentUser]);

  // Filter projects by selected division
  const filteredProjectsList = useMemo(() => {
    if (selectedDivisionId === 'ALL') return projectsList;
    return projectsList.filter(p => {
      const pDivId = String(p.division_id || p.divisionId || p.division || '');
      const pDivName = String(p.division_name || p.divisionName || '').toLowerCase();
      const matchDiv = divisionsList.find(d => String(d.id) === String(selectedDivisionId));
      const matchName = (matchDiv?.name || '').toLowerCase();
      return pDivId === String(selectedDivisionId) || (matchName && pDivName === matchName);
    });
  }, [projectsList, selectedDivisionId, divisionsList]);

  // Filter worksites tied to the selected project & division
  const projectWorksites = useMemo(() => {
    if (!selectedProjectId) return worksitesList;
    const filtered = worksitesList.filter(w => {
      const wPid = String(w.project_id || w.projectId || '');
      const sPid = String(selectedProjectId || '');
      const wPName = String(w.projectName || w.project_name || '').toLowerCase();
      const sPName = String(selectedProjectName || '').toLowerCase();
      return (wPid && wPid === sPid) || (wPName && sPName && wPName === sPName);
    });
    return filtered.length > 0 ? filtered : worksitesList;
  }, [worksitesList, selectedProjectId, selectedProjectName]);

  // Recalibrate letters A, B, C, D, E...
  const recalibrateLetters = (stops: RouteStop[]): RouteStop[] => {
    return stops.map((s, idx) => ({
      ...s,
      sequenceLetter: String.fromCharCode(65 + idx)
    }));
  };

  // Check if active corridor already exists for the selected project
  const existingCorridorForProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return corridors.find(
      c => String(c.projectId) === String(selectedProjectId) ||
        (selectedProjectName && c.projectName && c.projectName.trim().toLowerCase() === selectedProjectName.trim().toLowerCase())
    );
  }, [corridors, selectedProjectId, selectedProjectName]);

  // Dynamic Travel Legs computed directly from routeStops sequence
  const corridorLegsSummary = useMemo(() => {
    const list: Array<{
      legIndex: number;
      legNumber: number;
      fromName: string;
      toName: string;
      mode: 'Road' | 'Rail';
      fromStop: RouteStop;
      toStop: RouteStop;
    }> = [];

    for (let i = 0; i < routeStops.length - 1; i++) {
      const fromStop = routeStops[i];
      const toStop = routeStops[i + 1];
      list.push({
        legIndex: i,
        legNumber: i + 1,
        fromName: fromStop.name || `Location ${fromStop.sequenceLetter}`,
        toName: toStop.name || `Location ${toStop.sequenceLetter}`,
        mode: fromStop.transportModeToNext || 'Road',
        fromStop,
        toStop
      });
    }

    return list;
  }, [routeStops]);

  // Handle Division Selection & Sync Projects/Worksites
  const handleDivisionChange = (divId: string) => {
    setSelectedDivisionId(divId);
    let nextProjList = projectsList;
    if (divId !== 'ALL') {
      const divObj = divisionsList.find(d => String(d.id) === String(divId));
      const divName = (divObj?.name || '').toLowerCase();
      nextProjList = projectsList.filter(p => {
        const pDivId = String(p.division_id || p.divisionId || p.division || '');
        const pDivName = String(p.division_name || p.divisionName || '').toLowerCase();
        return pDivId === String(divId) || (divName && pDivName === divName);
      });
    }

    if (nextProjList.length > 0) {
      handleProjectSelect(nextProjList[0].project_id || nextProjList[0].id.toString(), nextProjList);
    }
  };

  // Handle Project Selection (Project Reference = Corridor Identity)
  const handleProjectSelect = (projId: string, customList?: any[]) => {
    const list = customList || projectsList;
    const found = list.find(p => (p.project_id || p.id.toString()) === projId);
    if (found) {
      const pId = found.project_id || found.id.toString();
      const pName = found.name;
      setSelectedProjectId(pId);
      setSelectedProjectName(pName);

      const pCode = ((pId || 'BIZA').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'BIZA').toUpperCase().padEnd(4, 'A');
      setCorridorCode(`CORR-${pCode}-0001-280`);

      // Sync Starting Location (A) and Ending Location (B/last) with project worksites
      const tiedWorksites = worksitesList.filter(w => {
        const wPid = String(w.project_id || w.projectId || '');
        const wPName = String(w.projectName || w.project_name || '').toLowerCase();
        return (wPid && wPid === pId) || (wPName && pName && wPName === pName.toLowerCase());
      });

      const startSiteName = tiedWorksites[0]?.name || `${pName} - Origin Site`;
      const endSiteName = (tiedWorksites.length > 1 ? tiedWorksites[1]?.name : tiedWorksites[0]?.name) || `${pName} - Destination Site`;

      setRouteStops(prev => {
        const start = {
          ...prev[0],
          name: startSiteName,
          locationType: 'PROJECT_SITE' as const,
          activity: 'LOADING' as const,
          worksiteId: tiedWorksites[0]?.worksite_id || tiedWorksites[0]?.id?.toString()
        };
        const end = {
          ...prev[prev.length - 1],
          name: endSiteName,
          locationType: 'PROJECT_SITE' as const,
          activity: 'UNLOADING' as const,
          worksiteId: tiedWorksites.length > 1 ? (tiedWorksites[1]?.worksite_id || tiedWorksites[1]?.id?.toString()) : undefined
        };

        if (prev.length <= 2) {
          return recalibrateLetters([start, end]);
        }
        const middle = prev.slice(1, -1);
        return recalibrateLetters([start, ...middle, end]);
      });
    } else {
      setSelectedProjectId(projId);
    }
  };

  // Route Stops CRUD & Manipulation
  const handleUpdateStop = (id: string, updates: Partial<RouteStop>) => {
    setRouteStops(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  // Toggle transport mode for a leg
  const handleToggleMode = (stopId: string) => {
    setRouteStops(prev => prev.map(s => {
      if (s.id !== stopId) return s;
      const nextMode: 'Road' | 'Rail' = s.transportModeToNext === 'Rail' ? 'Road' : 'Rail';
      return {
        ...s,
        transportModeToNext: nextMode
      };
    }));
  };

  // Add Intermediate Stop (Stockyard)
  const handleAddStop = (
    insertAtIndex?: number,
    incomingMode?: 'Road' | 'Rail',
    outgoingMode?: 'Road' | 'Rail'
  ) => {
    const newId = 'stop-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

    const newStop: RouteStop = {
      id: newId,
      sequenceLetter: '',
      name: '',
      locationType: 'STOCKYARD',
      activity: 'UNLOADING',
      stockyardId: undefined,
      stockyardCode: undefined,
      stockyardLocation: undefined,
      transportModeToNext: outgoingMode,
      supervisor: '',
      supervisorPhone: '',
      unloadingProtocol: {
        captureVehicleNo: true,
        captureWeighbridgeWeights: true,
        recordGateInTime: true
      },
      captureProtocol: {
        captureVehicleNo: true,
        captureDriverDetails: true,
        captureWeighbridgeWeights: true,
        recordGateOutTime: true,
        captureEwayBill: true
      },
      customFields: []
    };

    setRouteStops(prev => {
      const copy = [...prev];
      if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex < copy.length - 1) {
        if (incomingMode) {
          copy[insertAtIndex] = {
            ...copy[insertAtIndex],
            transportModeToNext: incomingMode
          };
        }
        copy.splice(insertAtIndex + 1, 0, newStop);
      } else {
        const lastIdx = Math.max(0, copy.length - 2);
        if (copy[lastIdx] && incomingMode) {
          copy[lastIdx] = {
            ...copy[lastIdx],
            transportModeToNext: incomingMode
          };
        }
        copy.splice(Math.max(1, copy.length - 1), 0, newStop);
      }
      return recalibrateLetters(copy);
    });

    setSelectedStopId(newId);
    showToast(incomingMode ? `Stockyard inserted via ${incomingMode}!` : 'Stockyard inserted! Please select transport mode.');
  };

  // Remove intermediate stop
  const handleRemoveStop = (id: string) => {
    setRouteStops(prev => {
      const targetIdx = prev.findIndex(s => s.id === id);
      if (targetIdx === 0 || targetIdx === prev.length - 1) {
        alert('The Starting Location and Ending Location are anchored to the Project and cannot be removed.');
        return prev;
      }
      const filtered = prev.filter(s => s.id !== id);
      return recalibrateLetters(filtered);
    });
    showToast('Intermediate stockyard removed.');
  };

  // Reorder intermediate stops
  const handleMoveStop = (index: number, direction: 'UP' | 'DOWN') => {
    if (direction === 'UP' && index <= 1) return;
    if (direction === 'DOWN' && index >= routeStops.length - 2) return;

    setRouteStops(prev => {
      const copy = [...prev];
      const targetIdx = direction === 'UP' ? index - 1 : index + 1;
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return recalibrateLetters(copy);
    });
  };

  // Bulk Supervisor Modal Open
  const handleOpenSupervisorModal = (preselectSupervisor?: string, preselectPhone?: string) => {
    if (preselectSupervisor) {
      setBulkSupervisorName(preselectSupervisor);
      setBulkSupervisorPhone(preselectPhone || '');
    }
    setBulkSelectedStopIds(routeStops.map(s => s.id));
    setIsSupervisorModalOpen(true);
  };

  const handleApplyBulkSupervisor = () => {
    if (!bulkSupervisorName) {
      alert('Please select a site engineer.');
      return;
    }
    setRouteStops(prev => prev.map(s => {
      if (bulkSelectedStopIds.includes(s.id)) {
        return {
          ...s,
          supervisor: bulkSupervisorName,
          supervisorPhone: bulkSupervisorPhone
        };
      }
      return s;
    }));
    setIsSupervisorModalOpen(false);
    showToast(`Assigned ${bulkSupervisorName} to ${bulkSelectedStopIds.length} stops!`);
  };

  // Publish or Save as Draft
  const handlePublishBlueprint = async (isDraft: boolean = false) => {
    if (!isDraft) {
      if (!selectedProjectId) {
        alert('Please select a Project Reference.');
        return;
      }
      if (!routeStops[0]?.name) {
        alert('Please specify a Starting Location.');
        return;
      }
      if (routeStops.length < 2) {
        alert('Please configure at least one Travel Leg and an Ending Location.');
        return;
      }
      if (!routeStops[routeStops.length - 1]?.name) {
        alert('Please specify an Ending Location.');
        return;
      }
      const unselectedMiddleStop = routeStops.slice(1, -1).find(s => !s.stockyardId && !s.name);
      if (unselectedMiddleStop) {
        alert(`Please select a stock yard for Location ${unselectedMiddleStop.sequenceLetter}.`);
        return;
      }
    }

    setSubmittingBlueprint(true);
    try {
      const generatedLegs = [];

      for (let i = 0; i < routeStops.length - 1; i++) {
        const curr = routeStops[i];
        const next = routeStops[i + 1];

        generatedLegs.push({
          legSequence: i + 1,
          legName: `Travel Leg ${i + 1}: ${curr.name} to ${next.name}`,
          originName: curr.name,
          originType: curr.locationType,
          destinationName: next.name,
          destinationType: next.locationType,
          transportMode: curr.transportModeToNext || 'Road',
          distanceKm: 0,
          estimatedTatHours: 0,
          transshipmentRequired: next.locationType === 'STOCKYARD',
          leadTransporter: curr.transportModeToNext === 'Rail' ? 'Indian Railways / DFCC' : 'InfraOps Road Fleet',
          isStockyard: next.locationType === 'STOCKYARD' || !!next.stockyardId,
          stockyardId: next.stockyardId || null,
          stockyardCode: next.stockyardCode || null,
          stockyardLocation: next.stockyardLocation || null,
          plannedMaterial: next.plannedMaterial || null,
          plannedQuantity: null,
          plannedUnit: 'MT'
        });
      }

      const startStop = routeStops[0];
      const endStop = routeStops[routeStops.length - 1];
      const finalCorridorName = selectedProjectName || 'Project Operations Route';

      const res = await apiFetch('/api/tenant/operations-corridors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          corridorCode: corridorCode || `CORR-BIZ-${Date.now().toString().slice(-4)}`,
          name: finalCorridorName,
          projectId: selectedProjectId,
          projectName: selectedProjectName,
          projectHead: projectHead,
          siteManager: siteManager,
          originSupervisor: startStop?.supervisor || '',
          originSupervisorPhone: startStop?.supervisorPhone || '',
          destinationSupervisor: endStop?.supervisor || '',
          destinationSupervisorPhone: endStop?.supervisorPhone || '',
          topologyType: topologyType,
          originSummary: startStop?.name || 'Starting Location',
          destinationSummary: endStop?.name || 'Ending Location',
          transshipmentHub: routeStops.slice(1, -1).map(s => s.name).join(' ➔ ') || 'Direct Dispatch Route',
          totalDistanceKm: 0,
          estimatedCycleTimeHours: 0,
          firebaseUid: currentUser?.uid,
          legs: generatedLegs,
          assets: [],
          transportModes: Array.from(new Set(generatedLegs.map(l => l.transportMode).filter(Boolean))),
          stops: routeStops,
          stockyardStops: routeStops.filter(s => s.locationType === 'STOCKYARD' || s.stockyardId),
          status: isDraft ? 'DRAFT' : 'ACTIVE'
        })
      });

      if (res.ok) {
        showToast(isDraft ? 'Transport Route saved as Draft!' : 'Transport Route Blueprint successfully published!');
        setIsCreateCorridorOpen(false);
        fetchCorridors(true);
      } else {
        const errData = await res.json();
        alert('Failed to save route: ' + (errData.error || 'Server error'));
      }
    } catch (err: any) {
      console.error(err);
      alert('Error saving route: ' + err.message);
    } finally {
      setSubmittingBlueprint(false);
    }
  };

  // Filtered corridors list for table
  const filteredCorridors = useMemo(() => {
    return corridors.filter(c => {
      const q = corridorSearch.toLowerCase().trim();
      const matchesSearch = !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.corridorCode || '').toLowerCase().includes(q) ||
        (c.projectName || '').toLowerCase().includes(q) ||
        (c.originSummary || '').toLowerCase().includes(q) ||
        (c.destinationSummary || '').toLowerCase().includes(q) ||
        (c.transshipmentHub || '').toLowerCase().includes(q);

      const matchesProject = corridorProjectFilter === 'ALL' || c.projectId === corridorProjectFilter || (c.projectName || '').toLowerCase() === corridorProjectFilter.toLowerCase();
      return matchesSearch && matchesProject;
    });
  }, [corridors, corridorSearch, corridorProjectFilter]);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-200">

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-xl border border-slate-700 animate-in slide-in-from-top-2">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* CORRIDORS DIRECTORY - TABLE VIEW */}
      {!isCreateCorridorOpen && (
        <div className="space-y-5">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00705a] flex items-center justify-center">
                  <Compass size={18} />
                </div>
                <h1 className="text-xl font-black text-slate-900 tracking-tight">Operations Corridors & Sketches</h1>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Project-based multi-modal transport routes connecting worksites, stockyards, and rail freight hubs.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => fetchCorridors(true)}
                className="p-2 text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                title="Refresh Corridors"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreateCorridorOpen(true);
                  if (projectsList.length > 0 && !selectedProjectId) {
                    handleProjectSelect(projectsList[0].project_id || projectsList[0].id.toString());
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#00705a] hover:bg-[#005a48] text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <Plus size={15} />
                <span>Design Operations Sketch</span>
              </button>
            </div>
          </div>

          {/* Search & Project Filter Controls */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={corridorSearch}
                onChange={e => setCorridorSearch(e.target.value)}
                placeholder="Search by project name, corridor code, worksite, or stockyard..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00705a]/20 focus:border-[#00705a]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={corridorProjectFilter}
                onChange={e => setCorridorProjectFilter(e.target.value)}
                className="w-full sm:w-64 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00705a]"
              >
                <option value="ALL">All Projects ({projectsList.length})</option>
                {projectsList.map(p => (
                  <option key={p.id} value={p.project_id || p.id.toString()}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Directory Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-400 text-xs">Loading corridor directory...</div>
            ) : filteredCorridors.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs space-y-2">
                <Compass className="w-8 h-8 mx-auto text-slate-300" />
                <div className="font-bold text-slate-600">No operations corridors found</div>
                <p className="text-[11px] text-slate-400">Click "Design Operations Sketch" above to create your first transport route.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-[10px] uppercase font-black text-slate-500 border-b border-slate-100 tracking-wider">
                    <tr>
                      <th className="p-3.5 pl-5">Project Name (Corridor Identity)</th>
                      <th className="p-3.5">Starting Location</th>
                      <th className="p-3.5">Ending Location</th>
                      <th className="p-3.5">Route Stops</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredCorridors.map(c => {
                      const isSelected = selectedCorridor?.id === c.id;
                      return (
                        <tr
                          key={c.id}
                          onClick={() => selectCorridor(c)}
                          className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${isSelected ? 'bg-emerald-50/40' : ''
                            }`}
                        >
                          <td className="p-3.5 pl-5">
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              <span>{c.name}</span>
                              {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#00705a]" />}
                            </div>
                            <div className="text-[10px] font-mono text-[#00705a] font-bold mt-0.5">
                              {c.corridorCode}
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-800 font-semibold truncate max-w-[160px]">
                            {c.originSummary || 'Starting Point'}
                          </td>
                          <td className="p-3.5 text-slate-800 font-semibold truncate max-w-[160px]">
                            {c.destinationSummary || 'Ending Point'}
                          </td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                              {c.legsCount || c.legs?.length || 1} Legs
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'DRAFT'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-[#00705a]'
                              }`}>
                              {c.status === 'DRAFT' ? 'Draft' : 'Active'}
                            </span>
                          </td>
                          <td className="p-3.5 pr-5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectCorridor(c);
                                setIsPreviewModalOpen(true);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold text-[#00705a] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            >
                              View Diagram
                            </button>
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
      )}

      {/* DESIGN OPERATIONS SKETCH STUDIO (CREATION WIZARD - 2 CLEAN STEPS) */}
      {isCreateCorridorOpen && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateCorridorOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer mr-1"
                  title="Back to Directory"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00705a] flex items-center justify-center">
                  <Compass size={18} />
                </div>
                <div>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight">Design Operations Sketch</h1>
                  <p className="text-xs text-slate-500">
                    Project-Based Multi-Modal Transport Route Flowchart & Supervisor Assigner
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handlePublishBlueprint(true)}
                disabled={submittingBlueprint}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => handlePublishBlueprint(false)}
                disabled={submittingBlueprint}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#00705a] hover:bg-[#005a48] text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
              >
                {submittingBlueprint ? <RefreshCw size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                <span>Publish Blueprint</span>
              </button>
            </div>
          </div>

          {/* STEP 1: PROJECT REFERENCE, DIVISION & CORRIDOR IDENTITY */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                <Building2 size={15} className="text-[#00705a]" />
                <span>Step 1: Project Reference & Corridor Identity</span>
              </div>
              <span className="text-[10px] font-bold text-[#00705a] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Step 1 of 2
              </span>
            </div>

            {existingCorridorForProject && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs flex items-center justify-between gap-3 font-medium">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <strong className="font-bold text-amber-950">Corridor Blueprint Already Active:</strong> An operations corridor (<strong>{existingCorridorForProject.corridorCode} - {existingCorridorForProject.name}</strong>) is already active for this project.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateCorridorOpen(false);
                    selectCorridor(existingCorridorForProject);
                  }}
                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-md shrink-0 transition-colors cursor-pointer text-[11px] uppercase tracking-wider"
                >
                  View Existing
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
              {/* Project Dropdown */}
              <div>
                <label className="font-bold text-slate-700 mb-1 block text-[11px]">
                  Select Project <span className="text-emerald-600">*</span>
                </label>
                <select
                  value={selectedProjectId}
                  onChange={e => handleProjectSelect(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#00705a] font-semibold text-slate-900 text-xs"
                >
                  {projectsList.map(p => {
                    const pVal = p.project_id || p.id.toString();
                    const alreadyExists = corridors.some(
                      c => String(c.projectId) === String(pVal) ||
                        (p.name && c.projectName && c.projectName.trim().toLowerCase() === p.name.trim().toLowerCase())
                    );
                    return (
                      <option key={p.id} value={pVal} disabled={alreadyExists}>
                        {p.project_id ? `[${p.project_id}] ` : ''}{p.name} {alreadyExists ? ' (Active Blueprint Exists)' : ''}
                      </option>
                    );
                  })}
                  {projectsList.length === 0 && (
                    <option value="">No projects available</option>
                  )}
                </select>
                <span className="text-[9px] text-slate-400 mt-0.5 block">
                  Anchors starting and ending worksite coordinates.
                </span>
              </div>

              {/* Corridor Blueprint Code (Auto-generated & Locked) */}
              <div>
                <label className="font-bold text-slate-700 mb-1 block text-[11px]">Corridor Blueprint Code</label>
                <div className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="flex items-center gap-1.5 font-mono text-[#0284c7] font-bold text-xs">
                    <Lock size={12} className="text-[#0284c7]" />
                    <span>{corridorCode || 'CORR-AUTO-GEN'}</span>
                  </div>
                  <span className="text-[9px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                    Auto-generated
                  </span>
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 block">
                  Locked operations blueprint identifier.
                </span>
              </div>

              {/* Project Head / Operations Lead */}
              <div>
                <label className="font-bold text-slate-700 mb-1 block text-[11px]">Project Head / Operations Lead</label>
                <select
                  value={projectHead}
                  onChange={e => setProjectHead(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#00705a] font-medium text-slate-900 text-xs"
                >
                  <option value="">-- Select Project Head / Lead --</option>
                  {teamList.map((m: any) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.designation || 'Lead'} · {m.mobile || ''})
                    </option>
                  ))}
                </select>
                <span className="text-[9px] text-slate-400 mt-0.5 block">
                  Oversees entire corridor execution and compliance.
                </span>
              </div>
            </div>
          </div>

          {/* STEP 2: BUILD YOUR ROUTE */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-2.5">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                  <Compass size={15} className="text-[#00705a]" />
                  <span>Step 2: Build Your Route (Sequential Flowchart Diagram)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Sequential Route: Mode & Activity ➔ Dynamic Stockyards / Worksites ➔ Assigned Supervisor.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <span className="text-[10px] font-bold text-[#00705a] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Step 2 of 2
                </span>

                {/* Site Engineer Bulk Action */}
                <button
                  type="button"
                  onClick={() => handleOpenSupervisorModal()}
                  className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#00705a] border border-emerald-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                  title="Assign Site Engineer to all or multiple stops"
                >
                  <UserPlus size={12} />
                  <span>Assign Site Engineer</span>
                </button>

                {/* Add Intermediate Stop Action */}
                {insertingModeAtIndex === 'TOP' ? (
                  <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-300 shadow-sm animate-in fade-in">
                    <span className="text-[9px] font-bold text-slate-600">Add via:</span>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddStop(undefined, 'Road');
                        setInsertingModeAtIndex(null);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 bg-[#00705a] hover:bg-[#005a48] text-white rounded text-[10px] font-bold cursor-pointer"
                    >
                      <Truck size={10} />
                      <span>Road</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddStop(undefined, 'Rail');
                        setInsertingModeAtIndex(null);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-[10px] font-bold cursor-pointer"
                    >
                      <Train size={10} />
                      <span>Rail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsertingModeAtIndex(null)}
                      className="text-slate-400 hover:text-slate-600 text-[10px] px-1 cursor-pointer"
                      title="Cancel"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInsertingModeAtIndex('TOP')}
                    className="flex items-center gap-1 px-2.5 py-1 bg-[#00705a] hover:bg-[#005a48] text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    <Warehouse size={12} />
                    <span>+ Add Stockyard</span>
                  </button>
                )}
              </div>
            </div>

            {/* ROUTE VISUAL FLOWCHART DIAGRAM BANNER (CLEAN NEUTRAL ONE-LINE VIEW) */}
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 relative">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Activity size={12} className="text-[#00705a]" />
                  <span>Route Flowchart ({routeStops.length} Locations · {corridorLegsSummary.length} Travel Legs)</span>
                </span>
                
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-slate-400 font-medium hidden sm:inline">Click node to highlight · Toggle Road/Rail on connectors</span>
                  {/* Left & Right Scroll Navigation Buttons */}
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => scrollContainer(flowchartScrollRef, 'left')}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                      title="Scroll Left"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollContainer(flowchartScrollRef, 'right')}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                      title="Scroll Right"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* One-Line Flow Layout */}
              <div ref={flowchartScrollRef} className="w-full overflow-x-auto pb-1 scrollbar-none scroll-smooth">
                <div className="flex items-center gap-3 min-w-max py-1 px-0.5">
                    {routeStops.map((stop, index) => {
                      const isFirst = index === 0;
                      const isLast = index === routeStops.length - 1;
                      const isSelected = stop.id === selectedStopId;

                      return (
                        <React.Fragment key={stop.id}>
                          {/* Compact Node Chip (Comfortable Width - Never Stretches) */}
                          <div
                            onClick={() => setSelectedStopId(stop.id)}
                            className={`w-[165px] shrink-0 p-2.5 rounded-xl border transition-all cursor-pointer ${isSelected
                                ? 'bg-white border-[#00705a] ring-2 ring-[#00705a]/20 shadow-xs'
                                : 'bg-white hover:border-slate-300 border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="w-4 h-4 rounded-full bg-slate-900 text-white font-black text-[9px] flex items-center justify-center font-mono shrink-0">
                                {stop.sequenceLetter}
                              </span>
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 truncate">
                                {isFirst ? 'Origin' : isLast ? 'Destination' : 'Stockyard'}
                              </span>
                            </div>

                            <div className={`font-bold text-[11px] truncate ${!stop.name ? 'text-amber-600 italic' : 'text-slate-900'}`} title={stop.name || 'Select a stock yard'}>
                              {stop.name || 'Select stock yard...'}
                            </div>

                            <div className="text-[9px] text-slate-500 truncate mt-1 flex items-center justify-between border-t border-slate-100 pt-1">
                              <span>{isFirst ? 'Worksite' : isLast ? 'Worksite' : 'Hub'}</span>
                              {stop.supervisor ? (
                                <span className="text-slate-800 font-semibold truncate ml-1">{stop.supervisor}</span>
                              ) : (
                                <span className="text-slate-400 italic">No engineer</span>
                              )}
                            </div>
                          </div>

                          {/* Inline Connector between Nodes */}
                          {!isLast && (
                            <div className="flex flex-col items-center justify-center shrink-0 px-1 relative group">
                              {/* Transit Mode on Route - SELECT MODE or 1-CLICK TOGGLE */}
                              {!stop.transportModeToNext ? (
                                <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded-full border border-amber-300 shadow-2xs animate-pulse">
                                  <span className="text-[7.5px] font-black uppercase text-amber-800">Select:</span>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStop(stop.id, { transportModeToNext: 'Road' })}
                                    className="px-1.5 py-0.2 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-[#00705a] border border-emerald-300 rounded-full text-[8px] font-bold cursor-pointer transition-all flex items-center gap-0.5"
                                  >
                                    <Truck size={8} />
                                    <span>Road</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStop(stop.id, { transportModeToNext: 'Rail' })}
                                    className="px-1.5 py-0.2 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-800 border border-amber-300 rounded-full text-[8px] font-bold cursor-pointer transition-all flex items-center gap-0.5"
                                  >
                                    <Train size={8} />
                                    <span>Rail</span>
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleMode(stop.id)}
                                  className={`text-[8.5px] font-extrabold flex items-center gap-1 px-2 py-0.5 rounded-full border transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 ${
                                    stop.transportModeToNext === 'Rail'
                                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                      : 'bg-emerald-50 hover:bg-emerald-100 text-[#00705a] border-emerald-300'
                                  }`}
                                  title={`Leg ${index + 1}: Currently ${stop.transportModeToNext}. Click to toggle to ${stop.transportModeToNext === 'Rail' ? 'Road' : 'Rail'}`}
                                >
                                  {stop.transportModeToNext === 'Rail' ? (
                                    <Train size={9} className="text-amber-700" />
                                  ) : (
                                    <Truck size={9} className="text-emerald-700" />
                                  )}
                                  <span>{stop.transportModeToNext}</span>
                                  <ArrowRightLeft size={7} className="text-slate-400 opacity-80" />
                                </button>
                              )}

                              <div className="flex items-center my-0.5">
                                <div className={`h-0.5 w-4 ${
                                  !stop.transportModeToNext
                                    ? 'border-t-2 border-dashed border-slate-300'
                                    : stop.transportModeToNext === 'Rail'
                                      ? 'border-t-2 border-dashed border-amber-500'
                                      : 'bg-emerald-600'
                                }`} />
                                <ArrowRight size={10} className={
                                  !stop.transportModeToNext
                                    ? 'text-slate-400'
                                    : stop.transportModeToNext === 'Rail'
                                      ? 'text-amber-600'
                                      : 'text-emerald-700'
                                } />
                              </div>

                              {/* Mode of Transport Selection Prompted ONLY After Clicking Insert */}
                              {insertingModeAtIndex === index ? (
                                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-300 shadow-md animate-in fade-in">
                                  <span className="text-[8px] font-bold text-slate-500">Insert:</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleAddStop(index, 'Road');
                                      setInsertingModeAtIndex(null);
                                    }}
                                    className="flex items-center gap-0.5 px-1.5 py-0.5 bg-[#00705a] hover:bg-[#005a48] text-white rounded text-[8px] font-bold cursor-pointer transition-colors"
                                    title="Incoming Leg: Road"
                                  >
                                    <Truck size={8} />
                                    <span>Road</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleAddStop(index, 'Rail');
                                      setInsertingModeAtIndex(null);
                                    }}
                                    className="flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-700 hover:bg-amber-800 text-white rounded text-[8px] font-bold cursor-pointer transition-colors"
                                    title="Incoming Leg: Rail"
                                  >
                                    <Train size={8} />
                                    <span>Rail</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInsertingModeAtIndex(null)}
                                    className="text-slate-400 hover:text-slate-600 text-[9px] px-0.5 cursor-pointer"
                                    title="Cancel"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setInsertingModeAtIndex(index)}
                                  className="text-[7.5px] font-bold text-slate-500 hover:text-[#00705a] hover:bg-white px-1.5 py-0.2 rounded border border-slate-200 hover:border-slate-300 cursor-pointer transition-all"
                                  title="Insert Stockyard between these locations"
                                >
                                  + Insert
                                </button>
                              )}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* CLEAN SEQUENTIAL ROUTE CONFIGURATION - SIDE BY SIDE */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-900">
                    Station Configuration ({routeStops.length} Locations Side-by-Side)
                  </span>

                  {/* Add Stockyard: Mode Selection Revealed After Clicking Add */}
                {/* Add Stockyard & Left/Right Scroll Controls */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs mr-1">
                    <button
                      type="button"
                      onClick={() => scrollContainer(stationsScrollRef, 'left')}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                      title="Scroll Left"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollContainer(stationsScrollRef, 'right')}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                      title="Scroll Right"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>

                  {insertingModeAtIndex === 'SIDE_BY_SIDE' ? (
                    <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-300 shadow-sm animate-in fade-in">
                      <span className="text-[9px] font-bold text-slate-600">Add via:</span>
                      <button
                        type="button"
                        onClick={() => {
                          handleAddStop(undefined, 'Road');
                          setInsertingModeAtIndex(null);
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 bg-[#00705a] hover:bg-[#005a48] text-white rounded text-[10px] font-bold cursor-pointer"
                      >
                        <Truck size={10} />
                        <span>Road</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleAddStop(undefined, 'Rail');
                          setInsertingModeAtIndex(null);
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-[10px] font-bold cursor-pointer"
                      >
                        <Train size={10} />
                        <span>Rail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsertingModeAtIndex(null)}
                        className="text-slate-400 hover:text-slate-600 text-[10px] px-1 cursor-pointer"
                        title="Cancel"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setInsertingModeAtIndex('SIDE_BY_SIDE')}
                      className="flex items-center gap-1 px-2.5 py-1 bg-[#00705a] hover:bg-[#005a48] text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>+ Add Stockyard</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Side by Side Horizontal Scrollable Row for Locations */}
              <div ref={stationsScrollRef} className="w-full overflow-x-auto pb-2 pt-1 scrollbar-none scroll-smooth">
                <div className="flex items-stretch gap-3.5 min-w-max px-0.5">
                      {routeStops.map((stop, sIdx) => {
                        const isFirst = sIdx === 0;
                        const isLast = sIdx === routeStops.length - 1;
                        const isMiddle = !isFirst && !isLast;

                        return (
                          <div
                            key={stop.id}
                            className="w-[320px] shrink-0 bg-white rounded-xl border border-slate-200 shadow-2xs p-3 space-y-2.5 flex flex-col justify-between hover:border-slate-300 transition-all"
                          >
                            {/* Card Header */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1 border-b border-slate-100 pb-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-black text-[9px] flex items-center justify-center font-mono shrink-0">
                                    {stop.sequenceLetter}
                                  </span>
                                  <span className="text-xs font-black text-slate-900">
                                    Stop {stop.sequenceLetter}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1">
                                  <span className="text-[8px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                    {isFirst ? 'Origin (Default)' : isLast ? 'Destination (Default)' : 'Stockyard (Unload & Load)'}
                                  </span>

                                  {isMiddle && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveStop(stop.id)}
                                      className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                      title="Remove this Intermediate Stockyard"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Location Details / Dropdown */}
                              {isMiddle ? (
                                <div className="space-y-2 pt-1">
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-700 block mb-1">
                                      Select Stockyard Hub: <span className="text-emerald-600">*</span>
                                    </label>
                                    <select
                                      value={stop.stockyardId?.toString() || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const y = stockyardsList.find(item => item.id.toString() === val || item.yardName === val);
                                        if (y) {
                                          fetchStockPointsForYard(y.id);
                                          handleUpdateStop(stop.id, {
                                            name: y.yardName,
                                            locationType: 'STOCKYARD',
                                            stockyardId: y.id,
                                            stockyardCode: y.yardCode || `YRD-${y.id}`,
                                            stockyardLocation: y.location,
                                            stockPointId: undefined,
                                            stockPointCode: undefined,
                                            stockPointName: undefined
                                          });
                                        } else {
                                          handleUpdateStop(stop.id, {
                                            name: '',
                                            stockyardId: undefined,
                                            stockyardCode: undefined,
                                            stockyardLocation: undefined,
                                            stockPointId: undefined,
                                            stockPointCode: undefined,
                                            stockPointName: undefined
                                          });
                                        }
                                      }}
                                      className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900 font-semibold text-xs focus:ring-1 focus:ring-[#00705a] focus:bg-white"
                                    >
                                      <option value="">Select a stock yard</option>
                                      {stockyardsList.map(y => (
                                        <option key={`yard-${y.id}`} value={y.id.toString()}>
                                          {y.yardName} ({y.yardCode || `YRD-${y.id}`})
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  {/* Optional Stockpoint Sub-Selection */}
                                  {stop.stockyardId && (
                                    <div className="space-y-1 pt-1.5 border-t border-slate-100">
                                      <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-bold text-slate-700 block">
                                          Select Stockpoint / Siding Bay: <span className="text-slate-400 font-normal">(Optional)</span>
                                        </label>
                                        {stop.stockPointId && (
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateStop(stop.id, {
                                              stockPointId: undefined,
                                              stockPointCode: undefined,
                                              stockPointName: undefined
                                            })}
                                            className="text-[9px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                                          >
                                            Clear
                                          </button>
                                        )}
                                      </div>
                                      <select
                                        value={stop.stockPointId?.toString() || ''}
                                        onFocus={() => {
                                          if (stop.stockyardId) fetchStockPointsForYard(stop.stockyardId);
                                        }}
                                        onChange={(e) => {
                                          const spId = e.target.value;
                                          const availableSps = yardStockPoints[String(stop.stockyardId)] || [];
                                          const foundSp = availableSps.find((sp: any) => sp.id?.toString() === spId);
                                          if (foundSp) {
                                            handleUpdateStop(stop.id, {
                                              stockPointId: foundSp.id,
                                              stockPointCode: foundSp.stockPointCode || foundSp.rackCode,
                                              stockPointName: foundSp.stockPointName || foundSp.rackName
                                            });
                                          } else {
                                            handleUpdateStop(stop.id, {
                                              stockPointId: undefined,
                                              stockPointCode: undefined,
                                              stockPointName: undefined
                                            });
                                          }
                                        }}
                                        className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900 font-semibold text-xs focus:ring-1 focus:ring-[#00705a] focus:bg-white"
                                      >
                                        <option value="">-- All / General Yard Area (Optional) --</option>
                                        {(yardStockPoints[String(stop.stockyardId)] || []).map((sp: any) => (
                                          <option key={`sp-${sp.id}`} value={sp.id?.toString()}>
                                            [{sp.stockPointCode || sp.rackCode || `SP-${sp.id}`}] {sp.stockPointName || sp.rackName} {sp.locationType ? `(${sp.locationType})` : ''}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="space-y-0.5 pt-1">
                                  <div className="text-[10px] font-bold text-slate-500">
                                    {isFirst ? 'Project Starting Site:' : 'Project Ending Site:'}
                                  </div>
                                  <div className="text-xs font-bold text-slate-900 truncate" title={stop.name}>
                                    {stop.name}
                                  </div>
                                  <div className="text-[9px] text-slate-400">
                                    Anchored to selected project
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Site Engineer Selection */}
                            <div className="pt-2 border-t border-slate-100 space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                                <span className="flex items-center gap-1">
                                  <UserCheck size={12} className="text-[#00705a]" />
                                  <span>Site Engineer:</span>
                                </span>
                                {stop.supervisor && routeStops.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleApplyBulkSupervisor(stop.supervisor, stop.supervisorPhone)}
                                    className="text-[9px] font-bold text-[#00705a] hover:underline cursor-pointer"
                                  >
                                    Apply to All
                                  </button>
                                )}
                              </div>
                              <select
                                value={stop.supervisor || ''}
                                onChange={(e) => {
                                  const m = teamList.find(t => t.name === e.target.value);
                                  handleUpdateStop(stop.id, {
                                    supervisor: e.target.value,
                                    supervisorPhone: m?.mobile || m?.phone || ''
                                  });
                                }}
                                className="w-full py-1 px-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900 font-medium text-xs focus:ring-1 focus:ring-[#00705a]"
                              >
                                <option value="">-- Choose Site Engineer --</option>
                                {teamList.map((m: any) => (
                                  <option key={m.id} value={m.name}>
                                    {m.name} ({m.designation || 'Site Engineer'})
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* MANDATORY CAPTURE FIELDS (CHECKBOX SPECIFICATION FOR SITE SUPERVISOR) */}
                            {(() => {
                              const incomingMode = sIdx > 0 ? routeStops[sIdx - 1]?.transportModeToNext : undefined;
                              const outgoingMode = stop.transportModeToNext;
                              const activeTab = isMiddle ? (stockyardOpTabs[stop.id] || 'UNLOAD') : (isFirst ? 'LOAD' : 'UNLOAD');
                              const isUnloadingOp = isMiddle ? (activeTab === 'UNLOAD') : !isFirst;
                              const currentMode = isUnloadingOp ? incomingMode : outgoingMode;
                              const activeProtocol: StationCaptureProtocol = (isUnloadingOp ? (stop.unloadingProtocol || stop.captureProtocol) : stop.captureProtocol) || {};

                              return (
                                <div className="pt-2.5 border-t border-slate-100 space-y-2">
                                  {/* Section Header */}
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      <CheckSquare size={13} className="text-[#0284C7]" />
                                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-800">
                                        Fields to Capture:
                                      </span>
                                    </div>
                                  </div>

                                  {/* Stockyard Inward / Outward Tab Switcher or Fixed Operation Banner */}
                                  {isMiddle ? (
                                    <div className="flex rounded-md p-0.5 bg-slate-100 border border-slate-200 text-[10px] font-bold">
                                      <button
                                        type="button"
                                        onClick={() => setStockyardOpTabs(prev => ({ ...prev, [stop.id]: 'UNLOAD' }))}
                                        className={`flex-1 py-1 px-1.5 rounded transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                                          activeTab === 'UNLOAD'
                                            ? 'bg-white text-slate-900 shadow-2xs font-extrabold border border-slate-200/80'
                                            : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                      >
                                        <span>📥 Inward Unload</span>
                                        <span className={`text-[8.5px] px-1 py-0.2 rounded font-black uppercase ${
                                          incomingMode === 'Rail'
                                            ? 'bg-amber-100 text-amber-800'
                                            : incomingMode === 'Road'
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : 'bg-slate-200 text-slate-600'
                                        }`}>
                                          {incomingMode || 'Select Mode'}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setStockyardOpTabs(prev => ({ ...prev, [stop.id]: 'LOAD' }))}
                                        className={`flex-1 py-1 px-1.5 rounded transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                                          activeTab === 'LOAD'
                                            ? 'bg-white text-slate-900 shadow-2xs font-extrabold border border-slate-200/80'
                                            : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                      >
                                        <span>📤 Outward Load</span>
                                        <span className={`text-[8.5px] px-1 py-0.2 rounded font-black uppercase ${
                                          outgoingMode === 'Rail'
                                            ? 'bg-amber-100 text-amber-800'
                                            : outgoingMode === 'Road'
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : 'bg-slate-200 text-slate-600'
                                        }`}>
                                          {outgoingMode || 'Select Mode'}
                                        </span>
                                      </button>
                                    </div>
                                  ) : isFirst ? (
                                    <div className={`flex items-center justify-between text-[9px] font-bold px-2 py-1 rounded border ${
                                      outgoingMode === 'Road'
                                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-800'
                                        : outgoingMode === 'Rail'
                                          ? 'bg-amber-50 border-amber-200/70 text-amber-800'
                                          : 'bg-slate-100 border-slate-200 text-slate-700'
                                    }`}>
                                      <span>📤 Outward Loading</span>
                                      <span className="uppercase font-black tracking-wide">
                                        {outgoingMode ? `${outgoingMode} Mode` : 'Mode Not Selected'}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className={`flex items-center justify-between text-[9px] font-bold px-2 py-1 rounded border ${
                                      incomingMode === 'Road'
                                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-800'
                                        : incomingMode === 'Rail'
                                          ? 'bg-amber-50 border-amber-200/70 text-amber-800'
                                          : 'bg-slate-100 border-slate-200 text-slate-700'
                                    }`}>
                                      <span>📥 Inward Unloading</span>
                                      <span className="uppercase font-black tracking-wide">
                                        {incomingMode ? `${incomingMode} Mode` : 'Mode Not Selected'}
                                      </span>
                                    </div>
                                  )}

                                  {/* Grouped Checkbox Sections (STRICTLY MODE FILTERED) */}
                                  <div className="space-y-2 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/80 text-[10.5px]">
                                    {!currentMode ? (
                                      <div className="p-3 bg-white rounded-md border border-dashed border-amber-300 text-center space-y-1.5">
                                        <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 flex items-center justify-center gap-1">
                                          <AlertCircle size={12} className="text-amber-600" />
                                          <span>Select Mode of Transport</span>
                                        </div>
                                        <p className="text-[9.5px] text-slate-500">
                                          Please select Road or Rail on the Route Flowchart connector above:
                                        </p>
                                        <div className="flex items-center justify-center gap-2 pt-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const targetStopId = isUnloadingOp ? routeStops[sIdx - 1]?.id : stop.id;
                                              if (targetStopId) handleUpdateStop(targetStopId, { transportModeToNext: 'Road' });
                                            }}
                                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-[#00705a] border border-emerald-300 rounded text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                                          >
                                            <Truck size={10} />
                                            <span>Select Road</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const targetStopId = isUnloadingOp ? routeStops[sIdx - 1]?.id : stop.id;
                                              if (targetStopId) handleUpdateStop(targetStopId, { transportModeToNext: 'Rail' });
                                            }}
                                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-700 hover:text-white text-amber-900 border border-amber-300 rounded text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                                          >
                                            <Train size={10} />
                                            <span>Select Rail</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5">
                                        {(() => {
                                          const renderSectionAccordion = (
                                            sectionKey: string,
                                            title: string,
                                            IconComp: any,
                                            mode: 'Road' | 'Rail' | 'Both',
                                            builtInItems: React.ReactNode,
                                            accentClass = 'text-slate-600'
                                          ) => {
                                            const expanded = isAccordionOpen(stop.id, sectionKey);
                                            const libFields = libraryCaptureFields.filter(
                                              lf =>
                                                lf.section_key === sectionKey &&
                                                (lf.transport_mode === 'Both' || lf.transport_mode === currentMode) &&
                                                (!lf.operation_type ||
                                                  lf.operation_type === 'Both' ||
                                                  (isUnloadingOp ? lf.operation_type === 'Inward' : lf.operation_type === 'Outward'))
                                            );
                                            const localSectionFields = (stop.customFields || []).filter(
                                              cf => cf.sectionKey === sectionKey
                                            );
                                            const isAddingHere =
                                              inlineAddTarget?.stopId === stop.id &&
                                              inlineAddTarget?.sectionKey === sectionKey &&
                                              inlineAddTarget?.isUnloadingOp === isUnloadingOp;

                                            return (
                                              <div
                                                key={sectionKey}
                                                className="bg-white rounded-lg border border-slate-200/80 overflow-hidden"
                                              >
                                                {/* Accordion Header */}
                                                <button
                                                  type="button"
                                                  onClick={() => toggleAccordion(stop.id, sectionKey)}
                                                  className="w-full flex items-center justify-between px-2.5 py-1.5 bg-slate-50/90 hover:bg-slate-100/80 transition-colors cursor-pointer"
                                                >
                                                  <div className={`text-[9.5px] font-black uppercase tracking-wide flex items-center gap-1.5 ${accentClass}`}>
                                                    <span>{title}</span>
                                                    {(libFields.length > 0 || localSectionFields.length > 0) && (
                                                      <span className="px-1 py-0.2 rounded bg-emerald-100 text-[#00705a] text-[8px] font-bold normal-case">
                                                        +{libFields.length + localSectionFields.length}
                                                      </span>
                                                    )}
                                                  </div>
                                                  {expanded ? (
                                                    <ChevronDown size={13} className="text-slate-400" />
                                                  ) : (
                                                    <ChevronRight size={13} className="text-slate-400" />
                                                  )}
                                                </button>

                                                {/* Accordion Body */}
                                                {expanded && (
                                                  <div className="p-2 space-y-1.5 border-t border-slate-100">
                                                    {libraryCaptureFields.length === 0 && builtInItems}

                                                    {/* Visible Global, Built-in & Company Library Fields for this Section */}
                                                    {libFields.map(lf => {
                                                      const defaultVal = lf.effective_default ?? lf.is_default_checked;
                                                      const isChecked =
                                                        activeProtocol[lf.field_key] !== undefined
                                                          ? !!activeProtocol[lf.field_key]
                                                          : defaultVal;
                                                      const isBuiltIn = lf.created_by === 'SYSTEM_DEFAULT';
                                                      return (
                                                        <label
                                                          key={`lib-${lf.id}`}
                                                          className="flex items-center justify-between gap-1.5 cursor-pointer text-slate-700 hover:text-slate-900 select-none"
                                                          title={lf.placeholder ? `Placeholder: ${lf.placeholder}` : undefined}
                                                        >
                                                          <div className="flex items-center gap-2 min-w-0">
                                                            <input
                                                              type="checkbox"
                                                              checked={isChecked}
                                                              onChange={() =>
                                                                handleProtocolToggle(stop.id, lf.field_key as any, isUnloadingOp)
                                                              }
                                                              className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                            />
                                                            <span className={`truncate ${isBuiltIn ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}`}>
                                                              {lf.field_label}
                                                            </span>
                                                          </div>
                                                          {!isBuiltIn && (
                                                            <div className="flex items-center gap-1 shrink-0">
                                                              <span className="text-[8px] px-1 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200 uppercase">
                                                                {lf.capture_type === 'mixed' ? 'Mix' : lf.capture_type}
                                                              </span>
                                                              <span className={`text-[8px] px-1 py-0.2 rounded font-bold ${
                                                                lf.scope === 'GLOBAL'
                                                                  ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                                  : 'bg-emerald-50 text-[#00705a] border border-emerald-200'
                                                              }`}>
                                                                {lf.scope === 'GLOBAL' ? 'Global' : 'Co.'}
                                                              </span>
                                                            </div>
                                                          )}
                                                        </label>
                                                      );
                                                    })}

                                                    {/* Station-local custom fields added to this section */}
                                                    {localSectionFields.map(cf => (
                                                      <div key={cf.id} className="flex items-center justify-between gap-1">
                                                        <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none flex-1 truncate">
                                                          <input
                                                            type="checkbox"
                                                            checked={cf.enabled}
                                                            onChange={() => handleToggleCustomField(stop.id, cf.id)}
                                                            className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                          />
                                                          <span className="truncate font-medium text-slate-800">{cf.name}</span>
                                                        </label>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                          {cf.captureType && (
                                                            <span className="text-[8px] px-1 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200 uppercase">
                                                              {cf.captureType === 'mixed' ? 'Mix' : cf.captureType}
                                                            </span>
                                                          )}
                                                          <button
                                                            type="button"
                                                            onClick={() => handleRemoveCustomField(stop.id, cf.id)}
                                                            className="text-slate-300 hover:text-red-500 p-0.5 cursor-pointer"
                                                            title="Remove"
                                                          >
                                                            <X size={10} />
                                                          </button>
                                                        </div>
                                                      </div>
                                                    ))}

                                                    {/* Inline "+ Add Field" Button or Form inside Accordion */}
                                                    <div className="pt-1 border-t border-slate-100">
                                                      {isAddingHere ? (
                                                        <div className="p-2 bg-slate-50 rounded-md border border-emerald-200 space-y-1.5">
                                                          <div className="flex items-center justify-between">
                                                            <span className="text-[9px] font-black uppercase text-[#00705a]">
                                                              Add Field to {title}
                                                            </span>
                                                            <button
                                                              type="button"
                                                              onClick={() => setInlineAddTarget(null)}
                                                              className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                                            >
                                                              <X size={11} />
                                                            </button>
                                                          </div>

                                                          <input
                                                            type="text"
                                                            placeholder="Field Name * (e.g. Chassis No)"
                                                            value={inlineFieldName}
                                                            onChange={e => setInlineFieldName(e.target.value)}
                                                            className="w-full py-1 px-2 text-[10px] bg-white border border-slate-200 rounded focus:border-[#00705a] focus:outline-none text-slate-900"
                                                          />

                                                          <select
                                                            value={inlineCaptureType}
                                                            onChange={e => setInlineCaptureType(e.target.value as any)}
                                                            className="w-full py-1 px-2 text-[10px] bg-white border border-slate-200 rounded focus:border-[#00705a] focus:outline-none text-slate-800 font-medium"
                                                          >
                                                            <option value="mixed">Mixed (Letters, Numbers & Symbols)</option>
                                                            <option value="number">Number Only (0-9)</option>
                                                            <option value="text">Name / Text Only</option>
                                                            <option value="date">Date / Time</option>
                                                          </select>

                                                          <input
                                                            type="text"
                                                            placeholder="Placeholder (Optional)"
                                                            value={inlinePlaceholder}
                                                            onChange={e => setInlinePlaceholder(e.target.value)}
                                                            className="w-full py-1 px-2 text-[10px] bg-white border border-slate-200 rounded focus:border-[#00705a] focus:outline-none text-slate-900"
                                                          />

                                                          <label className="flex items-center gap-1.5 cursor-pointer text-[9.5px] text-slate-600 select-none">
                                                            <input
                                                              type="checkbox"
                                                              checked={inlineSaveToCompany}
                                                              onChange={e => setInlineSaveToCompany(e.target.checked)}
                                                              className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                            />
                                                            <span>Save for entire Company</span>
                                                          </label>

                                                          <div className="flex items-center gap-1.5 pt-0.5">
                                                            <button
                                                              type="button"
                                                              disabled={inlineSubmitting || !inlineFieldName.trim()}
                                                              onClick={handleInlineAddField}
                                                              className="flex-1 py-1 bg-[#00705a] hover:bg-[#005a48] disabled:opacity-40 text-white rounded text-[10px] font-bold cursor-pointer transition-colors"
                                                            >
                                                              {inlineSubmitting ? 'Adding...' : 'Add Field'}
                                                            </button>
                                                            <button
                                                              type="button"
                                                              onClick={() => setInlineAddTarget(null)}
                                                              className="px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-semibold cursor-pointer hover:bg-slate-100"
                                                            >
                                                              Cancel
                                                            </button>
                                                          </div>
                                                        </div>
                                                      ) : (
                                                        <button
                                                          type="button"
                                                          onClick={() => {
                                                            setInlineAddTarget({
                                                              stopId: stop.id,
                                                              sectionKey,
                                                              mode,
                                                              isUnloadingOp
                                                            });
                                                            setInlineFieldName('');
                                                            setInlinePlaceholder('');
                                                            setInlineCaptureType('mixed');
                                                            setInlineSaveToCompany(true);
                                                          }}
                                                          className="w-full py-1 px-2 text-[9.5px] font-bold text-[#00705a] hover:bg-emerald-50 rounded border border-dashed border-emerald-300/80 flex items-center justify-center cursor-pointer transition-colors"
                                                        >
                                                          <span>+ Add Field</span>
                                                        </button>
                                                      )}
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          };

                                          return (
                                            <>
                                              {currentMode === 'Road' && (
                                                <>
                                                  {renderSectionAccordion(
                                                    'vehicle_driver',
                                                    'Vehicle & Driver',
                                                    Truck,
                                                    'Road',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureVehicleNo}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureVehicleNo', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className="font-semibold text-slate-900">Vehicle Number</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureVehicleCount}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureVehicleCount', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>No. of Vehicles</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-amber-800 hover:text-amber-950 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.prohibitTemporaryVehicles}
                                                          onChange={() => handleProtocolToggle(stop.id, 'prohibitTemporaryVehicles', isUnloadingOp)}
                                                          className="rounded text-amber-600 focus:ring-amber-500"
                                                        />
                                                        <span className="font-bold">Allow Temporary Vehicles</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.requireHeavyEquipment}
                                                          onChange={() => handleProtocolToggle(stop.id, 'requireHeavyEquipment', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Required Heavy Equipment (Crane / Hydra)</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureDriverDetails}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureDriverDetails', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Driver Name & Phone</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureSpeedometer}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureSpeedometer', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Speedometer / Odometer</span>
                                                      </label>
                                                    </>
                                                  )}

                                                  {renderSectionAccordion(
                                                    'weight_dimensions',
                                                    'Weight & Dimensions',
                                                    Scale,
                                                    'Road',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureWeighbridgeWeights}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureWeighbridgeWeights', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className="font-semibold text-slate-900">Weighbridge (Gross & Tare)</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureDimensions}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureDimensions', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Dimensions (L × W × H)</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureEwayBill}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureEwayBill', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>E-Way Bill No. & Date</span>
                                                      </label>
                                                    </>
                                                  )}

                                                  {renderSectionAccordion(
                                                    'timestamps',
                                                    'Timestamps',
                                                    Clock,
                                                    'Road',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordGateInTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordGateInTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className={isUnloadingOp ? 'font-bold text-emerald-800' : ''}>Gate-In Time</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordGateOutTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordGateOutTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className={!isUnloadingOp ? 'font-bold text-emerald-800' : ''}>Gate-Out Time</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordTurnaroundTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordTurnaroundTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Turnaround Time (TAT)</span>
                                                      </label>
                                                    </>
                                                  )}
                                                </>
                                              )}

                                              {currentMode === 'Rail' && (
                                                <>
                                                  {renderSectionAccordion(
                                                    'rakes_wagons',
                                                    'Rakes & Wagons',
                                                    Train,
                                                    'Rail',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureRakeDetails}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureRakeDetails', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className="font-semibold text-slate-900">Rake Numbers & Count</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureWagonNumbers}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureWagonNumbers', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Wagon Numbers & Count</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureRailReceipt}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureRailReceipt', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Railway Receipt (RR) No.</span>
                                                      </label>
                                                    </>,
                                                    'text-amber-700'
                                                  )}

                                                  {renderSectionAccordion(
                                                    'siding_weighbridge',
                                                    'Siding Weighbridge',
                                                    Scale,
                                                    'Rail',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureWeighbridgeWeights}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureWeighbridgeWeights', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className="font-semibold text-slate-900">Rail Weighbridge Weight</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.captureEwayBill}
                                                          onChange={() => handleProtocolToggle(stop.id, 'captureEwayBill', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Waybill / RR Document</span>
                                                      </label>
                                                    </>
                                                  )}

                                                  {renderSectionAccordion(
                                                    'siding_timestamps',
                                                    'Siding Timestamps',
                                                    Clock,
                                                    'Rail',
                                                    <>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordGateInTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordGateInTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className={isUnloadingOp ? 'font-bold text-amber-800' : ''}>Placement Time</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordGateOutTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordGateOutTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span className={!isUnloadingOp ? 'font-bold text-amber-800' : ''}>Release Time</span>
                                                      </label>
                                                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                        <input
                                                          type="checkbox"
                                                          checked={!!activeProtocol.recordTurnaroundTime}
                                                          onChange={() => handleProtocolToggle(stop.id, 'recordTurnaroundTime', isUnloadingOp)}
                                                          className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                        />
                                                        <span>Siding TAT / Demurrage Time</span>
                                                      </label>
                                                    </>
                                                  )}
                                                </>
                                              )}

                                              {renderSectionAccordion(
                                                'labour_helpers',
                                                'Labour / Helpers',
                                                Users,
                                                'Both',
                                                <>
                                                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                    <input
                                                      type="checkbox"
                                                      checked={!!activeProtocol.captureLabourCount}
                                                      onChange={() => handleProtocolToggle(stop.id, 'captureLabourCount', isUnloadingOp)}
                                                      className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                    />
                                                    <span>Labour Count</span>
                                                  </label>
                                                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                    <input
                                                      type="checkbox"
                                                      checked={!!activeProtocol.captureHelpersCount}
                                                      onChange={() => handleProtocolToggle(stop.id, 'captureHelpersCount', isUnloadingOp)}
                                                      className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                    />
                                                    <span>Helpers Count</span>
                                                  </label>
                                                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                    <input
                                                      type="checkbox"
                                                      checked={!!activeProtocol.captureHelperGangDetails}
                                                      onChange={() => handleProtocolToggle(stop.id, 'captureHelperGangDetails', isUnloadingOp)}
                                                      className="rounded text-[#00705a] focus:ring-[#00705a]"
                                                    />
                                                    <span>Labour & Helper Info</span>
                                                  </label>
                                                </>
                                              )}

                                              {/* Dynamic Custom Accordions created in Roles -> Capture Fields */}
                                              {customAccordionSections
                                                .filter(
                                                  cs =>
                                                    (cs.transport_mode === 'Both' || cs.transport_mode === currentMode) &&
                                                    (cs.operation_type === 'Both' ||
                                                      (isUnloadingOp ? cs.operation_type === 'Inward' : cs.operation_type === 'Outward'))
                                                )
                                                .map(cs =>
                                                  renderSectionAccordion(
                                                    cs.section_key,
                                                    cs.section_label,
                                                    Sliders,
                                                    cs.transport_mode,
                                                    null
                                                  )
                                                )}
                                            </>
                                          );
                                        })()}
                                      </div>
                                    )}

                                    {/* CUSTOM FIELDS (ALL STATIONS - NO ICON) */}
                                    <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[9px] font-black uppercase text-slate-500">
                                          Custom Fields (Optional)
                                        </span>
                                        <span className="text-[8.5px] text-slate-400">
                                          {(stop.customFields || []).filter(cf => !cf.sectionKey).length + libraryCaptureFields.filter(lf => lf.section_key === 'custom').length} added
                                        </span>
                                      </div>

                                      {/* Existing Custom Fields + Library Custom Fields */}
                                      {((stop.customFields || []).filter(cf => !cf.sectionKey).length > 0 || libraryCaptureFields.some(lf => lf.section_key === 'custom')) && (
                                        <div className="space-y-1 bg-white p-1.5 rounded border border-slate-200/60">
                                          {libraryCaptureFields
                                            .filter(lf => lf.section_key === 'custom' && (lf.transport_mode === 'Both' || !currentMode || lf.transport_mode === currentMode))
                                            .map(lf => {
                                              const isChecked = activeProtocol[lf.field_key] !== undefined ? !!activeProtocol[lf.field_key] : lf.is_default_checked;
                                              return (
                                                <label key={`lib-custom-${lf.id}`} className="flex items-center justify-between gap-1.5 cursor-pointer text-slate-700 hover:text-slate-900 select-none">
                                                  <div className="flex items-center gap-1.5 min-w-0">
                                                    <input
                                                      type="checkbox"
                                                      checked={isChecked}
                                                      onChange={() => handleProtocolToggle(stop.id, lf.field_key as any, isUnloadingOp)}
                                                      className="rounded text-[#00705a] focus:ring-[#00705a] text-xs"
                                                    />
                                                    <span className="text-[10px] font-medium text-slate-900 truncate">{lf.field_label}</span>
                                                  </div>
                                                  <span className={`text-[8px] px-1 rounded font-bold shrink-0 ${
                                                    lf.scope === 'GLOBAL' ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-emerald-50 text-[#00705a] border border-emerald-200'
                                                  }`}>
                                                    {lf.scope === 'GLOBAL' ? 'Global' : 'Co.'}
                                                  </span>
                                                </label>
                                              );
                                            })}
                                          {(stop.customFields || []).filter(cf => !cf.sectionKey).map(cf => (
                                            <div key={cf.id} className="flex items-center justify-between gap-1 group">
                                              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 hover:text-slate-900 select-none flex-1 truncate">
                                                <input
                                                  type="checkbox"
                                                  checked={cf.enabled}
                                                  onChange={() => handleToggleCustomField(stop.id, cf.id)}
                                                  className="rounded text-[#00705a] focus:ring-[#00705a] text-xs"
                                                />
                                                <span className={`text-[10px] truncate ${cf.enabled ? 'font-medium text-slate-900' : 'line-through text-slate-400'}`}>
                                                  {cf.name}
                                                </span>
                                              </label>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveCustomField(stop.id, cf.id)}
                                                className="text-slate-300 hover:text-red-500 p-0.5 rounded cursor-pointer transition-colors"
                                                title="Delete custom field"
                                              >
                                                <X size={11} />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {/* Quick Add Custom Field Input */}
                                      <div className="flex items-center gap-1 pt-0.5">
                                        <input
                                          type="text"
                                          placeholder="e.g. Moisture %, Seal No..."
                                          value={newCustomFieldName[stop.id] || ''}
                                          onChange={(e) => setNewCustomFieldName(prev => ({ ...prev, [stop.id]: e.target.value }))}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleAddCustomField(stop.id);
                                            }
                                          }}
                                          className="flex-1 min-w-0 py-1 px-1.5 text-[10px] bg-white border border-slate-200 rounded focus:border-[#00705a] focus:ring-0 text-slate-800 placeholder-slate-400"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleAddCustomField(stop.id)}
                                          disabled={!(newCustomFieldName[stop.id] || '').trim()}
                                          className="px-2 py-1 bg-slate-100 hover:bg-[#00705a] hover:text-white disabled:opacity-40 disabled:hover:bg-slate-100 disabled:hover:text-slate-600 text-slate-700 text-[10px] font-bold rounded cursor-pointer transition-colors flex items-center gap-0.5 shrink-0"
                                        >
                                          <Plus size={10} />
                                          <span>Add</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* FOOTER ACTION BAR */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2.5 font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 cursor-pointer text-xs uppercase tracking-wider"
                >
                  <Eye size={14} className="text-[#00705a]" />
                  <span>Corridor Diagram Preview</span>
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCreateCorridorOpen(false)}
                    className="px-4 py-2.5 font-bold text-slate-500 hover:text-slate-800 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePublishBlueprint(true)}
                    disabled={submittingBlueprint}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePublishBlueprint(false)}
                    disabled={submittingBlueprint}
                    className="flex items-center gap-2 px-6 py-2.5 bg-[#00705a] hover:bg-[#005a48] text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
                  >
                    {submittingBlueprint ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={15} />}
                    <span>Publish Transport Route Blueprint</span>
                  </button>
                </div>
              </div>
            </div>
      )}

            {/* SITE ENGINEER BULK ASSIGNMENT MODAL */}
            {isSupervisorModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <UserCheck size={18} className="text-[#00705a]" />
                      <h3 className="text-base font-black text-slate-900">Assign Site Engineer to Stops</h3>
                    </div>
                    <button onClick={() => setIsSupervisorModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 mb-1.5 block">
                        Select Responsible Site Engineer
                      </label>
                      <select
                        value={bulkSupervisorName}
                        onChange={e => {
                          const chosen = teamList.find(m => m.name === e.target.value);
                          setBulkSupervisorName(e.target.value);
                          setBulkSupervisorPhone(chosen?.mobile || chosen?.phone || '');
                        }}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#00705a]"
                      >
                        <option value="">-- Choose Site Engineer from Team Directory --</option>
                        {teamList.map((m: any) => (
                          <option key={m.id} value={m.name}>
                            {m.name} ({m.designation || 'Site Engineer'} · {m.mobile || 'No Mobile'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-bold text-slate-700">Apply to Stops:</label>
                        <button
                          type="button"
                          onClick={() => {
                            if (bulkSelectedStopIds.length === routeStops.length) {
                              setBulkSelectedStopIds([]);
                            } else {
                              setBulkSelectedStopIds(routeStops.map(s => s.id));
                            }
                          }}
                          className="text-[11px] font-bold text-[#00705a] hover:underline cursor-pointer"
                        >
                          {bulkSelectedStopIds.length === routeStops.length ? 'Deselect All' : 'Select All Stops'}
                        </button>
                      </div>

                      <div className="space-y-1.5 max-h-48 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                        {routeStops.map(s => (
                          <label key={s.id} className="flex items-center gap-2 p-1.5 hover:bg-white rounded-lg cursor-pointer transition-colors">
                            <input
                              type="checkbox"
                              checked={bulkSelectedStopIds.includes(s.id)}
                              onChange={e => {
                                if (e.target.checked) {
                                  setBulkSelectedStopIds([...bulkSelectedStopIds, s.id]);
                                } else {
                                  setBulkSelectedStopIds(bulkSelectedStopIds.filter(id => id !== s.id));
                                }
                              }}
                              className="rounded text-[#00705a] focus:ring-[#00705a]"
                            />
                            <span className="w-5 font-black text-[#00705a] font-mono">{s.sequenceLetter}.</span>
                            <span className="font-semibold text-slate-800 truncate">{s.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsSupervisorModalOpen(false)}
                      className="px-4 py-2 text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyBulkSupervisor}
                      className="px-4 py-2 bg-[#00705a] hover:bg-[#005a48] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
                    >
                      Apply to {bulkSelectedStopIds.length} Stops
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PREVIEW MODAL - PROFESSIONAL CORRIDOR DIAGRAM PREVIEW */}
            {isPreviewModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl p-6 space-y-5 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
                  {/* Modal Header */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#00705a] animate-pulse" />
                        <h3 className="text-base font-black text-slate-900">
                          Transport Corridor Blueprint Preview
                        </h3>
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-50 text-[#00705a] border border-emerald-200">
                          {corridorCode || 'CORR-ACTIVE'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <strong className="text-slate-800">{selectedProjectName || selectedCorridor?.projectName || 'Project Operations'}</strong> · {routeStops.length} Locations · {corridorLegsSummary.length} Travel Legs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPreviewModalOpen(false)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Visual Process Flow Diagram */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Activity size={13} className="text-[#00705a]" />
                        <span>Sequential Transport & Material Handshake Flow</span>
                      </span>
                      <span className="text-[10px] text-slate-400">Continuous end-to-end corridor dispatch chain</span>
                    </div>

                      <div className="p-4 bg-gradient-to-br from-slate-50 to-slate-100/60 rounded-2xl border border-slate-200 overflow-x-auto shadow-inner custom-horizontal-scrollbar">
                        <div className="flex items-center gap-3 min-w-max py-2">
                          {routeStops.map((stop, i) => {
                            const isFirst = i === 0;
                            const isLast = i === routeStops.length - 1;
                            const isMiddle = !isFirst && !isLast;

                            return (
                              <React.Fragment key={stop.id}>
                                {/* Station Card */}
                                <div className="w-[190px] shrink-0 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3.5 space-y-2 hover:shadow-md transition-shadow">
                                  {/* Station Top Badge */}
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-black text-[10px] flex items-center justify-center font-mono">
                                        {stop.sequenceLetter}
                                      </span>
                                      <span className="text-[10px] font-extrabold text-slate-800">
                                        {isFirst ? 'Origin Site' : isLast ? 'Destination Site' : `Stockyard ${i}`}
                                      </span>
                                    </div>
                                    <span className={`text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${isFirst
                                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                        : isLast
                                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                      }`}>
                                      {isFirst ? 'Loading' : isLast ? 'Unloading' : 'Unload & Load'}
                                    </span>
                                  </div>

                                  {/* Station Name & Facility */}
                                  <div>
                                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                                      {isFirst ? 'Starting Location' : isLast ? 'Ending Location' : 'Transshipment Hub'}
                                    </div>
                                    <div className="font-extrabold text-xs text-slate-900 truncate mt-0.5" title={stop.name || 'Unassigned Location'}>
                                      {stop.name || <span className="text-amber-600 italic">Select a stock yard</span>}
                                    </div>
                                    {stop.stockyardCode && (
                                      <div className="text-[9px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded mt-1 inline-block border border-emerald-100">
                                        {stop.stockyardCode}
                                      </div>
                                    )}
                                  </div>

                                  {/* Operational Roles & Site Engineer */}
                                  <div className="pt-2 border-t border-slate-100 space-y-1 text-[10px]">
                                    <div className="flex items-center justify-between text-slate-500">
                                      <span>Facility:</span>
                                      <span className="font-semibold text-slate-700 capitalize">
                                        {stop.locationType.toLowerCase().replace('_', ' ')}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-slate-500">
                                      <span>Engineer:</span>
                                      <span className="font-bold text-slate-800 truncate max-w-[100px]" title={stop.supervisor || 'Not assigned'}>
                                        {stop.supervisor || <span className="text-slate-400 italic">Unassigned</span>}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Connector / Travel Leg Handshake */}
                                {!isLast && (
                                  <div className="flex flex-col items-center shrink-0 px-1 space-y-1">
                                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                                      Leg {i + 1}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-2xs ${(stop.transportModeToNext || 'Road') === 'Rail'
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-[#00705a] text-white'
                                      }`}>
                                      {(stop.transportModeToNext || 'Road') === 'Rail' ? <Train size={11} /> : <Truck size={11} />}
                                      <span>{stop.transportModeToNext || 'Road'}</span>
                                    </span>
                                    <div className="flex items-center my-0.5 w-16 justify-center">
                                      <div className={`h-0.5 flex-1 ${(stop.transportModeToNext || 'Road') === 'Rail'
                                          ? 'border-t-2 border-dashed border-blue-500'
                                          : 'bg-emerald-500'
                                        }`} />
                                      <ArrowRight size={14} className={
                                        (stop.transportModeToNext || 'Road') === 'Rail' ? 'text-blue-600' : 'text-emerald-600'
                                      } />
                                    </div>
                                    <span className="text-[8px] font-bold text-slate-400">
                                      {stop.sequenceLetter} ➔ {routeStops[i + 1]?.sequenceLetter}
                                    </span>
                                  </div>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Segment Breakdown Table */}
                    <div className="space-y-2.5 pt-1">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center justify-between">
                        <span>Travel Legs & Activity Specification</span>
                        <span className="text-[10px] text-slate-500 font-semibold">{corridorLegsSummary.length} Segments</span>
                      </div>

                      <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/80 text-[10px] font-black uppercase tracking-wider text-slate-600 border-b border-slate-200">
                              <th className="py-2.5 px-3">Leg</th>
                              <th className="py-2.5 px-3">Mode</th>
                              <th className="py-2.5 px-3">Origin (Loading)</th>
                              <th className="py-2.5 px-3">Destination (Unloading)</th>
                              <th className="py-2.5 px-3">Intermediary Activity</th>
                              <th className="py-2.5 px-3">Site Engineer</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {corridorLegsSummary.map((leg) => {
                              const fromStop = leg.fromStop;
                              const toStop = leg.toStop;
                              return (
                                <tr key={`leg-${leg.legIndex}`} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                                    Leg {leg.legNumber}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${leg.mode === 'Rail' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-[#00705a]'
                                      }`}>
                                      {leg.mode === 'Rail' ? <Train size={10} /> : <Truck size={10} />}
                                      <span>{leg.mode}</span>
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                      <span className="w-4 h-4 rounded-full bg-slate-900 text-white font-mono text-[8px] flex items-center justify-center font-bold">
                                        {fromStop.sequenceLetter}
                                      </span>
                                      <span className="truncate max-w-[150px]">{fromStop.name || 'Select stock yard'}</span>
                                    </div>
                                    <div className="text-[9px] text-slate-500 font-semibold capitalize">
                                      {fromStop.locationType.toLowerCase().replace('_', ' ')} · {fromStop.locationType === 'STOCKYARD' ? 'Unload & Load' : 'Loading'}
                                      {fromStop.stockPointName ? ` • ${fromStop.stockPointName}` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                      <span className="w-4 h-4 rounded-full bg-[#00705a] text-white font-mono text-[8px] flex items-center justify-center font-bold">
                                        {toStop.sequenceLetter}
                                      </span>
                                      <span className="truncate max-w-[150px]">{toStop.name || 'Select stock yard'}</span>
                                    </div>
                                    <div className="text-[9px] text-slate-500 font-semibold capitalize">
                                      {toStop.locationType.toLowerCase().replace('_', ' ')} · {toStop.locationType === 'STOCKYARD' ? 'Unload & Load' : 'Unloading'}
                                      {toStop.stockPointName ? ` • ${toStop.stockPointName}` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${toStop.locationType === 'STOCKYARD'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-slate-100 text-slate-700'
                                      }`}>
                                      {toStop.locationType === 'STOCKYARD' ? 'Stockyard Transfer' : 'Direct Site Delivery'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-700">
                                    {toStop.supervisor || fromStop.supervisor || (
                                      <span className="text-slate-400 italic">Not Assigned</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Modal Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="text-[11px] text-slate-400">
                        Ready for dispatch operations blueprint publishing.
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsPreviewModalOpen(false)}
                        className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black cursor-pointer transition-all"
                      >
                        Close Preview
                      </button>
                    </div>
                  </div>
                </div>
      )}

              </div>
            );
}
