import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Platform,
  TextInput,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  BackHandler,
  StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { getAuth } from '@react-native-firebase/auth';
import { BASE_URL } from '../../services/api';

interface Project {
  id: string;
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
}

export default function ProjectsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [statusTab, setStatusTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectDetail, setProjectDetail] = useState<any>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'corridor' | 'financials'>('overview');

  // Hardware Back Button on Android to close full-screen details view
  useEffect(() => {
    const backAction = () => {
      if (selectedProject) {
        setSelectedProject(null);
        setDetailTab('overview');
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [selectedProject]);

  // Fetch live extra details (corridors, transactions, work order) when a project is selected
  useEffect(() => {
    if (!selectedProject) {
      setProjectDetail(null);
      return;
    }
    let isMounted = true;
    fetch(`${BASE_URL}/api/tenant/project/${selectedProject.id}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (isMounted && data) setProjectDetail(data);
      })
      .catch(err => console.log('Could not fetch extra project details', err));
    return () => {
      isMounted = false;
    };
  }, [selectedProject?.id]);

  const fetchProjects = async () => {
    const user = getAuth().currentUser;
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${BASE_URL}/api/tenant/projects/${user.uid}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProjects();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProjects();
    setRefreshing(false);
  };

  const parseOtherData = (data?: string) => {
    if (!data) return null;
    try {
      if (typeof data === 'object') return data;
      return JSON.parse(data);
    } catch {
      return { notes: data };
    }
  };

  const filteredProjects = projects.filter(prj => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      prj.id.toLowerCase().includes(q) ||
      prj.name.toLowerCase().includes(q) ||
      prj.location.toLowerCase().includes(q) ||
      (prj.locationBlock && prj.locationBlock.toLowerCase().includes(q)) ||
      (prj.customer && prj.customer.toLowerCase().includes(q)) ||
      (prj.commodity && prj.commodity.toLowerCase().includes(q));

    const matchesTab =
      statusTab === 'ALL' ||
      (statusTab === 'ACTIVE' && prj.status !== 'Completed') ||
      (statusTab === 'COMPLETED' && prj.status === 'Completed');

    return matchesSearch && matchesTab;
  });

  const getStatusBadge = (status: Project['status']) => {
    const isCompleted = status === 'Completed';
    return {
      bg: isCompleted ? '#F1F5F9' : '#ECFDF5',
      text: isCompleted ? '#475569' : '#059669',
      border: isCompleted ? '#E2E8F0' : '#A7F3D0',
      label: isCompleted ? 'Completed' : 'Active'
    };
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // FULL SCREEN PROJECT & WORK ORDER DETAILS VIEW (NO POPUP / NATIVE FULL PAGE)
  // ═══════════════════════════════════════════════════════════════════════════
  if (selectedProject) {
    const statusCfg = getStatusBadge(selectedProject.status);
    const parsedData = parseOtherData(selectedProject.otherData);
    const loadingPt = parsedData?.loadingLocation || projectDetail?.workOrder?.loadingLocation || '';
    const unloadingPt = parsedData?.unloadingLocation || projectDetail?.workOrder?.unloadingLocation || selectedProject.location || '';
    const transportModes = parsedData?.transportModes || projectDetail?.workOrder?.transportModes || '';
    const ratePerUnit = parsedData?.ratePerUnit || projectDetail?.workOrder?.ratePerUnit;
    const rateType = parsedData?.rateType || projectDetail?.workOrder?.rateType;
    const estimatedCost = parsedData?.estimatedCost || projectDetail?.workOrder?.estimatedCost;
    const notes = parsedData?.notes || projectDetail?.workOrder?.notes || (typeof selectedProject.otherData === 'string' && !selectedProject.otherData.startsWith('{') ? selectedProject.otherData : '');

    const corridorCount = projectDetail?.corridors?.length || 0;
    const transactionCount = projectDetail?.transactions?.length || 0;

    return (
      <View style={[styles.fullScreenRoot, { paddingTop: Platform.OS === 'ios' ? insets.top : 0 }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* Top App Bar */}
        <View style={[styles.fullScreenHeader, { paddingTop: Platform.OS === 'android' ? insets.top + 8 : 12 }]}>
          <TouchableOpacity
            style={styles.backIconButton}
            activeOpacity={0.7}
            onPress={() => {
              setSelectedProject(null);
              setDetailTab('overview');
            }}
          >
            <Ionicons name="arrow-back" size={22} color="#0F172A" />
          </TouchableOpacity>

          <View style={styles.fullScreenHeaderTitleGroup}>
            <Text style={styles.fullScreenHeaderId}>{selectedProject.id}</Text>
            <Text style={styles.fullScreenHeaderSubtitle} numberOfLines={1}>
              {selectedProject.name}{selectedProject.customer ? ` • ${selectedProject.customer}` : ''}
            </Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
            <View style={[styles.statusDot, { backgroundColor: statusCfg.text }]} />
            <Text style={[styles.statusText, { color: statusCfg.text }]}>{statusCfg.label}</Text>
          </View>
        </View>

        {/* Full-Screen Scrollable Content */}
        <ScrollView
          style={styles.fullScreenScroll}
          contentContainerStyle={[styles.fullScreenContent, { paddingBottom: insets.bottom + 36 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* 3 Operations Command Tabs: Overview & Work Order | Corridor (0) | Financials & Ledger (0) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.detailTabScrollView}
            contentContainerStyle={styles.detailTabTrack}
          >
            <TouchableOpacity
              style={[styles.detailTabItem, detailTab === 'overview' && styles.detailTabItemActive]}
              onPress={() => setDetailTab('overview')}
              activeOpacity={0.7}
            >
              <Text style={[styles.detailTabText, detailTab === 'overview' && styles.detailTabTextActive]}>
                Overview & Work Order
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.detailTabItem, detailTab === 'corridor' && styles.detailTabItemActive]}
              onPress={() => setDetailTab('corridor')}
              activeOpacity={0.7}
            >
              <Text style={[styles.detailTabText, detailTab === 'corridor' && styles.detailTabTextActive]}>
                Corridor ({corridorCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.detailTabItem, detailTab === 'financials' && styles.detailTabItemActive]}
              onPress={() => setDetailTab('financials')}
              activeOpacity={0.7}
            >
              <Text style={[styles.detailTabText, detailTab === 'financials' && styles.detailTabTextActive]}>
                Financials & Ledger ({transactionCount})
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* TAB 1: OVERVIEW & WORK ORDER */}
          {detailTab === 'overview' && (
            <View>
              {/* Reduced & Compact Work Order Contract Specification Card */}
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeader}>
                  <Feather name="file-text" size={14} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.sectionTitle}>CONTRACT SPECIFICATIONS</Text>
                </View>

                <View style={styles.compactSpecsCard}>
                  {/* Row: Commodity */}
                  <View style={styles.compactSpecRow}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="box" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Commodity / Material</Text>
                    </View>
                    <Text style={styles.compactSpecValue}>
                      {selectedProject.commodity || '-'}
                    </Text>
                  </View>

                  {/* Row: Contract Quantity */}
                  <View style={styles.compactSpecRow}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="layers" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Contract Quantity</Text>
                    </View>
                    <Text style={styles.compactSpecValue}>
                      {selectedProject.contractQuantity
                        ? `${selectedProject.contractQuantity} ${selectedProject.contractQuantityUnit || 'MT'}`
                        : '-'}
                    </Text>
                  </View>

                  {/* Row: Timeline */}
                  <View style={styles.compactSpecRow}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="calendar" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Contract Timeline</Text>
                    </View>
                    <Text style={styles.compactSpecValue}>
                      {selectedProject.contractStartDate
                        ? `${selectedProject.contractStartDate} → ${selectedProject.contractEndDate || 'Ongoing'}`
                        : '-'}
                    </Text>
                  </View>

                  {/* Row: Commercial Terms */}
                  <View style={styles.compactSpecRow}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="tag" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Rate & Pricing</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.compactSpecValue}>
                        {ratePerUnit
                          ? `₹${Number(ratePerUnit).toLocaleString('en-IN')} ${rateType ? `(${rateType})` : '/ MT'}`
                          : '-'}
                      </Text>
                      {estimatedCost ? (
                        <Text style={styles.compactSpecSub}>
                          Est: ₹{Number(estimatedCost).toLocaleString('en-IN')}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Row: Client / Customer */}
                  <View style={styles.compactSpecRow}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="user" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Client / Customer</Text>
                    </View>
                    <Text style={styles.compactSpecValue}>
                      {selectedProject.customer || '-'}
                    </Text>
                  </View>

                  {/* Row: Sector / Division */}
                  <View style={[styles.compactSpecRow, { borderBottomWidth: 0 }]}>
                    <View style={styles.compactSpecLabelCol}>
                      <Feather name="briefcase" size={14} color="#64748B" style={{ marginRight: 8 }} />
                      <Text style={styles.compactSpecLabel}>Sector / Division</Text>
                    </View>
                    <Text style={styles.compactSpecValue}>
                      {selectedProject.locationBlock || '-'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Transit Corridor & Route Preview */}
              {(loadingPt || unloadingPt) ? (
                <View style={styles.sectionContainer}>
                  <View style={styles.sectionHeader}>
                    <Feather name="navigation" size={14} color="#0284C7" style={{ marginRight: 6 }} />
                    <Text style={styles.sectionTitle}>TRANSIT CORRIDOR & ROUTE</Text>
                  </View>

                  <View style={styles.routeCardContainer}>
                    {loadingPt ? (
                      <View style={styles.routeNode}>
                        <View style={styles.routeNodeIcon}>
                          <Feather name="circle" size={9} color="#0284C7" />
                        </View>
                        <View style={styles.routeNodeContent}>
                          <Text style={styles.routeNodeLabel}>LOADING / ORIGIN POINT</Text>
                          <Text style={styles.routeNodeValue}>{loadingPt}</Text>
                        </View>
                      </View>
                    ) : null}

                    {loadingPt && unloadingPt ? (
                      <View style={styles.routeConnectorLine}>
                        <View style={styles.routeDashedLine} />
                        {transportModes ? (
                          <View style={styles.routeTransitBadge}>
                            <Feather name="truck" size={11} color="#64748B" style={{ marginRight: 4 }} />
                            <Text style={styles.routeTransitText}>{transportModes}</Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    {unloadingPt ? (
                      <View style={styles.routeNode}>
                        <View style={styles.routeNodeIcon}>
                          <Feather name="map-pin" size={11} color="#0284C7" />
                        </View>
                        <View style={styles.routeNodeContent}>
                          <Text style={styles.routeNodeLabel}>UNLOADING / DELIVERY SITE</Text>
                          <Text style={styles.routeNodeValue}>{unloadingPt}</Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Operational Directives & Scope */}
              {notes ? (
                <View style={styles.sectionContainer}>
                  <View style={styles.sectionHeader}>
                    <Feather name="align-left" size={14} color="#0284C7" style={{ marginRight: 6 }} />
                    <Text style={styles.sectionTitle}>OPERATIONAL DIRECTIVES & SCOPE</Text>
                  </View>

                  <View style={styles.directivesCard}>
                    <Text style={styles.directivesText}>{notes}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {/* TAB 2: CORRIDOR (0) */}
          {detailTab === 'corridor' && (
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Feather name="navigation" size={14} color="#0284C7" style={{ marginRight: 6 }} />
                <Text style={styles.sectionTitle}>TRANSIT CORRIDOR DETAILS</Text>
              </View>

              <View style={styles.corridorDetailCard}>
                <View style={styles.corridorHeaderRow}>
                  <View>
                    <Text style={styles.corridorNameText}>Primary Transit Route</Text>
                    <Text style={styles.corridorSubText}>
                      {loadingPt && unloadingPt ? `${loadingPt} → ${unloadingPt}` : (selectedProject.location || '-')}
                    </Text>
                  </View>
                  <View style={styles.corridorStatusBadge}>
                    <Text style={styles.corridorStatusText}>Active Route</Text>
                  </View>
                </View>

                {(loadingPt || unloadingPt) ? (
                  <View style={styles.corridorPathBox}>
                    {loadingPt ? (
                      <View style={styles.corridorPathStep}>
                        <View style={[styles.pathDot, { backgroundColor: '#0284C7' }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pathLabel}>ORIGIN / LOADING</Text>
                          <Text style={styles.pathValue}>{loadingPt}</Text>
                        </View>
                      </View>
                    ) : null}

                    {loadingPt && unloadingPt ? (
                      <View style={styles.pathDivider}>
                        <Feather name="arrow-down" size={14} color="#94A3B8" />
                        {transportModes ? (
                          <Text style={styles.pathModeText}>{transportModes}</Text>
                        ) : null}
                      </View>
                    ) : null}

                    {unloadingPt ? (
                      <View style={styles.corridorPathStep}>
                        <View style={[styles.pathDot, { backgroundColor: '#0F172A' }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pathLabel}>DESTINATION / DELIVERY</Text>
                          <Text style={styles.pathValue}>{unloadingPt}</Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {projectDetail?.corridors && projectDetail.corridors.length > 0 ? (
                  <View style={{ marginTop: 12 }}>
                    {projectDetail.corridors.map((c: any, idx: number) => (
                      <View key={idx} style={styles.corridorItemRow}>
                        <Text style={styles.corridorItemName}>{c.name || `Corridor ${idx + 1}`}</Text>
                        <Text style={styles.corridorItemDist}>{c.distance || 'Active'}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.corridorEmptyNote}>
                    No secondary waypoints. Direct transport route active.
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* TAB 3: FINANCIALS & LEDGER (0) */}
          {detailTab === 'financials' && (
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Feather name="dollar-sign" size={14} color="#0284C7" style={{ marginRight: 6 }} />
                <Text style={styles.sectionTitle}>FINANCIAL SUMMARY & LEDGER</Text>
              </View>

              {/* Financial Quick Glance */}
              <View style={styles.financialSummaryCard}>
                <View style={styles.finRow}>
                  <Text style={styles.finLabel}>Contracted Rate</Text>
                  <Text style={styles.finValue}>
                    {ratePerUnit ? `₹${Number(ratePerUnit).toLocaleString('en-IN')} ${rateType ? `(${rateType})` : '/ MT'}` : '-'}
                  </Text>
                </View>

                <View style={styles.finRow}>
                  <Text style={styles.finLabel}>Estimated Contract Value</Text>
                  <Text style={[styles.finValue, { color: '#0284C7' }]}>
                    {estimatedCost ? `₹${Number(estimatedCost).toLocaleString('en-IN')}` : '-'}
                  </Text>
                </View>

                <View style={[styles.finRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.finLabel}>Payment Terms</Text>
                  <Text style={styles.finValue}>
                    {projectDetail?.workOrder?.paymentTerms || '-'}
                  </Text>
                </View>
              </View>

              {/* Ledger Transactions List or Clean Empty State */}
              <View style={styles.ledgerCard}>
                <Text style={styles.ledgerTitle}>Ledger Entries ({transactionCount})</Text>

                {projectDetail?.transactions && projectDetail.transactions.length > 0 ? (
                  projectDetail.transactions.map((tx: any, idx: number) => (
                    <View key={idx} style={styles.txRow}>
                      <View>
                        <Text style={styles.txDesc}>{tx.category || tx.type || 'Transaction'}</Text>
                        <Text style={styles.txDate}>{tx.date || tx.createdAt || ''}</Text>
                      </View>
                      <Text style={[styles.txAmount, tx.entry_flow === 'credit' ? { color: '#059669' } : { color: '#EF4444' }]}>
                        {tx.entry_flow === 'credit' ? '+' : '-'}₹{Number(tx.amount).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View style={styles.ledgerEmptyBox}>
                    <Feather name="file-minus" size={24} color="#CBD5E1" style={{ marginBottom: 6 }} />
                    <Text style={styles.ledgerEmptyTitle}>No Transactions Recorded</Text>
                    <Text style={styles.ledgerEmptySub}>
                      Ledger transactions sync automatically with billing and expenses.
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Bottom Back Button */}
          <TouchableOpacity
            style={styles.fullScreenBackBtn}
            activeOpacity={0.8}
            onPress={() => {
              setSelectedProject(null);
              setDetailTab('overview');
            }}
          >
            <Ionicons name="arrow-back" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.fullScreenBackBtnText}>Back to Projects List</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PROJECTS LIST VIEW (CLEAN, NO POPUP, AUTO-LINKED)
  // ═══════════════════════════════════════════════════════════════════════════
  const renderProjectItem = ({ item }: { item: Project }) => {
    const statusCfg = getStatusBadge(item.status);

    return (
      <TouchableOpacity
        style={styles.projectCard}
        activeOpacity={0.7}
        onPress={() => {
          setSelectedProject(item);
          setDetailTab('overview');
        }}
      >
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.idBadge}>
            <Text style={styles.idBadgeText}>{item.id}</Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
            <View style={[styles.statusDot, { backgroundColor: statusCfg.text }]} />
            <Text style={[styles.statusText, { color: statusCfg.text }]}>{statusCfg.label}</Text>
          </View>
        </View>

        {/* Project Title */}
        <Text style={styles.projectName} numberOfLines={2}>
          {item.name}
        </Text>

        {/* Client & Division */}
        <View style={styles.clientRow}>
          <Feather name="user" size={13} color="#64748B" style={{ marginRight: 6 }} />
          <Text style={styles.clientText} numberOfLines={1}>
            {item.customer || 'Direct Client'}
          </Text>
          {item.locationBlock ? (
            <View style={styles.divisionPill}>
              <Text style={styles.divisionPillText}>{item.locationBlock}</Text>
            </View>
          ) : null}
        </View>

        {/* Route / Site Location */}
        <View style={styles.locationRow}>
          <Feather name="map-pin" size={13} color="#64748B" style={{ marginRight: 6 }} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.location || 'Site Location'}
          </Text>
        </View>

        {/* Specs Chips Row */}
        <View style={styles.specChipsRow}>
          {item.commodity ? (
            <View style={styles.specChip}>
              <Feather name="box" size={11} color="#475569" style={{ marginRight: 4 }} />
              <Text style={styles.specChipText} numberOfLines={1}>
                {item.commodity}
              </Text>
            </View>
          ) : null}

          {item.contractQuantity ? (
            <View style={styles.specChip}>
              <Feather name="layers" size={11} color="#475569" style={{ marginRight: 4 }} />
              <Text style={styles.specChipText}>
                {item.contractQuantity} {item.contractQuantityUnit || 'MT'}
              </Text>
            </View>
          ) : null}

          {item.contractStartDate ? (
            <View style={styles.specChip}>
              <Feather name="calendar" size={11} color="#475569" style={{ marginRight: 4 }} />
              <Text style={styles.specChipText}>
                {item.contractStartDate}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Card Footer Tap Prompt */}
        <View style={styles.cardFooter}>
          <Text style={styles.cardFooterText}>View Details</Text>
          <Feather name="arrow-right" size={14} color="#0284C7" />
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Feather name="folder" size={32} color="#94A3B8" />
      </View>
      <Text style={styles.emptyTitle}>No Projects Found</Text>
      <Text style={styles.emptySubtitle}>
        {searchQuery
          ? 'No project matches your search query.'
          : 'Projects are auto-created when you register a Work Order.'}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'ios' ? insets.top : 0 }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Top Navigation Bar */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? insets.top + 10 : 16 }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => {
              if (navigation?.canGoBack && navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Dashboard');
              }
            }}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Projects</Text>
            <Text style={styles.headerSubtitle}>Auto-linked from Work Orders</Text>
          </View>
        </View>
      </View>

      {/* Segmented Filter Tabs: All, Active, Completed */}
      <View style={styles.segmentedTrack}>
        <TouchableOpacity
          style={[styles.segmentedTab, statusTab === 'ALL' && styles.segmentedTabActive]}
          onPress={() => setStatusTab('ALL')}
          activeOpacity={0.7}
        >
          <Text style={[styles.segmentedText, statusTab === 'ALL' && styles.segmentedTextActive]}>
            All ({projects.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentedTab, statusTab === 'ACTIVE' && styles.segmentedTabActive]}
          onPress={() => setStatusTab('ACTIVE')}
          activeOpacity={0.7}
        >
          <Text style={[styles.segmentedText, statusTab === 'ACTIVE' && styles.segmentedTextActive]}>
            Active ({projects.filter(p => p.status !== 'Completed').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentedTab, statusTab === 'COMPLETED' && styles.segmentedTabActive]}
          onPress={() => setStatusTab('COMPLETED')}
          activeOpacity={0.7}
        >
          <Text style={[styles.segmentedText, statusTab === 'COMPLETED' && styles.segmentedTextActive]}>
            Completed ({projects.filter(p => p.status === 'Completed').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Feather name="search" size={16} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by ID, title, client, cargo..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="x" size={16} color="#64748B" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Projects List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0284C7" />
        </View>
      ) : (
        <FlatList
          data={filteredProjects}
          renderItem={renderProjectItem}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={renderEmptyState}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#0284C7']}
              tintColor="#0284C7"
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  segmentedTabActive: {
    borderBottomColor: '#0284C7',
  },
  segmentedText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentedTextActive: {
    color: '#0284C7',
    fontWeight: '700',
    fontSize: 12,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#0F172A',
    padding: 0,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  projectCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  idBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  idBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  projectName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 3,
    lineHeight: 17,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  clientText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#64748B',
    flex: 1,
  },
  divisionPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 6,
  },
  divisionPillText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#64748B',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#64748B',
    flex: 1,
  },
  specChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  specChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  specChipText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#475569',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  cardFooterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // FULL SCREEN STYLES (NO POPUP / NATIVE FULL PAGE)
  // ═══════════════════════════════════════════════════════════════════════════
  fullScreenRoot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  fullScreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fullScreenHeaderTitleGroup: {
    flex: 1,
  },
  fullScreenHeaderId: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  fullScreenHeaderSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  fullScreenScroll: {
    flex: 1,
  },
  fullScreenContent: {
    padding: 16,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 3 OPERATIONS COMMAND TABS (Overview & Work Order | Corridor | Financials)
  // ═══════════════════════════════════════════════════════════════════════════
  detailTabScrollView: {
    marginBottom: 16,
  },
  detailTabTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  detailTabItem: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTabItemActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  detailTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  detailTabTextActive: {
    color: '#0284C7',
    fontWeight: '800',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // REDUCED & COMPACT WORK ORDER CONTRACT SPECIFICATIONS
  // ═══════════════════════════════════════════════════════════════════════════
  sectionContainer: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  compactSpecsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  compactSpecRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  compactSpecLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactSpecLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  compactSpecValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'right',
  },
  compactSpecSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0284C7',
    marginTop: 1,
  },

  // Transit Corridor
  routeCardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  routeNode: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  routeNodeIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  routeNodeContent: {
    flex: 1,
  },
  routeNodeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  routeNodeValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  routeConnectorLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 9,
    marginVertical: 4,
  },
  routeDashedLine: {
    width: 2,
    height: 22,
    backgroundColor: '#E2E8F0',
  },
  routeTransitBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 16,
  },
  routeTransitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },

  // Directives
  directivesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  directivesText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    color: '#334155',
  },

  // Corridor Detail Tab
  corridorDetailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  corridorHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  corridorNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  corridorSubText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  corridorStatusBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  corridorStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  corridorPathBox: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  corridorPathStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pathDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
    marginRight: 10,
  },
  pathLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  pathValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  pathDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 2,
    marginVertical: 6,
    gap: 8,
  },
  pathModeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  corridorItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  corridorItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  corridorItemDist: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  corridorEmptyNote: {
    fontSize: 12,
    fontWeight: '500',
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 12,
  },

  // Financials & Ledger Tab
  financialSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 16,
  },
  finRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  finLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  finValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  ledgerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  txDesc: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  txDate: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  ledgerEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
  },
  ledgerEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 4,
  },
  ledgerEmptySub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#94A3B8',
    textAlign: 'center',
    maxWidth: 240,
    lineHeight: 16,
  },

  // Bottom Back Button
  fullScreenBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  fullScreenBackBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
