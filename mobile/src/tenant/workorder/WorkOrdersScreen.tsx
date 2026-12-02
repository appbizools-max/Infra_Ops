import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput,
  RefreshControl, Modal, Alert, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { getAuth } from '@react-native-firebase/auth';
import { mobileApiFetch } from '../../services/api';

interface WorkOrder {
  id: number | string;
  orderNumber: string;
  title: string;
  projectId?: string;
  projectName?: string;
  contractorName?: string;
  clientName?: string;
  divisionName?: string;
  scopeSummary?: string;
  description?: string;
  targetQuantity?: string;
  contractQuantity?: string;
  unit?: string;
  contractQuantityUnit?: string;
  rateType?: string;
  ratePerUnit?: number;
  estimatedCost?: number;
  paymentTerms?: string;
  isLossApplicable?: boolean;
  allowedLossPercent?: number;
  status: 'In Progress' | 'Pending Approval' | 'Completed' | 'Pending' | string;
  priority?: string;
  startDate?: string;
  dueDate?: string;
  endDate?: string;
  loadingLocation?: string;
  unloadingLocation?: string;
  transportModes?: string;
  commodity?: string;
  notes?: string;
}

export interface WorksiteItem {
  id: string | number;
  name: string;
  location?: string;
}

export interface DivisionItem {
  id: string | number;
  name: string;
}

export interface ProjectItem {
  id: string | number;
  name: string;
}

export interface ClientItem {
  id: string | number;
  name: string;
  code?: string;
}

const FALLBACK_WORKSITES: WorksiteItem[] = [
  { id: 'ws1', name: 'Rewa Quarry Face (Pit-A)', location: 'Rewa, MP' },
  { id: 'ws2', name: 'Satna Rail Siding', location: 'Satna, MP' },
  { id: 'ws3', name: 'Talcher Coal Siding #3', location: 'Angul, Odisha' },
  { id: 'ws4', name: 'NTPC Thermal Power Plant Bunker #2', location: 'Ramagundam, Telangana' },
  { id: 'ws5', name: 'Pier 104-110 Worksite', location: 'Delhi Metro Corridor' }
];

const FALLBACK_DIVISIONS: DivisionItem[] = [
  { id: 'div1', name: 'Eastern Rail Division' },
  { id: 'div2', name: 'Mining & Quarrying Division' },
  { id: 'div3', name: 'Highway Logistics Division' },
  { id: 'div4', name: 'Heavy Structural Works' }
];

const FALLBACK_PROJECTS: ProjectItem[] = [
  { id: 'prj1', name: 'Metro Station Extension Block-C' },
  { id: 'prj2', name: 'Delhi Metro Rail Project (Phase IV)' },
  { id: 'prj3', name: 'DFCC Freight Corridor Package 5' },
  { id: 'prj4', name: 'National Highway NH-44 Widening' }
];

const FALLBACK_CLIENTS: ClientItem[] = [
  { id: 'cli1', name: 'Eastern Infrastructure Projects Ltd', code: 'EIPL-01' },
  { id: 'cli2', name: 'Tata Steel Long Products', code: 'TSLP-02' },
  { id: 'cli3', name: 'L&T Infrastructure Engineering', code: 'LTI-03' },
  { id: 'cli4', name: 'Bridge & Roof Engineering Co.', code: 'BRE-04' }
];

const STANDARD_COMMODITIES = [
  'Coal',
  'Iron Ore',
  'Sand',
  'Aggregates',
  'Limestone',
  'Steel',
  'Cement',
  'Fly Ash',
  'Gypsum',
  'Bauxite',
  'General Cargo',
  'Civil Materials'
];

const STANDARD_RATE_TYPES = [
  'Per MT',
  'Per Cu.M',
  'Per Ton',
  'Per Trip',
  'Lump Sum'
];

const STANDARD_PAYMENT_TERMS = [
  'Net 30 Days',
  'Net 15 Days',
  'Weekly Milestone',
  'Advance 20% + Balance',
  '100% on Completion'
];

const CALENDAR_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const CALENDAR_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const DEFAULT_WORK_ORDERS: WorkOrder[] = [
  {
    id: 1,
    orderNumber: 'WO-2026-0081',
    title: 'Ballast Stacking & Siding Track Bed Preparation',
    projectId: 'PRJ-001',
    projectName: 'Metro Station Extension Block-C',
    contractorName: 'Eastern Infrastructure Projects Ltd',
    clientName: 'Eastern Infrastructure Projects Ltd',
    scopeSummary: 'Execution of 40mm RDSO ballast spreading, vibratory compaction & side slope dressing at siding yard.',
    targetQuantity: '15,000',
    unit: 'MT',
    commodity: 'Track Ballast 40mm',
    status: 'In Progress',
    priority: 'High',
    startDate: '2026-10-15',
    dueDate: '2026-12-31',
    loadingLocation: 'Rewa Quarry Face (Pit-A)',
    unloadingLocation: 'Satna Rail Siding',
    transportModes: 'Road, Rail'
  },
  {
    id: 2,
    orderNumber: 'WO-2026-0082',
    title: 'Pier Cap Structural Concreting & Bar Bending',
    projectId: 'PRJ-002',
    projectName: 'Delhi Metro Rail Project (Phase IV)',
    contractorName: 'Bridge & Roof Engineering Co.',
    clientName: 'Bridge & Roof Engineering Co.',
    scopeSummary: 'Reinforcement bar fabrication, shuttering and M45 grade transit mix pouring for Pier 104 to Pier 110.',
    targetQuantity: '3,200',
    unit: 'Cu.M',
    commodity: 'M45 Ready Mix Concrete',
    status: 'In Progress',
    priority: 'High',
    startDate: '2026-11-01',
    dueDate: '2027-01-20',
    loadingLocation: 'Batching Plant Alpha',
    unloadingLocation: 'Pier 104-110 Worksite',
    transportModes: 'Road'
  },
  {
    id: 3,
    orderNumber: 'WO-2026-0083',
    title: 'Quarry Face Blasting & GSB Aggregates Crushing',
    projectId: 'PRJ-001',
    projectName: 'Metro Station Extension Block-C',
    contractorName: 'Rewa Mining & Quarry Consortium',
    clientName: 'Rewa Mining & Quarry Consortium',
    scopeSummary: 'Secondary hydraulic breaking and delivery of graded crushed rock sub-base to yard stockpile.',
    targetQuantity: '25,000',
    unit: 'MT',
    commodity: 'Crushed GSB Sub-Base',
    status: 'Pending Approval',
    priority: 'Medium',
    startDate: '2026-11-10',
    dueDate: '2027-02-28',
    loadingLocation: 'Crusher Unit 2',
    unloadingLocation: 'Central Stockyard Yard-1',
    transportModes: 'Road'
  }
];

