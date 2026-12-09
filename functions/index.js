// Runs in Firebase every 5 minutes and sends the push notifications.
// You don't need to change this file. Deploy it with: firebase deploy --only functions
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { logger } from 'firebase-functions'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'

initializeApp()
const db = getFirestore()

const CATCH_UP_MINUTES = 60 // send late reminders up to an hour after their time
const CHECKUP_EVENING = '20:00' // "checkup tomorrow" reminder time

export const sendReminders = onSchedule({ schedule: 'every 5 minutes', timeZone: 'UTC' }, async () => {
  const families = await db.collection('families').get()
  for (const fam of families.docs) {
    try {
      await processFamily(fam)
    } catch (e) {
      logger.error(`family ${fam.id} failed`, e)
    }
  }
})

async function processFamily(famSnap) {
  const fam = famSnap.data()
  const tz = fam.timezone || 'UTC'
  const { date: today, time: now } = localNow(tz)
  const nowMin = toMin(now)
  const ref = famSnap.ref

  // ---- daily reminders ----
  const reminders = await ref.collection('reminders').where('enabled', '==', true).get()
  for (const r of reminders.docs) {
    const rem = r.data()
    if (rem.lastSentOn === today || !isDueOn(rem, today)) continue
    const late = nowMin - toMin(rem.time)
    if (late < 0 || late > CATCH_UP_MINUTES) continue

    await r.ref.update({ lastSentOn: today })
    const done = await ref.collection('checks').doc(`${today}_${r.id}`).get()
    if (done.exists) continue // someone already ticked it off

    const uids = rem.notify === 'all' ? fam.members : [rem.notify]
    await notify(uids, {
      title: rem.title,
      body: 'Tap to tick it off when done.',
      link: `${fam.appUrl || ''}/`,
    })
  }

  // ---- "checkup tomorrow" reminder ----
  if (nowMin >= toMin(CHECKUP_EVENING)) {
    const tomorrow = addDays(today, 1)
    const appts = await ref.collection('appointments').where('date', '==', tomorrow).get()
    for (const a of appts.docs) {
      const appt = a.data()
      if (appt.remindedOn) continue
      await a.ref.update({ remindedOn: today })
      const open = await ref.collection('questions').where('asked', '==', false).get()
      await notify(fam.members, {
        title: `Checkup tomorrow${appt.time ? ` at ${appt.time}` : ''}`,
        body: open.size
          ? `You have ${open.size} question${open.size === 1 ? '' : 's'} ready. Add any more tonight.`
          : 'Any questions for the doctor? Write them down tonight.',
        link: `${fam.appUrl || ''}/checkups`,
      })
    }
  }
}

async function notify(uids, { title, body, link }) {
  const users = await Promise.all(uids.map((uid) => db.collection('users').doc(uid).get()))
  const owners = [] // [token, userRef]
  for (const u of users) for (const t of u.get('fcmTokens') || []) owners.push([t, u.ref])
  if (!owners.length) return

  const res = await getMessaging().sendEachForMulticast({
    tokens: owners.map(([t]) => t),
    notification: { title, body },
    webpush: {
      notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' },
      ...(link.startsWith('https://') ? { fcmOptions: { link } } : {}),
    },
  })

  // Forget tokens of phones that uninstalled the app or turned notifications off.
  await Promise.all(res.responses.map((r, i) => {
    const code = r.error?.code
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
      const [token, userRef] = owners[i]
      return userRef.update({ fcmTokens: FieldValue.arrayRemove(token) })
    }
    return null
  }))
  logger.info(`sent "${title}" to ${res.successCount}/${owners.length} devices`)
}

// ---- date helpers (same rules as src/lib/dates.js) ----
function localNow(timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const toUTC = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) }
const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000)
const addDays = (s, n) => new Date(toUTC(s) + n * 86400000).toISOString().slice(0, 10)

function isDueOn(rem, date) {
  if (rem.startDate && date < rem.startDate) return false
  if (rem.repeat === 'alternate') return daysBetween(rem.startDate || date, date) % 2 === 0
  if (rem.repeat === 'weekly') return (rem.days || []).includes(new Date(toUTC(date)).getUTCDay())
  return true
}
