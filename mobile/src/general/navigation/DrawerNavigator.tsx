import React, { useState, useEffect } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { createDrawerNavigator, DrawerContentComponentProps } from '@react-navigation/drawer';
import { Ionicons, Feather } from '@expo/vector-icons';
import { getAuth, signOut } from '@react-native-firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Picker } from '@react-native-picker/picker';
import TabNavigator from './TabNavigator';
import ProfileScreen from '../profile/ProfileScreen';
import SettingsScreen from '../settings/SettingsScreen';
import ModuleComingSoonScreen from '../../tenant/modules/ModuleComingSoonScreen';
import TeamScreen from '../../tenant/team/TeamScreen';
import EmployeeDashboardScreen from '../../tenant/employee/EmployeeDashboardScreen';
import HRDashboardScreen from '../../tenant/hr/HRDashboardScreen';
import ProjectsScreen from '../../tenant/project/ProjectsScreen';
import WorkSitesScreen from '../../tenant/worksite/WorkSitesScreen';
import AccessControlsScreen from '../../tenant/access-controls/AccessControlsScreen';
import HRScreen from '../../tenant/hr/HRScreen';
import DivisionsScreen from '../../tenant/divisions/DivisionsScreen';
import DepartmentsScreen from '../../tenant/departments/DepartmentsScreen';
import RolesScreen from '../../tenant/roles/RolesScreen';
import AttendanceTrackerScreen from '../../tenant/hr/AttendanceTrackerScreen';
import StockyardScreen from '../../tenant/stockyard/StockyardScreen';
import OperationsCorridorsScreen from '../../tenant/operations-corridors/OperationsCorridorsScreen';
import DispatchWaybillsScreen from '../../tenant/dispatch-waybills/DispatchWaybillsScreen';
import FleetHubScreen from '../../tenant/fleet/FleetHubScreen';
import FleetOperationsScreen from '../../tenant/fleet/FleetOperationsScreen';
import FmsEmployeeScreen from '../../tenant/fleet/FmsEmployeeScreen';
import VehicleAssignmentScreen from '../../tenant/fleet/VehicleAssignmentScreen';
import TemporaryVehiclesScreen from '../../tenant/fleet/TemporaryVehiclesScreen';
import WorkOrdersScreen from '../../tenant/workorder/WorkOrdersScreen';
import { BASE_URL, mobileApiFetch } from '../../services/api';

