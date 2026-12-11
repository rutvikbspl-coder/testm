import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type PushPermissionState = 'granted' | 'denied' | 'unavailable';

const IS_EXPO_GO =
  Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {
    // Ignore handler setup failures on unsupported environments
  }
}

export async function ensureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 120, 220],
      lightColor: '#E91E5A',
    });
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Live Chat Messages',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 200, 100, 200],
      lightColor: '#E91E5A',
    });
    await Notifications.setNotificationChannelAsync('bookings', {
      name: 'Booking & Owner Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#E91E5A',
    });
  } catch {
    // Safe fallback if notification channels are unavailable
  }
}

export async function registerForExpoPushTokenAsync(): Promise<{
  token: string | null;
  status: PushPermissionState;
  platform: 'ios' | 'android' | 'web';
}> {
  const platform: 'ios' | 'android' | 'web' =
    Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'default') {
        try {
          await window.Notification.requestPermission();
        } catch {
          // Ignore browser permission restrictions
        }
      }
      return {
        token: null,
        status: window.Notification.permission === 'granted' ? 'granted' : 'denied',
        platform,
      };
    }
    return { token: null, status: 'unavailable', platform };
  }

  try {
    await ensureAndroidNotificationChannels();
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }

    if (finalStatus !== 'granted') {
      return { token: null, status: 'denied', platform };
    }

    if (!Device.isDevice || IS_EXPO_GO) {
      // Expo Go SDK 53+ blocks remote push tokens; local OS notifications work cleanly.
      return { token: null, status: 'granted', platform };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;
    if (!projectId) {
      return { token: null, status: 'granted', platform };
    }

    const pushTokenResult = await Notifications.getExpoPushTokenAsync({ projectId });

    return {
      token: pushTokenResult.data || null,
      status: 'granted',
      platform,
    };
  } catch {
    return { token: null, status: 'unavailable', platform };
  }
}

export async function scheduleLocalOsNotification(params: {
  title: string;
  body: string;
  deepLink?: string;
  delaySeconds?: number;
  channelId?: 'default' | 'messages' | 'bookings';
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureAndroidNotificationChannels();
    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') return false;

    const trigger =
      params.delaySeconds && params.delaySeconds > 0
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: params.delaySeconds,
          }
        : null;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: 'default',
        data: { deepLink: params.deepLink || '/(guest)/notifications' },
        ...(Platform.OS === 'android' ? { channelId: params.channelId || 'default' } : {}),
      },
      trigger: trigger as Notifications.NotificationTriggerInput,
    });
    return true;
  } catch {
    return false;
  }
}

export function subscribePushNotificationTaps(
  onNavigate: (deepLink: string) => void
): () => void {
  if (Platform.OS === 'web') return () => {};

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const deepLink = response.notification.request.content.data?.deepLink;
    if (typeof deepLink === 'string' && deepLink.startsWith('/')) {
      onNavigate(deepLink);
    }
  });

  void Notifications.getLastNotificationResponseAsync()
    .then((last) => {
      const deepLink = last?.notification?.request?.content?.data?.deepLink;
      if (typeof deepLink === 'string' && deepLink.startsWith('/')) {
        onNavigate(deepLink);
      }
    })
    .catch(() => undefined);

  return () => {
    subscription.remove();
  };
}

