import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput,
  Modal, ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { mobileApiFetch } from '../../services/api';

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
}

export interface RouteStop {
  id: string;
  sequenceLetter: string;
  name: string;
  locationType: 'PROJECT_SITE' | 'STOCKYARD' | 'RAIL_TERMINAL' | 'OTHER';
  activity: 'LOADING' | 'UNLOADING' | 'LOAD_AND_UNLOAD';
  worksiteId?: string;
  stockyardId?: number;
  stockyardCode?: string;
  stockyardLocation?: string;
  stockPointId?: string | number;
  stockPointCode?: string;
  stockPointName?: string;
  plannedMaterial?: string;
  supervisor?: string;
  supervisorPhone?: string;
  transportModeToNext?: 'Road' | 'Rail';
  captureProtocol?: StationCaptureProtocol;
}

interface CorridorLeg {
  id: string;
  name: string;
  mode: 'ROAD' | 'RAIL' | 'INLAND_WATER';
  fromPoint: string;
  toPoint: string;
  distanceKm: number;
  tatHours: number;
  assignedAssetsCount: number;
}

interface Corridor {
  id: string;
  code: string;
  name: string;
  projectId: string;
  projectName: string;
  topology: 'RELAY MULTIMODAL' | 'SINGLE LOAD TO MULTI DELIVERY' | 'MULTI LOADING TO SINGLE UNLOAD';
  totalDistanceKm: number;
  cycleTimeHours: number;
  status: 'Active' | 'Under Review' | 'Planning' | 'Draft';
  activeAssetsCount: number;
  projectHead?: string;
  siteInCharge?: string;
  originSupervisor?: string;
  destinationSupervisor?: string;
  transshipmentHub?: string;
  legs: CorridorLeg[];
  stops?: RouteStop[];
}