const Drawer = createDrawerNavigator();

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const insets = useSafeAreaInsets();
  const currentRoute = props.state.routes[props.state.index]?.name;
  const [profileData, setProfileData] = useState<any>(null);
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [isOperationsOpen, setIsOperationsOpen] = useState(true);
  const [isStockyardOpen, setIsStockyardOpen] = useState(true);
  const [isFleetOpen, setIsFleetOpen] = useState(false);

  const isHR = 
    profileData?.userType === 'team_member' && (
      String(profileData?.department).toUpperCase().includes('HR') || 
      String(profileData?.department).toUpperCase().includes('HUMAN RES') || 
      String(profileData?.designation).toUpperCase().includes('HR') || 
      String(profileData?.designation).toUpperCase().includes('HUMAN RES') ||
      (Array.isArray(profileData?.allowedModules) && profileData.allowedModules.includes('workforce'))
    );
  const isProjectManager =
    profileData?.userType === 'team_member' && !isHR && (
      String(profileData?.department).toUpperCase().includes('PROJECT') || 
      String(profileData?.designation).toUpperCase().includes('PROJECT') || 
      String(profileData?.designation).toUpperCase().includes('PM') ||
      (Array.isArray(profileData?.allowedModules) && profileData.allowedModules.includes('projects') && profileData.allowedModules.includes('stockyard'))
    );
  const isAdmin = profileData?.userType !== 'team_member';
  const canAccessHR = isAdmin || isHR;
  const canAccessDivisions = profileData && canAccessHR;
  const canAccessOperations = !isHR && (isAdmin || isProjectManager || (Array.isArray(profileData?.allowedModules) && profileData.allowedModules.includes('stockyard')));
  const canAccessFleet = !isHR && (isAdmin || isProjectManager || (Array.isArray(profileData?.allowedModules) && profileData.allowedModules.includes('fleet')));

  useEffect(() => {
    const fetchProfile = async () => {
      const user = getAuth().currentUser;
      if (!user) {
        setProfileData(null);
        return;
      }
      try {
        const mobile = user.phoneNumber || '';
        const email = user.email || '';
        const res = await mobileApiFetch(`/api/tenant/profile/${user.uid}?mobile=${encodeURIComponent(mobile)}&email=${encodeURIComponent(email)}`);
        if (res.ok) {
          const data = await res.json();
          setProfileData(data);
        } else {
          setProfileData(null);
        }
      } catch (err) {
        setProfileData(null);
      }
    };
    fetchProfile();
  }, [currentRoute]);

  const handleLogout = () => {
    signOut(getAuth());
  };
  const DrawerItem = ({ label, iconName, routeName, iconColor = '#64748B' }: any) => {
    const isActive = currentRoute === routeName;
    return (
      <TouchableOpacity
        style={[styles.drawerItem, isActive && styles.activeDrawerItem]}
        onPress={() => props.navigation.navigate(routeName)}
      >
        <Feather name={iconName} size={18} color={isActive ? '#46B351' : iconColor} style={styles.drawerIcon} />
        <Text style={[styles.drawerLabel, isActive && styles.activeDrawerLabel]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />

      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
        {/* Executive InfraOps 360 Light Header */}
        <View style={[styles.profileHeader, { paddingTop: insets.top + 20 }]}>
          <View style={styles.profileInfo}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.brandStratum}>
                InfraOps <Text style={{ color: '#46B351' }}>360</Text>
              </Text>
              <View style={styles.livePulse}>
                <View style={styles.activeDot} />
                <Text style={styles.activeText}>ONLINE</Text>
              </View>
            </View>
            <Text style={styles.companyNameText} numberOfLines={1}>
              {profileData?.companyName || 'Meridian Infrastructure'}
            </Text>
            <Text style={styles.userName} numberOfLines={1}>
              {profileData ? profileData.adminName : 'Operations Director'}
            </Text>
            <Text style={styles.userRole} numberOfLines={1}>
              {profileData ? (
                profileData.userType === 'team_member' ? profileData.designation : 'System Administrator'
              ) : 'Portfolio Executive'}
            </Text>
          </View>
        </View>

        {/* ALWAYS VISIBLE MAIN MENU */}
        <Text style={styles.sectionHeader}>MAIN MENU</Text>
        <DrawerItem label="Dashboard Overview" iconName="grid" routeName="Dashboard" />
        
        {/* Projects & Work Sites Collapsible Menu */}
        <TouchableOpacity 
          style={[styles.drawerItem, (currentRoute === 'Project Management' || currentRoute === 'Work Sites') && styles.activeDrawerItem]}
          onPress={() => setIsProjectsOpen(!isProjectsOpen)}
        >
          <Feather 
            name="briefcase" 
            size={18} 
            color={(currentRoute === 'Project Management' || currentRoute === 'Work Sites') ? '#46B351' : '#64748B'} 
            style={styles.drawerIcon} 
          />
          <Text style={[styles.drawerLabel, (currentRoute === 'Project Management' || currentRoute === 'Work Sites') && styles.activeDrawerLabel, { flex: 1 }]}>
            Projects & Work Sites
          </Text>
          <Feather 
            name={isProjectsOpen ? 'chevron-down' : 'chevron-right'} 
            size={15} 
            color="#94A3B8" 
          />
        </TouchableOpacity>

        {isProjectsOpen && (
          <View style={styles.subDrawerContainer}>
            <TouchableOpacity 
              style={styles.subDrawerItem} 
              onPress={() => props.navigation.navigate('Project Management')}
            >
              <Feather name="folder" size={15} color={currentRoute === 'Project Management' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
              <Text style={[styles.subDrawerLabel, currentRoute === 'Project Management' && styles.activeDrawerLabel]}>Project Register</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.subDrawerItem} 
              onPress={() => props.navigation.navigate('Work Sites')}
            >
              <Feather name="map-pin" size={15} color={currentRoute === 'Work Sites' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
              <Text style={[styles.subDrawerLabel, currentRoute === 'Work Sites' && styles.activeDrawerLabel]}>Operational Sites</Text>
            </TouchableOpacity>
          </View>
        )}

        {isAdmin && (
          <DrawerItem label="Access & Controls" iconName="shield" routeName="Access Controls" />
        )}
        {(isAdmin || isHR) && (
          <DrawerItem label="Attendance Tracker" iconName="clock" routeName="Attendance Tracker" />
        )}
        {canAccessDivisions && (
          <DrawerItem label="Divisions" iconName="map" routeName="Divisions" />
        )}
        {(isAdmin || isHR) && (
          <>
            <DrawerItem label="Departments" iconName="grid" routeName="Departments" />
            <DrawerItem label="Roles" iconName="award" routeName="Roles" />
            <DrawerItem label="Team" iconName="users" routeName="Team" />
          </>
        )}

        {/* WORK ORDERS */}
        <DrawerItem label="Work Orders" iconName="clipboard" routeName="Work Orders" />

        {/* OPERATIONS (Web Sidebar Aligned) */}
        {canAccessOperations && (
          <>
            <TouchableOpacity 
              style={[styles.drawerItem, currentRoute === 'Operations Corridors' && styles.activeDrawerItem]}
              onPress={() => setIsOperationsOpen(!isOperationsOpen)}
            >
              <Feather 
                name="activity" 
                size={18} 
                color={currentRoute === 'Operations Corridors' ? '#46B351' : '#64748B'} 
                style={styles.drawerIcon} 
              />
              <Text style={[styles.drawerLabel, currentRoute === 'Operations Corridors' && styles.activeDrawerLabel, { flex: 1 }]}>
                Operations
              </Text>
              <Feather 
                name={isOperationsOpen ? 'chevron-down' : 'chevron-right'} 
                size={15} 
                color="#94A3B8" 
              />
            </TouchableOpacity>

            {isOperationsOpen && (
              <View style={styles.subDrawerContainer}>
                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Operations Corridors')}
                >
                  <Feather name="git-merge" size={15} color={currentRoute === 'Operations Corridors' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Operations Corridors' && styles.activeDrawerLabel]}>Operations Corridors & Sketch</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* STOCKYARD (Web Sidebar Aligned) */}
        {canAccessOperations && (
          <>
            <TouchableOpacity 
              style={[styles.drawerItem, (currentRoute === 'Stockyard Management' || currentRoute === 'Dispatch Waybills') && styles.activeDrawerItem]}
              onPress={() => setIsStockyardOpen(!isStockyardOpen)}
            >
              <Feather 
                name="layers" 
                size={18} 
                color={(currentRoute === 'Stockyard Management' || currentRoute === 'Dispatch Waybills') ? '#46B351' : '#64748B'} 
                style={styles.drawerIcon} 
              />
              <Text style={[styles.drawerLabel, (currentRoute === 'Stockyard Management' || currentRoute === 'Dispatch Waybills') && styles.activeDrawerLabel, { flex: 1 }]}>
                Stockyard
              </Text>
              <Feather 
                name={isStockyardOpen ? 'chevron-down' : 'chevron-right'} 
                size={15} 
                color="#94A3B8" 
              />
            </TouchableOpacity>

            {isStockyardOpen && (
              <View style={styles.subDrawerContainer}>
                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Stockyard Management')}
                >
                  <Feather name="layers" size={15} color={currentRoute === 'Stockyard Management' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Stockyard Management' && styles.activeDrawerLabel]}>Stockyard Management</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Dispatch Waybills')}
                >
                  <Feather name="file-text" size={15} color={currentRoute === 'Dispatch Waybills' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Dispatch Waybills' && styles.activeDrawerLabel]}>Dispatch Waybills & Slips</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* FLEET & LOGISTICS (Restricted: Not visible to HR) */}
        {canAccessFleet && (
          <>
            <TouchableOpacity 
              style={[styles.drawerItem, currentRoute === 'Fleet Hub' && styles.activeDrawerItem]}
              onPress={() => setIsFleetOpen(!isFleetOpen)}
            >
              <Feather 
                name="truck" 
                size={18} 
                color={currentRoute === 'Fleet Hub' ? '#46B351' : '#64748B'} 
                style={styles.drawerIcon} 
              />
              <Text style={[styles.drawerLabel, currentRoute === 'Fleet Hub' && styles.activeDrawerLabel, { flex: 1 }]}>
                Fleet & Machinery
              </Text>
              <Feather 
                name={isFleetOpen ? 'chevron-down' : 'chevron-right'} 
                size={15} 
                color="#94A3B8" 
              />
            </TouchableOpacity>

            {isFleetOpen && (
              <View style={styles.subDrawerContainer}>
                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Fleet Hub')}
                >
                  <Feather name="truck" size={15} color={currentRoute === 'Fleet Hub' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Fleet Hub' && styles.activeDrawerLabel]}>Fleet Assets Master</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Fleet Operations')}
                >
                  <Feather name="activity" size={15} color={currentRoute === 'Fleet Operations' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Fleet Operations' && styles.activeDrawerLabel]}>Trips & Running Logs</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Temporary Vehicles')}
                >
                  <Feather name="clock" size={15} color={currentRoute === 'Temporary Vehicles' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Temporary Vehicles' && styles.activeDrawerLabel]}>Temporary Hired Fleet</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('Vehicle Assignments')}
                >
                  <Feather name="link" size={15} color={currentRoute === 'Vehicle Assignments' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'Vehicle Assignments' && styles.activeDrawerLabel]}>Vehicle Assignments</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.subDrawerItem} 
                  onPress={() => props.navigation.navigate('My Vehicle & Shifts')}
                >
                  <Feather name="user-check" size={15} color={currentRoute === 'My Vehicle & Shifts' ? '#46B351' : '#64748B'} style={{ marginRight: 10 }} />
                  <Text style={[styles.subDrawerLabel, currentRoute === 'My Vehicle & Shifts' && styles.activeDrawerLabel]}>Driver Portal</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* ADMIN ONLY RESTRICTED MENU */}
        <View style={styles.divider} />

        <Text style={styles.sectionHeader}>PREFERENCES</Text>
        <DrawerItem label="Profile" iconName="user" routeName="Profile" />
        <DrawerItem label="Settings" iconName="settings" routeName="Settings" />
        {/* Log Out Item inside side navigation ScrollView */}
        <View style={{ marginTop: 8, marginBottom: Math.max(insets.bottom, 20) }}>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Feather name="log-out" size={20} color="#EF4444" style={styles.drawerIcon} />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function DashboardWrapper(props: any) {
  const [userType, setUserType] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [dept, setDept] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Safety unblock fallback: Force loading to complete after 2 seconds max
    const fallbackTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const checkRole = async () => {
      const user = getAuth().currentUser;
      if (!user) {
        setLoading(false);
        clearTimeout(fallbackTimer);
        return;
      }
      try {
        const mobile = user.phoneNumber || '';
        const email = user.email || '';
        const res = await mobileApiFetch(`/api/tenant/profile/${user.uid}?mobile=${encodeURIComponent(mobile)}&email=${encodeURIComponent(email)}`);
        if (res.ok) {
          const data = await res.json();
          setUserType(data.userType);
          setRole(data.designation);
          setDept(data.department);
        }
      } catch (err) {
        console.error('Error fetching role in wrapper:', err);
      } finally {
        setLoading(false);
        clearTimeout(fallbackTimer);
      }
    };
    checkRole();
    return () => clearTimeout(fallbackTimer);
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator size="large" color="#0F172A" />
      </View>
    );
  }

  if (userType === 'team_member') {
    const isHR =
      String(dept).toUpperCase().includes('HR') ||
      String(dept).toUpperCase().includes('HUMAN RES') ||
      String(role).toUpperCase().includes('HR') ||
      String(role).toUpperCase().includes('HUMAN RES');

    if (isHR) {
      return <HRDashboardScreen {...props} />;
    }
    return <EmployeeDashboardScreen {...props} />;
  }

  return <TabNavigator {...props} />;
}

export default function DrawerNavigator() {
  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: {
          width: 255,
          backgroundColor: '#FFFFFF',
        },
      }}
    >
      <Drawer.Screen name="Dashboard" component={DashboardWrapper} />
      <Drawer.Screen name="Team" component={TeamScreen} />

      {/* Real Modules */}
      <Drawer.Screen name="Project Management" component={ProjectsScreen} />
      <Drawer.Screen name="Work Sites" component={WorkSitesScreen} />
      <Drawer.Screen name="Work Orders" component={WorkOrdersScreen} />
      <Drawer.Screen name="Stockyard Management" component={StockyardScreen} />
      <Drawer.Screen name="Operations Corridors" component={OperationsCorridorsScreen} />
      <Drawer.Screen name="Dispatch Waybills" component={DispatchWaybillsScreen} />
      <Drawer.Screen name="Fleet Hub" component={FleetHubScreen} />
      <Drawer.Screen name="Fleet Operations" component={FleetOperationsScreen} />
      <Drawer.Screen name="Temporary Vehicles" component={TemporaryVehiclesScreen} />
      <Drawer.Screen name="Vehicle Assignments" component={VehicleAssignmentScreen} />
      <Drawer.Screen name="My Vehicle & Shifts" component={FmsEmployeeScreen} />
      <Drawer.Screen name="Access Controls" component={AccessControlsScreen} />
      <Drawer.Screen name="HR" component={HRScreen} />
      <Drawer.Screen name="Attendance Tracker" component={AttendanceTrackerScreen} />
      <Drawer.Screen name="Divisions" component={DivisionsScreen} />
      <Drawer.Screen name="Departments" component={DepartmentsScreen} />
      <Drawer.Screen name="Roles" component={RolesScreen} />
      <Drawer.Screen name="Sub-Contractors" component={ModuleComingSoonScreen} />

      <Drawer.Screen name="Profile" component={ProfileScreen} />
      <Drawer.Screen name="Settings" component={SettingsScreen} />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  brandStratum: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 1.5,
  },
  livePulse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(70, 179, 81, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  profileInfo: {
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  userRole: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  companyNameText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 1.0,
    marginTop: 6,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#46B351',
  },
  activeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#16A34A',
    letterSpacing: 0.5,
  },
  scrollArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  sectionHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1.0,
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 6,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10.5,
    paddingHorizontal: 16,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  activeDrawerItem: {
    backgroundColor: '#F0FDF4',
    borderLeftColor: '#46B351',
  },
  drawerIcon: {
    marginRight: 12,
  },
  drawerLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  activeDrawerLabel: {
    color: '#16A34A',
    fontWeight: '700',
  },
  subDrawerContainer: {
    paddingLeft: 24,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 3,
  },
  subDrawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingLeft: 8,
  },
  subDrawerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
    marginTop: 12,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10.5,
    paddingHorizontal: 16,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#EF4444',
    marginLeft: 12,
  },
});
