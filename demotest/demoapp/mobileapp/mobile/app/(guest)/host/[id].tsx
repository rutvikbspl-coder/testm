import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { HostProfileView } from '../../../src/components/HostProfileView';

export default function GuestExploreHostProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HostProfileView hostId={id || 'host_01'} viewerMode="guest" />;
}

