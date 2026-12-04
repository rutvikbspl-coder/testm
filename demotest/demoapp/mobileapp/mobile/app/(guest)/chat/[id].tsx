import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ChatThreadView } from '../../../src/components/ChatThreadView';
import { useAppState } from '../../../src/store/AppStateContext';

export default function GuestChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { logout } = useAppState();

  return (
    <ChatThreadView
      conversationId={id || 'conv_01'}
      viewerRole="guest"
      onBack={() => router.back()}
      onSwitchRole={() => {
        logout();
        router.replace('/(auth)/welcome');
      }}
    />
  );
}

