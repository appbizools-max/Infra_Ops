import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TenantDashboardScreen from '../../tenant/dashboard/TenantDashboardScreen';
import ProjectsScreen from '../../tenant/project/ProjectsScreen';
import StockyardScreen from '../../tenant/stockyard/StockyardScreen';
import ProfileScreen from '../profile/ProfileScreen';
import TeamScreen from '../../tenant/team/TeamScreen';

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#46B351', // Executive brand green
        tabBarInactiveTintColor: '#64748B', // Crisp Slate-500
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F1F5F9',
          elevation: 8,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
          height: 58 + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.3,
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: any = 'grid';
          if (route.name === 'Home') {
            iconName = 'grid';
          } else if (route.name === 'Projects') {
            iconName = 'briefcase';
          } else if (route.name === 'Stockyard') {
            iconName = 'layers';
          } else if (route.name === 'Team') {
            iconName = 'users';
          } else if (route.name === 'Profile') {
            iconName = 'user';
          }
          return (
            <View style={[styles.iconWrapper, focused && styles.activeIconWrapper]}>
              <Feather name={iconName} size={20} color={focused ? '#46B351' : '#64748B'} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={TenantDashboardScreen} 
        options={{ tabBarLabel: 'Dashboard' }}
      />
      <Tab.Screen 
        name="Projects" 
        component={ProjectsScreen} 
        options={{ tabBarLabel: 'Projects' }}
      />
      <Tab.Screen 
        name="Stockyard" 
        component={StockyardScreen} 
        options={{ tabBarLabel: 'Stockyard' }}
      />
      <Tab.Screen 
        name="Team" 
        component={TeamScreen} 
        options={{ tabBarLabel: 'Team' }}
      />
      <Tab.Screen 
        name="Profile" 
        component={ProfileScreen} 
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 38,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconWrapper: {
    backgroundColor: 'rgba(70, 179, 81, 0.12)',
  },
});
