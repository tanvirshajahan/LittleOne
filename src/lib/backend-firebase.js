// Real backend: Firebase Auth + Firestore + Cloud Messaging.
import { initializeApp } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup,
  signInWithRedirect, getRedirectResult, signOut as fbSignOut,
} from 'firebase/auth'
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, query, orderBy, where, addDoc, updateDoc,
  deleteDoc, setDoc, getDoc, arrayUnion, arrayRemove, deleteField, writeBatch,
} from 'firebase/firestore'
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging'
import { defaultReminders, randomCode } from './defaults.js'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY

export const isConfigured = Boolean(config.apiKey && config.projectId)

// Set just before a full-page Google redirect, so only the page load that comes back from it
// waits for the result. Checking on every load can leave the app stuck on "Loading…"
// when an earlier redirect never finished (offline, or a failed start).
const REDIRECT_FLAG = 'little-one-google-redirect'
let app, auth, db, redirectResult = Promise.resolve(null)
function init() {
  if (app) return
  app = initializeApp(config)
  auth = getAuth(app)
  if (sessionStorage.getItem(REDIRECT_FLAG)) {
    sessionStorage.removeItem(REDIRECT_FLAG)
    redirectResult = getRedirectResult(auth)
  }
  // Offline cache: the app keeps working without signal and syncs later.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
}

let familyId = null
const col = (name) => collection(db, 'families', familyId, name)

export const backend = {
  mode: 'firebase',

  // ---- auth ----
  onUser(cb) {
    init()
    return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, name: u.displayName } : null))
  },
  /** Resolves with an error from a redirect sign-in, if the last one failed. */
  async redirectError() {
    init()
    try { await redirectResult; return null } catch (e) { return e }
  },
  async signInWithGoogle() {
    init()
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    // A Home Screen app can't hand a popup's result back, so it signs in with a full-page redirect.
    const redirect = async () => {
      sessionStorage.setItem(REDIRECT_FLAG, '1')
      try {
        await signInWithRedirect(auth, provider)
      } catch (e) {
        // The redirect never left the page: also drop Firebase's own "pending" marker,
        // or the next load waits for a result that will never come.
        sessionStorage.removeItem(REDIRECT_FLAG)
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith('firebase:pendingRedirect:'))
          .forEach((k) => sessionStorage.removeItem(k))
        throw e
      }
    }
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
    if (standalone) return redirect()
    try {
      await signInWithPopup(auth, provider)
    } catch (e) {
      const code = e?.code || ''
      if (code.includes('popup-blocked') || code.includes('operation-not-supported')) return redirect()
      throw e
    }
  },
  signOut: () => fbSignOut(auth),

  // ---- profile & family ----
  watchProfile(uid, cb) {
    return onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? s.data() : {}))
  },
  setFamilyId(id) { familyId = id },
  watchFamily(id, cb) {
    return onSnapshot(doc(db, 'families', id), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null))
  },
  async createFamily({ uid, name, dueDate }) {
    const fref = doc(collection(db, 'families'))
    const inviteCode = randomCode()
    await setDoc(fref, {
      members: [uid],
      names: { [uid]: name },
      dueDate: dueDate || '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      inviteCode,
      createdAt: Date.now(),
    })
    await setDoc(doc(db, 'invites', inviteCode), { familyId: fref.id })
    await setDoc(doc(db, 'users', uid), { familyId: fref.id, name }, { merge: true })
    const batch = writeBatch(db)
    for (const r of defaultReminders()) batch.set(doc(collection(db, 'families', fref.id, 'reminders')), r)
    await batch.commit()
  },
  async joinFamily({ uid, name, code }) {
    const inv = await getDoc(doc(db, 'invites', code.trim().toUpperCase()))
    if (!inv.exists()) throw new Error('That invite code was not found. Check it and try again.')
    const fid = inv.data().familyId
    await updateDoc(doc(db, 'families', fid), { members: arrayUnion(uid), [`names.${uid}`]: name })
    await setDoc(doc(db, 'users', uid), { familyId: fid, name }, { merge: true })
  },
  /** Takes you out of your current family so you can start a new one or join your partner's. */
  async leaveFamily({ uid }) {
    if (familyId) {
      await updateDoc(doc(db, 'families', familyId), { members: arrayRemove(uid), [`names.${uid}`]: deleteField() })
    }
    await setDoc(doc(db, 'users', uid), { familyId: deleteField() }, { merge: true })
    familyId = null
  },
  updateFamily(data) {
    return updateDoc(doc(db, 'families', familyId), data)
  },

  // ---- family data lists ----
  watchList(name, { order = 'createdAt', desc = false, whereEq } = {}, cb) {
    const parts = [col(name)]
    if (whereEq) parts.push(where(whereEq[0], '==', whereEq[1]))
    if (order) parts.push(orderBy(order, desc ? 'desc' : 'asc'))
    return onSnapshot(query(...parts), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
  },
  add: (name, data) => addDoc(col(name), data),
  update: (name, id, data) => updateDoc(doc(col(name), id), data),
  set: (name, id, data) => setDoc(doc(col(name), id), data),
  remove: (name, id) => deleteDoc(doc(col(name), id)),

  // ---- push notifications ----
  async registerPush(uid, registration) {
    if (!(await isSupported())) throw new Error('Push is not supported in this browser.')
    if (!vapidKey) throw new Error('VITE_FIREBASE_VAPID_KEY is missing in .env (see SETUP.md).')
    const messaging = getMessaging(app)
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration })
    await setDoc(doc(db, 'users', uid), { fcmTokens: arrayUnion(token) }, { merge: true })
    // The Cloud Function needs the app's address so tapping a notification opens it.
    if (location.protocol === 'https:') await updateDoc(doc(db, 'families', familyId), { appUrl: location.origin })
    // While the app is open, the browser does not show pushes by itself — do it here.
    onMessage(messaging, (p) => {
      registration.showNotification(p.notification?.title || 'Little One', {
        body: p.notification?.body,
        icon: '/icons/icon-192.png',
        data: { url: p.fcmOptions?.link || '/' },
      })
    })
    return token
  },
}
