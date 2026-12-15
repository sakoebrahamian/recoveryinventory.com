import { localDateIso, step10Questions, step10QuestionSetVersion } from '@/lib/inventory'
import { reflectionFields } from '@/lib/step10-analytics'

const bridge = window.webkit?.messageHandlers?.RI ?? window.RI
export const packaged = !!bridge
let sequence = 0
const pending = new Map()
window.riReply = (id, encoded) => {
  const call = pending.get(id)
  if (!call) return
  pending.delete(id)
  try {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    const answer = JSON.parse(new TextDecoder().decode(bytes))
    if (answer.error) throw Error()
    call.resolve(answer.result)
  } catch { call.reject(new Error('Unable to complete this action.')) }
}
export function native(op, value = '', extra = {}) {
  if (!bridge) return Promise.reject(new Error('Open this in the mobile app.'))
  return new Promise((resolve, reject) => {
    const id = ++sequence
    pending.set(id, { resolve, reject })
    bridge.postMessage(JSON.stringify({ id, op, value, ...extra }))
  })
}
export async function api(path, body) {
  const r = await native('api','',{path, body:body === undefined ? undefined : JSON.stringify(body)})
  if (r.status < 200 || r.status >= 300) {
    throw Object.assign(Error(r.body?.error || 'Please try again.'),{status:r.status})
  }
  return r.body
}

export function shift(date, n) {
  const d = new Date(date+'T12:00:00')
  d.setDate(d.getDate()+n)
  return localDateIso(d)
}
export const blankDay = date => ({
  date, mood:'steady', questionSetVersion: step10QuestionSetVersion, states:{}, attentionNotes:{},
  ...Object.fromEntries(reflectionFields.map(f => [f,'']))
})
export function hasWriting(d) {
  return step10Questions.some(q=> d.states[q.id]) || reflectionFields.some(f => d[f]?.trim())
}
export function sampleDays(today) {
  const demo = {}
  for (const n of [1,2,4,5,6,9,10,12]) {
    const date=shift(today,-n), d=blankDay(date)
    step10Questions.slice(0, 14+n).forEach(({id},i)=>{
      d.states[id] = (i+n)%5===0 ? 'attention' : (i+n)%8===0 ? 'na':'practiced'
    })
    demo[date]=d
  }
  return demo
}
export function canWrite(me,date) {
  return me.membershipActive || (me.step10CanSave && me.freeWeekActive &&
    date >= me.trialStart && date <= me.trialToday && date <= me.trialLast)
}
export function checkScope(info) {
  if (info.draftScope && typeof info.draftScope==='string') {
    const {draftScope,alias,freeWeekActive,step10CanSave,trialStart,trialToday,trialLast,membershipActive,inventoryGuideAvailable} = info
    return {draftScope,alias,freeWeekActive,step10CanSave,trialStart,trialToday,trialLast,membershipActive,inventoryGuideAvailable}
  }
  throw Error('Could not verify your account.')
}
export function equal(a,b) {
  const stable = x => x && typeof x==='object' && !Array.isArray(x) ?
    Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])) : Array.isArray(x) ? x.map(stable) : x
  return JSON.stringify(stable(a))===JSON.stringify(stable(b))
}
export async function readDays(year) {
  const {inventories} = await api('inventories?type=step10&year='+year)
  if (!Array.isArray(inventories)) throw Error('Could not load your entries.')
  return Object.fromEntries(inventories.map(e=>[e.date, e.payload]))
}
export async function requireSame(me) {
  const current = checkScope(await api('account/me'))
  if (current.draftScope!==me.draftScope) throw Object.assign(Error('Sign in to the original account.'),{status:401})
  return current
}
export async function pushDay(me, day, base) {
  const current = await requireSame(me)
  if (!canWrite(current,day.date)) throw Object.assign(Error('This date is read-only.'),{status:403})
  const records = await readDays(day.date.slice(0,4))
  const remote = records[day.date] ?? null
  // A successful write may have lost its reply. Avoid repeating that write.
  if (!equal(remote,day)) {
    if (!equal(remote,base)) throw Object.assign(Error('This entry changed on another device.'),{status:409,remote})
    const saved = await api('inventories',{date:day.date,type:'step10',payload:day})
    if (saved.ok !== true) throw Error('Save not confirmed.')
    records[day.date]=day
  }
  return records
}
