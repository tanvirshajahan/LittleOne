import { useEffect, useState } from 'react'
import { backend as firebaseBackend, isConfigured } from './backend-firebase.js'
import { backend as demoBackend } from './backend-demo.js'

// Uses Firebase when .env is filled in, otherwise the local demo.
export const backend = isConfigured ? firebaseBackend : demoBackend

/** Live list from a family collection, e.g. useList('bp', { order: 'at', desc: true }) */
export function useList(name, opts = {}) {
  const [rows, setRows] = useState(null)
  const key = JSON.stringify(opts)
  useEffect(() => backend.watchList(name, JSON.parse(key), setRows), [name, key])
  return rows
}
