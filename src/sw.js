/* Service worker: offline caching + push notifications from Firebase. */
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { clientsClaim } from 'workbox-core'
import { initializeApp } from 'firebase/app'
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw'

self.skipWaiting()
clientsClaim()

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
// Serve the app shell for every page when offline (index.html is only precached in production builds).
// Firebase's sign-in pages (/__/auth/...) are proxied to firebaseapp.com, so they must reach the network.
if (import.meta.env.PROD) registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/__\//] }))

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

if (config.apiKey && config.projectId) {
  try {
    const messaging = getMessaging(initializeApp(config))
    // Messages sent with a `notification` payload are shown by the Firebase SDK itself,
    // and tapping them opens the link the Cloud Function sets.
    onBackgroundMessage(messaging, () => {})
  } catch (e) {
    // An incomplete .env must not break offline caching for the whole app.
    console.error('Push setup failed in the service worker; check the VITE_FIREBASE_* values.', e)
  }
}

// Tapping a notification we showed ourselves (test / in-app) opens the app.
self.addEventListener('notificationclick', (event) => {
  if (event.notification.data?.FCM_MSG) return // handled by Firebase
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => 'focus' in w)
      if (win) {
        win.navigate(url)
        return win.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
