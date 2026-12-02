import React from 'react';
import AdminDashboardView from '../admin/AdminDashboardView';

interface ProfileData {
  adminName: string;
  designation: string;
  companyName: string;
}

interface OperationsDashboardViewProps {
  profile: ProfileData;
  navigation: any;
}

export default function OperationsDashboardView({ profile, navigation }: OperationsDashboardViewProps) {
  return (
    <AdminDashboardView profile={profile} navigation={navigation} />
  );
}
