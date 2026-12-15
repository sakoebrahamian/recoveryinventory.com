// Reuse the website at the same commit. Only the phone-specific integration points
// are changed during bundling. Missing anchors should fail CI rather than silently
// remove a navigation control, a privacy guard or a payment restriction.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

export async function siteCSS(){
  const read = file => readFile('../app/'+file+'.css','utf8')
  const global = (await read('globals')).replace('@import "tailwindcss";',
    '@import "tailwindcss" source(none);\n@source "../components/recovery";\n@source "../app";')
  const result = await postcss([tailwind({base:process.cwd(),optimize:true})])
    .process(global,{from:path.resolve('mobile.css')})
  const rest = await Promise.all(['journal-theme-art','journal-theme-dark','workspace'].map(read))
  return [result.css,...rest].join('\n')
}

export const website = {
  name:'recovery-inventory-website',
  setup(ctx) {
    const adapters = path.resolve('src/adapters.jsx')
    ctx.onResolve({filter:/^(next\/(image|link)|@\/lib\/(site-analytics|billing-client)|(\.\/|@\/components\/recovery\/)marketing-analytics-choices)$/},
      ({path:p})=>p==='next/image' ? {path:path.resolve('src/image.jsx')} : {path:adapters})
    ctx.onLoad({filter:/\/(components\/recovery|app)\/.*\.tsx?$/}, async ({path:file})=>{
      let contents=await readFile(file,'utf8')
      const name=path.basename(file)
      const change=(pattern,replacement)=>{
        const before=contents
        contents=contents.replace(pattern,replacement)
        if(contents===before)throw Error('Check mobile integration in '+name+' at '+String(pattern).slice(0,65))
      }
      // Never navigate the webview or put credentials or writing in web storage.
      contents=contents.replaceAll('window.location','window.riLocation')
        .replaceAll('window.sessionStorage','window.riDrafts')
        .replaceAll('window.localStorage','window.riPrefs')
      if(name==='member-header.tsx'){
        change(/async function logout\(\) \{[\s\S]*?\n\}/,"import {logOut as logout} from '@/mobile/src/device'")
        change('<FullPageLink className="button button-outline button-small member-home"', '<MobileBack /><FullPageLink className="button button-outline button-small member-home"')
        contents+="\nimport {MobileBack} from '@/mobile/src/adapters'\n"
      }
      if(name==='member-dashboard.tsx'){
        contents+="\nimport {useConfirmedDays} from '@/mobile/src/calendar'\n"
        change('const loadInventories = React.useCallback(async (requestedYear: number) => {',`
  useConfirmedDays(year,setRecords,setAnalyticsVersion)
  const loadInventories = React.useCallback(async (requestedYear: number, requiredDay?: string) => {`)
        change('if (loadId === inventoriesLoadId.current) setRecords(result.inventories ?? []);',`
      if (loadId !== inventoriesLoadId.current) return
      if(requiredDay && !result.inventories?.some(item=>item.date===requiredDay)) {
        throw new Error(translation.current("Please try again.", "لطفاً دوباره تلاش کنید."))
      }
      setRecords(result.inventories ?? [])
      return true`)
        change('  function chooseDate(date: string) {',`
  async function chooseCalendarDay(date: string, newlySaved: boolean) {
    if (saving || recordsLoading) return
    // A date saved elsewhere may not yet have its entry in the local year.
    // Load it before displaying the day, so it never opens as an empty form.
    if (newlySaved && date.startsWith(year+"-")) {
      if (date===selectedDate && step10Dirty) return
      try {
        if (!await loadInventories(year,date)) return
      } catch {
        setMessage(translation.current("Please try again.", "لطفاً دوباره تلاش کنید."))
        return
      }
    }
    chooseDate(date)
  }
  function chooseDate(date: string) {`)
        change('rates={rates} onSelect={chooseDate} disabled={saving}', 'rates={rates} onSelect={chooseCalendarDay} disabled={saving || recordsLoading}')
        contents+="\nimport {usePanel,route} from '@/mobile/src/navigation'\nimport {NativePreferences} from '@/mobile/src/adapters'\n"
        change('React.useState<MemberTool>("step10")','React.useState<MemberTool>(()=>route.tab || "step10")')
        change('const tool = search.get("tool");','const tool = route.initialTab || search.get("tool");')
        change('const day = result.membershipActive ? todayIso() : result.trialToday;', 'const day = route.date || window.riDrafts.initialDay(result.draftScope) || (result.membershipActive ? todayIso() : result.trialToday);')
        change('  if (loading) return <main', '  usePanel(activeType, switchTool, {saving, dirty:step4Dirty || reflectionDirty, date:account ? selectedDate : null});\n  if (loading) return <main')
        change('<AddEmailAccess email=', '<NativePreferences/><AddEmailAccess email=')
        // No checkouts or billing portal in these test apps.
        change(/<div className="promotion-code-field">[\s\S]*?<\/details>/,'</details>')
        change(/\{account\.membershipActive \|\| account\.hasBillingProfile \? \([\s\S]*?\) : null\}/,'')
        change('window.history.replaceState', 'window.riLocation.replaceState')
        contents=contents.replaceAll('window.history.replaceState','window.riLocation.replaceState')
      }
      if(name==='journal-calendar.tsx'){
        contents+="\nimport {useCalendarDates} from '@/mobile/src/calendar'\n"
        change('const [markers, setMarkers] = React.useState<string[]>([]);','')
        change(/\/\/ A Persian month[^]*?\}, \[otherYear\]\);/,
          'const markers = useCalendarDates(Boolean(rates) && open, info.days);')
        change('rates?.has(day) || (day.slice(0,4) === otherYear && markers.includes(day))',
          'rates?.has(day) || markers.has(day)')
        change('onSelect(day);','onSelect(day, markers.has(day) && !rates?.has(day));')
        change('className={["calendar-day",', 'data-saved={saved || undefined} className={["calendar-day",')
      }
      if(name==='demo-workspace.tsx'){
        contents+="\nimport {usePanel,route} from '@/mobile/src/navigation'\n"
        change('>("10");','>(()=>route.tab || "10");')
        change('const step = new URLSearchParams','const step = route.initialTab || new URLSearchParams')
        change('  const [demoDraft,','  usePanel(activeStep, step => {setActiveStep(step);return true});\n  const [demoDraft,')
      }
      if(name==='step10-inventory.tsx'){
        change('  async function shareInventory() {',`  async function shareInventory() {
          if(!demo && !window.confirm(t("The full report can include your written reflections. Open the share menu?", "گزارش کامل ممکن است شامل نوشته‌های شما باشد. منوی اشتراک باز شود؟")))return`)
        change('  const [mobileActionsOpen,',`  React.useEffect(()=>{
          function synced(event){
            if(!demo && onSave && event.detail.date===data.date && JSON.stringify(data)===JSON.stringify(event.detail)){
              setSavedSnapshot(JSON.stringify(data))
              setRestoredDraft(false)
              setMessage(t("Inventory saved privately.", "ترازنامه به‌صورت خصوصی ذخیره شد."))
            }
          }
          window.addEventListener('ri-synced',synced)
          return ()=>window.removeEventListener('ri-synced',synced)
        },[demo,onSave,data,t])
        const [mobileActionsOpen,`)
      }
      if(name==='step10-pattern-visual.tsx'){
        // A merged cell spans the entire scroller. Give category text the same
        // frozen column as the principles, leaving the print layout intact.
        change('<th scope="rowgroup" colSpan={Math.min(end, data.buckets.length) - start + 1}><span>{categoryName(area ?? "")}</span></th>',
          '<th scope="rowgroup" colSpan={print ? Math.min(end, data.buckets.length) - start + 1 : 1}><span>{categoryName(area ?? "")}</span></th>{!print && <td aria-hidden="true" colSpan={Math.min(end, data.buckets.length) - start} />}')
      }
      if(name==='step10-pattern-summary.tsx'){
        contents+="\nimport {ReportPreview} from '@/mobile/src/page-tools'\n"
        change(/<a href=\{activePage\.url\} target="_blank" rel="noopener noreferrer" ([^>]+)>([\s\S]*?)<\/a>/,
          '<ReportPreview key={activePage.url} src={activePage.url} $1>$2</ReportPreview>')
        change('function download(file: File) {','function download(file: File) { if(window.riDownload)return window.riDownload(file);')
        change('const file = summary.pdf;', 'const file = summary.pdf; if(window.riShareReport)return window.riShareReport(file);')
      }
      if(name==='join-form.tsx'){
        change(/<details className="join-optional-subscription"[\s\S]*?<\/details>/,'')
        change('function downloadCode() {','function downloadCode() {\n    if (window.riDownloadCode) return window.riDownloadCode(recoveryCode);')
      }
      if(name==='contact-messages.tsx'){
        change('onClick={() => setThread(null)}','data-thread-back onClick={() => setThread(null)}')
      }
      return {contents,loader:file.endsWith('.tsx')?'tsx':'ts'}
    })
  }
}
