;(()=>{
const {T,lang,params,el}=lab
const get=id=>document.getElementById(id),root=document.getElementById('lab')
const minute=60000,hour=60*minute,day=24*hour
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),phone=matchMedia('(max-width:620px)')
lab.menu('alerts.html')
lab.themeButton()

/* Times are shown on the clock of the place the notices belong to. */
const locale={ko:'ko-KR',en:'en-US',ja:'ja-JP'}[lang],formats={}
function show(t,options){
 const key=JSON.stringify(options)+state.example
 formats[key]??=new Intl.DateTimeFormat(locale,{timeZone:state.example?'UTC':'America/New_York',hourCycle:'h23',...options})
 return formats[key].format(t)
}
const clock=t=>show(t,{hour:'2-digit',minute:'2-digit'})
const date=t=>show(t,{month:lang==='en'?'short':'long',day:'numeric',...(show(t,{year:'numeric'})===show(state.now,{year:'numeric'})?{}:{year:'numeric'})})
const stamp=t=>state.example?clock(t):date(t)+' '+clock(t)
const range=(a,b)=>!state.example&&date(a)!==date(b)?stamp(a)+' – '+stamp(b):stamp(a)+'–'+clock(b)
// Whole days from two days up, then hours, minutes or seconds.
function length(ms){
 const [d,h,m,s]=[ms/day,ms/hour,ms/minute,ms/1000].map(Math.floor)
 return d>1?T(d+'일',d+' days',d+'日'):h>1?T(h+'시간',h+' h',h+'時間'):m?T(m+'분',m+' min',m+'分'):T(s+'초',s+' s',s+'秒')
}
const lifts=n=>T(n+'대',n+(n===1?' elevator':' elevators'),n+'台')
const notices=n=>T(n+'건',n+(n===1?' notice':' notices'),n+'件')

/* Names and routes. Only common words are translated, proper names stay as published. */
const words={
 street:['지상 도로','地上'],bridge:['연결교','連絡橋'],'pedestrian bridge':['보행교','歩道橋'],underpass:['지하 통로','地下通路'],
 platform:['승강장','ホーム'],platforms:['승강장','ホーム'],'outbound platform':['외곽 방면 승강장','郊外方面ホーム'],'inbound platform':['도심 방면 승강장','都心方面ホーム'],
 lobby:['로비','ロビー'],'paid lobby':['개찰구 안쪽 로비','改札内ロビー'],'unpaid lobby':['개찰구 바깥 로비','改札外ロビー'],
 busway:['버스 전용도로','バス専用道'],'parking garage':['주차장','駐車場'],concourse:['대합실','コンコース'],mezzanine:['중간층','中2階']
}
function place(text){
 if(lang==='en')return text
 const known=words[text.toLowerCase()],to=x=>T(x[0],'',x[1])
 if(known)return to(known)
 const track=text.match(/^Track (\d+)(?: \((.+)\))?$/i)
 if(track)return T(track[1]+'번 선로','',track[1]+'番線')+(track[2]?T('(','','（')+place(track[2])+T(')','','）'):'')
 const pair=text.match(/^(.+) and (.+)$/i)
 if(pair&&pair.slice(1).every(x=>words[x.toLowerCase()]))return pair.slice(1).map(place).join(T(' · ','','・'))
 const toward=text.match(/^(.+) platforms?$/i)
 return toward?toward[1]+T(' 방면 승강장','','方面ホーム'):text
}
function route(row){
 // Text inside the first balanced pair of brackets after the elevator number.
 const text=row.unit?row.header.slice(row.header.indexOf('(')):'',ends=['']
 let depth=0
 for(const c of text){
  if(c===')'&&!--depth)break
  if(depth)ends[ends.length-1]+=c
  if(c==='(')depth++
  if(depth===1&&ends.at(-1).endsWith(' to ')){ends[ends.length-1]=ends.at(-1).slice(0,-4);ends.push('')}
 }
 return ends.filter(Boolean).map(place).map((x,i)=>i?x:x[0].toUpperCase()+x.slice(1)).join(' ↔ ')
}
const causes={maintenance:['정비','Maintenance','保守'],construction:['공사','Construction','工事'],'technical problem':['기계 문제','Technical problem','機械の不具合']}
function cause(row){
 const text=(row.header.match(/ due to (.+?)\.?$/i)?.[1]||row.cause||'').toLowerCase().replaceAll('_',' ')
 return causes[text]?T(...causes[text]):''
}
const station=line=>line.station===null?null:state.example?T('합성역','Sample station','模擬駅'):T(line.station+'역',line.station,line.station+'駅')
const number=line=>{const n=line.number??line.unit?.match(/([AB])호기/)?.[1];return T(n+'호기','Elevator '+n,n+'号機')}
const full=line=>line.station===null?T('역·번호를 읽지 못한 공지','Notice without a readable station or number','駅・番号を読み取れないお知らせ'):station(line)+' '+number(line)
const nameOf=unit=>full(state.board.lines.find(l=>l.unit?.toLowerCase()===unit.toLowerCase()))
const short=index=>{const unit=state.rows[index].unit;return unit?nameOf(unit):T('읽지 못한 공지','Unreadable notice','読み取れないお知らせ')}

/* State */
const state={rows:[],now:0,t:0,example:false,board:null,picked:null,open:false,from:0,to:1,limit:0,tool:'hour',minutes:10,anchor:0,events:[]}
const lines=new Map(),reviewed=new Set(),polls=pollHistory(snapshot)
let playing=0

function load(source,origin,message){
 stop()
 const now=Date.parse(source.at)
 const rows=source.data.filter(x=>x.attributes.effect==='ELEVATOR_CLOSURE').map(({attributes:a})=>{
  const periods=a.active_period.map(p=>({start:Date.parse(p.start),end:p.end==null?Infinity:Date.parse(p.end)})).sort((x,y)=>x.start-y.start)
  const updated=Date.parse(a.updated_at)
  if(!a.header||!periods.length||!Number.isFinite(updated)||periods.some(p=>!(p.start<p.end)))throw Error()
  return {periods,unit:a.demoUnit||equipment(a.header),header:a.header,cause:a.cause,updated}
 }).sort((a,b)=>a.periods[0].start-b.periods[0].start)
 Object.assign(state,{rows,now,t:now,example:source.synthetic===true,open:false})
 reviewed.clear()
 // One entry per instant at which a notice starts or ends.
 const moments=new Map()
 rows.forEach((row,index)=>{for(const {at,active} of coverageEvents(row.periods,-Infinity,Infinity))moments.set(at,[...(moments.get(at)??[]),{index,active}])})
 state.events=[...moments].map(([at,changes])=>({at,changes})).sort((a,b)=>a.at-b.at)
 // The axis covers up to a year back and scheduled changes up to 90 days ahead.
 const edges=state.events.map(e=>e.at).filter(at=>at<now+90*day)
 state.from=state.example?Date.parse('2026-01-01T10:00:00Z'):Math.max(now-365*day,Math.min(now-7*day,...edges))
 state.limit=state.example?state.from+hour:Math.max(now,...edges)
 const reach=state.limit-state.from
 if(!state.example)state.from-=reach*.02
 state.to=state.limit+reach*.06
 state.anchor=state.events[0]?.at??now
 state.board=closureBoard(rows,now,state.example)
 state.picked=state.board.longest?.key??state.board.lines[0]?.key??null
 for(const b of get('origins').children)b.setAttribute('aria-pressed',b.id===origin)
 get('said').replaceChildren(...message)
 build()
 draw()
}

/* Board */
const position=t=>100*(Math.max(state.from,Math.min(state.to,t))-state.from)/(state.to-state.from)
function build(){
 const {board,rows,from,to,example}=state,scale=get('point').firstElementChild
 const ticks=[]
 if(example)for(let t=from;t<=to;t+=10*minute)ticks.push([t,clock(t)])
 else{
  const long=to-from>45*day,first=new Date(from)
  for(let i=0;i<14&&long;i++){
   // 05:00 UTC is midnight on the US east coast in winter, close enough for a month mark.
   const t=Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i,1,5)
   if(t>=from&&t<=to)ticks.push([t,show(t,{month:lang==='en'?'short':'long'})])
  }
  const step=to-from>20*day?7*day:to-from>8*day?2*day:day
  if(!long)for(let t=Math.ceil((from-5*hour)/day)*day+5*hour;t<=to;t+=step)ticks.push([t,date(t)])
 }
 scale.replaceChildren(...ticks.map(([t,text])=>{const x=el('span',{},position(t)<88?text:'');x.style.left=position(t)+'%';return x}))
 lines.clear()
 // An open row holds the details, so they leave the list before its rows are replaced.
 document.querySelector('.desk .board').after(get('detail'))
 get('lines').replaceChildren(...board.lines.map(line=>{
  const own=line.notices.map(i=>rows[i]),bars=own.flatMap(row=>row.periods).filter(p=>p.end>from&&p.start<to)
  const draw=()=>bars.map((p,i)=>{
   const bar=el('i',{class:p.end===Infinity?'open':undefined})
   bar.style.cssText='left:'+position(p.start)+'%;width:'+Math.max(.6,position(p.end)-position(p.start))+'%;--lane:'+i
   return bar
  })
  const track=el('span',{class:'track','aria-hidden':true},el('span',{class:'later'},draw()),el('span',{class:'past'},draw()))
  track.style.setProperty('--lanes',Math.max(1,bars.length))
  const button=el('button',{class:'line',type:'button','data-key':line.key},
   el('span',{class:'where'},el('b',{},station(line)??full(line)),line.station===null?null:el('span',{},number(line)),el('em',{hidden:true})),
   el('span',{class:'way'},line.station===null?own[0].header:route(own[0])),track,
   el('span',{class:'held'},el('b'),el('span')))
  if(line.station===null)button.querySelector('.way').lang='en'
  button.onclick=()=>pick(line.key)
  lines.set(line.key,button)
  return el('div',{class:'item',role:'listitem'},button)
 }))
}
const labels={active:T('적용 중','In effect','適用中'),planned:T('시작 전','Not started','開始前'),ended:T('종료','Ended','終了')}
function until(line,say=stamp){
 const next=line.status==='planned'&&say(line.spans.find(s=>s.start>state.t).start)
 if(next)return T(next+' 시작','from '+next,next+' 開始')
 if(line.status==='ended')return T(say(line.spans.at(-1).end)+' 종료','ended '+say(line.spans.at(-1).end),say(line.spans.at(-1).end)+' 終了')
 return line.until===Infinity?T('종료 미정','No end date','終了未定'):T(say(line.until)+'까지','until '+say(line.until),say(line.until)+'まで')
}
const brief=t=>state.example?clock(t):date(t)
let seen=''
function draw(){
 const {rows,t,example,now}=state,board=state.board=closureBoard(rows,t,example)
 root.style.setProperty('--x',position(t)+'%')
 const point=get('point'),pill=point.lastElementChild
 pill.textContent=stamp(t)
 point.setAttribute('aria-valuenow',Math.round(position(t)*10))
 point.setAttribute('aria-valuetext',stamp(t))
 // Everything below only changes when a status or a displayed duration does.
 const mark=t+'|'+state.picked
 if(mark===seen)return
 seen=mark
 const {stations,units,open,unknown,several,longest}=board,b=text=>el('b',{},text)
 get('answer').replaceChildren(...units?T(
   [b(stations+'개 역'),'의 승강기 ',b(units+'대'),'에 폐쇄 공지가 있습니다.'],
   [b(units+(units===1?' elevator':' elevators')),' at ',b(stations+(stations===1?' station':' stations')),units===1?' has a closure notice.':' have a closure notice.'],
   [b(stations+'駅'),'のエレベーター',b(units+'台'),'に停止のお知らせが出ています。']):
  [T('이 시각에는 폐쇄 공지가 없습니다.','No closure notice at this time.','この時刻のお知らせはありません。')])
 const none=T('없음','None','なし'),far=several.slice(0,2).map(s=>(example?T('합성역','Sample station','模擬駅'):s.station)+' '+s.count+T('대','','台')).join(' · ')
 const top=el('button',{class:'plain',type:'button',id:'priority'},longest?full(longest)+' · '+length(longest.held):none)
 top.disabled=!longest
 top.onclick=()=>pick(longest.key,true)
 const fact=(name,value)=>el('div',{},el('dt',{},name),el('dd',{},value))
 get('facts').replaceChildren(
  fact(T('두 대 이상 닫힌 역','Stations with 2+ closed','2台以上停止中の駅'),several.length>2?T(far+' 외 '+(several.length-2)+'곳',far+' and '+(several.length-2)+' more',far+' ほか'+(several.length-2)+'駅'):far||none),
  fact(T('가장 오래된 폐쇄','Longest closure','最も長い停止'),top),
  fact(T('종료 시각','End date','終了時刻'),units?units===1?open?T('미정','Not set','未定'):T('정해짐','Set','指定済み'):open===units?T(units+'대 모두 미정','Not set for all '+units,units+'台すべて未定'):!open?T(units+'대 모두 정해짐','Set for all '+units,units+'台すべて指定済み'):T('미정 '+open+'대 · 지정 '+(units-open)+'대','Not set '+open+' · set '+(units-open),'未定 '+open+'台・指定 '+(units-open)+'台'):none))
 for(const line of board.lines){
  const button=lines.get(line.key),[time,note]=button.querySelector('.held').children,badge=button.querySelector('em')
  button.dataset.status=line.status
  button.setAttribute('aria-pressed',String(line.key===state.picked&&(!phone.matches||state.open)))
  time.textContent=line.held?length(line.held):'–'
  note.textContent=until(line,brief)
  const count=line.status==='active'&&several.find(s=>s.station===line.station)?.count
  // Stations with more than one elevator keep the space, so lines stay still while time moves.
  badge.hidden=!line.station||board.lines.filter(l=>l.station===line.station).length<2
  badge.style.visibility=count?'visible':'hidden'
  if(!badge.hidden)badge.replaceChildren(el('i',{},T('이 역 ','','この駅')),T((count||2)+'대',(count||2)+' here',(count||2)+'台'))
  button.setAttribute('aria-label',full(line)+', '+labels[line.status]+', '+time.textContent+', '+note.textContent)
 }
 get('legend').textContent=[
  T('막대는 공지가 적용된 기간입니다.','Bars show when a notice applies.','棒はお知らせが適用される期間です。'),
  unknown?T('역이나 번호를 읽지 못한 공지 '+unknown+'건은 위 집계에서 뺐습니다.','The counts above leave out '+notices(unknown)+' without a readable station or number.','駅や番号を読み取れないお知らせ'+unknown+'件は上の集計に含めていません。'):'',
  T('공지가 없거나 끝나도 운행을 보장하지 않습니다.','No notice, or an ended one, does not mean the elevator is running.','お知らせがない、または終了していても、運転を保証するものではありません。')].filter(Boolean).join(' ')
 const before=state.events.some(e=>e.at<t&&e.at>state.from),after=state.events.some(e=>e.at>t&&e.at<=state.limit)
 get('prev').disabled=!before
 get('next').disabled=!after&&t>=now
 get('latest').disabled=t===now
 drawDetail()
 drawTool()
}
function drawDetail(){
 const {rows,t}=state,line=state.board.lines.find(l=>l.key===state.picked),box=get('detail')
 // On a phone the details open right under the elevator that was tapped.
 const inline=phone.matches&&state.open&&line
 if(inline)lines.get(line.key).after(box)
 else if(!box.parentElement.matches('.desk'))document.querySelector('.desk .board').after(box)
 box.hidden=!line||phone.matches&&!state.open
 if(!line)return
 const own=line.notices.map(i=>rows[i]),sum=line.unit&&impact(rows,t).find(x=>x.unit===own[0].unit)
 const fact=(name,value)=>value?el('div',{},el('dt',{},name),el('dd',{},value)):null
 const why=cause(own[0]),repeat=sum?.duplicate
 box.replaceChildren(el('h2',{class:'lb-h'},full(line)),
  el('dl',{class:'facts tall'},
   fact(T('상태','Status','状態'),labels[line.status]+(line.status==='active'?' · '+until(line):'')),
   fact(T('이동 구간','Connects','区間'),line.station===null?'':route(own[0])),
   fact(T('적용된 시간','In effect for','適用時間'),line.held?length(line.held):T('아직 없음','Not yet','まだなし')),
   fact(T('겹친 공지','Overlap','重複'),repeat?T(length(repeat)+' 겹침 · 한 번만 셈',length(repeat)+' counted once',length(repeat)+'は1回だけ集計'):''),
   fact(T('사유','Reason','理由'),why)),
  ...own.map((row,i)=>{
   const status={유효:'active',예정:'planned',만료:'ended'}[periodAt(row.periods,t).status]
   // Touching or overlapping periods of one notice read as one stretch.
   const edges=coverageEvents(row.periods,-Infinity,Infinity),spells=[]
   for(let i=0;i<edges.length;i+=2)spells.push(stamp(edges[i].at)+' – '+(edges[i+1]?stamp(edges[i+1].at):T('종료 미정','no end date','終了未定')))
   return el('div',{class:'notice'},el('p',{lang:'en'},state.example?T('합성 공지 ','Synthetic notice ','模擬のお知らせ ')+(state.rows.indexOf(row)+1):row.header),
    el('p',{},(own.length>1?labels[status]+' · ':'')+spells.join(', ')+
     (state.example?'':' · '+T('수정 ','updated ','更新 ')+stamp(row.updated))))
  }))
}
function pick(key,show){
 const same=key===state.picked&&state.open
 state.picked=key
 state.open=phone.matches?show||!same:true
 seen=''
 draw()
 if(show)lines.get(key).scrollIntoView({block:'nearest',behavior:reduced.matches?'auto':'smooth'})
}
phone.addEventListener('change',()=>{state.open=false;seen='';draw()})

