// Demo backend: same API as backend-firebase.js, but everything lives in this
// browser's localStorage. Used until Firebase is configured, so the app can be tried.
import { defaultReminders, randomCode } from './defaults.js'

const KEY = 'little-one-demo'
const listeners = new Set()

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { family: null, cols: {} }
  } catch {
    return { family: null, cols: {} }
  }
}
let state = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
  listeners.forEach((fn) => fn())
}
const subscribe = (fn) => {
  listeners.add(fn)
  fn()
  return () => listeners.delete(fn)
}
const id = () => Math.random().toString(36).slice(2, 12)
const DEMO_USER = { uid: 'demo', email: 'demo@example.com', name: '' }

export const backend = {
  mode: 'demo',

  onUser(cb) { cb(DEMO_USER); return () => {} },
  async redirectError() { return null },
  async signInWithGoogle() {},
  async signOut() {
    if (confirm('Demo mode: this clears all demo data. Continue?')) {
      state = { family: null, cols: {} }
      save()
    }
  },

  watchProfile(uid, cb) {
    return subscribe(() => cb(state.family ? { familyId: 'demo', name: state.family.names.demo } : {}))
  },
  setFamilyId() {},
  watchFamily(fid, cb) { return subscribe(() => cb(state.family && { id: 'demo', ...state.family })) },
  async createFamily({ name, dueDate }) {
    state.family = {
      members: ['demo'], names: { demo: name }, dueDate: dueDate || '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, inviteCode: randomCode(),
    }
    state.cols = { reminders: Object.fromEntries(defaultReminders().map((r) => [id(), r])) }
    save()
  },
  async joinFamily() {
    throw new Error('Joining needs Firebase. In demo mode, start a new space instead.')
  },
  async leaveFamily() { state = { family: null, cols: {} }; save() },
  async updateFamily(data) { state.family = { ...state.family, ...data }; save() },

  watchList(name, { order = 'createdAt', desc = false, whereEq } = {}, cb) {
    return subscribe(() => {
      let rows = Object.entries(state.cols[name] || {}).map(([k, v]) => ({ id: k, ...v }))
      if (whereEq) rows = rows.filter((r) => r[whereEq[0]] === whereEq[1])
      if (order) rows.sort((a, b) => (a[order] > b[order] ? 1 : a[order] < b[order] ? -1 : 0) * (desc ? -1 : 1))
      cb(rows)
    })
  },
  async add(name, data) { (state.cols[name] ||= {})[id()] = data; save() },
  async update(name, docId, data) {
    const c = (state.cols[name] ||= {})
    c[docId] = { ...c[docId], ...data }
    save()
  },
  async set(name, docId, data) { (state.cols[name] ||= {})[docId] = data; save() },
  async remove(name, docId) { delete state.cols[name]?.[docId]; save() },

  async registerPush(uid, registration) {
    await registration.showNotification('Little One', {
      body: 'Notifications work! Real reminders start once Firebase is set up.',
      icon: '/icons/icon-192.png',
      data: { url: '/' },
    })
    return 'demo'
  },
}
