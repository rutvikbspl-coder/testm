import React from 'react';
import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="payments" />
      <Stack.Screen name="payment/[id]" />
      <Stack.Screen name="reviews" />
      <Stack.Screen name="hosts" />
      <Stack.Screen name="host/[id]" />
    </Stack>
  );
}