/* Moving through time */
function go(t,select){
 state.t=Math.max(state.from,Math.min(state.limit,t))
 if(select!==undefined)state.picked=state.board.lines.find(l=>l.notices.includes(select)).key
 draw()
}
function step(by){
 stop()
 const {events,t,limit,now}=state
 const event=by>0?events.find(e=>e.at>t&&e.at<=limit):events.findLast(e=>e.at<t&&e.at>state.from)
 if(event)go(event.at,event.changes[0].index)
 else if(by>0)go(now)
}
function stop(){
 cancelAnimationFrame(playing);clearTimeout(playing)
 playing=0
 get('play').replaceChildren('▶ ',el('span',{},T('재생','Play','再生')))
}
function play(){
 if(playing)return stop()
 if(state.t>=state.limit)go(state.from)
 get('play').replaceChildren('Ⅱ ',el('span',{},T('정지','Pause','停止')))
 const pass=(a,b)=>state.events.findLast(e=>e.at>a&&e.at<=b)?.changes.at(-1).index
 if(reduced.matches){
  const next=()=>{
   const event=state.events.find(e=>e.at>state.t&&e.at<=state.limit)
   go(event?.at??state.limit,event?.changes[0].index)
   playing=state.t<state.limit?setTimeout(next,1400):0
   if(!playing)stop()
  }
  playing=setTimeout(next,300)
  return
 }
 let last=performance.now()
 const rate=(state.limit-state.from)/10000
 const tick=now=>{
  const before=state.t
  go(before+Math.min(100,Math.max(0,now-last))*rate,undefined)
  const changed=pass(before,state.t)
  if(changed!==undefined)go(state.t,changed)
  last=now
  if(state.t>=state.limit)return stop()
  playing=requestAnimationFrame(tick)
 }
 playing=requestAnimationFrame(tick)
}
const point=get('point')
function aim(e){
 const box=point.getBoundingClientRect(),raw=state.from+(e.clientX-box.left)/box.width*(state.to-state.from)
 const near=[state.now,...state.events.map(x=>x.at)].filter(t=>t<=state.limit).sort((a,b)=>Math.abs(a-raw)-Math.abs(b-raw))[0]
 const grid=state.example?minute:hour
 go(Math.abs(near-raw)<7/box.width*(state.to-state.from)?near:Math.round(raw/grid)*grid)
}
point.onpointerdown=e=>{if(e.button)return;stop();point.setPointerCapture(e.pointerId);aim(e)}
point.onpointermove=e=>{if(point.hasPointerCapture(e.pointerId))aim(e)}
point.onkeydown=e=>{
 const unit=state.example?minute:day
 const act={ArrowLeft:()=>step(-1),ArrowDown:()=>step(-1),ArrowRight:()=>step(1),ArrowUp:()=>step(1),PageDown:()=>go(state.t-unit),PageUp:()=>go(state.t+unit),Home:()=>go(state.from),End:()=>go(state.limit)}[e.key]
 if(!act)return
 e.preventDefault();stop();act()
}
get('prev').onclick=()=>step(-1)
get('next').onclick=()=>step(1)
get('latest').onclick=()=>{stop();go(state.now)}
get('play').onclick=play

