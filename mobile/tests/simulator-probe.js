;(async function testNativeInterface(){
  const bridge = window.webkit?.messageHandlers?.RI ?? window.RI
  const record = value => bridge.postMessage(JSON.stringify({id:-1,op:'prefs',value}))
  const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
  async function find(selector) {
    for(let i=0;i<100;i++){
      const node=document.querySelector(selector)
      if(node)return node
      await sleep(100)
    }
    throw Error('Missing '+selector)
  }
  async function checkAccountNavigation(){
    await find('.account-panels')
    window.scrollTo(0,document.documentElement.scrollHeight)
    // The simulator may still be compositing a long workbook at the first frame.
    await sleep(320)
    let issue=''
    for(let attempt=0;attempt<25;attempt++){
      issue=''
      for(const selector of ['.member-header [data-back]','.member-home']){
        const button=await find(selector)
        const r=button.getBoundingClientRect()
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
        if(r.top< -1 || r.bottom>innerHeight || r.width<30 || r.height<40 ||
           r.left< -1 || r.right>innerWidth+1 || !button.contains(hit)){
          issue='Hidden '+selector+' '+[r.left,r.top,r.width,r.height,innerWidth,innerHeight,scrollY].map(Math.round).join(',')
          break
        }
      }
      if(!issue)return
      await sleep(100)
    }
    throw Error(issue)
  }
  try{
    record('{}')
    await find('.ri-hero-actions a[href^="/demo"]')
    record('home-loaded')
    // Exercise the native file/Keystore boundary using only an isolated simulator.
    const original=window.riReply
    async function call(op,value=''){
      return new Promise((resolve,reject)=>{
        window.riReply=(id,data)=>{
          if(id !== -2){ original(id,data); return }
          window.riReply=original
          const response=JSON.parse(atob(data))
          if(response.error)reject(Error('Local '+op))
          else resolve(response.result)
        }
        bridge.postMessage(JSON.stringify({id:-2,op,value}))
      })
    }
    await call('write','temporary sample')
    if(await call('read')!=='temporary sample')throw Error('Sample mismatch')
    await call('write','')
    if(await call('read')!=='')throw Error('Sample removal')
    ;(await find('.ri-hero-actions a[href^="/demo"]')).click()
    const answer=await find('.state-picker .practiced')
    answer.click()
    await sleep(250)
    if(answer.getAttribute('aria-pressed')!=='true')answer.click()
    await sleep(250)
    if(answer.getAttribute('aria-pressed')!=='true')throw Error('No answer')
    ;(await find('.workspace-tabs button:nth-child(2)')).click()
    await find('[data-inventory=step4]')
    ;(await find('.device-nav [data-back]')).click()
    await find('[data-inventory=step10]')
    ;(await find('.device-nav [data-home]')).click()
    await find('.ri-hero')
    // The CI copy supplies synthetic records only. No account or session reaches a server.
    window.fetch=async path=>new Response(JSON.stringify(path.startsWith('/api/account/me')
      ?{alias:'Demo',draftScope:'test',membershipActive:true,step10CanSave:true}
      :path.startsWith('/api/account/navigation')?{signedIn:true,showSubscribe:false}
      :{inventories:[],workbooks:[]}),{status:200})
    window.riGo('/app')
    ;(await find('.member-workspace-tabs button:nth-child(2)')).click()
    await find('[data-inventory=step4]')
    ;(await find('.member-workspace-tabs button:last-child')).click()
    await checkAccountNavigation()
    ;(await find('.member-header [data-back]')).click()
    await find('[data-inventory=step4]')
    ;(await find('.member-workspace-tabs button:last-child')).click()
    await checkAccountNavigation()
    ;(await find('.member-home')).click()
    await find('.ri-hero')
    await sleep(300)
    if(document.documentElement.scrollWidth>window.innerWidth+1)throw Error('content overflow')
    // Leave the test device on the account view with entirely fictional content.
    ;(await find('.header-login[href^="/app"]')).click()
    ;(await find('.member-workspace-tabs button:last-child')).click()
    await find('.account-panels')
    await sleep(400)
    if(document.documentElement.scrollWidth>innerWidth+1)throw Error('account overflow')
    record('passed-'+window.innerWidth+'x'+window.innerHeight)
  }catch(e){record('failed-'+e.message.slice(0,80))}
})()
