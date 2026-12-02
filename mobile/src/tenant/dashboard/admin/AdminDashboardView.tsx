import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { mobileApiFetch } from '../../../services/api';

interface Project {
  id: string;
  name: string;
  location?: string;
  status?: string;
  supervisor?: string;
  region?: string;
  movementsCount?: number;
  progressPercent?: number;
}

interface ProfileData {
  adminName: string;
  companyName: string;
  industryType?: string;
  designation?: string;
}

interface AdminDashboardViewProps {
  profile: ProfileData;
  pinnedProjects?: Project[];
  navigation: any;
}

export default function AdminDashboardView({ profile, navigation }: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'Overview' | 'Execution' | 'Resources'>('Overview');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState('All projects');
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [corridorsCount, setCorridorsCount] = useState<number>(6);
  const [worksitesCount, setWorksitesCount] = useState<number>(38);
  const [activeMovementsCount, setActiveMovementsCount] = useState<number>(186);

  // Load real projects & corridors counts
  useEffect(() => {
    const loadStats = async () => {
      try {
        const [projRes, corrRes, siteRes] = await Promise.all([
          mobileApiFetch('/api/tenant/projects').catch(() => null),
          mobileApiFetch('/api/tenant/operations-corridors').catch(() => null),
          mobileApiFetch('/api/tenant/worksites').catch(() => null)
        ]);
        if (projRes?.ok) {
          const p = await projRes.json();
          if (Array.isArray(p) && p.length > 0) setProjectsList(p);
        }
        if (corrRes?.ok) {
          const c = await corrRes.json();
          if (Array.isArray(c)) setCorridorsCount(c.length);
        }
        if (siteRes?.ok) {
          const s = await siteRes.json();
          if (Array.isArray(s)) setWorksitesCount(s.length);
        }
      } catch (e) {
        // Fallback to sample data
      }
    };
    loadStats();
  }, []);

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date());

  // Reference UI mock/live project register list
  const registerItems = projectsList.length > 0 ? projectsList.slice(0, 5).map((p, idx) => ({
    id: p.project_id || p.id?.toString() || `p-${idx}`,
    name: p.name || 'Industrial Corridor Expansion',
    supervisor: p.project_head || p.site_in_charge || (idx % 2 === 0 ? 'J. Mitchell · Northern' : 'S. Kapoor · Coastal'),
    movements: 68 - idx * 14 > 10 ? 68 - idx * 14 : 25,
    progress: [76, 61, 84, 43, 90][idx % 5],
    statusColor: idx === 1 ? '#991B1B' : '#0284C7'
  })) : [
    { id: '1', name: 'North Link Expansion', supervisor: 'J. Mitchell · Northern', movements: 68, progress: 76, statusColor: '#0284C7' },
    { id: '2', name: 'Port Access Phase II', supervisor: 'S. Kapoor · Coastal', movements: 52, progress: 61, statusColor: '#991B1B' },
    { id: '3', name: 'Eastern Corridor', supervisor: 'D. Okafor · Eastern', movements: 41, progress: 84, statusColor: '#0284C7' },
    { id: '4', name: 'Rivergate Terminal', supervisor: 'M. Chen · Central', movements: 25, progress: 43, statusColor: '#0284C7' }
  ];

  return (
    <View style={styles.container}>
      {/* 1. TOP BRANDING ROW (STRATUM | COMPANY NAME) */}
      <View style={styles.topBrandingRow}>
        <Text style={styles.brandTitle}>STRATUM</Text>
        <Text style={styles.companyTitle}>
          {(profile?.companyName || 'MERIDIAN INFRASTRUCTURE').toUpperCase()}
        </Text>
      </View>

      {/* 2. PAGE HEADER: Portfolio intelligence & Filter / Date */}
      <View style={styles.headerRow}>
        <Text style={styles.mainTitle}>Portfolio intelligence</Text>
      </View>

      <View style={styles.subHeaderRow}>
        <TouchableOpacity style={styles.filterDropdownBtn} activeOpacity={0.7}>
          <Text style={styles.filterDropdownText}>{selectedProjectFilter}</Text>
          <Feather name="chevron-down" size={14} color="#64748B" style={{ marginLeft: 4 }} />
        </TouchableOpacity>
        <Text style={styles.dateLabel}>{todayFormatted}</Text>
      </View>

      {/* 3. SEGMENTED TABS (Overview | Execution | Resources) */}
      <View style={styles.tabContainer}>
        {(['Overview', 'Execution', 'Resources'] as const).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tabButton, isSelected && styles.tabButtonActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 4. EXECUTION HEALTH CARD */}
      <View style={styles.card}>
        <Text style={styles.cardHeaderSmall}>EXECUTION HEALTH</Text>

        <View style={styles.healthContentRow}>
          {/* Circular Donut Metric Gauge */}
          <View style={styles.gaugeContainer}>
            <View style={styles.gaugeRingOuter}>
              <View style={styles.gaugeRingInner}>
                <Text style={styles.gaugeValueText}>94.2%</Text>
                <Text style={styles.gaugeSubText}>On time</Text>
              </View>
            </View>
          </View>

          {/* Metric 1: Active Movements & Corridors */}
          <View style={styles.metricBlock}>
            <Text style={styles.metricPrimaryValue}>{activeMovementsCount}</Text>
            <Text style={styles.metricPrimaryLabel}>Active movements</Text>
            <Text style={styles.metricSecondarySub}>{corridorsCount} corridors</Text>
          </View>

          {/* Metric 2: Active Projects & Sites */}
          <View style={styles.metricBlock}>
            <Text style={styles.metricPrimaryValue}>
              {projectsList.length > 0 ? projectsList.length : 24}
            </Text>
            <Text style={styles.metricPrimaryLabel}>Active projects</Text>
            <Text style={styles.metricSecondarySub}>{worksitesCount} sites</Text>
          </View>
        </View>
      </View>

      {/* 5. PROJECT REGISTER TABLE */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Project register</Text>
        <TouchableOpacity activeOpacity={0.7}>
          <Feather name="sliders" size={16} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <View style={styles.cardNoPadding}>
        {/* Table Column Headers */}
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.tableColHeader, { flex: 2.2 }]}>PROJECT / SUPERVISOR</Text>
          <Text style={[styles.tableColHeader, { flex: 0.8, textAlign: 'center' }]}>MOV.</Text>
          <Text style={[styles.tableColHeader, { flex: 1, textAlign: 'right' }]}>DONE</Text>
        </View>

        {/* Table Rows */}
        {registerItems.map((item, idx) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.7}
            onPress={() => navigation?.navigate('Project Management')}
            style={[
              styles.tableRow,
              idx === registerItems.length - 1 && { borderBottomWidth: 0 }
            ]}
          >
            <View style={{ flex: 2.2, paddingRight: 6 }}>
              <Text style={styles.projectNameText} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.projectSupervisorText} numberOfLines={1}>{item.supervisor}</Text>
            </View>

            <View style={{ flex: 0.8, alignItems: 'center' }}>
              <Text style={styles.movementNumberText}>{item.movements}</Text>
            </View>

            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={[styles.progressNumberText, { color: item.statusColor }]}>
                {item.progress}%
              </Text>
              {/* Progress mini underline bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${item.progress}%`,
                      backgroundColor: item.statusColor
                    }
                  ]}
                />
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* 6. EQUIPMENT & SUPERVISORS ASSIGNED METRIC ROW */}
      <View style={styles.dualCardRow}>
        {/* Equipment Ready Card */}
        <View style={[styles.card, { flex: 1, padding: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={styles.largeStatNumber}>84</Text>
            <Text style={styles.smallStatLabel}>Equipment ready</Text>
          </View>
          <View style={[styles.progressTrack, { marginTop: 10 }]}>
            <View style={[styles.progressFill, { width: '82%', backgroundColor: '#0284C7' }]} />
          </View>
        </View>

        {/* Supervisors Assigned Card */}
        <View style={[styles.card, { flex: 1, padding: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={styles.largeStatNumber}>16</Text>
            <Text style={styles.smallStatLabel}>Supervisors assigned</Text>
          </View>
          <View style={[styles.progressTrack, { marginTop: 10 }]}>
            <View style={[styles.progressFill, { width: '75%', backgroundColor: '#0F172A' }]} />
          </View>
        </View>
      </View>

      {/* 7. APPROVALS INBOX CARD */}
      <View style={[styles.card, { marginTop: 12, marginBottom: 20 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.approvalHeaderTitle}>Approvals</Text>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            onPress={() => navigation?.navigate('Work Orders')}
          >
            <Text style={styles.pendingBadgeText}>12 pending</Text>
            <Feather name="arrow-right" size={13} color="#0284C7" />
          </TouchableOpacity>
        </View>

        <Text style={styles.approvalSubWarning}>
          4 priority decisions require your attention
        </Text>

        <View style={styles.approvalGridRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.approvalBigNum}>07</Text>
            <Text style={styles.approvalGridLabel}>Movement plans</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={{ flex: 1, paddingLeft: 8 }}>
            <Text style={styles.approvalBigNum}>03</Text>
            <Text style={styles.approvalGridLabel}>Equipment</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={{ flex: 1, paddingLeft: 8 }}>
            <Text style={styles.approvalBigNum}>02</Text>
            <Text style={styles.approvalGridLabel}>Stock transfers</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
  },
  topBrandingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  brandTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 1.2,
  },
  companyTitle: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  filterDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterDropdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  dateLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 14,
  },
  tabButton: {
    paddingVertical: 8,
    marginRight: 24,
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
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    marginBottom: 12,
  },
  cardNoPadding: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  cardHeaderSmall: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  healthContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gaugeContainer: {
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeRingOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 5,
    borderColor: '#0284C7',
    borderTopColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeRingInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeValueText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  gaugeSubText: {
    fontSize: 8.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: -2,
  },
  metricBlock: {
    justifyContent: 'center',
    paddingLeft: 4,
  },
  metricPrimaryValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  metricPrimaryLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  metricSecondarySub: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tableColHeader: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  projectNameText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  projectSupervisorText: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  movementNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressNumberText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  dualCardRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  largeStatNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  smallStatLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  approvalHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  pendingBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0284C7',
  },
  approvalSubWarning: {
    fontSize: 9.5,
    color: '#991B1B',
    fontWeight: '500',
    marginTop: 3,
    marginBottom: 10,
  },
  approvalGridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  approvalBigNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  approvalGridLabel: {
    fontSize: 9.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  verticalDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 8,
  },
});
