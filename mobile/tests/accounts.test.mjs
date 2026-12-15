import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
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
  const routes=['account/me','account/recover','account/password/login','account/create','account/logout','inventories','step4-workbooks','reflections']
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
    await p.goto(pathToFileURL(path.resolve('build/www/index.html')).href)
    return p
  }
  const click=(p,text)=>p.getByRole('button',{name:text,exact:true}).first().click()
  const phone=await client(390,844)
  await click(phone,'Create account')
  await phone.locator('[name=alias]').fill('Mobile check')
  await phone.locator('[name=username]').fill('journal-test')
  const password=randomBytes(24).toString('hex')
  await phone.locator('[name=password]').fill(password)
  await phone.locator('[name=adult]').check()
  await phone.locator('[name=accept]').check()
  await click(phone,'Create account')
  assert.match(await phone.locator('code').innerText(),/^RI-/)
  await click(phone,'Continue')
  await phone.locator('textarea').first().fill('A sample reflection for this test.')
  await phone.locator('[data-save]').click()
  await phone.locator('.hero').getByText('Saved',{exact:true}).waitFor()
  const row=db.prepare('SELECT encrypted_payload FROM inventories').get()
  assert.ok(row && !row.encrypted_payload.includes('sample reflection'))
  const tablet=await client(820,1180)
  await tablet.locator('[name=username]').fill('journal-test')
  await tablet.locator('[name=password]').fill(password)
  await click(tablet,'Sign in')
  assert.equal(await tablet.locator('textarea').first().inputValue(),'A sample reflection for this test.')
  await tablet.locator('[data-nav=journals]').click()
  assert.ok(await tablet.locator('[data-journal=step4]').isDisabled())
  db.exec("UPDATE users SET subscription_status='active'")
  await tablet.reload()
  await tablet.locator('[data-nav=journals]').click()
  await tablet.locator('[data-journal=step4]').click()
  await click(tablet,'New workbook')
  await click(tablet,'Add entry')
  await tablet.locator('article textarea').first().fill('Workbook sample')
  await tablet.locator('[data-book]').click()
  await tablet.getByRole('status').first().waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM step4_workbooks').get().n,1)
  await phone.reload()
  await phone.locator('[data-nav=journals]').click()
  await phone.locator('[data-journal=step4]').click()
  await phone.locator('.listitem').first().click()
  await phone.getByText('Workbook sample',{exact:true}).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,1)
  assert.equal(db.prepare('SELECT stripe_customer_id FROM users').get().stripe_customer_id,null)
})
