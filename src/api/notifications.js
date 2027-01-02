// src/api/notifications.js
// خدمات مركز الإشعارات واشتراكات Web Push

import { supabase } from './supabaseClient.js';

export async function syncAndFetchNotifications() {
  const { data, error } = await supabase.rpc('sync_user_notifications');
  if (error) {
    return { notifications: [], error };
  }
  return { notifications: Array.isArray(data) ? data : [], error: null };
}

export async function markNotificationRead(id) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);
  return { error };
}

export async function markAllNotificationsRead(userId) {
  if (!userId) return { error: null };
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  return { error };
}

export async function deleteNotification(id) {
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id);
  return { error };
}

export async function savePushSubscription(userId, subscriptionJson) {
  if (!userId || !subscriptionJson?.endpoint || !subscriptionJson?.keys) {
    return { error: new Error('بيانات اشتراك الإشعارات غير مكتملة.') };
  }

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscriptionJson.endpoint,
      p256dh: subscriptionJson.keys.p256dh,
      auth: subscriptionJson.keys.auth,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 240) : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,endpoint' }
  );

  return { error };
}

export async function removePushSubscription(userId, endpoint) {
  if (!userId || !endpoint) return { error: null };
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', endpoint);
  return { error };
}

export async function fetchUserPushSubscriptions(userId) {
  if (!userId) return { subscriptions: [], error: null };
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, created_at')
    .eq('user_id', userId);
  return { subscriptions: data || [], error };
}

export async function sendTestPushNotification() {
  const { data, error } = await supabase.functions.invoke('send-push-reminders', {
    body: { mode: 'test' },
  });
  return { result: data || null, error };
}