/* Schedule tools */
const tools={
 hour:T('앞으로 1시간','Next hour','今後1時間'),trip:T('이동 시간','Trip time','移動時間'),
 ended:T('끝난 공지','Ended','終了分'),pair:T('두 시각','Compare','2時点')
}
const note=text=>el('p',{class:'lb-p fine'},text)
const button=(id,text,act)=>{const b=el('button',{class:'lb-btn',type:'button',id},text);b.disabled=!act;if(act)b.onclick=()=>{stop();act()};return b}
const outside=n=>n?note(T('역이나 번호를 읽지 못한 공지 '+n+'건은 뺐습니다.','Leaves out '+notices(n)+' without a readable station or number.','駅や番号を読み取れないお知らせ'+n+'件は含めていません。')):null
function drawHour(){
 const {rows,t,limit}=state,{peak,fixed,openOnly,excluded}=coverageSensitivity(rows,t),next=nextCoverage(rows,t)
 const row=(name,value,time)=>el('tr',{},el('th',{scope:'row'},name),el('td',{},el('b',{},value)),el('td',{},time))
 const most=p=>{const n=p?.units.length??0;return T(n+'대',n,n+'台')},spell=p=>!p?'–':date(p.start)===date(t)&&date(p.end-1)===date(t)?clock(p.start)+'–'+clock(p.end):range(p.start,p.end)
 const event=next&&next.at<=limit?next:null
 const say=event?.changes.map(c=>short(c.index)+(c.active?T(' 시작',' starts','開始'):T(' 종료',' ends','終了'))).join(', ')
 return [note(T('지금 고른 시각부터 1시간 동안 동시에 닫히는 승강기','Elevators closed at the same time within an hour of the selected time','選択した時刻から1時間に同時に止まるエレベーター')),
  el('table',{class:'lb-table'},el('tbody',{},row(T('가장 많을 때','At most','最多'),most(peak),spell(peak)),row(T('종료가 정해진 공지만','Notices with an end date','終了が決まったお知らせのみ'),most(fixed),spell(fixed)))),
  openOnly.length?note(T('종료 미정 공지만 있는 승강기 '+openOnly.length+'대는 계속 닫힌 것으로 셌습니다.',lifts(openOnly.length)+' with only open-ended notices are counted as closed throughout.','終了未定のお知らせのみの'+openOnly.length+'台は停止が続くものとして数えています。')):null,
  peak&&peak.start!==t?button('jumpPeak',T('가장 많은 시각으로 이동','Go to the peak','最多の時刻へ移動'),()=>go(peak.start,rows.findIndex(r=>r.unit===peak.units[0]&&periodAt(r.periods,peak.start).status==='유효'))):null,
  el('p',{class:'lb-p'},el('b',{},T('다음 변화 ','Next change ','次の変化 ')),event?stamp(event.at)+' · '+say:T('예정된 시작이나 종료가 없습니다.','No scheduled start or end.','予定された開始・終了はありません。')),
  event?button('jumpEvent',T('그 시각으로 이동','Go to that time','その時刻へ移動'),()=>go(event.at,event.changes[0].index)):null,outside(excluded)]
}
function drawTrip(){
 const {rows,t,example}=state,results=travelWindows(rows,t,state.minutes*minute),free=results.filter(r=>r.windows.length)
 const select=el('select',{class:'lb-select',id:'minutes'},[5,10,15,30].map(m=>el('option',{value:m},T(m+'분',m+' min',m+'分'))))
 select.value=state.minutes
 select.onchange=()=>{state.minutes=+select.value;drawTool();get('minutes').focus()}
 const text=(a,b)=>a===b?T(clock(a)+' 한 시점','only '+clock(a),clock(a)+'のみ'):clock(a)+'–'+clock(b)
 const rowsOf=list=>list.map(({unit,windows})=>{
  const strip=el('span',{class:'strip','aria-hidden':true},windows.map(w=>{
   const x=el('i');x.style.cssText='left:'+100*(w.first-t)/hour+'%;width:'+Math.max(1.5,100*(w.last-w.first)/hour)+'%';return x}))
  return el('div',{class:'depart'},el('b',{},nameOf(unit)),el('span',{},windows.length?windows.map(w=>text(w.first,w.last)).join(', '):T('없음','None','なし')),strip)
 })
 const gaps=example?detourWindows(results,'합성 A호기','합성 B호기'):null
 return [el('label',{class:'lb-field side'},el('span',{},T('이동에 걸리는 시간','Trip length','移動にかかる時間')),select),
  note(T('앞으로 1시간 안에 폐쇄 공지와 겹치지 않고 이동을 마칠 수 있는 출발 시각입니다.','Departures within the next hour that finish without meeting a closure notice.','今後1時間以内に停止のお知らせと重ならず移動を終えられる出発時刻です。')),
  free.length?el('div',{class:'departs'},rowsOf(results),el('div',{class:'hours'},el('span',{},clock(t)),el('span',{},clock(t+hour)))):
   el('p',{class:'lb-p'},el('b',{},T('승강기 '+results.length+'대 모두 출발할 수 있는 시각이 없습니다.','None of the '+lifts(results.length)+' has a free departure.',results.length+'台とも出発できる時刻はありません。'))),
  el('p',{class:'lb-p',id:'pairResult'},gaps===null?T('공지에는 대신 갈 수 있는 길이 적혀 있지 않아 우회 여부는 계산하지 않습니다.','Notices do not list alternative routes, so detours are not calculated.','お知らせには代わりの経路が書かれていないため、迂回は計算しません。'):
   [el('b',{},T('A 대신 B로만 갈 수 있는 출발 ','Only B works instead of A ','Aの代わりにBだけ使える出発 ')),gaps.length?gaps.map(w=>text(w.first,w.last)).join(', '):T('없음','none','なし')]),
  outside(rows.filter(r=>!r.unit).length)]
}
function drawEnded(){
 const {rows,t,example,now,limit}=state,queue=recoveryQueue(rows,t),keys=queue.map(r=>r.unit+'|'+r.end)
 const percent=v=>v===null?T('보류','pending','保留'):(Number.isInteger(v)?v:v.toFixed(1))+'%'
 if(!queue.length)return [el('p',{class:'lb-p'},el('b',{},T('이 시각까지 공지가 끝난 승강기가 없습니다.','No notice has ended by this time.','この時刻までに終了したお知らせはありません。'))),
  note(T('공지가 끝나면 여기에 모아 두고 현장 확인 여부를 표시할 수 있습니다.','Ended notices are collected here so you can mark which ones you have checked on site.','終了したお知らせがここに集まり、現地で確認したかどうかを記録できます。'))]
 const done=keys.filter(k=>reviewed.has(k)).length
 return [note(T('공지가 끝났다고 운행이 재개된 것은 아닙니다. 현장에서 확인한 승강기에 표시하세요. 표시는 새로 조회하면 지워집니다.','An ended notice does not prove the elevator is running. Mark the ones you have checked. Marks clear when notices are reloaded.','お知らせの終了は運転再開の証明ではありません。確認したエレベーターに印を付けてください。印は再取得すると消えます。')),
  el('p',{class:'lb-p'},el('b',{},T('확인 '+done+' / '+queue.length+'대','Checked '+done+' of '+queue.length,'確認 '+done+' / '+queue.length+'台'))),
  ...queue.map((r,i)=>{
   const box=el('input',{type:'checkbox'}),stats=noticeAvailability(rows,r,example?t:Math.min(t,now))
   box.checked=reviewed.has(keys[i])
   box.onchange=()=>{box.checked?reviewed.add(keys[i]):reviewed.delete(keys[i]);const focus=i;drawTool();get('tool').querySelectorAll('input[type=checkbox]')[focus].focus()}
   return el('div',{class:'ended'},el('label',{class:'lb-check'},box,el('span',{},full(state.board.lines.find(l=>l.unit?.toLowerCase()===r.unit.toLowerCase())))),
    el('p',{class:'lb-p fine'},range(r.start,r.end)+' · '+length(r.duration)),
    el('p',{class:'lb-p fine'},T('공지 없는 비율(승강기 '+stats.count+'대, 10분) 전 '+percent(stats.before)+' → 후 '+percent(stats.after),'Share without a notice ('+lifts(stats.count)+', 10 min): before '+percent(stats.before)+' → after '+percent(stats.after),'お知らせのない割合（'+stats.count+'台・10分）前 '+percent(stats.before)+' → 後 '+percent(stats.after))),
    stats.after===null&&example&&r.end+10*minute<=limit?button(undefined,T('종료 10분 뒤로 이동','Go to 10 min after the end','終了10分後へ移動'),()=>go(r.end+10*minute)):null)
  })]
}
function drawPair(){
 const {rows,events,t,limit}=state,select=el('select',{class:'lb-select',id:'anchor'},events.filter(e=>e.at<=limit).map(e=>el('option',{value:e.at},stamp(e.at)+' · '+short(e.changes[0].index)+(e.changes[0].active?T(' 시작',' starts','開始'):T(' 종료',' ends','終了'))+(e.changes.length>1?T(' 외 '+(e.changes.length-1)+'건',' +'+(e.changes.length-1),' ほか'+(e.changes.length-1)+'件'):''))))
 select.value=state.anchor
 select.onchange=()=>{state.anchor=+select.value;drawTool();get('anchor').focus()}
 const span=unitSpan(rows,state.anchor,t),target=busiestStart(span)
 return [el('label',{class:'lb-field'},el('span',{},T('비교할 시각','Compare with','比べる時刻')),select),
  span.from===span.to?note(T('위 시간 축에서 다른 시각을 고르면 두 시각을 비교합니다.','Pick another time on the axis to compare the two.','上の時間軸で別の時刻を選ぶと2時点を比べます。')):
   el('p',{class:'lb-p'},stamp(span.from)+' → '+stamp(span.to),el('br'),el('b',{},lifts(span.before)+' → '+lifts(span.after)),' · '+T('바뀐 승강기 '+span.changes.length+'대',span.changes.length+' changed','変化 '+span.changes.length+'台')),
  span.changes.length?el('ul',{class:'lb-list'},span.changes.map(c=>el('li',{},nameOf(c.unit)+' · '+c.events.map(e=>stamp(e.at)+(e.active?T(' 시작',' start',' 開始'):T(' 종료',' end',' 終了'))).join(', ')))):null,
  target?button('jumpStart',T('한꺼번에 가장 많이 시작된 시각으로 이동','Go to the time with the most starts','同時開始が最も多い時刻へ移動'),()=>{state.anchor=span.from;go(target.at,rows.findIndex(r=>r.unit===target.starts[0]&&periodAt(r.periods,target.at).status==='유효'))}):null,
  outside(span.excluded)]
}
const views={hour:drawHour,trip:drawTrip,ended:drawEnded,pair:drawPair}
function drawTool(){
 for(const b of get('tabs').children)b.setAttribute('aria-pressed',String(b.dataset.tool===state.tool))
 get('tool').setAttribute('aria-label',tools[state.tool])
 if(playing&&state.tool!=='hour')return
 // The tabs differ in length. The panel keeps its greatest height, so the page does not move under the finger.
 const tool=get('tool')
 if(tool.dataset.width!==String(innerWidth)){tool.dataset.width=innerWidth;tool.style.minHeight=''}
 else tool.style.minHeight=tool.offsetHeight+'px'
 tool.replaceChildren(...views[state.tool]().filter(Boolean))
}
get('tabs').removeAttribute('role')
get('tabs').setAttribute('role','group')
get('tool').removeAttribute('role')
get('tabs').append(...Object.entries(tools).map(([key,name])=>{
 const b=el('button',{class:'lb-tab',type:'button','data-tool':key},name)
 b.onclick=()=>{state.tool=key;drawTool();lab.remember({tool:key==='hour'?null:key})}
 return b
}))

