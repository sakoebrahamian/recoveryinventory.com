import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright'

// Run the same Workers routes as the website with a one-use, in-memory D1 substitute.
async function routesFor(sqlite) {
  for (const name of ['','-step4','-reflections','-terms','-trial','-privacy','-renewal-reminders']) {
    sqlite.exec(readFileSync('../cloudflare-d1'+name+'-setup.sql','utf8'))
  }
  class Statement {
    constructor(sql,args=[]) {this.sql=sql;this.args=args}
    bind(...args) {return new Statement(this.sql,args)}
    async first() {return sqlite.prepare(this.sql).get(...this.args)??null}
    async all() {return {results:sqlite.prepare(this.sql).all(...this.args)}}
    async run() {return {meta:sqlite.prepare(this.sql).run(...this.args)}}
  }
  globalThis.mobileTestEnv={
    DATA_ENCRYPTION_KEY:randomBytes(32).toString('base64url'),
    DB:{prepare:sql=>new Statement(sql),async batch(statements){
      sqlite.exec('BEGIN')
      try {const result=await Promise.all(statements.map(s=>s.run()));sqlite.exec('COMMIT');return result}
      catch(e){sqlite.exec('ROLLBACK');throw e}
    }}
  }
  const routes=['account/me','account/recover','account/password/login','account/create','account/logout','analytics/step10','inventories','step4-workbooks','reflections']
  const contents=routes.map((name,i)=>'import * as route'+i+' from "../app/api/'+name+'/route.ts"').join('\n')+
    '\nexport default {'+routes.map((name,i)=>JSON.stringify(name)+':route'+i).join(',')+'}'
  const out=await build({stdin:{contents,resolveDir:process.cwd()},write:false,bundle:true,platform:'node',format:'esm',
    alias:{'@':path.resolve('..')},plugins:[{name:'memory',setup(ctx){
      ctx.onResolve({filter:/^cloudflare:workers$/},()=>({path:'db',namespace:'memory'}))
      ctx.onLoad({filter:/.*/,namespace:'memory'},()=>({contents:'export const env=globalThis.mobileTestEnv'}))
    }}]})
  return (await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))).default
}
test('phone signup, tablet login and journal synchronization through the website handlers',async t=>{
  const db=new DatabaseSync(':memory:')
  const routes=await routesFor(db)
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu']}: {})
  t.after(async()=>{await b.close();db.close();delete globalThis.mobileTestEnv})
  async function client(width,height){
    let cookie='',draft=''
    const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,locale:'en-US'})
    p.setDefaultTimeout(6000)
    await p.exposeFunction('deviceMessage',async ({op,value,path,body})=>{
      if(op==='config')return {prefs:'{}',hasSession:!!cookie}
      if(op==='read')return draft
      if(op==='write'){draft=value;return true}
      if(op==='forget'){cookie='';return true}
      if(op!=='api')return true
      const route=routes[path.split('?')[0]]
      assert.ok(route)
      const request=new Request('https://journal.test/api/'+path,{method:body?'POST':'GET',body,
        headers:{cookie,origin:'https://journal.test','content-type':'application/json'}})
      const response=await route[request.method](request)
      const header=response.headers.get('set-cookie')
      if(header)cookie=header.split(';')[0]
      return {status:response.status,body:await response.json()}
    })
    await p.addInitScript(()=>{
      window.RI={async postMessage(raw){
        const msg=JSON.parse(raw)
        const result=await window.deviceMessage(msg)
        const bytes=new TextEncoder().encode(JSON.stringify({result}))
        window.riReply(msg.id,btoa(Array.from(bytes,v=>String.fromCharCode(v)).join('')))
      }}
    })
    // Reproduce the native base URL: a local report blob has the website's origin.
    // Fulfill the single document locally and keep all API requests in memory.
    await p.route(/^https?:/,r=>r.request().isNavigationRequest()
      ?r.fulfill({contentType:'text/html',path:path.resolve('build/www/index.html')}):r.abort())
    await p.goto('https://recoveryinventory.com/')
    return p
  }
  const phone=await client(390,844)
  await phone.locator('.ri-hero-actions a[href*="join"]').click()
  await phone.locator('.optional-alias summary').click()
  await phone.locator('#anonymous-alias').fill('Mobile check')
  await phone.locator('#anonymous-username').fill('journal-test')
  const password=randomBytes(24).toString('hex')
  await phone.locator('#anonymous-password').fill(password)
  await phone.locator('#anonymous-password-confirmation').fill(password)
  for(const item of await phone.locator('form input[type=checkbox]').all())await item.check()
  await phone.locator('form [type=submit]').click()
  assert.match(await phone.locator('.recovery-code').innerText(),/^RI-/)
  await phone.locator('.confirmation-check input').check()
  await phone.locator('.confirmation-check + button, .recovery-code-box ~ button.button-primary').first().click()
  await phone.locator('.ri-quick-check-in textarea').first().fill('A sample reflection for this test.')
  await phone.locator('.step10-floating-save').click()
  await phone.getByText('Inventory saved privately.',{exact:true}).first().waitFor()
  const row=db.prepare('SELECT encrypted_payload FROM inventories').get()
  assert.ok(row && !row.encrypted_payload.includes('sample reflection'))
  const tablet=await client(820,1180)
  await tablet.locator('.header-login').click()
  await tablet.locator('#login-username').fill('journal-test')
  await tablet.locator('#login-password').fill(password)
  await tablet.locator('.recover-shell form button[type=submit]').click()
  assert.equal(await tablet.locator('.ri-quick-check-in textarea').first().inputValue(),'A sample reflection for this test.')
  const tab=async(p,tool)=>{
    // Step 4 is in the Steps tab, fourth in the row of steps.
    await p.locator('.member-workspace-tabs [data-tool='+(tool==='step4'?'steps':tool)+']').click()
    if(tool==='step4')await p.locator('.ri-step-navigation button').nth(3).click()
  }
  await tab(tablet,'step4')
  await tablet.locator('.journal-preview').waitFor()
  assert.equal(await tablet.locator('#step4-intention:visible').count(),0)
  db.exec("UPDATE users SET subscription_status='active'")
  await tablet.reload()
  // Keep the second device's calendar open while the phone saves a different day.
  const picker=page=>page.locator('.journal-date summary')
  const saved=page=>page.locator('.journal-date .calendar-day[data-saved]')
  await picker(tablet).tap()
  await tablet.locator('.journal-date .is-selected .dot-ten').waitFor()
  assert.equal(await saved(tablet).count(),1)
  await phone.reload()
  await picker(phone).tap()
  await phone.locator('.journal-date .calendar-day:not(.is-selected)').first().tap()
  await phone.locator('[data-inventory=step10] .ri-inventory-mode button').first().tap()
  const writing=phone.locator('.ri-quick-check-in textarea').first()
  await writing.fill('Second saved day')
  assert.equal(await saved(phone).count(),1)
  await phone.locator('.step10-floating-save').tap()
  await phone.getByText('Inventory saved privately.',{exact:true}).first().waitFor()
  await tablet.evaluate(()=>window.riResume())
  await saved(tablet).nth(1).waitFor()
  assert.equal(await saved(tablet).count(),2)
  await tablet.locator('.journal-date .calendar-day[data-saved]:not(.is-selected)').tap()
  await tablet.waitForFunction(()=>document.querySelector('.ri-quick-check-in textarea')?.value==='Second saved day')
  await picker(tablet).tap()
  await tablet.locator('.journal-date .is-today').tap()
  await tab(tablet,'analytics')
  const summary=tablet.locator('.pattern-summary-export').last()
  await summary.locator(':scope>button').tap()
  const thumb=summary.locator('img.pattern-summary-sheet')
  await thumb.waitFor({timeout:15000})
  await thumb.evaluate(el=>el.scrollIntoView({block:'center'}))
  const before=await tablet.evaluate(()=>window.scrollY)
  await thumb.tap()
  const enlarged=tablet.locator('dialog[open].report-viewer img')
  await enlarged.waitFor()
  assert.equal(await enlarged.getAttribute('src'),await thumb.getAttribute('src'))
  await tablet.getByRole('button',{name:'Close',exact:true}).tap()
  await enlarged.waitFor({state:'detached'})
  assert.ok(Math.abs(await tablet.evaluate(()=>window.scrollY)-before)<2)
  assert.equal(await tablet.locator('html').getAttribute('data-page'),'/app')
  await tablet.locator('.analytics-header-actions .analytics-share-actions button').first().click()
  const formats=tablet.locator('.inventory-export-format-cards label')
  await formats.first().waitFor()
  assert.equal(await formats.count(),4)
  for(const index of [0,2,3,1]){
    await formats.nth(index).click()
    assert.equal(await formats.nth(index).locator('input').isChecked(),true)
  }
  const map=tablet.locator('.inventory-export-panel .pattern-summary-export')
  await map.locator(':scope>button').click()
  await map.locator('img.pattern-summary-sheet').tap({timeout:15000})
  await enlarged.waitFor()
  await tablet.evaluate(()=>window.riBack())
  await enlarged.waitFor({state:'detached'})
  await tablet.locator('.inventory-export-close').tap()
  await summary.locator('.report-thumbnail').waitFor()
  await tab(tablet,'step4')
  await tablet.locator('#step4-intention').fill('Workbook sample')
  await tablet.getByRole('button',{name:'Save Step 4 inventory'}).click()
  await tablet.locator('.step4-workbook-card.is-active small').filter({hasText:'Edited'}).first().waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM step4_workbooks').get().n,1)
  await phone.reload()
  await tab(phone,'step4')
  assert.equal(await phone.locator('#step4-intention').inputValue(),'Workbook sample')
  await tab(phone,'account')
  await phone.locator('.account-panels').waitFor()
  // Members switch sections with the tab bar. Android's back gesture returns to the last one.
  assert.equal(await phone.locator('.member-header [data-back]:visible').count(),0)
  assert.ok(await phone.evaluate(()=>window.riBack()))
  assert.equal(await phone.locator('#step4-intention').inputValue(),'Workbook sample')
  await phone.locator('.member-brand a').click()
  await phone.locator('.member-workspace-tabs').waitFor()
  assert.equal(await phone.locator('html').getAttribute('data-page'),'/app')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,1)
  assert.equal(db.prepare('SELECT stripe_customer_id FROM users').get().stripe_customer_id,null)
})
