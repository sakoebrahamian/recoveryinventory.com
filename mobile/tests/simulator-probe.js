;(async function testNativeInterface(){
  const bridge = window.webkit?.messageHandlers?.RI ?? window.RI
  const record = value => bridge.postMessage(JSON.stringify({id:-1,op:'prefs',value}))
  const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
  async function find(selector) {
    for(let i=0;i<180;i++){
      // Prefer the copy that is on screen, for controls that exist in two places.
      const nodes=[...document.querySelectorAll(selector)]
      const node=nodes.find(n=>n.getClientRects().length)||nodes[0]
      if(node)return node
      await sleep(100)
    }
    throw Error('Missing '+selector)
  }
  // The iOS simulator can report the previous scroll offset while a new frame
  // is being composited. Observe the one tap until the requested edge holds.
  // Never issue another scroll or tap to get the expected result.
  async function waitForScroll(action,atDestination){
    let stable=0
    await sleep(300)
    for(let i=0;i<30;i++){
      stable=atDestination()?stable+1:0
      if(stable===3)return
      await sleep(100)
    }
    throw Error(action+' y='+scrollY+' height='+document.documentElement.scrollHeight+' view='+innerHeight)
  }
  async function verifyReports(){
    ;(await find('.workspace-tabs button:nth-child(4)')).click()
    const chart=await find('.analytics-pattern-visual .pattern-map-scroll')
    const label=await find('.pattern-group-row th span')
    const principle=await find('.pattern-map [scope=row]')
    await sleep(300)
    chart.scrollIntoView({block:'center'})
    const x=label.getBoundingClientRect().left, y=principle.getBoundingClientRect().left
    chart.scrollLeft=chart.scrollWidth
    await sleep(260)
    if(chart.scrollWidth>chart.clientWidth+30 && chart.scrollLeft<20)throw Error('Map could not scroll')
    if(Math.abs(label.getBoundingClientRect().left-x)>1||Math.abs(principle.getBoundingClientRect().left-y)>1)
      throw Error('Moving category or principle')
    if(document.querySelector('.page-jumps'))throw Error('Floating jump buttons')
    const reports=document.querySelectorAll('.pattern-summary-export')
    const section=reports[reports.length-1]
    section.querySelector('button').click()
    const image=await find('.report-thumbnail img')
    image.scrollIntoView({block:'center'})
    await waitForScroll('Reveal preview',()=>{
      const box=image.getBoundingClientRect()
      return box.height>0 && box.bottom>0 && box.top<innerHeight
    })
    const previous=scrollY
    image.click()
    const full=await find('.report-viewer[open] img')
    await full.decode()
    if(full.naturalWidth!==3200||full.src!==image.src)throw Error('Wrong report')
    await sleep(250)
    const width=full.clientWidth
    ;(await find('.report-controls button:last-child')).click()
    await sleep(220)
    if(full.clientWidth<=width)throw Error('Report zoom')
    window.riBack()
    await waitForScroll('Report return '+previous,()=>!document.querySelector('.report-viewer[open]') &&
      image.isConnected && Math.abs(previous-scrollY)<=3)
  }
  let settled=''
  async function checkAccountNavigation(){
    await find('.account-panels')
    if(!document.querySelector('.account-panels > .device-options'))throw Error('Missing unlock setting')
    const bar=document.querySelector('.member-workspace-tabs')
    const end=document.documentElement.scrollHeight-innerHeight
    for(let step=0;step<=10;step++){
      // The footer and every other part of the page stay underneath the tab bar.
      window.scrollTo(0,end*step/10)
      await sleep(120)
      // A slow simulator can still be closing the keyboard or resizing. A real gap stays, so
      // allow three seconds, then fail with the measurements.
      const gap=()=>innerHeight-bar.getBoundingClientRect().bottom
      const first=gap(),began=Date.now()
      while(Math.abs(gap())>1&&Date.now()-began<3000)await sleep(100)
      const view=window.visualViewport
      const seen='gap '+Math.round(first)+' then '+Math.round(gap())+' after '+(Date.now()-began)+'ms, step '+step+', inner '+innerHeight+
        ', view '+Math.round(view.height)+'+'+Math.round(view.offsetTop)+', focus '+(document.activeElement?.tagName||'none')+
        ', keyboard '+document.documentElement.classList.contains('keyboard-open')
      if(Math.abs(gap())>1)throw Error('Tab bar is not at the bottom edge: '+seen)
      if(Math.abs(first)>1)settled=' (tab bar settled: '+seen+')'
      const tabBar=bar.getBoundingClientRect()
      if(!bar.contains(document.elementFromPoint(innerWidth/2,tabBar.top+tabBar.height/2)))throw Error('Tab bar covered while scrolling')
    }
    window.scrollTo(0,document.documentElement.scrollHeight)
    // The simulator may still be compositing a long workbook at the first frame.
    await sleep(320)
    let issue=''
    for(let attempt=0;attempt<25;attempt++){
      issue=''
      // The menu stays at the top and every section stays in the tab bar at the bottom.
      for(const selector of ['.member-settings > summary','[data-tool=step10]','[data-tool=steps]','[data-tool=analytics]','[data-tool=flipside]','[data-tool=account]']){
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
    ;(await find('.site-header [data-back]')).click()
    await find('[data-inventory=step10]')
    await verifyReports()
    ;(await find('.site-header a[aria-label="Recovery Inventory home"]')).click()
    await find('.ri-hero')
    if(document.documentElement.scrollHeight>innerHeight*1.6)throw Error('Long welcome screen')
    // The CI copy supplies synthetic records only. No account or session reaches a server.
    const dates=[]
    window.fetch=async path=>new Response(JSON.stringify(path.startsWith('/api/account/me')
      ?{alias:'Demo',draftScope:'test',membershipActive:true,step10CanSave:true}
      :path.startsWith('/api/account/navigation')?{signedIn:true,showSubscribe:false}
      :path.includes('dates=1')?{dates}
      :{inventories:[],workbooks:[],entries:[]}),{status:200})
    window.riSignedIn=true
    window.riGo('/app')
    const date=await find('.journal-date summary')
    date.click()
    const today=await find('.journal-date[open] .calendar-day.is-selected:not(:disabled)')
    if(today.querySelector('.dot-ten'))throw Error('Unrecorded day marked saved')
    dates.push(date.querySelector('time').dateTime)
    await window.riResume()
    const dot=await find('.journal-date[open] .calendar-day.is-selected .dot-ten')
    if(!dot.offsetWidth || getComputedStyle(today).backgroundColor===getComputedStyle(today).color)
      throw Error('Hidden calendar marker')
    date.click()
    // Step 4 is in the Steps tab, fourth in the row of steps.
    ;(await find('[data-tool=steps]')).click()
    ;(await find('.ri-step-navigation button:nth-child(4)')).click()
    await find('[data-inventory=step4]')
    ;(await find('[data-tool=account]')).click()
    await checkAccountNavigation()
    // The system back gesture returns to the previous section.
    if(window.riBack()!==true)throw Error('Back between sections')
    await find('[data-inventory=step4]')
    ;(await find('[data-tool=account]')).click()
    await checkAccountNavigation()
    // Flip Side opens with its bundled pictures, and Back leaves a stop before it leaves the game.
    ;(await find('[data-tool=flipside]')).click()
    const landscape=await find('.fs-hero img')
    await landscape.decode()
    if(!landscape.src.startsWith('data:')||landscape.naturalWidth<800)throw Error('Flip Side picture')
    ;(await find('.fs-stop')).click()
    await find('.fs-flip')
    if(window.riBack()!==true)throw Error('Back in Flip Side')
    await find('.fs-stops')
    ;(await find('.member-brand a')).click()
    await sleep(300)
    if(document.documentElement.dataset.page!=='/app')throw Error('Logo left the workspace')
    if(document.documentElement.scrollWidth>window.innerWidth+1)throw Error('content overflow')
    // Leave the test device on the account view with entirely fictional content.
    ;(await find('[data-tool=account]')).click()
    await find('.account-panels')
    await sleep(400)
    if(document.documentElement.scrollWidth>innerWidth+1)throw Error('account overflow')
    record('passed-'+window.innerWidth+'x'+window.innerHeight+settled)
  }catch(e){record('failed-'+e.message.slice(0,80))}
})()
