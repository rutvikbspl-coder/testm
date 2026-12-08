import React from 'react';
import { HostProfileView } from '../../src/components/HostProfileView';
import { useAppState } from '../../src/store/AppStateContext';

export default function HostPublicProfileScreen() {
  const { currentUser } = useAppState();
  const hostId = currentUser?.hostProfile?.id || 'host_01';
  return <HostProfileView hostId={hostId} viewerMode="host" />;
}