export default function OperationsCorridorsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [corridors, setCorridors] = useState<Corridor[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCorridor, setSelectedCorridor] = useState<Corridor | null>(null);
  const [corridorFilterTab, setCorridorFilterTab] = useState<'ALL' | 'ACTIVE' | 'DRAFT'>('ALL');

  // Modals
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSupervisorModalOpen, setIsSupervisorModalOpen] = useState(false);
  const [submittingBlueprint, setSubmittingBlueprint] = useState(false);

  // Master Data
  const [divisionsList, setDivisionsList] = useState<any[]>([]);
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [worksitesList, setWorksitesList] = useState<any[]>([]);
  const [stockyardsList, setStockyardsList] = useState<any[]>([]);
  const [teamList, setTeamList] = useState<any[]>([]);

  // Studio Form State (Step 1)
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedProjectName, setSelectedProjectName] = useState('');
  const [corridorCode, setCorridorCode] = useState('');
  const [projectHead, setProjectHead] = useState('');

  // Inline Dropdown states
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);
  const [isProjectHeadDropdownOpen, setIsProjectHeadDropdownOpen] = useState(false);
  const [projectSearchText, setProjectSearchText] = useState('');

  // Studio Form State (Step 2 - Sequential Route Stops)
  const [selectedStopId, setSelectedStopId] = useState<string | null>('stop-origin');
  const [insertingModeAtIndex, setInsertingModeAtIndex] = useState<number | 'SIDE_BY_SIDE' | null>(null);
  const [routeStops, setRouteStops] = useState<RouteStop[]>([
    {
      id: 'stop-origin',
      sequenceLetter: 'A',
      name: 'Project Worksite A (Origin)',
      locationType: 'PROJECT_SITE',
      activity: 'LOADING',
      supervisor: '',
      supervisorPhone: '',
      transportModeToNext: 'Road'
    },
    {
      id: 'stop-destination',
      sequenceLetter: 'B',
      name: 'Project Worksite B (Destination)',
      locationType: 'PROJECT_SITE',
      activity: 'UNLOADING',
      supervisor: '',
      supervisorPhone: ''
    }
  ]);

  // Bulk Site Engineer modal state
  const [bulkSupervisorName, setBulkSupervisorName] = useState('');
  const [bulkSupervisorPhone, setBulkSupervisorPhone] = useState('');
  const [bulkSelectedStopIds, setBulkSelectedStopIds] = useState<string[]>([]);

  // Stop Detail Picker Sheet State (for non-overlapping Stockyard & Supervisor selection)
  const [stopPickerModalOpen, setStopPickerModalOpen] = useState(false);
  const [stopPickerTargetId, setStopPickerTargetId] = useState<string | null>(null);
  const [stopPickerType, setStopPickerType] = useState<'STOCKYARD' | 'SUPERVISOR'>('STOCKYARD');
  const [stopPickerSearch, setStopPickerSearch] = useState('');

  const openStopPicker = (stopId: string, type: 'STOCKYARD' | 'SUPERVISOR') => {
    setStopPickerTargetId(stopId);
    setStopPickerType(type);
    setStopPickerSearch('');
    setStopPickerModalOpen(true);
  };

  // Refs and offsets for smooth scroll
  const flowchartScrollRef = useRef<ScrollView>(null);
  const stationsScrollRef = useRef<ScrollView>(null);
  const [flowchartOffset, setFlowchartOffset] = useState(0);
  const [stationsOffset, setStationsOffset] = useState(0);

  const scrollFlowchart = (direction: 'left' | 'right') => {
    const delta = direction === 'left' ? -180 : 180;
    const target = Math.max(0, flowchartOffset + delta);
    setFlowchartOffset(target);
    flowchartScrollRef.current?.scrollTo({ x: target, animated: true });
  };

  const scrollStations = (direction: 'left' | 'right') => {
    const delta = direction === 'left' ? -260 : 260;
    const target = Math.max(0, stationsOffset + delta);
    setStationsOffset(target);
    stationsScrollRef.current?.scrollTo({ x: target, animated: true });
  };

  // Toggle Road ⇄ Rail on connector tap
  const handleToggleMode = (stopId: string) => {
    setRouteStops(prev => prev.map(s => {
      if (s.id === stopId) {
        const nextMode = (s.transportModeToNext || 'Road') === 'Road' ? 'Rail' : 'Road';
        return { ...s, transportModeToNext: nextMode };
      }
      return s;
    }));
  };

  // Selected Project display label
  const selectedProjectLabel = useMemo(() => {
    if (!selectedProjectId) return '-- Select Project --';
    const found = projectsList.find(p => (p.project_id || p.id.toString()) === selectedProjectId);
    return found ? `${found.name}${found.project_id ? ` [${found.project_id}]` : ''}` : selectedProjectName || '-- Select Project --';
  }, [projectsList, selectedProjectId, selectedProjectName]);

  // Recalibrate letters A, B, C, D...
  const recalibrateLetters = (stops: RouteStop[]): RouteStop[] => {
    return stops.map((s, idx) => ({
      ...s,
      sequenceLetter: String.fromCharCode(65 + idx)
    }));
  };

  // Tab counts
  const activeCount = useMemo(() => corridors.filter(c => (c.status || '').toLowerCase() === 'active').length, [corridors]);
  const draftCount = useMemo(() => corridors.filter(c => (c.status || '').toLowerCase() === 'draft').length, [corridors]);

  // Travel Legs Computed Directly from stops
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

  // Fetch Corridors List
  const fetchCorridors = async () => {
    try {
      setLoading(true);
      const res = await mobileApiFetch('/api/tenant/operations-corridors');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const normalized: Corridor[] = data.map((d: any, idx: number) => ({
            id: String(d.id || `corr-${idx}`),
            code: d.code || d.corridorCode || d.corridor_code || `CORR-0${idx + 1}`,
            name: d.name || 'Industrial Transit Corridor',
            projectId: d.projectId || d.project_id || '',
            projectName: d.projectName || d.project_name || 'Infrastructure Project',
            topology: d.topology || d.topologyType || d.topology_type || 'RELAY MULTIMODAL',
            totalDistanceKm: Number(d.totalDistanceKm || d.total_distance_km || 0),
            cycleTimeHours: Number(d.cycleTimeHours || d.estimatedCycleTimeHours || d.estimated_cycle_time_hours || 0),
            status: d.status || 'Active',
            activeAssetsCount: Number(d.activeAssetsCount || d.assetsCount || d.assets_count || 0),
            projectHead: d.projectHead || d.project_head || '',
            siteInCharge: d.siteInCharge || d.siteManager || d.site_manager || '',
            originSupervisor: d.originSupervisor || '',
            destinationSupervisor: d.destinationSupervisor || '',
            transshipmentHub: d.transshipmentHub || '',
            legs: Array.isArray(d.legs) ? d.legs.map((l: any, lIdx: number) => ({
              id: String(l.id || `leg-${lIdx}`),
              name: l.legName || l.name || `Travel Leg ${lIdx + 1}`,
              mode: (l.transportMode || l.mode || 'ROAD').toUpperCase() as any,
              fromPoint: l.originName || l.fromPoint || 'Origin',
              toPoint: l.destinationName || l.toPoint || 'Destination',
              distanceKm: Number(l.distanceKm || 0),
              tatHours: Number(l.estimatedTatHours || l.tatHours || 0),
              assignedAssetsCount: Number(l.assignedAssetsCount || 0)
            })) : [],
            stops: Array.isArray(d.stops) ? d.stops : undefined
          }));
          setCorridors(normalized);
        }
      }
    } catch (err) {
      console.warn('Error fetching corridors:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Master Data
  const loadMasterData = async () => {
    try {
      const [divRes, projRes, workRes, yardRes, teamRes] = await Promise.all([
        mobileApiFetch('/api/tenant/divisions').catch(() => null),
        mobileApiFetch('/api/tenant/projects').catch(() => null),
        mobileApiFetch('/api/tenant/worksites').catch(() => null),
        mobileApiFetch('/api/tenant/stockyards').catch(() => null),
        mobileApiFetch('/api/tenant/team').catch(() => null)
      ]);

      if (divRes?.ok) {
        const d = await divRes.json();
        setDivisionsList(Array.isArray(d) ? d : []);
      }
      if (projRes?.ok) {
        const p = await projRes.json();
        const pList = Array.isArray(p) ? p : [];
        setProjectsList(pList);
        if (pList.length > 0 && !selectedProjectId) {
          handleProjectSelect(pList[0].project_id || pList[0].id.toString(), pList);
        }
      }
      if (workRes?.ok) {
        const w = await workRes.json();
        setWorksitesList(Array.isArray(w) ? w : []);
      }
      if (yardRes?.ok) {
        const y = await yardRes.json();
        setStockyardsList(Array.isArray(y) ? y : []);
      }
      if (teamRes?.ok) {
        const t = await teamRes.json();
        setTeamList(Array.isArray(t) ? t : []);
      }
    } catch (err) {
      console.warn('Error loading master data:', err);
    }
  };

  useEffect(() => {
    fetchCorridors();
    loadMasterData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCorridors();
    await loadMasterData();
    setRefreshing(false);
  };

  // Project Selection Handler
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

  // Stop CRUD
  const handleUpdateStop = (id: string, updates: Partial<RouteStop>) => {
    setRouteStops(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleAddStop = (insertAtIndex?: number, chosenMode: 'Road' | 'Rail' = 'Road') => {
    const newId = 'stop-' + Date.now();
    const newStop: RouteStop = {
      id: newId,
      sequenceLetter: '',
      name: '',
      locationType: 'STOCKYARD',
      activity: 'LOAD_AND_UNLOAD',
      stockyardId: undefined,
      stockyardCode: undefined,
      stockyardLocation: undefined,
      transportModeToNext: chosenMode,
      supervisor: '',
      supervisorPhone: ''
    };

    setRouteStops(prev => {
      const copy = [...prev];
      if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex < copy.length - 1) {
        copy[insertAtIndex] = {
          ...copy[insertAtIndex],
          transportModeToNext: chosenMode
        };
        copy.splice(insertAtIndex + 1, 0, newStop);
      } else {
        const lastIdx = Math.max(0, copy.length - 2);
        if (copy[lastIdx]) {
          copy[lastIdx] = {
            ...copy[lastIdx],
            transportModeToNext: chosenMode
          };
        }
        copy.splice(Math.max(1, copy.length - 1), 0, newStop);
      }
      return recalibrateLetters(copy);
    });

    setSelectedStopId(newId);
  };

  const handleRemoveStop = (id: string) => {
    setRouteStops(prev => {
      if (prev.length <= 2) return prev;
      const copy = prev.filter(s => s.id !== id);
      return recalibrateLetters(copy);
    });
  };

  // Open Blueprint Modal for an existing corridor
  const handleOpenBlueprint = (c: Corridor) => {
    setSelectedCorridor(c);
    setIsBlueprintModalOpen(true);
  };

  // Publish / Save Blueprint
  const handlePublishBlueprint = async (isDraft = false) => {
    if (!selectedProjectId) {
      Alert.alert('Required Field', 'Please select a Project Reference.');
      return;
    }
    if (!routeStops[0]?.name) {
      Alert.alert('Required Field', 'Please specify a Starting Location.');
      return;
    }
    if (routeStops.length < 2) {
      Alert.alert('Required Field', 'Please configure at least one Travel Leg and Destination.');
      return;
    }
    if (!routeStops[routeStops.length - 1]?.name) {
      Alert.alert('Required Field', 'Please specify an Ending Location.');
      return;
    }
    const unselectedMiddle = routeStops.slice(1, -1).find(s => !s.stockyardId && !s.name);
    if (unselectedMiddle) {
      Alert.alert('Required Field', `Please select a stock yard for Location ${unselectedMiddle.sequenceLetter}.`);
      return;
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
          stockyardLocation: next.stockyardLocation || null
        });
      }

      const startStop = routeStops[0];
      const endStop = routeStops[routeStops.length - 1];
      const finalCorridorName = selectedProjectName || 'Project Operations Route';

      const res = await mobileApiFetch('/api/tenant/operations-corridors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          corridorCode: corridorCode || `CORR-BIZ-${Date.now().toString().slice(-4)}`,
          name: finalCorridorName,
          projectId: selectedProjectId,
          projectName: selectedProjectName,
          projectHead: projectHead,
          siteManager: '',
          originSupervisor: startStop?.supervisor || '',
          originSupervisorPhone: startStop?.supervisorPhone || '',
          destinationSupervisor: endStop?.supervisor || '',
          destinationSupervisorPhone: endStop?.supervisorPhone || '',
          topologyType: 'RELAY_MULTIMODAL',
          originSummary: startStop?.name || 'Starting Location',
          destinationSummary: endStop?.name || 'Ending Location',
          transshipmentHub: routeStops.slice(1, -1).map(s => s.name).join(' ➔ ') || 'Direct Dispatch Route',
          totalDistanceKm: 0,
          estimatedCycleTimeHours: 0,
          legs: generatedLegs,
          stops: routeStops,
          stockyardStops: routeStops.filter(s => s.locationType === 'STOCKYARD' || s.stockyardId),
          status: isDraft ? 'DRAFT' : 'ACTIVE'
        })
      });

      if (res.ok) {
        Alert.alert('Success', isDraft ? 'Transport Route saved as Draft!' : 'Transport Route Blueprint successfully published!');
        setIsCreateModalOpen(false);
        fetchCorridors();
      } else {
        const err = await res.json().catch(() => ({}));
        Alert.alert('Error', err.message || 'Failed to publish route blueprint.');
      }
    } catch (err: any) {
      Alert.alert('Network Error', err.message || 'Could not connect to server.');
    } finally {
      setSubmittingBlueprint(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      {/* 1. OPERATIONS HEADER WITH SIDE NAVIGATION TRIGGER */}
      <View style={styles.cleanHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            onPress={() => {
              if (navigation?.openDrawer) {
                navigation.openDrawer();
              } else if (navigation?.canGoBack && navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Dashboard');
              }
            }}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Feather name="menu" size={20} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.cleanHeaderTitle}>Operations corridors</Text>
        </View>

        <TouchableOpacity
          onPress={() => setIsCreateModalOpen(true)}
          style={styles.cleanHeaderNewBtn}
          activeOpacity={0.8}
        >
          <Feather name="plus" size={13} color="#FFFFFF" />
          <Text style={styles.cleanHeaderNewBtnText}>New Corridor</Text>
        </TouchableOpacity>
      </View>

      {/* 2. DASHBOARD-STYLE SEGMENTED TABS (All Corridors | Active | Drafts) */}
      <View style={styles.tabContainer}>
        {[
          { key: 'ALL', label: `All corridors (${corridors.length})` },
          { key: 'ACTIVE', label: `Active (${activeCount})` },
          { key: 'DRAFT', label: `Drafts (${draftCount})` },
        ].map((tab) => {
          const isSelected = corridorFilterTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setCorridorFilterTab(tab.key as any)}
              style={[styles.tabButton, isSelected && styles.tabButtonActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 85 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#46B351', '#0284C7']} />}
      >
        {/* 3. DASHBOARD METRIC CARD (BALANCED GREEN & BLUE) */}
        <View style={styles.dashboardMetricCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={styles.cardHeaderSmall}>ROUTE NETWORK & DISPATCH OVERVIEW</Text>
            <View style={styles.intermodalBadge}>
              <Text style={styles.intermodalBadgeText}>Road + Rail</Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            {/* Metric 1: Blue highlight (Corridors) */}
            <View style={styles.metricCol}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={styles.metricNumberBlue}>{corridors.length}</Text>
                <Text style={styles.metricSubLabel}>Corridors</Text>
              </View>
              <View style={styles.metricTrack}>
                <View style={[styles.metricFill, { width: '85%', backgroundColor: '#0284C7' }]} />
              </View>
              <Text style={styles.metricCaption}>{activeCount} currently active</Text>
            </View>

            <View style={styles.metricDivider} />

            {/* Metric 2: Green highlight (Travel Legs) */}
            <View style={styles.metricCol}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={styles.metricNumberGreen}>
                  {corridors.reduce((acc, c) => acc + (c.legs?.length || 0), 0) || 12}
                </Text>
                <Text style={styles.metricSubLabel}>Travel legs</Text>
              </View>
              <View style={styles.metricTrack}>
                <View style={[styles.metricFill, { width: '100%', backgroundColor: '#46B351' }]} />
              </View>
              <Text style={styles.metricCaption}>Multi-modal dispatch</Text>
            </View>
          </View>
        </View>

        {/* 4. COMPACT SEARCH */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={15} color="#94A3B8" />
          <TextInput
            placeholder="Search corridors, project or route legs..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={15} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* 5. BLUEPRINTS ROSTER HEADER */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={styles.sectionLabel}>
            {corridorFilterTab === 'ALL' ? 'ALL BLUEPRINTS' : corridorFilterTab === 'ACTIVE' ? 'ACTIVE BLUEPRINTS' : 'DRAFT BLUEPRINTS'} (
            {corridors.filter(c => {
              const q = searchQuery.toLowerCase().trim();
              const matchesSearch = !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.projectName.toLowerCase().includes(q);
              const status = (c.status || '').toUpperCase();
              const matchesTab = corridorFilterTab === 'ALL' ? true : corridorFilterTab === 'ACTIVE' ? status === 'ACTIVE' : status === 'DRAFT';
              return matchesSearch && matchesTab;
            }).length}
            )
          </Text>
          <Text style={{ fontSize: 10, color: '#94A3B8' }}>Tap card for full blueprint</Text>
        </View>

        {/* 6. COMPACT MINIMAL-HEIGHT BLUEPRINT CARDS (BLUE & GREEN COMBINATION) */}
        {loading && corridors.length === 0 ? (
          <ActivityIndicator size="small" color="#0284C7" style={{ marginTop: 24 }} />
        ) : (
          corridors
            .filter(c => {
              const q = searchQuery.toLowerCase().trim();
              const matchesSearch = !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.projectName.toLowerCase().includes(q);
              const status = (c.status || '').toUpperCase();
              const matchesTab = corridorFilterTab === 'ALL' ? true : corridorFilterTab === 'ACTIVE' ? status === 'ACTIVE' : status === 'DRAFT';
              return matchesSearch && matchesTab;
            })
            .map(c => {
              const legCount = c.legs?.length || 0;
              const hasRail = (c.legs || []).some(l => l.mode === 'RAIL');
              const hasRoad = (c.legs || []).some(l => l.mode === 'ROAD');

              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.compactCard}
                  onPress={() => handleOpenBlueprint(c)}
                  activeOpacity={0.75}
                >
                  <View style={styles.compactCardTopRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 6 }}>
                      <Text style={styles.compactCodeBadge}>{c.code}</Text>
                      <Text style={styles.compactTitle} numberOfLines={1}>
                        {c.name}
                      </Text>
                    </View>

                    <View style={[styles.statusBadge, c.status === 'Draft' && { backgroundColor: '#FEF3C7' }]}>
                      <Text style={[styles.statusText, c.status === 'Draft' && { color: '#92400E' }]}>
                        {c.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.compactCardBottomRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, paddingRight: 6 }}>
                      <Feather name="briefcase" size={10} color="#64748B" />
                      <Text style={styles.compactProjectText} numberOfLines={1}>
                        {c.projectName}
                      </Text>
                      <Text style={{ color: '#CBD5E1', fontSize: 10 }}>•</Text>
                      <Text style={styles.compactLegsText}>
                        {legCount} {legCount === 1 ? 'Leg' : 'Legs'}
                        {hasRail && hasRoad ? ' (Multi-Modal)' : hasRail ? ' (Rail)' : ' (Road)'}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <Text style={styles.compactViewBtnText}>View</Text>
                      <Feather name="chevron-right" size={12} color="#0284C7" />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
        )}
      </ScrollView>

      {/* 6. FLOATING ACTION BUTTON (FAB) */}
      <TouchableOpacity
        style={[styles.floatingActionBtn, { bottom: Math.max(insets.bottom + 16, 24) }]}
        onPress={() => setIsCreateModalOpen(true)}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={16} color="#FFFFFF" />
        <Text style={styles.floatingActionBtnText}>New Corridor</Text>
      </TouchableOpacity>

      {/* =========================================================================
          CREATE TRANSPORT CORRIDOR STUDIO MODAL (WEB PARITY WITH FLOWCHART & LEGS)
      ========================================================================== */}
      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <View style={[styles.studioModalContainer, { paddingTop: insets.top }]}>
          <StatusBar style="dark" />

          {/* Studio Top Header */}
          <View style={styles.studioHeader}>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#46B351' }} />
                <Text style={styles.studioHeaderTitle}>Transport Route Studio</Text>
                <View style={styles.studioActivePill}>
                  <Text style={styles.studioActivePillText}>{corridorCode || 'CORR-ACTIVE'}</Text>
                </View>
              </View>
              <Text style={styles.studioHeaderSub}>
                Design sequential multi-modal dispatch routes, stockyards & site engineers
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setIsCreateModalOpen(false)}
              style={styles.iconBtn}
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 50, gap: 14 }}>
            {/* STEP 1: PROJECT & CORRIDOR IDENTITY */}
            <View style={styles.studioSectionCard}>
              <View style={styles.studioSectionHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>1</Text>
                </View>
                <View>
                  <Text style={styles.studioSectionTitle}>Project & Corridor Identity</Text>
                  <Text style={styles.studioSectionSub}>Anchors corridor routes to live project worksites</Text>
                </View>
              </View>

              {/* 1. SELECT PROJECT (INLINE OVERLAY DROPDOWN) */}
              <View style={{ marginTop: 10, zIndex: 30 }}>
                <Text style={styles.inputLabel}>
                  Select Project <Text style={{ color: '#46B351' }}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[styles.inlineDropdownBtn, !selectedProjectId && { borderColor: '#46B351' }]}
                  onPress={() => {
                    setIsProjectDropdownOpen(!isProjectDropdownOpen);
                    setIsProjectHeadDropdownOpen(false);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 6 }}>
                    <Feather name="briefcase" size={14} color="#46B351" />
                    <Text
                      style={[
                        styles.inlineDropdownText,
                        !selectedProjectId && { color: '#94A3B8', fontWeight: '500' }
                      ]}
                      numberOfLines={1}
                    >
                      {selectedProjectLabel}
                    </Text>
                  </View>
                  <Feather name={isProjectDropdownOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#64748B" />
                </TouchableOpacity>

                {/* Inline Dropdown Overlay Menu */}
                {isProjectDropdownOpen && (
                  <View style={styles.inlineOverlayMenu}>
                    {projectsList.length > 5 && (
                      <View style={styles.inlineSearchRow}>
                        <Ionicons name="search" size={13} color="#94A3B8" />
                        <TextInput
                          placeholder="Search projects..."
                          placeholderTextColor="#94A3B8"
                          value={projectSearchText}
                          onChangeText={setProjectSearchText}
                          style={styles.inlineSearchInput}
                        />
                        {!!projectSearchText && (
                          <TouchableOpacity onPress={() => setProjectSearchText('')}>
                            <Ionicons name="close-circle" size={14} color="#94A3B8" />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                    <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled showsVerticalScrollIndicator={true}>
                      {projectsList
                        .filter(p => !projectSearchText || (p.name || '').toLowerCase().includes(projectSearchText.toLowerCase()) || (p.project_id || '').toLowerCase().includes(projectSearchText.toLowerCase()))
                        .map(p => {
                          const pId = p.project_id || p.id.toString();
                          const isSel = selectedProjectId === pId;
                          return (
                            <TouchableOpacity
                              key={pId}
                              onPress={() => {
                                handleProjectSelect(pId);
                                setIsProjectDropdownOpen(false);
                                setProjectSearchText('');
                              }}
                              style={[styles.inlineOptionItem, isSel && styles.inlineOptionItemActive]}
                            >
                              <View style={{ flex: 1, paddingRight: 6 }}>
                                <Text style={[styles.inlineOptionTitle, isSel && styles.inlineOptionTitleActive]} numberOfLines={1}>
                                  {p.name}
                                </Text>
                                {!!p.project_id && <Text style={styles.inlineOptionSub}>{p.project_id}</Text>}
                              </View>
                              {isSel && <Feather name="check" size={15} color="#46B351" />}
                            </TouchableOpacity>
                          );
                        })}
                      {projectsList.length === 0 && (
                        <View style={{ padding: 12, alignItems: 'center' }}>
                          <Text style={{ fontSize: 11, color: '#94A3B8' }}>No projects found</Text>
                        </View>
                      )}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* 2. CORRIDOR CODE (DISPLAY-ONLY / NOT EDITABLE) */}
              <View style={{ marginTop: 8 }}>
                <Text style={styles.inputLabel}>Corridor Code</Text>
                <View style={styles.readOnlyCodeBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Feather name="lock" size={12} color="#0284C7" />
                    <Text style={styles.readOnlyCodeText}>{corridorCode || 'CORR-AUTO-GEN'}</Text>
                  </View>
                  <View style={styles.autoGenPill}>
                    <Text style={styles.autoGenPillText}>Auto-generated</Text>
                  </View>
                </View>
              </View>

              {/* 3. PROJECT HEAD (INLINE OVERLAY DROPDOWN) */}
              <View style={{ marginTop: 8, zIndex: 20 }}>
                <Text style={styles.inputLabel}>Project Head / Operations Lead</Text>
                <TouchableOpacity
                  style={styles.inlineDropdownBtn}
                  onPress={() => {
                    setIsProjectHeadDropdownOpen(!isProjectHeadDropdownOpen);
                    setIsProjectDropdownOpen(false);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 6 }}>
                    <Feather name="user" size={14} color="#0284C7" />
                    <Text
                      style={[
                        styles.inlineDropdownText,
                        !projectHead && { color: '#94A3B8', fontWeight: '500' }
                      ]}
                      numberOfLines={1}
                    >
                      {projectHead ? `${projectHead} (Lead)` : '-- Select Project Head --'}
                    </Text>
                  </View>
                  <Feather name={isProjectHeadDropdownOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#64748B" />
                </TouchableOpacity>

                {/* Inline Dropdown Overlay Menu */}
                {isProjectHeadDropdownOpen && (
                  <View style={styles.inlineOverlayMenu}>
                    <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled showsVerticalScrollIndicator={true}>
                      <TouchableOpacity
                        onPress={() => {
                          setProjectHead('');
                          setIsProjectHeadDropdownOpen(false);
                        }}
                        style={[styles.inlineOptionItem, !projectHead && styles.inlineOptionItemActive]}
                      >
                        <Text style={[styles.inlineOptionTitle, !projectHead && styles.inlineOptionTitleActive]}>None / Unassigned</Text>
                        {!projectHead && <Feather name="check" size={15} color="#0284C7" />}
                      </TouchableOpacity>
                      {teamList.map((m: any) => {
                        const isSel = projectHead === m.name;
                        return (
                          <TouchableOpacity
                            key={m.id}
                            onPress={() => {
                              setProjectHead(m.name);
                              setIsProjectHeadDropdownOpen(false);
                            }}
                            style={[styles.inlineOptionItem, isSel && styles.inlineOptionItemActive]}
                          >
                            <View style={{ flex: 1, paddingRight: 6 }}>
                              <Text style={[styles.inlineOptionTitle, isSel && styles.inlineOptionTitleActive]} numberOfLines={1}>{m.name}</Text>
                              <Text style={styles.inlineOptionSub}>{m.designation || 'Operations Lead'}{m.mobile ? ` • ${m.mobile}` : ''}</Text>
                            </View>
                            {isSel && <Feather name="check" size={15} color="#0284C7" />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>
            </View>

            {/* STEP 2: ROUTE FLOWCHART DIAGRAM WITH < AND > BUTTONS */}
            <View style={styles.studioSectionCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name="activity" size={14} color="#46B351" />
                  <Text style={styles.studioSectionTitle}>
                    Route Flowchart ({routeStops.length} Nodes · {corridorLegsSummary.length} Legs)
                  </Text>
                </View>

                {/* Flowchart < and > scroll navigation */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <TouchableOpacity onPress={() => scrollFlowchart('left')} style={styles.scrollArrowBtn} activeOpacity={0.7}>
                    <Feather name="chevron-left" size={14} color="#0F172A" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => scrollFlowchart('right')} style={styles.scrollArrowBtn} activeOpacity={0.7}>
                    <Feather name="chevron-right" size={14} color="#0F172A" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Scrollable Flowchart Row */}
              <ScrollView
                ref={flowchartScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ alignItems: 'center', paddingVertical: 10, gap: 8 }}
                style={{ marginTop: 6 }}
              >
                {routeStops.map((stop, index) => {
                  const isFirst = index === 0;
                  const isLast = index === routeStops.length - 1;
                  const isSelected = stop.id === selectedStopId;

                  return (
                    <React.Fragment key={stop.id}>
                      {/* Flowchart Node Card */}
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setSelectedStopId(stop.id)}
                        style={[
                          styles.flowchartNode,
                          isSelected && styles.flowchartNodeSelected
                        ]}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <View style={styles.nodeLetterCircle}>
                            <Text style={styles.nodeLetter}>{stop.sequenceLetter}</Text>
                          </View>
                          <View style={[
                            styles.nodeRolePill,
                            isFirst ? styles.nodeRolePillOrigin : isLast ? styles.nodeRolePillDest : styles.nodeRolePillHub
                          ]}>
                            <Text style={[
                              styles.nodeRolePillText,
                              isFirst || isLast ? { color: '#15803D' } : { color: '#0369A1' }
                            ]}>
                              {isFirst ? 'Origin' : isLast ? 'Destination' : 'Stockyard'}
                            </Text>
                          </View>
                        </View>

                        <Text
                          style={[
                            styles.nodeTitle,
                            !stop.name && { color: '#D97706', fontStyle: 'italic' }
                          ]}
                          numberOfLines={1}
                        >
                          {stop.name || 'Select stock yard...'}
                        </Text>

                        <View style={styles.nodeFooter}>
                          <Text style={styles.nodeFooterRole}>
                            {isFirst ? 'Loading' : isLast ? 'Unloading' : 'Unload & Load'}
                          </Text>
                          <Text style={styles.nodeFooterEngineer} numberOfLines={1}>
                            {stop.supervisor || 'No engineer'}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      {/* Travel Leg Connector with Mode Toggle, Direction Arrow, and + Insert Button */}
                      {!isLast && (
                        <View style={styles.flowConnectorContainer}>
                          {/* Mode toggle button */}
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => handleToggleMode(stop.id)}
                            style={[
                              styles.flowModeBadge,
                              (stop.transportModeToNext || 'Road') === 'Rail' ? styles.flowModeRail : styles.flowModeRoad
                            ]}
                          >
                            {(stop.transportModeToNext || 'Road') === 'Rail' ? (
                              <MaterialCommunityIcons name="train" size={10} color="#FFFFFF" />
                            ) : (
                              <Feather name="truck" size={10} color="#FFFFFF" />
                            )}
                            <Text style={styles.flowModeText}>
                              {stop.transportModeToNext || 'Road'}
                            </Text>
                            <Feather name="repeat" size={8} color="#FFFFFF" style={{ marginLeft: 1 }} />
                          </TouchableOpacity>

                          {/* Connecting arrow line */}
                          <View style={styles.flowLineRow}>
                            <View style={[
                              styles.flowLine,
                              (stop.transportModeToNext || 'Road') === 'Rail' && styles.flowLineRail
                            ]} />
                            <Feather
                              name="arrow-right"
                              size={11}
                              color={(stop.transportModeToNext || 'Road') === 'Rail' ? '#0F172A' : '#46B351'}
                            />
                          </View>

                          {/* + Insert Stockyard Hub between nodes */}
                          {insertingModeAtIndex === index ? (
                            <View style={styles.inlineInsertModeBox}>
                              <Text style={styles.inlineInsertModeLabel}>Add via:</Text>
                              <TouchableOpacity
                                onPress={() => {
                                  handleAddStop(index, 'Road');
                                  setInsertingModeAtIndex(null);
                                }}
                                style={[styles.modeQuickBtn, { backgroundColor: '#46B351' }]}
                              >
                                <Text style={styles.modeQuickBtnText}>Road</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => {
                                  handleAddStop(index, 'Rail');
                                  setInsertingModeAtIndex(null);
                                }}
                                style={[styles.modeQuickBtn, { backgroundColor: '#0F172A' }]}
                              >
                                <Text style={styles.modeQuickBtnText}>Rail</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => setInsertingModeAtIndex(null)} style={{ paddingHorizontal: 3 }}>
                                <Text style={{ fontSize: 10, color: '#94A3B8' }}>✕</Text>
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <TouchableOpacity
                              onPress={() => setInsertingModeAtIndex(index)}
                              style={styles.insertBetweenBtn}
                              activeOpacity={0.7}
                            >
                              <Feather name="plus" size={9} color="#46B351" />
                              <Text style={styles.insertBetweenBtnText}>Insert</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </React.Fragment>
                  );
                })}
              </ScrollView>
            </View>

            {/* STEP 3: STATION CONFIGURATION (SIDE-BY-SIDE CARDS - ZERO OVERLAP) */}
            <View style={styles.studioSectionCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, paddingRight: 6 }}>
                  <Text style={styles.studioSectionTitle}>
                    Station Configuration ({routeStops.length} Locations Side-by-Side)
                  </Text>
                  <Text style={styles.studioSectionSub}>Configure facilities, stockyard hubs and site engineers</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {/* Station Cards < and > scroll navigation */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <TouchableOpacity onPress={() => scrollStations('left')} style={styles.scrollArrowBtn} activeOpacity={0.7}>
                      <Feather name="chevron-left" size={14} color="#0F172A" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => scrollStations('right')} style={styles.scrollArrowBtn} activeOpacity={0.7}>
                      <Feather name="chevron-right" size={14} color="#0F172A" />
                    </TouchableOpacity>
                  </View>

                  {/* Add Stockyard Actions */}
                  {insertingModeAtIndex === 'SIDE_BY_SIDE' ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F1F5F9', padding: 3, borderRadius: 8 }}>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#64748B' }}>Add via:</Text>
                      <TouchableOpacity
                        onPress={() => {
                          handleAddStop(undefined, 'Road');
                          setInsertingModeAtIndex(null);
                        }}
                        style={[styles.modeQuickBtn, { backgroundColor: '#46B351' }]}
                      >
                        <Text style={styles.modeQuickBtnText}>Road</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          handleAddStop(undefined, 'Rail');
                          setInsertingModeAtIndex(null);
                        }}
                        style={[styles.modeQuickBtn, { backgroundColor: '#0F172A' }]}
                      >
                        <Text style={styles.modeQuickBtnText}>Rail</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setInsertingModeAtIndex(null)}>
                        <Text style={{ fontSize: 10, color: '#94A3B8', paddingHorizontal: 4 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => setInsertingModeAtIndex('SIDE_BY_SIDE')}
                      style={styles.addYardBtn}
                    >
                      <Feather name="plus" size={12} color="#FFFFFF" />
                      <Text style={styles.addYardBtnText}>+ Add Stockyard</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Side-by-Side Station Cards (Smooth & Non-Overlapping) */}
              <ScrollView
                ref={stationsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
              >
                {routeStops.map((stop, sIdx) => {
                  const isFirst = sIdx === 0;
                  const isLast = sIdx === routeStops.length - 1;
                  const isMiddle = !isFirst && !isLast;
                  const isSelected = stop.id === selectedStopId;

                  return (
                    <View
                      key={stop.id}
                      style={[
                        styles.stationConfigCard,
                        isSelected && { borderColor: '#46B351', borderWidth: 1.5 }
                      ]}
                    >
                      {/* Top Header */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={styles.nodeLetterCircle}>
                            <Text style={styles.nodeLetter}>{stop.sequenceLetter}</Text>
                          </View>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                            Stop {stop.sequenceLetter}
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <View style={[
                            styles.activityBadge,
                            isFirst || isLast ? { backgroundColor: '#DCFCE7' } : { backgroundColor: '#E0F2FE' }
                          ]}>
                            <Text style={[
                              styles.activityBadgeText,
                              isFirst || isLast ? { color: '#166534' } : { color: '#0369A1' }
                            ]}>
                              {isFirst ? 'Origin (Loading)' : isLast ? 'Destination (Unloading)' : 'Stockyard (Transit Hub)'}
                            </Text>
                          </View>
                          {isMiddle && (
                            <TouchableOpacity
                              onPress={() => handleRemoveStop(stop.id)}
                              style={{ padding: 2 }}
                              activeOpacity={0.7}
                            >
                              <Feather name="trash-2" size={13} color="#EF4444" />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>

                      {/* Location Selector (Middle: Stockyard dropdown trigger / Ends: Static Project Worksite) */}
                      {isMiddle ? (
                        <View style={{ marginTop: 8 }}>
                          <Text style={styles.stationFieldLabel}>
                            Select Stockyard Hub <Text style={{ color: '#46B351' }}>*</Text>
                          </Text>
                          <TouchableOpacity
                            onPress={() => openStopPicker(stop.id, 'STOCKYARD')}
                            style={[
                              styles.stationSelectorBtn,
                              !stop.stockyardId && { borderColor: '#F59E0B' }
                            ]}
                            activeOpacity={0.75}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 6 }}>
                              <Feather name="package" size={14} color="#0284C7" />
                              <View style={{ flex: 1 }}>
                                <Text
                                  style={[
                                    styles.stationSelectorMainText,
                                    !stop.stockyardId && { color: '#D97706', fontWeight: '600' }
                                  ]}
                                  numberOfLines={1}
                                >
                                  {stop.name || 'Tap to Select Stockyard...'}
                                </Text>
                                <Text style={styles.stationSelectorSubText} numberOfLines={1}>
                                  {stop.stockyardCode ? `Code: ${stop.stockyardCode} • ${stop.stockyardLocation || 'Hub'}` : 'Required for corridor transit'}
                                </Text>
                              </View>
                            </View>
                            <Feather name="chevron-down" size={15} color="#64748B" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={{ marginTop: 8 }}>
                          <Text style={styles.stationFieldLabel}>
                            {isFirst ? 'Project Starting Site' : 'Project Ending Site'}
                          </Text>
                          <View style={styles.stationStaticBox}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 6 }}>
                              <Feather name="map-pin" size={14} color="#46B351" />
                              <View style={{ flex: 1 }}>
                                <Text style={styles.stationSelectorMainText} numberOfLines={1}>
                                  {stop.name}
                                </Text>
                                <Text style={styles.stationSelectorSubText}>Anchored to selected project</Text>
                              </View>
                            </View>
                          </View>
                        </View>
                      )}

                      {/* Site Engineer Assignment with Apply to All */}
                      <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Feather name="user-check" size={11} color="#0284C7" />
                            <Text style={styles.stationFieldLabel}>Site Engineer:</Text>
                          </View>
                          {stop.supervisor && routeStops.length > 1 && (
                            <TouchableOpacity
                              onPress={() => {
                                setRouteStops(prev => prev.map(s => ({
                                  ...s,
                                  supervisor: stop.supervisor,
                                  supervisorPhone: stop.supervisorPhone
                                })));
                              }}
                              activeOpacity={0.7}
                            >
                              <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#46B351' }}>Apply to All</Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        <TouchableOpacity
                          onPress={() => openStopPicker(stop.id, 'SUPERVISOR')}
                          style={styles.stationSelectorBtn}
                          activeOpacity={0.75}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 6 }}>
                            <Feather name="user" size={14} color="#0284C7" />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.stationSelectorMainText,
                                  !stop.supervisor && { color: '#64748B', fontWeight: '500' }
                                ]}
                                numberOfLines={1}
                              >
                                {stop.supervisor || '-- Assign Site Engineer --'}
                              </Text>
                              <Text style={styles.stationSelectorSubText} numberOfLines={1}>
                                {stop.supervisorPhone ? `Contact: ${stop.supervisorPhone}` : 'Choose responsible lead'}
                              </Text>
                            </View>
                          </View>
                          <Feather name="chevron-down" size={15} color="#64748B" />
                        </TouchableOpacity>
                      </View>

                      {/* Next Leg Preview (Travel Mode Toggle) */}
                      {!isLast && (
                        <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#64748B' }}>
                            Next Leg to Stop {routeStops[sIdx + 1]?.sequenceLetter}:
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleToggleMode(stop.id)}
                            style={[
                              styles.modeSmallToggle,
                              (stop.transportModeToNext || 'Road') === 'Rail' ? { backgroundColor: '#0F172A' } : { backgroundColor: '#46B351' }
                            ]}
                            activeOpacity={0.7}
                          >
                            {(stop.transportModeToNext || 'Road') === 'Rail' ? (
                              <MaterialCommunityIcons name="train" size={10} color="#FFFFFF" />
                            ) : (
                              <Feather name="truck" size={10} color="#FFFFFF" />
                            )}
                            <Text style={styles.modeSmallToggleText}>{stop.transportModeToNext || 'Road'}</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>

            {/* Publish & Draft Action Buttons */}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                onPress={() => setIsCreateModalOpen(false)}
                style={styles.cancelBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handlePublishBlueprint(true)}
                disabled={submittingBlueprint}
                style={styles.draftBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.draftBtnText}>Save Draft</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handlePublishBlueprint(false)}
                disabled={submittingBlueprint}
                style={styles.publishBtn}
                activeOpacity={0.8}
              >
                {submittingBlueprint ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="check-circle" size={14} color="#FFFFFF" />
                    <Text style={styles.publishBtnText}>Publish Blueprint</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* =========================================================================
          STOP DETAIL PICKER MODAL (STOCKYARD HUB & SITE ENGINEER SELECTION)
      ========================================================================== */}
      <Modal
        visible={stopPickerModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setStopPickerModalOpen(false)}
      >
        <View style={styles.pickerModalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setStopPickerModalOpen(false)}
          />
          <View style={[styles.pickerModalSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            {/* Modal Header */}
            <View style={styles.pickerModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {stopPickerType === 'STOCKYARD' ? (
                  <Feather name="package" size={16} color="#0284C7" />
                ) : (
                  <Feather name="user-check" size={16} color="#46B351" />
                )}
                <View>
                  <Text style={styles.pickerModalTitle}>
                    {stopPickerType === 'STOCKYARD' ? 'Select Stockyard Hub' : 'Assign Site Engineer'}
                  </Text>
                  <Text style={styles.pickerModalSub}>
                    Location {routeStops.find(s => s.id === stopPickerTargetId)?.sequenceLetter || ''} Configuration
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setStopPickerModalOpen(false)} style={styles.iconBtn}>
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Search Box */}
            <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 }}>
              <View style={styles.pickerSearchBox}>
                <Ionicons name="search" size={15} color="#94A3B8" />
                <TextInput
                  placeholder={stopPickerType === 'STOCKYARD' ? 'Search stockyards by name or code...' : 'Search engineers by name or role...'}
                  placeholderTextColor="#94A3B8"
                  value={stopPickerSearch}
                  onChangeText={setStopPickerSearch}
                  style={styles.pickerSearchInput}
                />
                {!!stopPickerSearch && (
                  <TouchableOpacity onPress={() => setStopPickerSearch('')}>
                    <Ionicons name="close-circle" size={15} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* List */}
            <ScrollView style={{ maxHeight: 340, paddingHorizontal: 16 }}>
              {stopPickerType === 'STOCKYARD' ? (
                <>
                  {stockyardsList
                    .filter(y => {
                      const q = stopPickerSearch.toLowerCase().trim();
                      return !q || (y.yardName || '').toLowerCase().includes(q) || (y.yardCode || '').toLowerCase().includes(q) || (y.location || '').toLowerCase().includes(q);
                    })
                    .map(y => {
                      const curStop = routeStops.find(s => s.id === stopPickerTargetId);
                      const isChosen = curStop?.stockyardId?.toString() === y.id?.toString();
                      return (
                        <TouchableOpacity
                          key={`yard-${y.id}`}
                          onPress={() => {
                            if (stopPickerTargetId) {
                              handleUpdateStop(stopPickerTargetId, {
                                name: y.yardName,
                                locationType: 'STOCKYARD',
                                stockyardId: y.id,
                                stockyardCode: y.yardCode || `YRD-${y.id}`,
                                stockyardLocation: y.location
                              });
                            }
                            setStopPickerModalOpen(false);
                          }}
                          style={[
                            styles.pickerOptionItem,
                            isChosen && styles.pickerOptionItemActive
                          ]}
                          activeOpacity={0.7}
                        >
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={styles.pickerProjectCodeBadge}>{y.yardCode || `YRD-${y.id}`}</Text>
                              <Text style={[styles.pickerOptionTitle, isChosen && styles.pickerOptionTitleActive]} numberOfLines={1}>
                                {y.yardName}
                              </Text>
                            </View>
                            <Text style={styles.pickerOptionSub}>
                              {y.location ? `Location: ${y.location}` : 'Regional Transit Facility'}
                            </Text>
                          </View>
                          {isChosen && <Feather name="check" size={18} color="#0284C7" />}
                        </TouchableOpacity>
                      );
                    })}
                  {stockyardsList.length === 0 && (
                    <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, color: '#94A3B8' }}>No stockyards found.</Text>
                    </View>
                  )}
                </>
              ) : (
                <>
                  {/* Option: Unassigned */}
                  <TouchableOpacity
                    onPress={() => {
                      if (stopPickerTargetId) {
                        handleUpdateStop(stopPickerTargetId, {
                          supervisor: '',
                          supervisorPhone: ''
                        });
                      }
                      setStopPickerModalOpen(false);
                    }}
                    style={styles.pickerOptionItem}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerOptionTitle}>None / Unassigned</Text>
                      <Text style={styles.pickerOptionSub}>No specific site engineer assigned to this stop</Text>
                    </View>
                  </TouchableOpacity>

                  {teamList
                    .filter(m => {
                      const q = stopPickerSearch.toLowerCase().trim();
                      return !q || (m.name || '').toLowerCase().includes(q) || (m.designation || '').toLowerCase().includes(q) || (m.mobile || '').toLowerCase().includes(q);
                    })
                    .map((m: any) => {
                      const curStop = routeStops.find(s => s.id === stopPickerTargetId);
                      const isChosen = curStop?.supervisor === m.name;
                      return (
                        <TouchableOpacity
                          key={`engr-${m.id}`}
                          onPress={() => {
                            if (stopPickerTargetId) {
                              handleUpdateStop(stopPickerTargetId, {
                                supervisor: m.name,
                                supervisorPhone: m.mobile || m.phone || ''
                              });
                            }
                            setStopPickerModalOpen(false);
                          }}
                          style={[
                            styles.pickerOptionItem,
                            isChosen && styles.pickerOptionItemActive
                          ]}
                          activeOpacity={0.7}
                        >
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={[styles.pickerOptionTitle, isChosen && styles.pickerOptionTitleActive]} numberOfLines={1}>
                              {m.name}
                            </Text>
                            <Text style={styles.pickerOptionSub}>
                              {m.designation || 'Site Operations Lead'}{m.mobile ? ` • ${m.mobile}` : ''}
                            </Text>
                          </View>
                          {isChosen && <Feather name="check" size={18} color="#46B351" />}
                        </TouchableOpacity>
                      );
                    })}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          VIEW BLUEPRINT FULL SCREEN MODAL (NOT A POPUP)
      ========================================================================== */}
      <Modal
        visible={isBlueprintModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsBlueprintModalOpen(false)}
      >
        <View style={[styles.fullScreenModalContainer, { paddingTop: insets.top }]}>
          <StatusBar style="dark" />
          {selectedCorridor && (
            <>
              {/* Full-Screen Top Header */}
              <View style={styles.fullScreenHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => setIsBlueprintModalOpen(false)}
                    style={styles.iconBtn}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="chevron-back" size={20} color="#0F172A" />
                  </TouchableOpacity>
                  <View>
                    <Text style={styles.fullScreenHeaderTitle}>Corridor Blueprint</Text>
                    <Text style={styles.fullScreenHeaderSub}>{selectedCorridor.code}</Text>
                  </View>
                </View>

                <View style={[styles.statusBadge, selectedCorridor.status === 'Draft' && { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.statusText, selectedCorridor.status === 'Draft' && { color: '#92400E' }]}>
                    {selectedCorridor.status}
                  </Text>
                </View>
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 14, paddingBottom: 40, gap: 12 }}
              >
                {/* 1. Corridor Identity & Leadership Card */}
                <View style={styles.blueprintIdentityCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Text style={styles.corridorCode}>{selectedCorridor.code}</Text>
                    <View style={styles.topologyBadge}>
                      <Text style={styles.topologyText}>{selectedCorridor.topology}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>
                    {selectedCorridor.name}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <Feather name="briefcase" size={13} color="#46B351" />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
                      {selectedCorridor.projectName}
                    </Text>
                  </View>

                  {/* Leadership details */}
                  <View style={styles.bpLeadershipRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bpMetaLabel}>Project Head</Text>
                      <Text style={styles.bpMetaValue}>
                        {selectedCorridor.projectHead || 'Operations Team'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bpMetaLabel}>Site In-Charge</Text>
                      <Text style={styles.bpMetaValue}>
                        {selectedCorridor.siteInCharge || selectedCorridor.originSupervisor || 'Field Engineer'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 2. Travel Legs & Activity Specifications */}
                <View style={styles.blueprintLegsSection}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={styles.sheetSectionLabel}>TRAVEL LEGS & ACTIVITY SPECIFICATION</Text>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748B' }}>
                      {selectedCorridor.legs?.length || 0} Travel Legs
                    </Text>
                  </View>

                  {(selectedCorridor.legs || []).map((leg, idx) => (
                    <View key={leg.id || idx} style={styles.blueprintLegCard}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View style={styles.stepCircle}>
                            <Text style={styles.stepNum}>{idx + 1}</Text>
                          </View>
                          <Text style={styles.legCardTitle}>{leg.name}</Text>
                        </View>
                        <View style={[
                          styles.legModeBadge,
                          leg.mode === 'RAIL' ? { backgroundColor: '#0F172A' } : { backgroundColor: '#46B351' }
                        ]}>
                          <Text style={[styles.legModeText, { color: '#FFFFFF' }]}>
                            {leg.mode}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.blueprintLegDetails}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Feather name="circle" size={9} color="#46B351" />
                          <Text style={styles.bpPointText}>
                            Origin: <Text style={{ color: '#0F172A', fontWeight: '700' }}>{leg.fromPoint}</Text>
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Feather name="map-pin" size={9} color="#0F172A" />
                          <Text style={styles.bpPointText}>
                            Destination: <Text style={{ color: '#0F172A', fontWeight: '700' }}>{leg.toPoint}</Text>
                          </Text>
                        </View>
                      </View>

                      <View style={styles.blueprintMetricsRow}>
                        <Text style={styles.bpMetricText}>
                          Activity: <Text style={{ fontWeight: '800', color: '#46B351' }}>Unload & Load</Text>
                        </Text>
                        <Text style={styles.bpMetricText}>
                          Mode: <Text style={{ fontWeight: '800', color: '#0F172A' }}>{leg.mode}</Text>
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                {/* Close Button */}
                <TouchableOpacity
                  onPress={() => setIsBlueprintModalOpen(false)}
                  style={styles.closeFullBlueprintBtn}
                  activeOpacity={0.8}
                >
                  <Text style={styles.closeFullBlueprintBtnText}>Close Blueprint</Text>
                </TouchableOpacity>
              </ScrollView>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  /* 1. Clean Top Header */
  cleanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cleanHeaderTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  cleanHeaderNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#46B351',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  cleanHeaderNewBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },

  /* 2. Dashboard Underline Tabs (All Corridors | Active | Drafts) */
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  tabButton: {
    paddingVertical: 10,
    marginRight: 20,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: '#0284C7',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#0284C7',
    fontWeight: '800',
  },

  /* 3. Dashboard Metric Card (Green & Blue Balance) */
  dashboardMetricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginTop: 10,
    marginBottom: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeaderSmall: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  intermodalBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  intermodalBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#0284C7',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricCol: {
    flex: 1,
  },
  metricDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 14,
  },
  metricNumberBlue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: -0.5,
  },
  metricNumberGreen: {
    fontSize: 22,
    fontWeight: '800',
    color: '#46B351',
    letterSpacing: -0.5,
  },
  metricSubLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  metricTrack: {
    height: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 2,
    marginTop: 6,
    marginBottom: 4,
    overflow: 'hidden',
  },
  metricFill: {
    height: '100%',
    borderRadius: 2,
  },
  metricCaption: {
    fontSize: 9.5,
    color: '#94A3B8',
    fontWeight: '500',
  },

  iconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  scrollArrowBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.5,
  },

  /* 4. Compact Blueprint Cards (Minimal Height) */
  compactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginBottom: 6,
    justifyContent: 'center',
  },
  compactCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compactCodeBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0284C7',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  compactTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  compactCardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  compactProjectText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
    maxWidth: 140,
  },
  compactLegsText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  compactViewBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284C7',
  },

  /* Corridor badge tokens */
  corridorCode: {
    fontSize: 10,
    fontWeight: '900',
    color: '#46B351',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  topologyBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  topologyText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#475569',
  },
  statusBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#46B351',
  },

  /* 4. Floating Action Button */
  floatingActionBtn: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#46B351',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#46B351',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 99,
  },
  floatingActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  /* 5. Full-Screen Blueprint Modal Styles */
  fullScreenModalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  fullScreenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  fullScreenHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  fullScreenHeaderSub: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  blueprintIdentityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  bpLeadershipRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 10,
    paddingTop: 8,
    gap: 12,
  },
  bpMetaLabel: {
    fontSize: 9.5,
    color: '#94A3B8',
    fontWeight: '600',
  },
  bpMetaValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  blueprintLegsSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  sheetSectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  blueprintLegCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 8,
    gap: 6,
  },
  stepCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#46B351',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  legCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  legModeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  legModeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  blueprintLegDetails: {
    gap: 3,
    marginVertical: 2,
  },
  bpPointText: {
    fontSize: 11,
    color: '#475569',
  },
  blueprintMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 6,
  },
  bpMetricText: {
    fontSize: 10,
    color: '#64748B',
  },
  closeFullBlueprintBtn: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  closeFullBlueprintBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },

  /* Studio Modal Styles */
  studioModalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  studioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  studioHeaderTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  studioActivePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  studioActivePillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#46B351',
  },
  studioHeaderSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  studioSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  studioSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#46B351',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  studioSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  studioSectionSub: {
    fontSize: 9.5,
    color: '#64748B',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  inlineDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 4,
  },
  inlineDropdownText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  inlineOverlayMenu: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  inlineSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    gap: 6,
  },
  inlineSearchInput: {
    flex: 1,
    fontSize: 11,
    color: '#0F172A',
    padding: 0,
    height: 24,
  },
  inlineOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  inlineOptionItemActive: {
    backgroundColor: '#F0FDF4',
  },
  inlineOptionTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  inlineOptionTitleActive: {
    color: '#46B351',
  },
  inlineOptionSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  readOnlyCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  readOnlyCodeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0284C7',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.5,
  },
  autoGenPill: {
    backgroundColor: '#E0F2FE',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  autoGenPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0284C7',
  },
  dropdownSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  dropdownSelectorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  inputHint: {
    fontSize: 9,
    color: '#94A3B8',
    marginLeft: 2,
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerModalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginVertical: 3,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  pickerOptionItemActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#46B351',
  },
  pickerOptionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  pickerOptionTitleActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  pickerOptionSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  pickerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 11,
    color: '#0F172A',
    fontWeight: '600',
  },
  pickerProjectCodeBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0284C7',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  studioInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 11,
    fontWeight: '600',
    color: '#0F172A',
  },
  projectPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  projectPillActive: {
    backgroundColor: '#46B351',
    borderColor: '#46B351',
  },
  projectPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  projectPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Flowchart styles */
  flowchartNode: {
    width: 160,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 9,
  },
  flowchartNodeSelected: {
    borderColor: '#46B351',
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    shadowColor: '#46B351',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  nodeLetterCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeLetter: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  nodeRolePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  nodeRolePillOrigin: {
    backgroundColor: '#DCFCE7',
  },
  nodeRolePillDest: {
    backgroundColor: '#DCFCE7',
  },
  nodeRolePillHub: {
    backgroundColor: '#E0F2FE',
  },
  nodeRolePillText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  nodeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
    marginVertical: 4,
  },
  nodeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 4,
    marginTop: 2,
  },
  nodeFooterRole: {
    fontSize: 8.5,
    color: '#64748B',
    fontWeight: '700',
  },
  nodeFooterEngineer: {
    fontSize: 8.5,
    color: '#46B351',
    fontWeight: '700',
    maxWidth: 75,
  },
  flowConnectorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  flowModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    marginBottom: 2,
  },
  flowModeRoad: {
    backgroundColor: '#46B351',
  },
  flowModeRail: {
    backgroundColor: '#0F172A',
  },
  flowModeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  flowLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 1,
  },
  flowLine: {
    width: 20,
    height: 2,
    backgroundColor: '#46B351',
  },
  flowLineRail: {
    backgroundColor: '#0F172A',
    borderStyle: 'dashed',
  },
  insertBetweenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 2,
  },
  insertBetweenBtnText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#46B351',
  },
  inlineInsertModeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    padding: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginTop: 2,
  },
  inlineInsertModeLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Station configuration */
  addYardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#46B351',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addYardBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modeQuickBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  modeQuickBtnText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  stationConfigCard: {
    width: 280,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  activityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  activityBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  stationFieldLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  stationSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  stationStaticBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  stationSelectorMainText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  stationSelectorSubText: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  modeSmallToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  modeSmallToggleText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pickerModalSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },

  /* Footer actions */
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
  },
  draftBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  draftBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  publishBtn: {
    flex: 2,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#46B351',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
