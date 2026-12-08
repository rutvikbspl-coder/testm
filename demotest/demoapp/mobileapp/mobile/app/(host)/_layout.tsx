import React from 'react';
import { Stack } from 'expo-router';

export default function HostLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="listing-form" />
      <Stack.Screen name="units" />
      <Stack.Screen name="booking/[id]" />
      <Stack.Screen name="earnings" />
      <Stack.Screen name="messages" />
      <Stack.Screen name="chat/[id]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="reviews" />
      <Stack.Screen name="profile" />
    </Stack>
  );
}