export default function WorkOrdersScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(DEFAULT_WORK_ORDERS);
  const [activeTab, setActiveTab] = useState<'ALL' | 'IN_PROGRESS' | 'PENDING' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Create Work Order Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  // Form Fields (Full parity with Web)
  const [formTitle, setFormTitle] = useState('');
  const [formClientName, setFormClientName] = useState('');
  const [formDivisionName, setFormDivisionName] = useState('');
  const [formProjectName, setFormProjectName] = useState('');
  const [formCommodity, setFormCommodity] = useState('');
  const [formContractQuantity, setFormContractQuantity] = useState('');
  const [formQuantityUnit, setFormQuantityUnit] = useState('MT');
  const [formRateType, setFormRateType] = useState('');
  const [formRatePerUnit, setFormRatePerUnit] = useState('');
  const [formPaymentTerms, setFormPaymentTerms] = useState('');
  const [formIsLossApplicable, setFormIsLossApplicable] = useState(false);
  const [formAllowedLossPercent, setFormAllowedLossPercent] = useState('0.5%');
  const [formTransportMode, setFormTransportMode] = useState('Road');
  const [formLoadingLocation, setFormLoadingLocation] = useState('');
  const [formUnloadingLocation, setFormUnloadingLocation] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Calendar Popup Modal State
  const [calendarTarget, setCalendarTarget] = useState<'startDate' | 'dueDate' | null>(null);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [tempDate, setTempDate] = useState('');

  // Selected Order Detail Modal State
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);

  // Synced Backend Collections
  const [worksites, setWorksites] = useState<WorksiteItem[]>(FALLBACK_WORKSITES);
  const [divisions, setDivisions] = useState<DivisionItem[]>(FALLBACK_DIVISIONS);
  const [projects, setProjects] = useState<ProjectItem[]>(FALLBACK_PROJECTS);
  const [clients, setClients] = useState<ClientItem[]>(FALLBACK_CLIENTS);
  const [syncing, setSyncing] = useState(false);

  // Active Dropdown Picker Modal State
  type PickerType = 'loadingLocation' | 'unloadingLocation' | 'division' | 'client' | 'project' | 'commodity' | 'rateType' | 'paymentTerms' | null;
  const [activePicker, setActivePicker] = useState<PickerType>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [isCustomInputOpen, setIsCustomInputOpen] = useState(false);
  const [customInputValue, setCustomInputValue] = useState('');

  const fetchWorkOrders = async () => {
    try {
      const res = await mobileApiFetch('/api/tenant/work-orders');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setWorkOrders(data);
        }
      }
    } catch (err) {
      console.warn('Error loading work orders:', err);
    }
  };

  const syncAllData = async () => {
    setSyncing(true);
    try {
      const user = getAuth().currentUser;
      const uid = user?.uid;

      // 1. Work Orders
      await fetchWorkOrders();

      // 2. Worksites
      try {
        const resWs = await mobileApiFetch(uid ? `/api/tenant/worksites/${uid}` : '/api/tenant/worksites');
        if (resWs.ok) {
          const data = await resWs.json();
          if (Array.isArray(data) && data.length > 0) setWorksites(data);
        }
      } catch {}

      // 3. Divisions
      try {
        const resDiv = await mobileApiFetch(uid ? `/api/tenant/divisions/${uid}` : '/api/tenant/divisions');
        if (resDiv.ok) {
          const data = await resDiv.json();
          if (Array.isArray(data) && data.length > 0) setDivisions(data);
        }
      } catch {}

      // 4. Projects
      try {
        const resPrj = await mobileApiFetch(uid ? `/api/tenant/projects/${uid}` : '/api/tenant/projects');
        if (resPrj.ok) {
          const data = await resPrj.json();
          if (Array.isArray(data) && data.length > 0) setProjects(data);
        }
      } catch {}

      // 5. Clients
      try {
        const resCli = await mobileApiFetch(uid ? `/api/tenant/accounts/clients/${uid}` : '/api/tenant/accounts/clients');
        if (resCli.ok) {
          const data = await resCli.json();
          if (Array.isArray(data) && data.length > 0) setClients(data);
        }
      } catch {}
    } catch (err) {
      console.warn('Sync error:', err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    syncAllData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncAllData();
    setRefreshing(false);
  };

  const togglePicker = (type: PickerType) => {
    if (activePicker === type) {
      setActivePicker(null);
    } else {
      setActivePicker(type);
      setPickerSearch('');
      setIsCustomInputOpen(false);
      setCustomInputValue('');
    }
  };
  const openPicker = togglePicker;

  const handleSelectPickerItem = (val: string) => {
    if (activePicker === 'client') setFormClientName(val);
    else if (activePicker === 'division') setFormDivisionName(val);
    else if (activePicker === 'project') setFormProjectName(val);
    else if (activePicker === 'loadingLocation') setFormLoadingLocation(val);
    else if (activePicker === 'unloadingLocation') setFormUnloadingLocation(val);
    else if (activePicker === 'commodity') setFormCommodity(val);
    else if (activePicker === 'rateType') setFormRateType(val);
    else if (activePicker === 'paymentTerms') setFormPaymentTerms(val);
    setActivePicker(null);
  };

  const getPickerItems = () => {
    const q = pickerSearch.toLowerCase();
    if (activePicker === 'loadingLocation' || activePicker === 'unloadingLocation') {
      return worksites
        .filter(ws => (ws.name || '').toLowerCase().includes(q) || (ws.location || '').toLowerCase().includes(q))
        .map(ws => ({ id: ws.id, label: ws.name, sub: ws.location }));
    }
    if (activePicker === 'division') {
      return divisions
        .filter(d => (d.name || '').toLowerCase().includes(q))
        .map(d => ({ id: d.id, label: d.name, sub: undefined }));
    }
    if (activePicker === 'project') {
      return projects
        .filter(p => (p.name || '').toLowerCase().includes(q))
        .map(p => ({ id: p.id, label: p.name, sub: undefined }));
    }
    if (activePicker === 'client') {
      return clients
        .filter(c => (c.name || '').toLowerCase().includes(q) || (c.code || '').toLowerCase().includes(q))
        .map(c => ({ id: c.id, label: c.name, sub: c.code }));
    }
    if (activePicker === 'commodity') {
      return STANDARD_COMMODITIES
        .filter(c => c.toLowerCase().includes(q))
        .map((c, idx) => ({ id: idx, label: c, sub: undefined }));
    }
    if (activePicker === 'rateType') {
      return STANDARD_RATE_TYPES
        .filter(rt => rt.toLowerCase().includes(q))
        .map((rt, idx) => ({ id: idx, label: rt, sub: undefined }));
    }
    if (activePicker === 'paymentTerms') {
      return STANDARD_PAYMENT_TERMS
        .filter(pt => pt.toLowerCase().includes(q))
        .map((pt, idx) => ({ id: idx, label: pt, sub: undefined }));
    }
    return [];
  };

  const isCurrentPickerSelected = (label: string) => {
    if (activePicker === 'loadingLocation') return formLoadingLocation === label;
    if (activePicker === 'unloadingLocation') return formUnloadingLocation === label;
    if (activePicker === 'division') return formDivisionName === label;
    if (activePicker === 'project') return formProjectName === label;
    if (activePicker === 'client') return formClientName === label;
    if (activePicker === 'commodity') return formCommodity === label;
    if (activePicker === 'rateType') return formRateType === label;
    if (activePicker === 'paymentTerms') return formPaymentTerms === label;
    return false;
  };

  const renderInlineDropdown = (type: PickerType) => {
    if (activePicker !== type) return null;

    const items = getPickerItems();
    const hasSearch = type === 'loadingLocation' || type === 'unloadingLocation' || type === 'client' || type === 'project' || type === 'commodity';
    const trimmedQuery = pickerSearch.trim();
    const isCustomMatch = trimmedQuery.length > 0 && !items.some(it => it.label.toLowerCase() === trimmedQuery.toLowerCase());

    return (
      <View style={styles.dropdownCard}>
        {/* Search & Custom Input Bar */}
        {hasSearch && (
          <View style={styles.dropdownSearchRow}>
            <Ionicons name="search" size={14} color="#94A3B8" />
            <TextInput
              style={styles.dropdownSearchField}
              placeholder="Search or enter custom name..."
              placeholderTextColor="#94A3B8"
              value={pickerSearch}
              onChangeText={setPickerSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {pickerSearch.length > 0 && (
              <TouchableOpacity onPress={() => setPickerSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={15} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Quick Custom Match Action */}
        {hasSearch && isCustomMatch && (
          <TouchableOpacity
            style={styles.customMatchRow}
            onPress={() => handleSelectPickerItem(trimmedQuery)}
            activeOpacity={0.7}
          >
            <View style={styles.customMatchIconCircle}>
              <Ionicons name="add" size={13} color="#0284C7" />
            </View>
            <Text style={styles.customMatchText} numberOfLines={1}>
              Use "<Text style={{ fontWeight: '800', color: '#0284C7' }}>{trimmedQuery}</Text>"
            </Text>
            <View style={styles.customPill}>
              <Text style={styles.customPillText}>Custom</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Scrollable Clean Items List */}
        <ScrollView
          style={{ maxHeight: 220 }}
          contentContainerStyle={{ paddingBottom: 6 }}
          nestedScrollEnabled={true}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          bounces={true}
        >
          {items.map((item: any) => {
            const isSelected = isCurrentPickerSelected(item.label);
            return (
              <TouchableOpacity
                key={String(item.id ?? item.label)}
                style={[styles.dropdownItemRow, isSelected && styles.dropdownItemRowActive]}
                onPress={() => handleSelectPickerItem(item.label)}
                activeOpacity={0.65}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text
                    style={[styles.dropdownItemTitle, isSelected && styles.dropdownItemTitleActive]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  {item.sub ? (
                    <Text style={styles.dropdownItemSubtitle} numberOfLines={1}>
                      {item.sub}
                    </Text>
                  ) : null}
                </View>
                {isSelected && (
                  <Ionicons name="checkmark" size={16} color="#0284C7" style={{ marginLeft: 6 }} />
                )}
              </TouchableOpacity>
            );
          })}
          {items.length === 0 && !isCustomMatch && (
            <View style={{ paddingVertical: 14, alignItems: 'center' }}>
              <Text style={styles.dropdownEmptyText}>No matching options</Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  };

  // Calendar Helpers
  const openCalendar = (target: 'startDate' | 'dueDate') => {
    setActivePicker(null);
    setCalendarTarget(target);
    const existingVal = target === 'startDate' ? formStartDate : formDueDate;
    if (existingVal && /^\d{4}-\d{2}-\d{2}$/.test(existingVal)) {
      const [y, m] = existingVal.split('-').map(Number);
      setCalendarYear(y);
      setCalendarMonth(m - 1);
      setTempDate(existingVal);
    } else {
      const now = new Date();
      setCalendarYear(now.getFullYear());
      setCalendarMonth(now.getMonth());
      setTempDate(existingVal || '');
    }
  };

  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear(y => y - 1);
    } else {
      setCalendarMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear(y => y + 1);
    } else {
      setCalendarMonth(m => m + 1);
    }
  };

  const applyCalendarPreset = (daysToAdd: number) => {
    let base = new Date();
    if (calendarTarget === 'dueDate' && formStartDate && /^\d{4}-\d{2}-\d{2}$/.test(formStartDate)) {
      const [y, m, d] = formStartDate.split('-').map(Number);
      base = new Date(y, m - 1, d);
    }
    const targetDt = new Date(base.getTime() + daysToAdd * 86400000);
    const y = targetDt.getFullYear();
    const m = targetDt.getMonth();
    const d = targetDt.getDate();
    const formatted = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    setCalendarYear(y);
    setCalendarMonth(m);
    setTempDate(formatted);
    if (calendarTarget === 'startDate') setFormStartDate(formatted);
    if (calendarTarget === 'dueDate') setFormDueDate(formatted);
  };

  const isPresetActive = (daysToAdd: number) => {
    let base = new Date();
    if (calendarTarget === 'dueDate' && formStartDate && /^\d{4}-\d{2}-\d{2}$/.test(formStartDate)) {
      const [y, m, d] = formStartDate.split('-').map(Number);
      base = new Date(y, m - 1, d);
    }
    const targetDt = new Date(base.getTime() + daysToAdd * 86400000);
    const y = targetDt.getFullYear();
    const m = targetDt.getMonth();
    const d = targetDt.getDate();
    const formatted = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return tempDate === formatted;
  };

  const getCalendarDays = () => {
    const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay(); // 0 = Sun
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(calendarYear, calendarMonth, 0).getDate();

    const days: { dateStr: string; dayNum: number; year: number; month: number; isCurrentMonth: boolean; isToday: boolean }[] = [];
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevMonth = calendarMonth === 0 ? 11 : calendarMonth - 1;
      const prevYear = calendarMonth === 0 ? calendarYear - 1 : calendarYear;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dateStr, dayNum: d, year: prevYear, month: prevMonth, isCurrentMonth: false, isToday: dateStr === todayStr });
    }

    // Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dateStr, dayNum: d, year: calendarYear, month: calendarMonth, isCurrentMonth: true, isToday: dateStr === todayStr });
    }

    // Trailing days from next month
    const totalFilled = days.length;
    const remaining = (7 - (totalFilled % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = calendarMonth === 11 ? 0 : calendarMonth + 1;
      const nextYear = calendarMonth === 11 ? calendarYear + 1 : calendarYear;
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dateStr, dayNum: d, year: nextYear, month: nextMonth, isCurrentMonth: false, isToday: dateStr === todayStr });
    }

    return days;
  };

  const getFriendlyDatePreview = (dateStr: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return 'No date selected';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${weekdays[dt.getDay()]}, ${d} ${months[dt.getMonth()]} ${y}`;
  };

  const handleCreateWorkOrder = async () => {
    if (!formTitle.trim()) {
      Alert.alert('Required', 'Please enter a work order title.');
      return;
    }

    setCreating(true);
    try {
      const qtyNum = parseFloat(formContractQuantity.replace(/,/g, '')) || 0;
      const rateNum = parseFloat(formRatePerUnit.replace(/,/g, '')) || 0;
      const calculatedCost = qtyNum * rateNum;

      const payload = {
        title: formTitle.trim(),
        clientName: formClientName.trim() || 'Direct Client Contract',
        divisionName: formDivisionName.trim() || 'Eastern Rail Division',
        projectName: formProjectName.trim() || undefined,
        commodity: formCommodity.trim() || 'Track Ballast 40mm',
        contractQuantity: formContractQuantity.trim() || '10,000',
        contractQuantityUnit: formQuantityUnit || 'MT',
        rateType: formRateType || 'Per MT',
        ratePerUnit: rateNum,
        estimatedCost: calculatedCost || undefined,
        paymentTerms: formPaymentTerms || 'Net 30 Days',
        isLossApplicable: formIsLossApplicable,
        allowedLossPercent: formIsLossApplicable ? (parseFloat(formAllowedLossPercent.replace('%', '')) || 0.5) : 0,
        transportModes: formTransportMode || 'Road',
        loadingLocation: formLoadingLocation.trim() || undefined,
        unloadingLocation: formUnloadingLocation.trim() || undefined,
        startDate: formStartDate.trim() || new Date().toISOString().split('T')[0],
        dueDate: formDueDate.trim() || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        endDate: formDueDate.trim() || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        description: formDescription.trim() || undefined,
        notes: formNotes.trim() || undefined,
        status: 'In Progress'
      };

      const res = await mobileApiFetch('/api/tenant/work-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const created = await res.json();
        setWorkOrders(prev => [created, ...prev]);
        setIsCreateModalOpen(false);

        // Reset fields
        setFormTitle('');
        setFormClientName('');
        setFormDivisionName('');
        setFormProjectName('');
        setFormCommodity('');
        setFormContractQuantity('');
        setFormQuantityUnit('MT');
        setFormRateType('');
        setFormRatePerUnit('');
        setFormPaymentTerms('');
        setFormIsLossApplicable(false);
        setFormAllowedLossPercent('0.5%');
        setFormTransportMode('Road');
        setFormLoadingLocation('');
        setFormUnloadingLocation('');
        setFormStartDate('');
        setFormDueDate('');
        setFormDescription('');
        setFormNotes('');

        Alert.alert('Success', `Work Order ${created.orderNumber || ''} created successfully!`);
      } else {
        const errData = await res.json().catch(() => ({}));
        Alert.alert('Error', errData.error || 'Failed to create work order.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection failed.');
    } finally {
      setCreating(false);
    }
  };

  const filtered = workOrders.filter(wo => {
    const q = searchQuery.toLowerCase();
    const orderNum = wo.orderNumber || '';
    const title = wo.title || '';
    const contractor = wo.contractorName || wo.clientName || '';
    const proj = wo.projectName || '';

    const matchSearch =
      !q ||
      orderNum.toLowerCase().includes(q) ||
      title.toLowerCase().includes(q) ||
      contractor.toLowerCase().includes(q) ||
      proj.toLowerCase().includes(q);

    const matchTab =
      activeTab === 'ALL' ||
      (activeTab === 'IN_PROGRESS' && wo.status !== 'Completed') ||
      (activeTab === 'COMPLETED' && wo.status === 'Completed');

    return matchSearch && matchTab;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      {/* App Bar (Clean, Professional, Non-overlapping) */}
      <View style={styles.appBar}>
        <View style={styles.appBarLeft}>
          <TouchableOpacity
            onPress={() => {
              if (navigation?.canGoBack && navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Dashboard');
              }
            }}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={22} color="#0F172A" />
          </TouchableOpacity>
          <View style={styles.appBarTextGroup}>
            <Text style={styles.appBarTitle} numberOfLines={1}>Work Orders</Text>
            <Text style={styles.appBarSubtitle} numberOfLines={1}>Contracts & Site Packages</Text>
          </View>
        </View>

        {/* Clean Header Create Button */}
        <TouchableOpacity
          onPress={() => setIsCreateModalOpen(true)}
          style={styles.addOrderBtn}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addOrderBtnText}>New Order</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284C7']} />}
      >
        {/* Segmented Filter Control */}
        <View style={styles.segmentedControlTrack}>
          <TouchableOpacity
            style={[styles.segmentedControlTab, activeTab === 'ALL' && styles.segmentedControlTabActive]}
            onPress={() => setActiveTab('ALL')}
            activeOpacity={0.7}
          >
            <Text style={[styles.segmentedControlText, activeTab === 'ALL' && styles.segmentedControlTextActive]}>
              All ({workOrders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentedControlTab, activeTab === 'IN_PROGRESS' && styles.segmentedControlTabActive]}
            onPress={() => setActiveTab('IN_PROGRESS')}
            activeOpacity={0.7}
          >
            <Text style={[styles.segmentedControlText, activeTab === 'IN_PROGRESS' && styles.segmentedControlTextActive]}>
              Active
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentedControlTab, activeTab === 'COMPLETED' && styles.segmentedControlTabActive]}
            onPress={() => setActiveTab('COMPLETED')}
            activeOpacity={0.7}
          >
            <Text style={[styles.segmentedControlText, activeTab === 'COMPLETED' && styles.segmentedControlTextActive]}>
              Completed
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={15} color="#94A3B8" />
          <TextInput
            placeholder="Search order number, title, contractor..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Work Orders List Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={styles.sectionLabel}>PACKAGES & CONTRACTS ({filtered.length})</Text>
        </View>

        {filtered.map(wo => {
          const contractorDisplay = wo.contractorName || wo.clientName || 'General Contractor';
          const quantityDisplay = wo.targetQuantity || wo.contractQuantity || '10,000';
          const unitDisplay = wo.unit || wo.contractQuantityUnit || 'MT';

          const isInProgress = wo.status === 'In Progress';
          const isPending = wo.status === 'Pending' || wo.status === 'Pending Approval';
          const isCompleted = wo.status === 'Completed';
          const accentColor = isInProgress ? '#0284C7' : isPending ? '#D97706' : isCompleted ? '#2563EB' : '#64748B';

          return (
            <TouchableOpacity
              key={wo.id}
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => setSelectedOrder(wo)}
            >
              {/* Left Color Accent Bar */}
              <View style={[styles.cardAccentBar, { backgroundColor: accentColor }]} />

              <View style={styles.cardInner}>
                {/* Row 1: Code & Status with Live Dot */}
                <View style={styles.cardHeaderRow}>
                  <View style={styles.woCodeBadge}>
                    <Text style={styles.woCode}>{wo.orderNumber}</Text>
                  </View>
                  <View style={[styles.statusBadge, isInProgress ? styles.statusBadgeActive : isPending ? styles.statusBadgePending : styles.statusBadgeDone]}>
                    <View style={[styles.statusDot, { backgroundColor: accentColor }]} />
                    <Text style={[styles.statusText, { color: accentColor }]}>{wo.status}</Text>
                  </View>
                </View>

                {/* Row 2: Title */}
                <Text style={styles.woTitle} numberOfLines={1}>{wo.title}</Text>

                {/* Row 3: Compact One-Line Metadata: Scope, Contractor & Due Date */}
                <View style={styles.compactMetaRow}>
                  <Text style={styles.scopeVal}>
                    {quantityDisplay} {unitDisplay}
                  </Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.contractorVal} numberOfLines={1}>
                    {contractorDisplay}
                  </Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.dueDateVal} numberOfLines={1}>
                    {wo.dueDate || '2026-12-31'}
                  </Text>
                  <Feather name="chevron-right" size={13} color="#94A3B8" style={{ marginLeft: 'auto' }} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── MODAL: PROFESSIONAL CREATE NEW WORK ORDER ── */}
      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalScreen, { paddingTop: insets.top }]}
        >
          <StatusBar style="dark" />

          {/* Modal Header Bar - Apple HIG / Clean Enterprise Style */}
          <View style={styles.modalAppBar}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => setIsCreateModalOpen(false)}
                style={styles.modalCancelHeaderBtn}
              >
                <Text style={styles.modalCancelHeaderBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={syncAllData}
                style={styles.syncTopBtn}
                activeOpacity={0.7}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color="#0284C7" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Feather name="refresh-cw" size={11} color="#0284C7" />
                    <Text style={styles.syncTopBtnText}>Sync</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={{ alignItems: 'center' }}>
              <Text style={styles.modalTitle}>New Work Order</Text>
              <Text style={styles.modalSubtitle}>Scope, contractor & logistics</Text>
            </View>

            <TouchableOpacity
              onPress={handleCreateWorkOrder}
              disabled={creating}
              style={styles.modalSaveHeaderBtn}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.modalSaveHeaderBtnText}>Create</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
          >
            {/* Section 1: Order Identity & Client */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionCategory}>1. ORDER IDENTITY & CLIENT</Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Work Order Title <Text style={{ color: '#E11D48' }}>*</Text></Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g. Coal Transport & Stacking Operations Phase 1"
                  placeholderTextColor="#94A3B8"
                  value={formTitle}
                  onChangeText={setFormTitle}
                />
              </View>

              {/* Client Dropdown Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Client / Contractor Name</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'client' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('client')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formClientName && styles.placeholderText]} numberOfLines={1}>
                    {formClientName || 'Select client or type custom name...'}
                  </Text>
                  <Feather name={activePicker === 'client' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'client' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('client')}
              </View>

              {/* Division Dropdown Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Division / Business Unit</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'division' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('division')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formDivisionName && styles.placeholderText]} numberOfLines={1}>
                    {formDivisionName || 'Select division...'}
                  </Text>
                  <Feather name={activePicker === 'division' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'division' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('division')}
              </View>

              {/* Associated Project Dropdown Selector */}
              <View style={[styles.fieldGroup, { marginBottom: 0 }]}>
                <Text style={styles.fieldLabel}>Associated Project</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'project' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('project')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formProjectName && styles.placeholderText]} numberOfLines={1}>
                    {formProjectName || 'Select project or type custom...'}
                  </Text>
                  <Feather name={activePicker === 'project' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'project' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('project')}
              </View>
            </View>

            {/* Section 2: Logistics Corridor & Transport */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionCategory}>2. LOGISTICS CORRIDOR & TRANSIT</Text>

              {/* Loading Location (Origin) Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Loading Location (Origin / Start Point)</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'loadingLocation' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('loadingLocation')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formLoadingLocation && styles.placeholderText]} numberOfLines={1}>
                    {formLoadingLocation || 'Select work site or type origin...'}
                  </Text>
                  <Feather name={activePicker === 'loadingLocation' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'loadingLocation' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('loadingLocation')}
              </View>

              {/* Unloading Location (Destination) Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Unloading Location (Destination / End Point)</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'unloadingLocation' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('unloadingLocation')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formUnloadingLocation && styles.placeholderText]} numberOfLines={1}>
                    {formUnloadingLocation || 'Select work site or type destination...'}
                  </Text>
                  <Feather name={activePicker === 'unloadingLocation' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'unloadingLocation' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('unloadingLocation')}
              </View>

              <View style={[styles.fieldGroup, { marginBottom: 0 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={styles.fieldLabel}>Mode(s) of Transport</Text>
                  <Text style={{ fontSize: 10, color: '#64748B', fontWeight: '500' }}>
                    Select all that apply
                  </Text>
                </View>
                <View style={styles.modeCardsRow}>
                  {[
                    { id: 'Road', label: 'Road Transit', sub: 'Trucks / Trailers', icon: 'car-outline' },
                    { id: 'Rail', label: 'Rail Transit', sub: 'Rakes / Freight Rail', icon: 'train-outline' }
                  ].map(m => {
                    const selectedModes = formTransportMode ? formTransportMode.split(',').map(s => s.trim()) : [];
                    const isSelected = selectedModes.includes(m.id);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => {
                          let nextModes: string[];
                          if (isSelected) {
                            nextModes = selectedModes.filter(s => s !== m.id);
                            if (nextModes.length === 0) nextModes = [m.id]; // keep at least 1
                          } else {
                            nextModes = [...selectedModes, m.id];
                          }
                          setFormTransportMode(nextModes.join(', '));
                        }}
                        style={[
                          styles.modeCard,
                          isSelected && styles.modeCardActive
                        ]}
                        activeOpacity={0.75}
                      >
                        <View style={[styles.modeIconCircle, isSelected && styles.modeIconCircleActive]}>
                          <Ionicons
                            name={m.icon as any}
                            size={18}
                            color={isSelected ? '#FFFFFF' : '#64748B'}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.modeCardTitle, isSelected && styles.modeCardTitleActive]}>
                            {m.label}
                          </Text>
                          <Text style={styles.modeCardSub}>{m.sub}</Text>
                        </View>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={16} color="#0284C7" />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Section 3: Scope, Quantities & Commercial Terms */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionCategory}>3. SCOPE, QUANTITY & COMMERCIAL TERMS</Text>

              {/* Commodity Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Commodity Material</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'commodity' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('commodity')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formCommodity && styles.placeholderText]} numberOfLines={1}>
                    {formCommodity || 'Select commodity...'}
                  </Text>
                  <Feather name={activePicker === 'commodity' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'commodity' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('commodity')}
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.fieldLabel}>Contract Quantity</Text>
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="e.g. 15,000"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={formContractQuantity}
                    onChangeText={setFormContractQuantity}
                  />
                </View>

                <View style={{ flex: 1.8 }}>
                  <Text style={styles.fieldLabel}>Unit</Text>
                  <View style={styles.segmentedUnitRow}>
                    {['MT', 'Cu.M', 'Ton', 'KL'].map(u => (
                      <TouchableOpacity
                        key={u}
                        onPress={() => setFormQuantityUnit(u)}
                        style={[
                          styles.segmentedUnitBtn,
                          formQuantityUnit === u && styles.segmentedUnitBtnActive
                        ]}
                      >
                        <Text style={[styles.segmentedUnitText, formQuantityUnit === u && styles.segmentedUnitTextActive]}>
                          {u}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              {/* Rate Type / Billing Basis Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Rate Type / Billing Basis</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'rateType' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('rateType')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formRateType && styles.placeholderText]} numberOfLines={1}>
                    {formRateType || 'Select rate basis...'}
                  </Text>
                  <Feather name={activePicker === 'rateType' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'rateType' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('rateType')}
              </View>

              {/* Rate per Unit */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Rate / Unit (₹ / {formQuantityUnit})</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g. 450"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={formRatePerUnit}
                  onChangeText={setFormRatePerUnit}
                />
              </View>

              {/* Auto Calculated Total Value */}
              <View style={styles.calcCostBox}>
                <View>
                  <Text style={styles.calcCostLabel}>ESTIMATED CONTRACT VALUE</Text>
                  <Text style={{ fontSize: 9, color: '#047857', fontWeight: '600', marginTop: 1 }}>
                    Auto: {formContractQuantity || 0} {formQuantityUnit} × ₹{formRatePerUnit || 0}
                  </Text>
                </View>
                <Text style={styles.calcCostVal}>
                  ₹{(
                    (parseFloat(String(formContractQuantity).replace(/,/g, '')) || 0) *
                    (parseFloat(String(formRatePerUnit).replace(/,/g, '')) || 0)
                  ).toLocaleString('en-IN')}
                </Text>
              </View>

              {/* Payment Terms Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Payment & Billing Terms</Text>
                <TouchableOpacity
                  style={[styles.dropdownInput, activePicker === 'paymentTerms' && styles.dropdownInputActive]}
                  onPress={() => togglePicker('paymentTerms')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownInputText, !formPaymentTerms && styles.placeholderText]} numberOfLines={1}>
                    {formPaymentTerms || 'Select payment terms...'}
                  </Text>
                  <Feather name={activePicker === 'paymentTerms' ? "chevron-up" : "chevron-down"} size={16} color={activePicker === 'paymentTerms' ? "#0284C7" : "#64748B"} />
                </TouchableOpacity>

                {/* Inline Dropdown Directly Below Field */}
                {renderInlineDropdown('paymentTerms')}
              </View>

              {/* Transit / Moisture Loss Clause */}
              <View style={[styles.fieldGroup, { marginBottom: 0 }]}>
                <Text style={styles.fieldLabel}>Transit / Moisture Loss Clause</Text>
                <View style={styles.lossToggleRow}>
                  <TouchableOpacity
                    onPress={() => setFormIsLossApplicable(false)}
                    style={[styles.lossToggleBtn, !formIsLossApplicable && styles.lossToggleBtnActive]}
                  >
                    <Text style={[styles.lossToggleText, !formIsLossApplicable && styles.lossToggleTextActive]}>
                      No Loss Allowed (Strict)
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setFormIsLossApplicable(true)}
                    style={[styles.lossToggleBtn, formIsLossApplicable && styles.lossToggleBtnActive]}
                  >
                    <Text style={[styles.lossToggleText, formIsLossApplicable && styles.lossToggleTextActive]}>
                      Loss Applicable
                    </Text>
                  </TouchableOpacity>
                </View>

                {formIsLossApplicable && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={[styles.fieldLabel, { fontSize: 10 }]}>Allowed Loss Percentage</Text>
                    <View style={styles.chipWrap}>
                      {['0.25%', '0.50%', '1.00%', '1.50%', '2.00%'].map(pct => (
                        <TouchableOpacity
                          key={pct}
                          onPress={() => setFormAllowedLossPercent(pct)}
                          style={[styles.chipBtn, formAllowedLossPercent === pct && styles.chipBtnActive]}
                        >
                          <Text style={[styles.chipBtnText, formAllowedLossPercent === pct && styles.chipBtnTextActive]}>
                            {pct}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            </View>

            {/* Section 4: Schedule & Specifications */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionCategory}>4. SCHEDULE & SPECIFICATIONS</Text>

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Start Date</Text>
                  <TouchableOpacity
                    style={[styles.datePickerInput, calendarTarget === 'startDate' && styles.datePickerInputActive]}
                    onPress={() => openCalendar('startDate')}
                    activeOpacity={0.7}
                  >
                    <Feather name="calendar" size={15} color={formStartDate ? "#0284C7" : "#94A3B8"} />
                    <Text style={[styles.datePickerInputText, !formStartDate && styles.placeholderText]} numberOfLines={1}>
                      {formStartDate || 'Select start date...'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>End / Due Date</Text>
                  <TouchableOpacity
                    style={[styles.datePickerInput, calendarTarget === 'dueDate' && styles.datePickerInputActive]}
                    onPress={() => openCalendar('dueDate')}
                    activeOpacity={0.7}
                  >
                    <Feather name="calendar" size={15} color={formDueDate ? "#0284C7" : "#94A3B8"} />
                    <Text style={[styles.datePickerInputText, !formDueDate && styles.placeholderText]} numberOfLines={1}>
                      {formDueDate || 'Select due date...'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Scope Summary / Description</Text>
                <TextInput
                  style={[styles.fieldInput, { height: 65, textAlignVertical: 'top' }]}
                  placeholder="Detailed execution scope, equipment and site milestones..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={formDescription}
                  onChangeText={setFormDescription}
                />
              </View>

              <View style={[styles.fieldGroup, { marginBottom: 0 }]}>
                <Text style={styles.fieldLabel}>Special Instructions & Notes</Text>
                <TextInput
                  style={[styles.fieldInput, { height: 65, textAlignVertical: 'top' }]}
                  placeholder="Contractual penalties, weighbridge protocols, site safety remarks..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={formNotes}
                  onChangeText={setFormNotes}
                />
              </View>
            </View>

            {/* Submit Action Button */}
            <TouchableOpacity
              onPress={handleCreateWorkOrder}
              disabled={creating}
              style={styles.modalPrimaryActionBtn}
              activeOpacity={0.85}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.modalPrimaryActionBtnText}>Save & Publish Work Order</Text>
                </View>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── MODAL: INTERACTIVE CALENDAR POPUP ── */}
      <Modal
        visible={!!calendarTarget}
        animationType="fade"
        transparent={true}
        statusBarTranslucent={true}
        onRequestClose={() => setCalendarTarget(null)}
      >
        <View style={styles.calendarModalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setCalendarTarget(null)}
          />
          <View style={styles.calendarCard}>
            {/* Emerald Header Banner */}
            <View style={styles.calendarHeaderBanner}>
              <View style={styles.calendarHeaderRow}>
                <View style={styles.calendarTitleRow}>
                  <View style={styles.calendarIconCircle}>
                    <Feather name="calendar" size={15} color="#FFFFFF" />
                  </View>
                  <View>
                    <Text style={styles.calendarTitle}>
                      {calendarTarget === 'startDate' ? 'Select Start Date' : 'Select End / Due Date'}
                    </Text>
                    <Text style={styles.calendarSubtitle}>
                      {getFriendlyDatePreview(tempDate)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setCalendarTarget(null)}
                  style={styles.calendarCloseBtn}
                  activeOpacity={0.7}
                >
                  <Feather name="x" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Quick Presets Pills */}
              <View style={styles.calendarPresetsRow}>
                {calendarTarget === 'startDate' ? (
                  <>
                    {[
                      { label: 'Today', days: 0 },
                      { label: 'Tomorrow', days: 1 },
                      { label: '+7 Days', days: 7 },
                      { label: '+14 Days', days: 14 }
                    ].map(p => {
                      const isActive = isPresetActive(p.days);
                      return (
                        <TouchableOpacity
                          key={p.label}
                          onPress={() => applyCalendarPreset(p.days)}
                          style={[styles.calendarPresetChip, isActive && styles.calendarPresetChipActive]}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.calendarPresetChipText, isActive && styles.calendarPresetChipTextActive]}>
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {[
                      { label: '+15d', days: 15 },
                      { label: '+30d', days: 30 },
                      { label: '+60d', days: 60 },
                      { label: '+90d', days: 90 },
                      { label: '+180d', days: 180 }
                    ].map(p => {
                      const isActive = isPresetActive(p.days);
                      return (
                        <TouchableOpacity
                          key={p.label}
                          onPress={() => applyCalendarPreset(p.days)}
                          style={[styles.calendarPresetChip, isActive && styles.calendarPresetChipActive]}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.calendarPresetChipText, isActive && styles.calendarPresetChipTextActive]}>
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )}
              </View>
            </View>

            {/* Calendar White Body */}
            <View style={styles.calendarBody}>
              {/* Month Navigation */}
              <View style={styles.calendarMonthNav}>
                <TouchableOpacity
                  onPress={handlePrevMonth}
                  style={styles.calendarMonthNavBtn}
                  activeOpacity={0.7}
                >
                  <Feather name="chevron-left" size={18} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.calendarMonthText}>
                  {CALENDAR_MONTH_NAMES[calendarMonth]} {calendarYear}
                </Text>
                <TouchableOpacity
                  onPress={handleNextMonth}
                  style={styles.calendarMonthNavBtn}
                  activeOpacity={0.7}
                >
                  <Feather name="chevron-right" size={18} color="#0F172A" />
                </TouchableOpacity>
              </View>

              {/* Weekday Row */}
              <View style={styles.calendarWeekdaysRow}>
                {CALENDAR_WEEKDAYS.map(w => (
                  <Text key={w} style={styles.calendarWeekdayText}>
                    {w}
                  </Text>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.calendarDaysGrid}>
                {getCalendarDays().map(day => {
                  const isSelected = tempDate === day.dateStr;
                  return (
                    <TouchableOpacity
                      key={day.dateStr}
                      onPress={() => {
                        setTempDate(day.dateStr);
                        setCalendarYear(day.year);
                        setCalendarMonth(day.month);
                        if (calendarTarget === 'startDate') setFormStartDate(day.dateStr);
                        if (calendarTarget === 'dueDate') setFormDueDate(day.dateStr);
                      }}
                      style={[
                        styles.calendarDayCell,
                        day.isToday && !isSelected && styles.calendarDayCellToday,
                        isSelected && styles.calendarDayCellSelected
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.calendarDayText,
                          !day.isCurrentMonth && styles.calendarDayTextOtherMonth,
                          day.isToday && !isSelected && styles.calendarDayTextToday,
                          isSelected && styles.calendarDayTextSelected
                        ]}
                      >
                        {day.dayNum}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Footer Buttons */}
              <View style={styles.calendarFooter}>
                <TouchableOpacity
                  onPress={() => {
                    if (calendarTarget === 'startDate') setFormStartDate('');
                    if (calendarTarget === 'dueDate') setFormDueDate('');
                    setTempDate('');
                    setCalendarTarget(null);
                  }}
                  style={styles.calendarClearBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.calendarClearBtnText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    if (tempDate) {
                      if (calendarTarget === 'startDate') setFormStartDate(tempDate);
                      if (calendarTarget === 'dueDate') setFormDueDate(tempDate);
                    }
                    setCalendarTarget(null);
                  }}
                  style={styles.calendarConfirmBtn}
                  activeOpacity={0.8}
                >
                  <Text style={styles.calendarConfirmBtnText}>Confirm Date</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: WORK ORDER DETAILS DOSSIER ── */}
      <Modal
        visible={!!selectedOrder}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedOrder(null)}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.detailOrderNum}>{selectedOrder?.orderNumber}</Text>
                <Text style={styles.detailOrderTitle}>{selectedOrder?.title}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedOrder(null)} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420, marginVertical: 10 }}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Contractor / Client:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.contractorName || selectedOrder?.clientName || 'N/A'}</Text>
              </View>
              {selectedOrder?.divisionName ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Division:</Text>
                  <Text style={styles.detailValue}>{selectedOrder.divisionName}</Text>
                </View>
              ) : null}
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Project:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.projectName || 'Infrastructure Project'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Commodity:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.commodity || 'Standard Aggregates'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Target Scope:</Text>
                <Text style={[styles.detailValue, { color: '#0284C7', fontWeight: '900' }]}>
                  {selectedOrder?.targetQuantity || selectedOrder?.contractQuantity || '10,000'} {selectedOrder?.unit || selectedOrder?.contractQuantityUnit || 'MT'}
                </Text>
              </View>
              {selectedOrder?.ratePerUnit ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Rate & Basis:</Text>
                  <Text style={styles.detailValue}>₹{selectedOrder.ratePerUnit} ({selectedOrder.rateType || 'Per MT'})</Text>
                </View>
              ) : null}
              {selectedOrder?.estimatedCost ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Estimated Value:</Text>
                  <Text style={[styles.detailValue, { color: '#0284C7', fontWeight: '900' }]}>
                    ₹{Number(selectedOrder.estimatedCost).toLocaleString('en-IN')}
                  </Text>
                </View>
              ) : null}
              {selectedOrder?.paymentTerms ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Payment Terms:</Text>
                  <Text style={styles.detailValue}>{selectedOrder.paymentTerms}</Text>
                </View>
              ) : null}
              {selectedOrder?.isLossApplicable !== undefined ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Transit Loss Clause:</Text>
                  <Text style={styles.detailValue}>
                    {selectedOrder.isLossApplicable ? `${selectedOrder.allowedLossPercent}% Allowed` : 'No Loss Allowed'}
                  </Text>
                </View>
              ) : null}
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Transport Modes:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.transportModes || 'Road Haulage'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Origin:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.loadingLocation || 'Loading Face'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Destination:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.unloadingLocation || 'Delivery Site'}</Text>
              </View>
              {selectedOrder?.startDate ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Start Date:</Text>
                  <Text style={styles.detailValue}>{selectedOrder.startDate}</Text>
                </View>
              ) : null}
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Due Date:</Text>
                <Text style={styles.detailValue}>{selectedOrder?.dueDate || '2026-12-31'}</Text>
              </View>
              {selectedOrder?.notes ? (
                <View style={[styles.detailRow, { flexDirection: 'column', gap: 4 }]}>
                  <Text style={styles.detailLabel}>Notes & Instructions:</Text>
                  <Text style={[styles.detailValue, { textAlign: 'left', maxWidth: '100%' }]}>{selectedOrder.notes}</Text>
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setSelectedOrder(null)}
              style={styles.detailCloseBtn}
            >
              <Text style={styles.detailCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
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
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  appBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  appBarTextGroup: {
    flex: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBarTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  appBarSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  addOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#46B351',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexShrink: 0,
    shadowColor: '#46B351',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  addOrderBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 11.5,
  },

  // KPI Strip
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  kpiNum: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },

  // iOS-style Segmented Filter Track
  segmentedControlTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  segmentedControlTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  segmentedControlTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentedControlText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentedControlTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },

  // Modern Search
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
  },

  // Compact Low-Height Card
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
    position: 'relative',
  },
  cardAccentBar: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  cardInner: {
    paddingVertical: 11,
    paddingHorizontal: 13,
    paddingLeft: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  woCodeBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  woCode: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#0284C7',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  statusBadgeActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  statusBadgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  statusBadgeDone: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  statusText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  woTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 17,
    marginVertical: 2,
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  scopeVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#46B351',
  },
  contractorVal: {
    fontSize: 10,
    fontWeight: '500',
    color: '#64748B',
    maxWidth: 140,
  },
  dueDateVal: {
    fontSize: 10,
    fontWeight: '500',
    color: '#94A3B8',
  },
  metaDot: {
    fontSize: 10,
    color: '#CBD5E1',
    marginHorizontal: 6,
  },

  // Modal Screen Styles
  modalScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalAppBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalCancelHeaderBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  modalCancelHeaderBtnText: {
    fontSize: 14.5,
    color: '#64748B',
    fontWeight: '600',
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  modalSaveHeaderBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  modalSaveHeaderBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },

  // Form Section
  formSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  formSectionCategory: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  fieldInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#0F172A',
  },

  // Segmented Controls
  segmentedUnitRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 2.5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    height: 44,
  },
  segmentedUnitBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  segmentedUnitBtnActive: {
    backgroundColor: '#0284C7',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentedUnitText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  segmentedUnitTextActive: {
    color: '#FFFFFF',
  },

  modeCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  modeCardActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0284C7',
  },
  modeIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconCircleActive: {
    backgroundColor: '#0284C7',
  },
  modeCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modeCardTitleActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
  modeCardSub: {
    fontSize: 9.5,
    color: '#94A3B8',
    marginTop: 1,
  },

  // Preset Chips
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  chipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipBtnActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  chipBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  chipBtnTextActive: {
    color: '#FFFFFF',
  },

  // Auto Estimated Cost Display Box
  calcCostBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcCostLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.6,
  },
  calcCostVal: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0284C7',
  },

  // Loss Toggle Row
  lossToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  lossToggleBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  lossToggleBtnActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  lossToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  lossToggleTextActive: {
    color: '#FFFFFF',
  },

  modalPrimaryActionBtn: {
    backgroundColor: '#0284C7',
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 3,
  },
  modalPrimaryActionBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },

  // Detail Modal Styles
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  detailOrderNum: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0284C7',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  detailOrderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  detailLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 11,
    color: '#0F172A',
    fontWeight: '800',
    maxWidth: 190,
    textAlign: 'right',
  },
  detailCloseBtn: {
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  detailCloseBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },

  // Dropdown Triggers & Header Sync Button
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  fieldPickerLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  dropdownInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  dropdownInputActive: {
    borderColor: '#0284C7',
    backgroundColor: '#FFFFFF',
  },
  dropdownInputText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  placeholderText: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  syncTopBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#E6F4F1',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  syncTopBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284C7',
  },

  // Minimal, Professional Inline Dropdown Card
  dropdownCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginTop: 4,
    marginBottom: 8,
    padding: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  dropdownSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    height: 36,
    marginBottom: 4,
  },
  dropdownSearchField: {
    flex: 1,
    marginLeft: 8,
    fontSize: 12,
    color: '#0F172A',
    paddingVertical: 0,
  },
  customMatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  customMatchIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  customMatchText: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
  },
  customPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  customPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803D',
    textTransform: 'uppercase',
  },
  dropdownItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 2,
  },
  dropdownItemRowActive: {
    backgroundColor: '#F0FDF4',
  },
  dropdownItemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  dropdownItemTitleActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
  dropdownItemSubtitle: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownEmptyText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },

  // Date Picker Inputs
  datePickerInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  datePickerInputActive: {
    borderColor: '#0284C7',
    backgroundColor: '#FFFFFF',
  },
  datePickerInputText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
  },

  // Calendar Popup Modal
  calendarModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    width: '100%',
    maxWidth: 350,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 20,
  },
  calendarHeaderBanner: {
    backgroundColor: '#0284C7',
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 16,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calendarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  calendarIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  calendarSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#A7F3D0',
    marginTop: 1,
  },
  calendarCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  calendarPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  calendarPresetChipActive: {
    backgroundColor: '#FFFFFF',
  },
  calendarPresetChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  calendarPresetChipTextActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
  calendarBody: {
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  calendarMonthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  calendarMonthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarMonthText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  calendarWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 6,
  },
  calendarWeekdayText: {
    width: 38,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  calendarDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  calendarDayCell: {
    width: 38,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginVertical: 2,
  },
  calendarDayCellSelected: {
    backgroundColor: '#0284C7',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  calendarDayCellToday: {
    borderWidth: 1.5,
    borderColor: '#0284C7',
  },
  calendarDayText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  calendarDayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  calendarDayTextOtherMonth: {
    color: '#CBD5E1',
    fontWeight: '400',
  },
  calendarDayTextToday: {
    color: '#0284C7',
    fontWeight: '800',
  },
  calendarFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  calendarClearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  calendarClearBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  calendarConfirmBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  calendarConfirmBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
