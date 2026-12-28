// Language, time format, page menu and theme shared by the five pages.
const lab=(()=>{
 const root=document.documentElement,base=new URL('.',document.currentScript.src)
 const params=new URLSearchParams(location.search)
 let stored,theme
 try{stored=localStorage.getItem('labs-language');theme=localStorage.getItem('labs-theme')}catch{}
 const lang=[window.labLocale?.lang,params.get('lang'),stored,...(navigator.languages||[]),navigator.language]
  .map(x=>x?.toLowerCase().split('-')[0]).find(x=>['ko','en','ja'].includes(x))||'en'
 root.lang=lang
 const T=(ko,en,ja)=>({ko,en,ja})[lang]

 // Seconds after 08:00 as a wall clock, and durations as minutes and seconds. A number stays on the line of its unit.
 const clock=t=>[8+Math.floor(t/3600),Math.floor(t/60)%60,Math.round(t)%60].map(x=>String(x).padStart(2,'0')).join(':')
 function span(seconds){
  const s=Math.round(Math.abs(seconds)),m=Math.floor(s/60),r=s%60
  if(!m)return r+T('초','\u00a0s','秒')
  return m+T('분','\u00a0min','分')+(r?T(' ',' ','')+r+T('초','\u00a0s','秒'):'')
 }
 const signed=seconds=>(Math.round(seconds)>0?'+':Math.round(seconds)<0?'−':'±')+span(seconds)
 const people=n=>n.toLocaleString('en-US')+T('명',n===1?' person':' people','人')
 const floor=f=>T(f+'층',f+'F',f+'階')

 // Build one element without markup strings. `data` holds attributes, properties start with a dot.
 function el(tag,data={},...children){
  const node=tag==='svg'||data.svg?document.createElementNS('http://www.w3.org/2000/svg',tag):document.createElement(tag)
  for(const [k,v] of Object.entries(data)){
   if(k==='svg'||v===undefined||v===false)continue
   if(k[0]==='.')node[k.slice(1)]=v
   else node.setAttribute(k,v===true?'':v)
  }
  node.append(...children.flat().filter(x=>x!==null&&x!==undefined))
  return node
 }

 const pages=[
  ['index.html',T('배차','Dispatch','配車'),T('로봇·화물 배차','Robots & freight','ロボット・貨物')],
  ['recovery.html',T('복구','Outage','復旧'),T('고장 후 복구','After an outage','停止と復旧')],
  ['campus/peak.html',T('고층','High-rise','高層'),T('고층 건물','High-rise','高層ビル')],
  ['campus/index.html',T('역할별','Roles','役割別'),T('역할별 화면','By role','役割別画面')],
  ['alerts.html',T('역 공지','Stations','駅の通知'),T('역 폐쇄 공지','Station closures','駅の停止通知')]
 ]
 const link=(path,query={})=>{
  const url=new URL(path,base)
  url.searchParams.set('lang',lang)
  for(const [k,v] of Object.entries(query))if(v!==null&&v!==undefined)url.searchParams.set(k,v)
  return url.href
 }
 // The heading also names the browser tab.
 function title(text){
  document.querySelector('#lab h1').textContent=text
  document.title=text+' · Aetherion'
 }
 function menu(current,extra={}){
  const nav=document.getElementById('pages')
  nav.setAttribute('aria-label',T('승강기 데모','Elevator demos','エレベーターのデモ'))
  nav.append(...pages.map(([path,short,full])=>{
   const a=el('a',{class:'lb-page',href:link(path,extra[path])},el('span',{class:'lb-short'},short),el('span',{class:'lb-full'},full))
   if(path===current)a.setAttribute('aria-current','page')
   return a
  }))
 }

 const system=matchMedia('(prefers-color-scheme: dark)')
 function paint(dark){
  root.dataset.theme=dark?'dark':'light'
  const button=document.getElementById('theme')
  if(!button)return
  const label=dark?T('밝은 화면으로','Use light theme','ライト表示にする'):T('어두운 화면으로','Use dark theme','ダーク表示にする')
  button.title=label
  button.setAttribute('aria-label',label)
  button.textContent=dark?'☀':'☾'
 }
 function themeButton(){
  paint(theme?theme==='dark':system.matches)
  const button=document.getElementById('theme')
  if(button)button.onclick=()=>{
   paint(root.dataset.theme!=='dark')
   theme=root.dataset.theme
   try{localStorage.setItem('labs-theme',theme)}catch{}
  }
  system.addEventListener('change',()=>{if(!theme&&!root.dataset.labsSkin)paint(system.matches)})
 }

 // Keep the address in step with the view so a copied link opens the same state.
 function remember(values){
  const url=new URL(location.href)
  for(const [k,v] of Object.entries(values)){
   if(v===null||v===undefined)url.searchParams.delete(k)
   else url.searchParams.set(k,v)
  }
  try{history.replaceState(null,'',url)}catch{}
 }
 // Play, pause and seek over one range input. draw(t) runs once per whole second, move(t) on every frame.
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function player({slider,button,speed,draw,move}){
  let frame=0,position=0
  const label=on=>{
   const word=on?T('정지','Pause','停止'):T('재생','Play','再生')
   button.replaceChildren(on?'Ⅱ ':'▶ ',el('span',{},word))
   button.setAttribute('aria-label',word)
   button.setAttribute('aria-pressed',String(on))
  }
  const stop=()=>{cancelAnimationFrame(frame);frame=0;label(false)}
  const seek=t=>{stop();slider.value=Math.max(0,Math.min(t,+slider.max));draw(+slider.value)}
  function start(){
   if(+slider.value>=+slider.max)seek(0)
   label(true)
   position=+slider.value
   let last=performance.now()
   const tick=now=>{
    position=Math.min(+slider.max,position+Math.max(0,Math.min(100,now-last))*speed.value/1000)
    last=now
    if(Math.floor(position)!==+slider.value){slider.value=Math.floor(position);draw(+slider.value)}
    if(!reduced.matches)move(position)
    if(position>=+slider.max)return stop()
    frame=requestAnimationFrame(tick)
   }
   frame=requestAnimationFrame(tick)
  }
  slider.addEventListener('input',()=>seek(+slider.value))
  button.onclick=()=>frame?stop():start()
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  label(false)
  return {start,stop,seek}
 }
 // Comparison table. The first cell of the head and of each row is the label.
 const table=(head,rows,data={})=>el('table',{class:'lb-table',...data},
  el('thead',{},el('tr',{},head.map((x,i)=>el(i?'th':'td',i?{scope:'col'}:{},x)))),
  el('tbody',{},rows.map(([name,...cells])=>el('tr',{},el('th',{scope:'row'},name),cells.map(x=>el('td',{},x))))))
 const named=(tone,name)=>el('span',{class:'lb-name'},el('i',{class:'lb-dot '+tone}),name)

 // Horizontal bars for every floor of a building, top floor first. Hover reads a floor, click and keys select it.
 function floorChart(node,{label,pick}){
  const grid=el('div',{class:'lb-grid','aria-hidden':true}),rows=el('div',{class:'lb-rows'}),tip=el('div',{class:'lb-tip',hidden:true})
  node.classList.add('lb-floors')
  for(const [k,v] of Object.entries({role:'slider',tabindex:0,'aria-orientation':'vertical','aria-label':label}))node.setAttribute(k,v)
  node.replaceChildren(grid,rows,tip)
  let top=2,low=2,chosen=2,read=()=>[]
  const at=f=>rows.children[top-f]
  function draw({from=2,to,ticks,bars,text,mark,stack=false,groups=[],every=1}){
   low=from;top=to;read=text
   node.style.setProperty('--rows',top-low+1)
   node.setAttribute('aria-valuemin',low);node.setAttribute('aria-valuemax',top)
   node.classList.toggle('grouped',!!groups.length)
   grid.replaceChildren(...ticks.map(([x,name])=>{const line=el('span',{class:x>.94?'end':undefined},el('b',{},name));line.style.left=100*x+'%';return line}))
   rows.replaceChildren(...Array.from({length:top-low+1},(_,i)=>{
    const f=top-i
    return el('div',{class:'lb-floor'},el('span',{class:f===top||f===low||f%every===0?'':'quiet'},f),el('div',{class:stack?'stack':undefined},bars(f).map(b=>{
     const bar=el('i',{class:b.tone});bar.style.setProperty('--w',100*b.size+'%')
     return bar
    }),mark?(()=>{const line=el('b',{});line.style.left=100*mark(f)+'%';return line})():null))
   }))
   const count=top-low+1
   rows.append(...groups.map(g=>{
    const box=el('div',{class:'lb-group'},el('span',{},...g.name))
    box.style.top='calc('+100*(top-g.to)/count+'% + 2px)'
    box.style.height='calc('+100*(g.to-g.from+1)/count+'% - 4px)'
    return box
   }))
   select(Math.max(low,Math.min(top,chosen)))
  }
  function select(f){
   at(chosen)?.classList.remove('now')
   chosen=f
   at(f)?.classList.add('now')
   // The larger label of the chosen floor needs the room of its neighbours on tall buildings.
   const room=rows.clientHeight/(top-low+1)
   ;[...rows.querySelectorAll('.lb-floor')].forEach((row,i)=>row.classList.toggle('near',top-i!==f&&Math.abs(top-i-f)*room<17))
   node.setAttribute('aria-valuenow',f)
   node.setAttribute('aria-valuetext',read(f).join(' · '))
  }
  const floorAt=e=>{const b=rows.getBoundingClientRect();return Math.max(low,Math.min(top,top-Math.floor((e.clientY-b.top)/b.height*(top-low+1))))}
  function tell(f){
   const row=at(f)
   tip.replaceChildren(...read(f).map((x,i)=>el(i?'span':'b',{},x)))
   tip.hidden=false
   tip.style.top=Math.max(0,row.offsetTop+rows.offsetTop-tip.offsetHeight-8)+'px'
   if(tip.offsetTop+tip.offsetHeight>row.offsetTop+rows.offsetTop)tip.style.top=row.offsetTop+rows.offsetTop+row.offsetHeight+8+'px'
  }
  node.addEventListener('click',e=>{
   if(!rows.contains(e.target)&&e.target!==node)return
   const f=floorAt(e)
   pick(f)
   if(e.pointerType!=='mouse')tell(f)
  })
  node.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse')return
   const f=floorAt(e)
   rows.querySelector('.over')?.classList.remove('over')
   at(f).classList.add('over')
   tell(f)
  })
  node.addEventListener('pointerleave',()=>{tip.hidden=true;rows.querySelector('.over')?.classList.remove('over')})
  node.addEventListener('blur',()=>{tip.hidden=true})
  node.addEventListener('keydown',e=>{
   const by={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key]
   const next=e.key==='Home'?low:e.key==='End'?top:by?Math.max(low,Math.min(top,chosen+by)):null
   if(next===null)return
   e.preventDefault()
   pick(next)
  })
  return {draw,select}
 }
 return {T,lang,params,reduced,clock,span,signed,people,floor,el,link,title,menu,themeButton,remember,player,table,named,floorChart}
})()
