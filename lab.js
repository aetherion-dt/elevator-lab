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

 // Seconds after 08:00 as a wall clock, and durations as minutes and seconds.
 const clock=t=>[8+Math.floor(t/3600),Math.floor(t/60)%60,Math.round(t)%60].map(x=>String(x).padStart(2,'0')).join(':')
 function span(seconds){
  const s=Math.round(Math.abs(seconds)),m=Math.floor(s/60),r=s%60
  if(!m)return r+T('초',' s','秒')
  return m+T('분',' min','分')+(r?T(' ',' ','')+r+T('초',' s','秒'):'')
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
 function menu(current){
  const nav=document.getElementById('pages')
  nav.setAttribute('aria-label',T('승강기 데모','Elevator demos','エレベーターのデモ'))
  nav.append(...pages.map(([path,short,full])=>{
   const a=el('a',{class:'lb-page',href:link(path)},el('span',{class:'lb-short'},short),el('span',{class:'lb-full'},full))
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
 return {T,lang,params,clock,span,signed,people,floor,el,link,menu,themeButton,remember}
})()
