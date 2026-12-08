import React from 'react';
import { Stack } from 'expo-router';

export default function GuestLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="search" />
      <Stack.Screen name="listing/[id]" />
      <Stack.Screen name="book/[id]" />
      <Stack.Screen name="payment/[bookingId]" />
      <Stack.Screen name="booking/[id]" />
      <Stack.Screen name="payments" />
      <Stack.Screen name="reviews" />
      <Stack.Screen name="chat/[id]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="become-host" />
      <Stack.Screen name="host/[id]" />
    </Stack>
  );
}
