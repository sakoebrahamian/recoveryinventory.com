// Reuse the website at the same commit. Only the phone-specific integration points
// are changed during bundling. Missing anchors should fail CI rather than silently
// remove a navigation control, a privacy guard or a payment restriction.
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

export async function siteCSS(){
  const read = file => readFile('../app/'+file+'.css','utf8')
  const global = (await read('globals')).replace('@import "tailwindcss";',
    '@import "tailwindcss" source(none);\n@source "../components/recovery";\n@source "../app";')
  const result = await postcss([tailwind({base:process.cwd(),optimize:true})])
    .process(global,{from:path.resolve('mobile.css')})
  const rest = await Promise.all(['journal-theme-art','journal-theme-dark','workspace','flip-side'].map(read))
  return [result.css,...rest].join('\n')
}

export const website = {
  name:'recovery-inventory-website',
  setup(ctx) {
    const adapters = path.resolve('src/adapters.jsx')
    ctx.onResolve({filter:/^(next\/(image|link)|@\/lib\/(site-analytics|billing-client)|(\.\/|@\/components\/recovery\/)marketing-analytics-choices)$/},
      ({path:p})=>p==='next/image' ? {path:path.resolve('src/image.jsx')} : {path:adapters})
    // Flip Side's pictures travel inside the app, so the game also opens without a connection.
    ctx.onResolve({filter:/^flip-side-art$/},()=>({path:'flip-side-art',namespace:'flip-side-art'}))
    ctx.onLoad({filter:/.*/,namespace:'flip-side-art'},async ()=>{
      const folder=path.resolve('../public/flip-side')
      const files=(await readdir(folder)).filter(file=>file.endsWith('.webp')).sort()
      const pictures=await Promise.all(files.map(async file=>
        [path.basename(file,'.webp'),'data:image/webp;base64,'+(await readFile(path.join(folder,file))).toString('base64')]))
      return {contents:JSON.stringify(Object.fromEntries(pictures)),loader:'json'}
    })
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
        // Learn and the inbox move from the workspace into the menu, leaving the tab bar short.
        change('<div className="member-header-actions">\n            <LanguageToggle />','<div className="member-header-actions">\n            <MemberShortcuts />\n            <LanguageToggle />')
        contents+="\nimport {MobileBack,MemberShortcuts} from '@/mobile/src/adapters'\n"
      }
      if(name==='site-header.tsx'){
        // One header per screen: Back lives in the website's own header.
        change('<div className="site-header-inner">\n        <BrandMark />','<div className="site-header-inner">\n        <MobileBack /><BrandMark />')
        // In the app, the website's Home leads signed-in members to their workspace, so "My workspace" would repeat it.
        change('<a href={loginHref} className="button button-small button-outline header-login">','{!signedIn && <a href={loginHref} className="button button-small button-outline header-login">')
        change('</a>\n        </div>\n      </div>\n    </header>','</a>}\n        </div>\n      </div>\n    </header>')
        contents+="\nimport {MobileBack} from '@/mobile/src/adapters'\n"
      }
      if(name==='flip-side.tsx'){
        change('const art = (name: string) => "/flip-side/" + name + ".webp";','const art = (name: string) => (pictures as Record<string, string>)[name];')
        contents+="\nimport pictures from 'flip-side-art'\n"
      }
      if(name==='home-page.tsx'){
        change('src="/flip-side/welcome.webp"','src={pictures.welcome}')
        contents+="\nimport pictures from 'flip-side-art'\n"
        // The app opens on a short welcome screen. Returning members need Log in right there.
        change('<a href={demoHref} className="button button-outline button-large">{demoLabel}</a>',
          '{!signedIn && <a href="/recover" className="button button-outline button-large app-login">{t("Log in", "ورود")}</a>}<a href={demoHref} className="button button-outline button-large">{demoLabel}</a>')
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
        // Face or fingerprint unlock and reminders come first on the Account tab.
        change('<div className="account-panels">', '<div className="account-panels">\n              <NativePreferences/>')
        // A bottom tab bar with short labels and icons, like other phone apps.
        const tabs=[
          ['"step10"','{t("Step 10 Daily Inventory", "ترازنامه روزانه قدم دهم")}</span>','<CalendarCheck size={22} aria-hidden="true" /><span>{t("Step 10", "قدم ۱۰")}</span>'],
          ['"steps"','{reflectionText(language, "allSteps")}</span>','<Footprints size={22} aria-hidden="true" /><span>{word("steps", language)}</span>'],
          ['"analytics"','<BarChart3 size={16} /><span>{t("Analytics", "تحلیل")}</span>','<BarChart3 size={22} aria-hidden="true" /><span>{t("Analytics", "تحلیل")}</span>'],
          ['"learning"','<BookOpenText size={16} /><span>{t("Learn", "یادگیری")}</span>','<BookOpenText size={22} aria-hidden="true" /><span>{t("Learn", "یادگیری")}</span>'],
          ['"flipside"','<Layers size={16} /><span>Play Flip Side</span>','<Layers size={22} aria-hidden="true" /><span>Play Flip Side</span>'],
          ['"account"','<UserRound size={16} /><span>{t("Account", "حساب")}</span>','<UserRound size={22} aria-hidden="true" /><span>{t("Account", "حساب")}</span>'],
        ]
        for(const [tool,label,replacement] of tabs){
          const before=label.startsWith('{')?'<span>'+label:label
          change(before, replacement)
        }
        for(const tool of ['step10','analytics','learning','flipside','account']){
          change('<button className={`workspace-tab${activeType === "'+tool+'"', '<button data-tool="'+tool+'" className={`workspace-tab${activeType === "'+tool+'"')
        }
        // Steps 1–12 holds Step 4 and every journal, in order.
        change('<button className={`workspace-tab${inSteps', '<button data-tool="steps" className={`workspace-tab${inSteps')
        // Attach the tab bar to the top of the page. Inside the workspace it sits in a lower layer
        // than the website footer, which then covers it while scrolling past.
        change('<div className="workspace-tabs member-workspace-tabs"','{createPortal(<div className="workspace-tabs member-workspace-tabs"')
        change('              </div>\n            </div>\n          </div>\n          {activeType === "step10" && <>','              </div>, document.body)}\n            </div>\n          </div>\n          {activeType === "step10" && <>')
        contents+="\nimport {CalendarCheck,Footprints} from 'lucide-react'\nimport {createPortal} from 'react-dom'\nimport {word} from '@/mobile/src/adapters'\n"
        // There is no billing portal in the app.
        change('<p className="fine-print">{t("View your billing period and next payment in the billing portal.", "دوره پرداخت و پرداخت بعدی خود را در پنل پرداخت ببینید.")}</p>','')
        // No checkouts or billing portal in these test apps.
        change(/<div className="promotion-code-field">[\s\S]*?<\/details>/,'</details>')
        change(/\{account\.membershipActive \|\| account\.hasBillingProfile \? \([\s\S]*?\) : null\}/,'')
        // Program seats are managed on the website.
        change(/\{\(account\.analyticsOwner \|\| account\.managesPrograms\) && <FullPageLink [^\n]*?href="\/app\/organization"[\s\S]*?<\/FullPageLink>\}/,'')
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
        change(/\{!programCode && !adminInvite && <details className="join-optional-subscription"[\s\S]*?<\/details>\}/,'')
        change('function downloadCode() {','function downloadCode() {\n    if (window.riDownloadCode) return window.riDownloadCode(recoveryCode);')
      }
      if(name==='subscription-management.tsx'){
        // Program codes unlock membership, so they are entered on the website, like billing.
        change(/\{signedIn \? <ProgramCode [\s\S]*?<\/section>\n\s*\)\}/,'')
      }
      if(name==='contact-messages.tsx'){
        change('onClick={() => setThread(null)}','data-thread-back onClick={() => setThread(null)}')
      }
      return {contents,loader:file.endsWith('.tsx')?'tsx':'ts'}
    })
  }
}
