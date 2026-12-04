import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandColors, SemanticColors } from '../../../src/theme/tokens';
import { useAppState } from '../../../src/store/AppStateContext';

export default function HostTabsLayout() {
  const { bookings, conversations, currentUser } = useAppState();
  const insets = useSafeAreaInsets();
  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const pendingRequests = bookings.filter(
    (b) => b.hostId === hostId && b.status === 'awaiting_host_approval'
  ).length;
  const unreadHostChats = conversations
    .filter((c) => c.hostId === hostId)
    .reduce((s, c) => s + c.unreadForHost, 0);
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: BrandColors.deepNavy,
        tabBarInactiveTintColor: SemanticColors.textMuted,
        tabBarStyle: {
          backgroundColor: BrandColors.white,
          borderTopColor: SemanticColors.border,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="speedometer-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="listings"
        options={{
          title: 'Listings',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="business-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-number-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarBadge: pendingRequests > 0 ? pendingRequests : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarBadge: unreadHostChats > 0 ? unreadHostChats : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="menu-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}