/* Sources */
function example(){
 const at='2026-01-01T10:00:00Z',iso=m=>new Date(Date.parse(at)+m*minute).toISOString()
 const data=[[[0,20],[10,30]],[[15,40]],[[30,50]]].map((list,i)=>({attributes:{
  effect:'ELEVATOR_CLOSURE',demoUnit:i<2?'합성 A호기':'합성 B호기',header:'합성 예시 '+(i+1),updated_at:at,
  active_period:list.map(([a,b])=>({start:iso(a),end:iso(b)}))}}))
 get('diff').hidden=true
 load({at:iso(20),data,synthetic:true},'example',[el('b',{},T('합성 예시','Synthetic example','模擬の例')),T(' · 실제 공지가 아닙니다. 같은 구간을 잇는 승강기 두 대에 겹치는 공지 세 건을 넣어 계산을 확인합니다.',' · Not real notices. Three overlapping notices on two elevators that connect the same places show how the figures are worked out.','・実際のお知らせではありません。同じ区間を結ぶ2台に重なる3件を入れて計算を確かめます。')])
 lab.remember({data:'example'})
}
const zone=T('보스턴 시각','Boston time','ボストン時間')
const origin=T('미국 보스턴권 대중교통 MBTA의 공개 공지','Public notices from the MBTA, the Boston area transit agency','米国ボストン圏の交通機関MBTAの公開情報')
function describe(source,name){
 state.example=false;state.now=Date.parse(source.at)
 const n=source.data.length
 return [el('b',{},name),' · '+show(state.now,{year:'numeric',month:lang==='en'?'short':'long',day:'numeric',hour:'2-digit',minute:'2-digit'})+' '+zone+' · '+notices(n),el('br'),origin+T('입니다. 승강기 센서나 실제 운행 기록은 아닙니다.','. They are not sensor readings or service records.','です。センサーの値や実際の運転記録ではありません。')]
}
function saved(){
 get('diff').hidden=true
 load(snapshot,'saved',describe(snapshot,T('저장본','Saved copy','保存版')))
 lab.remember({data:null})
}
const reasons=[
 [/^제공처 오류 응답$/,'The provider returned an error','提供元がエラーを返しました'],[/^공지 목록 누락$/,'The list of notices is missing','お知らせの一覧がありません'],
 [/^다음 페이지가 있어 목록 불완전$/,'The list is incomplete','一覧が不完全です'],[/^응답 시간 10초 초과$/,'No response within 10 s','10秒以内に応答がありません'],
 [/^JSON 형식 오류$/,'The response could not be read','応答を読み取れません'],[/^HTTP 429.*$/,'Too many requests. Try again later','要求が多すぎます。しばらくしてからお試しください'],
 [/^HTTP (\d+).*$/,'Request failed (HTTP $1)','要求に失敗しました (HTTP $1)'],[/^응답 (\d+)번째.*$/,'Notice $1 in the response is not valid','応答の$1件目に誤りがあります'],
 [/^연결 또는 응답 처리 실패$/,'Could not connect','接続できません']
]
function why(error){
 const text=feedReason(error)
 if(lang==='ko')return text
 const hit=reasons.find(([test])=>test.test(text))
 return hit?text.replace(hit[0],hit[lang==='en'?1:2]):text
}
function compare(next){
 const {previous,changes,interval,failures}=polls.accept(next),box=get('diff')
 const [summary,body]=box.children,first=previous===snapshot
 const missed=failures?T('그사이 조회 실패 '+failures+'회. ',failures+' failed attempt'+(failures===1?'':'s')+' in between. ','その間の取得失敗 '+failures+'回。'):''
 box.hidden=false
 if(!changes){
  summary.textContent=T('지난 조회와 비교하지 않았습니다','Not compared with the last check','前回とは比べていません')
  body.replaceChildren(note(missed+T('조회 시각이 이전보다 늦지 않습니다. 이번 응답을 새 기준으로 씁니다.','This check is not later than the previous one. It becomes the new baseline.','取得時刻が前回より後ではありません。今回の応答を新しい基準にします。')))
  return
 }
 const names={added:T('새 공지','New','新規'),changed:T('바뀜','Changed','変更'),missing:T('빠짐','No longer listed','一覧から消えた'),elapsed:T('일정 전환','Schedule passed','予定の切替')}
 summary.textContent=(first?T('저장본과 비교','Compared with the saved copy','保存版との比較'):T('지난 조회와 비교','Compared with the last check','前回との比較'))+' · '+Object.entries(names).map(([k,name])=>name+' '+changes.filter(c=>c.kind===k).length).join(' · ')
 const line=(...x)=>el('div',{},...x),end=v=>v===null?T('미정','no end','未定'):stamp(v)
 const ends={later:T('종료 연장','End moved later','終了を延長'),earlier:T('종료 단축','End moved earlier','終了を前倒し'),open:T('종료 미정으로 변경','End removed','終了未定に変更'),scheduled:T('종료 시각 지정','End date set','終了時刻を指定')}
 body.replaceChildren(note(T((first?'저장본과의':'지난 조회와의')+' 간격 '+length(interval)+'. '+missed+'그사이에 생겼다 사라진 공지는 알 수 없습니다. 목록에서 빠져도 운행이 재개된 것은 아닙니다.',
   length(interval)+' since the '+(first?'saved copy':'last check')+'. '+missed+'Notices that came and went in between are not visible. A notice that is no longer listed does not prove the elevator is running.',
   (first?'保存版':'前回')+'からの間隔 '+length(interval)+'。'+missed+'その間に現れて消えたお知らせは分かりません。一覧から消えても運転再開とは限りません。')),
  changes.length?el('ul',{class:'lb-list',id:'entries'},changes.map(c=>el('li',{},el('b',{},names[c.kind]),' ',el('span',{lang:'en'},c.header),
   (c.events||[]).map(e=>line(stamp(e.at)+(e.active?T(' 시작',' start',' 開始'):T(' 종료',' end',' 終了')))),
   (c.ends||[]).map(x=>line(ends[x.kind]+' · '+end(x.from)+' → '+end(x.to)))))):null)
}
async function refresh(){
 stop()
 const all=[...get('origins').children],label=get('refresh').textContent
 all.forEach(b=>b.disabled=true)
 get('refresh').textContent=T('조회 중…','Loading…','取得中…')
 try{
  const res=await fetch('https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(!res.ok)throw new FeedIssue(res.status===429?'HTTP 429 · 조회 한도 초과, 잠시 후 재시도':'HTTP '+Number(res.status)+' · 요청 실패')
  const data=checkedClosures(await res.json()),next={data,at:new Date().toISOString()}
  load(next,'refresh',describe(next,T('방금 조회','Just checked','取得したばかり')))
  compare(next)
  lab.remember({data:null})
 }catch(error){
  const failed=polls.failed()
  get('diff').hidden=true
  load(snapshot,'saved',[el('b',{},T('조회하지 못해 저장본을 보여 줍니다','Could not check, showing the saved copy','取得できないため保存版を表示しています')),' · '+why(error)+T(' · 연속 '+failed+'회',' · '+failed+' in a row','・連続'+failed+'回'),el('br'),...describe(snapshot,T('저장본','Saved copy','保存版')).slice(0,2)])
 }finally{
  all.forEach(b=>b.disabled=false)
  get('refresh').textContent=label
 }
}
get('saved').onclick=saved
get('refresh').onclick=refresh
get('example').onclick=example

/* Fixed labels */
lab.title(T('역 승강기 폐쇄 공지','Station elevator closure notices','駅エレベーターの停止のお知らせ'))
get('origins').setAttribute('aria-label',T('공지 선택','Notices to show','表示するお知らせ'))
get('saved').textContent=T('저장본','Saved copy','保存版')
get('refresh').textContent=T('최신 조회','Check now','最新を取得')
get('example').textContent=T('합성 예시','Example','模擬の例')
get('prev').textContent=T('‹ 이전','‹ Previous','‹ 前へ')
get('prev').setAttribute('aria-label',T('이전 변화','Previous change','前の変化'))
get('next').textContent=T('다음 ›','Next ›','次へ ›')
get('next').setAttribute('aria-label',T('다음 변화','Next change','次の変化'))
get('latest').textContent=T('조회 시점','As checked','取得時点')
point.setAttribute('aria-label',T('살펴볼 시각','Time to view','見る時刻'))
get('toolsTitle').textContent=T('고른 시각의 공지 일정','Schedule at the selected time','選択した時刻の予定')
get('tabs').setAttribute('aria-label',T('일정 도구','Schedule tools','予定の道具'))
get('rules').firstElementChild.textContent=T('자료와 계산 방법','Data and method','データと計算方法')
const source=(text,href)=>el('a',{href},text)
get('rules').lastElementChild.append(...T([
 ['자료: ',source('MassDOT','https://www.mbta.com/developers'),' · ',source('공개 API','https://api-v3.mbta.com/docs/swagger/index.html'),' · ',source('이용 조건','https://www.mass.gov/files/documents/2017/10/27/develop_license_agree_0.pdf'),'. 휠체어 이용 관련 공지 가운데 승강기 폐쇄만 표시합니다. 제공 기관이 이 데모를 보증하지 않습니다.'],
 ['최신 조회를 누르면 공개 API를 한 번 요청합니다. 실패하거나 응답이 불완전하면 저장본을 보여 줍니다.'],
 ['역 이름과 승강기 번호는 공지 제목에서 읽습니다. 번호가 같은 공지는 한 대로 묶고, 겹친 기간은 한 번만 셉니다.'],
 ['시작 시각은 포함하고 종료 시각은 포함하지 않습니다. 이번 응답에 없는 지난 공지는 알 수 없습니다.'],
 ['공지 없는 비율은 이 응답에서 읽은 승강기 전체를 기준으로, 공지 시작 직전 10분과 종료 직후 10분을 비교한 값입니다. 실제 가동률이 아닙니다.']
],[
 ['Data: ',source('MassDOT','https://www.mbta.com/developers'),' · ',source('public API','https://api-v3.mbta.com/docs/swagger/index.html'),' · ',source('terms','https://www.mass.gov/files/documents/2017/10/27/develop_license_agree_0.pdf'),'. Only elevator closures among wheelchair related alerts are shown. The provider does not endorse this demo.'],
 ['Check now sends one request to the public API. If it fails or the response is incomplete, the saved copy is shown.'],
 ['Station names and elevator numbers are read from the notice titles. Notices with the same number count as one elevator and overlapping periods count once.'],
 ['Start times are included and end times are not. Earlier notices that are missing from this response are unknown.'],
 ['The share without a notice covers all elevators read from this response and compares the 10 minutes before the start with the 10 minutes after the end. It is not measured uptime.']
],[
 ['データ：',source('MassDOT','https://www.mbta.com/developers'),'・',source('公開API','https://api-v3.mbta.com/docs/swagger/index.html'),'・',source('利用条件','https://www.mass.gov/files/documents/2017/10/27/develop_license_agree_0.pdf'),'。車いす利用に関するお知らせのうち、エレベーターの停止だけを表示します。提供元はこのデモを保証していません。'],
 ['「最新を取得」を押すと公開APIに1回だけ要求します。失敗した場合や応答が不完全な場合は保存版を表示します。'],
 ['駅名とエレベーター番号はお知らせの件名から読み取ります。同じ番号は1台にまとめ、重なる期間は1回だけ数えます。'],
 ['開始時刻は含み、終了時刻は含みません。今回の応答にない過去のお知らせは分かりません。'],
 ['お知らせのない割合は、この応答から読み取った全エレベーターについて、開始直前の10分と終了直後の10分を比べた値です。実際の稼働率ではありません。']
]).map(x=>el('li',{},x)))

if(tools[params.get('tool')])state.tool=params.get('tool')
params.get('data')==='example'?example():saved()
const asked=Date.parse(params.get('at')??'')
if(asked>=state.from&&asked<=state.limit)go(asked)
})()
