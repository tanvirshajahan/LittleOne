import { backend } from './store.js'

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

export function pushStatus() {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  if (!('Notification' in window)) return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported'
  return Notification.permission // 'default' | 'granted' | 'denied'
}

/** Must be called from a button tap (iOS only allows the prompt after a user gesture). */
export async function enablePush(uid) {
  const status = pushStatus()
  if (status === 'needs-install')
    throw new Error('On iPhone, first add the app to the Home Screen (Share → Add to Home Screen), then open it from there.')
  if (status === 'unsupported') throw new Error('This browser does not support notifications.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notifications were not allowed. You can turn them on in the phone settings.')
  const registration = await navigator.serviceWorker.ready
  await backend.registerPush(uid, registration)
}
