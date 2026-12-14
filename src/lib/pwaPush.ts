/**
 * Read-only Web Push readiness inspection for STORYNORA.
 *
 * Intentionally does NOT request Notification permission or invent VAPID keys.
 * Backend push subscription endpoints and VAPID configuration must be provisioned
 * on Railway before enabling push opt-in UI.
 */

export interface WebPushCapability {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  configuredServerEndpoint: boolean;
}

export function getWebPushCapability(): WebPushCapability {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      permission: 'unsupported',
      hasServiceWorker: false,
      hasPushManager: false,
      configuredServerEndpoint: false,
    };
  }

  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotification = 'Notification' in window;
  const permission: NotificationPermission | 'unsupported' = hasNotification
    ? Notification.permission
    : 'unsupported';

  return {
    supported: hasServiceWorker && hasPushManager && hasNotification,
    permission,
    hasServiceWorker,
    hasPushManager,
    configuredServerEndpoint: false,
  };
}
