function periodAt(periods,t){
 const active=periods.find(p=>p.start<=t&&t<p.end)
 const next=periods.find(p=>p.start>t)
 return {period:active||next||periods.reduce((a,b)=>a.end>b.end?a:b),
  status:active?'유효':next?'예정':'만료'}
}
function totalsAt(rows,t){
 const counts={유효:0,만료:0,예정:0}
 for(const row of rows)counts[periodAt(row.periods,t).status]++
 return counts
}
function boundaries(rows,t){
 const points=new Set([t])
 for(const {periods} of rows)for(const {start,end} of periods){
  points.add(start)
  if(Number.isFinite(end)){
   points.add(end-1)
   points.add(end)
  }
 }
 return [...points].sort((a,b)=>a-b)
}
if(typeof module!=='undefined')module.exports={periodAt,totalsAt,boundaries}

// Only group unambiguous station + elevator labels from the saved header format.
function equipment(header){
 const match=header.match(/^(.+? Elevator \d+)\s*\(/i)
 return match&&!/\bElevator\b/i.test(header.slice(match[0].length))?match[1].trim().replace(/\s+/g,' '):null
}
function impact(rows,t){
 const groups=new Map()
 function union(periods){
  let end=-Infinity,total=0
  for(const p of [...periods].sort((a,b)=>a.start-b.start)){
   const stop=Math.min(p.end,t)
   total+=Math.max(0,stop-Math.max(end,p.start))
   end=Math.max(end,stop)
  }
  return total
 }
 for(const row of rows){
  if(!row.unit)continue
  if(!groups.has(row.unit))groups.set(row.unit,[])
  groups.get(row.unit).push(row.periods)
 }
 return Array.from(groups,([unit,lists])=>{
  const gross=lists.reduce((sum,list)=>sum+union(list),0)
  const net=union(lists.flat())
  return {unit,count:lists.length,gross,net,duplicate:gross-net}
 })
}
if(typeof module!=='undefined')Object.assign(module.exports,{equipment,impact})

// Rank only units with an active interval, including prior gaps in neither sum.
function priorityUnit(rows,t){
 const active=new Set(rows.filter(r=>r.unit&&periodAt(r.periods,t).status==='유효').map(r=>r.unit))
 return impact(rows,t).filter(r=>active.has(r.unit))
  .sort((a,b)=>b.net-a.net||a.unit.localeCompare(b.unit))[0]??null
}
if(typeof module!=='undefined')module.exports.priorityUnit=priorityUnit

// Only fixed diagnostics and numeric positions may reach the status display.
class FeedIssue extends Error {}
function feedReason(error){
 if(error instanceof FeedIssue)return error.message
 if(error?.name==='TimeoutError')return '응답 시간 10초 초과'
 if(error?.name==='SyntaxError')return 'JSON 형식 오류'
 return '연결 또는 응답 처리 실패'
}
if(typeof module!=='undefined')module.exports.feedReason=feedReason

// Never report an incomplete or malformed feed as zero closures.
function checkedClosures(feed){
 if(feed?.errors?.length)throw new FeedIssue('제공처 오류 응답')
 if(!Array.isArray(feed?.data))throw new FeedIssue('공지 목록 누락')
 if(feed.links?.next)throw new FeedIssue('다음 페이지가 있어 목록 불완전')
 const seen=new Set()
 return feed.data.filter((row,index)=>{
  const fail=reason=>{throw new FeedIssue('응답 '+(index+1)+'번째 · '+reason)}
  const a=row?.attributes
  if(typeof row?.id!=='string'||!row.id.trim()||
     typeof a?.effect!=='string'||!a.effect.trim())fail('공지 ID 또는 유형 누락')
  if(seen.has(row.id))fail('공지 ID 중복')
  seen.add(row.id)
  if(a.effect!=='ELEVATOR_CLOSURE')return false
  const timestamp=v=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v))
  if(typeof a.header!=='string'||!a.header.trim()||!timestamp(a.updated_at))fail('제목 또는 수정 시각 오류')
  if(
     !Array.isArray(a.active_period)||!a.active_period.length||
     a.active_period.some(p=>!timestamp(p?.start)||(p.end!==null&&
      (!timestamp(p.end)||Date.parse(p.end)<=Date.parse(p.start)))))fail('적용 기간 오류')
  return true
 })
}
if(typeof module!=='undefined')module.exports.checkedClosures=checkedClosures

// Compare the fields shown to operators, independent of feed order and UTC offset.
// Match only unambiguous periods within one alert. Never infer a reopening.
function endChanges(prior,row){
 function byStart(notice){
  const map=new Map()
  for(const p of notice.attributes.active_period){
   const key=Date.parse(p.start)
   const end=p.end===null?null:Date.parse(p.end)
   map.set(key,map.has(key)?undefined:end)
  }
  return map
 }
 const old=byStart(prior),changes=[]
 for(const [start,to] of byStart(row)){
  const from=old.get(start)
  if(from===undefined||to===undefined||from===to)continue
  const kind=to===null?'open':from===null?'scheduled':to>from?'later':'earlier'
  changes.push({start,from,to,kind})
 }
 return changes.sort((a,b)=>a.start-b.start)
}
function closureChanges(previous,current,from,to){
 const signature=({attributes:a})=>JSON.stringify([a.header,a.active_period.map(p=>
  [Date.parse(p.start),p.end===null?null:Date.parse(p.end)]).sort()])
 const old=new Map(previous.map(row=>[row.id,row]))
 const changes=[]
 for(const row of current){
  const prior=old.get(row.id)
  if(!prior||signature(prior)!==signature(row)){
   const change={kind:prior?'changed':'added',header:row.attributes.header}
   if(prior)change.ends=endChanges(prior,row)
   changes.push(change)
  }else if(Number.isFinite(from)&&Number.isFinite(to)&&from<to){
   const periods=row.attributes.active_period.map(p=>({
    start:Date.parse(p.start),end:p.end===null?Infinity:Date.parse(p.end)
   }))
   const events=coverageEvents(periods,from,to)
   if(events.length)changes.push({kind:'elapsed',header:row.attributes.header,events})
  }
  old.delete(row.id)
 }
 for(const row of old.values())changes.push({kind:'missing',header:row.attributes.header})
 return changes
}
if(typeof module!=='undefined')module.exports.closureChanges=closureChanges

// A shared boundary between two periods of one notice is not a transition.
function coverageEvents(periods,from,to){
 const edges=new Map()
 for(const {start,end} of periods){
  edges.set(start,(edges.get(start)||0)+1)
  if(Number.isFinite(end))edges.set(end,(edges.get(end)||0)-1)
 }
 let depth=0
 const events=[]
 for(const [at,delta] of [...edges].sort(([a],[b])=>a-b)){
  if(at>to)break
  const wasActive=depth>0
  depth+=delta
  if(at>from&&wasActive!==(depth>0))events.push({at,active:depth>0})
 }
 return events
}

function nextCoverage(rows,t){
 const changes=[]
 let at=Infinity
 rows.forEach(({periods},index)=>{
  const event=coverageEvents(periods,t,Infinity)[0]
  if(!event||event.at>at)return
  if(event.at<at)changes.length=0
  at=event.at
  changes.push({index,active:event.active})
 })
 return changes.length?{at,changes}:null
}
if(typeof module!=='undefined')module.exports.nextCoverage=nextCoverage

// Earliest maximum with a stable set of identified units in [from, until).
function peakCoverage(rows,from,until=from+3600000){
 const groups=new Map(),active=new Set(),edges=new Map()
 for(const {unit,periods} of rows){
  if(!unit)continue
  if(!groups.has(unit))groups.set(unit,[])
  groups.get(unit).push(...periods)
 }
 for(const [unit,periods] of groups){
  if(periods.some(p=>p.start<=from&&from<p.end))active.add(unit)
  for(const event of coverageEvents(periods,from,until)){
   if(!edges.has(event.at))edges.set(event.at,[])
   edges.get(event.at).push({unit,active:event.active})
  }
 }
 let start=from,best=null
 edges.set(until,[])
 for(const [end,changes] of [...edges].sort(([a],[b])=>a-b)){
  if(end>start&&active.size>(best?.units.length??0))best={start,end,units:[...active]}
  for(const change of changes){
   if(change.active)active.add(change.unit)
   else active.delete(change.unit)
  }
  start=end
 }
 return best
}
if(typeof module!=='undefined')module.exports.peakCoverage=peakCoverage

// Each scenario has its own peak. A unit can have both finite and open periods.
function coverageSensitivity(rows,from,until=from+3600000){
 const peak=peakCoverage(rows,from,until)
 const finite=rows.map(({unit,periods})=>({unit,periods:periods.filter(p=>Number.isFinite(p.end))}))
 const fixed=peakCoverage(finite,from,until)
 const supported=new Set(finite.filter(r=>peak&&r.periods.some(p=>
  p.start<=peak.start&&peak.start<p.end)).map(r=>r.unit))
 const openOnly=(peak?.units??[]).filter(unit=>!supported.has(unit))
 const excluded=rows.filter(r=>!r.unit&&r.periods.some(p=>p.start<until&&from<p.end)).length
 return {peak,fixed,openOnly,excluded}
}
if(typeof module!=='undefined')module.exports.coverageSensitivity=coverageSensitivity

// A failed poll cannot turn a saved fallback into a fresh comparison baseline.
function pollHistory(initial){
 let previous=initial,failures=0
 return {
  failed(){return ++failures},
  accept(next){
   const from=Date.parse(previous.at),to=Date.parse(next.at)
   if(!Number.isFinite(to))throw Error('Invalid observation time')
   const comparable=Number.isFinite(from)&&to>from
   const result={previous,failures,interval:comparable?to-from:null,
    changes:comparable?closureChanges(previous.data,next.data,from,to):null}
   previous=next
   failures=0
   return result
  }
 }
}
if(typeof module!=='undefined')module.exports.pollHistory=pollHistory

// Compare the same snapshot at two instants, combining all notices for each unit.
function unitSpan(rows,a,b){
 const from=Math.min(a,b),to=Math.max(a,b)
 const groups=new Map(),changes=[]
 let before=0,after=0,excluded=0
 for(const {unit,periods} of rows){
  if(!unit){excluded++;continue}
  if(!groups.has(unit))groups.set(unit,[])
  groups.get(unit).push(...periods)
 }
 for(const [unit,periods] of groups){
  const initial=periods.some(p=>p.start<=from&&from<p.end)
  const events=coverageEvents(periods,from,to)
  const final=events.length?events.at(-1).active:initial
  if(initial)before++
  if(final)after++
  if(events.length)changes.push({unit,initial,final,events})
 }
 return {from,to,before,after,excluded,changes}
}
if(typeof module!=='undefined')module.exports.unitSpan=unitSpan

// Count distinct starts independently of simultaneous endings.
function busiestStart(span){
 const moments=new Map()
 for(const {unit,events} of span.changes){
  for(const {at,active} of events){
   if(!moments.has(at))moments.set(at,{at,starts:[],ends:[]})
   moments.get(at)[active?'starts':'ends'].push(unit)
  }
 }
 return [...moments.values()].filter(m=>m.starts.length)
  .sort((a,b)=>b.starts.length-a.starts.length||a.at-b.at)[0]??null
}
if(typeof module!=='undefined')module.exports.busiestStart=busiestStart

// The trip must fit entirely inside a single gap on the same unit.
function travelWindows(rows,from,duration,until=from+3600000){
 if(!Number.isFinite(duration)||duration<=0)throw RangeError('Invalid trip duration')
 const grouped=new Map()
 for(const {unit,periods} of rows){
  if(!unit)continue
  if(!grouped.has(unit))grouped.set(unit,[])
  grouped.get(unit).push(...periods)
 }
 return Array.from(grouped,([unit,periods])=>{
  const windows=[]
  let cursor=from
  for(const {start,end} of periods.sort((a,b)=>a.start-b.start)){
   if(start>=until)break
   if(start-cursor>=duration)windows.push({first:cursor,last:start-duration})
   cursor=Math.max(cursor,end)
  }
  if(until-cursor>=duration)windows.push({first:cursor,last:until-duration})
  return {unit,windows}
 })
}
if(typeof module!=='undefined')module.exports.travelWindows=travelWindows

// Inclusive departure windows on a whole-second grid. Only use a known route pair.
function detourWindows(results,primary,alternate){
 const windowsFor=unit=>results.find(r=>r.unit===unit)?.windows
 const base=windowsFor(primary),backup=windowsFor(alternate)
 if(!base||!backup||primary===alternate)return null
 const ceil=t=>Math.ceil(t/1000)*1000
 const floor=t=>Math.floor(t/1000)*1000
 const gaps=[]
 for(const window of backup){
  let cursor=ceil(window.first)
  const last=floor(window.last)
  for(const direct of base){
   const left=ceil(direct.first),right=floor(direct.last)
   if(left>right||right<cursor)continue
   if(left>last)break
   if(cursor<left)gaps.push({first:cursor,last:left-1000})
   cursor=right+1000
  }
  if(cursor<=last)gaps.push({first:cursor,last})
 }
 return gaps
}
if(typeof module!=='undefined')module.exports.detourWindows=detourWindows

// Review queue only. Station labels cannot establish route accessibility.
function stationQueue(rows,t,synthetic=false){
 const groups=new Map()
 let unknown=0
 for(const {unit,periods} of rows){
  const active=periods.filter(p=>p.start<=t&&t<p.end)
  if(!active.length)continue
  const match=unit?.match(/^(.+) Elevator (\d+)$/i)
  const station=synthetic?'합성역':match?.[1]
  if(!unit||!station){unknown++;continue}
  const key=station.toLowerCase()
  if(!groups.has(key))groups.set(key,{station,units:new Map()})
  const units=groups.get(key).units
  const id=synthetic?unit:match[2]
  if(!units.has(id))units.set(id,{unit,open:false})
  if(active.some(p=>p.end===Infinity))units.set(id,{unit,open:true})
 }
 const ranked=Array.from(groups.values(),({station,units})=>{
  const items=[...units.values()].sort((a,b)=>Number(b.open)-Number(a.open)||a.unit.localeCompare(b.unit))
  return {station,items,open:items.filter(x=>x.open).length}
 }).filter(g=>g.items.length>=2).sort((a,b)=>
  b.items.length-a.items.length||b.open-a.open||a.station.localeCompare(b.station))
 return {ranked,unknown}
}
if(typeof module!=='undefined')module.exports.stationQueue=stationQueue

// Last continuous closure per identified unit. An end is a prompt to check, not proof.
function recoveryQueue(rows,t){
 const groups=new Map(),queue=[]
 for(const {unit,periods} of rows){
  if(!unit)continue
  const key=unit.toLowerCase()
  if(!groups.has(key))groups.set(key,{unit,periods:[]})
  groups.get(key).periods.push(...periods)
 }
 for(const {unit,periods} of groups.values()){
  const events=coverageEvents(periods,-Infinity,t)
  const last=events.at(-1)
  if(!last||last.active)continue
  const start=events.at(-2).at
  queue.push({unit,start,end:last.at,duration:last.at-start})
 }
 return queue.sort((a,b)=>b.duration-a.duration||a.end-b.end||a.unit.localeCompare(b.unit))
}
if(typeof module!=='undefined')module.exports.recoveryQueue=recoveryQueue

// Fixed cohort of identified units in this response, not the network inventory.
function noticeAvailability(rows,episode,cutoff,width=600000){
 if(!Number.isFinite(width)||width<=0)throw RangeError('Invalid window')
 const normalized=rows.filter(r=>r.unit).map(r=>({...r,unit:r.unit.toLowerCase()}))
 const count=new Set(normalized.map(r=>r.unit)).size
 const covered=t=>impact(normalized,t).reduce((sum,r)=>sum+r.net,0)
 function share(start){
  if(!count||!Number.isFinite(start)||start+width>cutoff)return null
  return 100*(1-(covered(start+width)-covered(start))/(width*count))
 }
 const before=share(episode.start-width),after=share(episode.end)
 return {count,before,after,delta:before===null||after===null?null:after-before}
}
if(typeof module!=='undefined')module.exports.noticeAvailability=noticeAvailability

// One line per elevator at instant t, so the affected stations can be read without opening a notice.
// A notice whose station or number cannot be read keeps its own line and is counted separately.
function closureBoard(rows,t,synthetic=false){
 const groups=new Map()
 rows.forEach(({unit,periods},index)=>{
  const match=unit?.match(/^(.+) Elevator (\d+)$/i),key=unit?unit.toLowerCase():'notice '+index
  if(!groups.has(key))groups.set(key,{key,unit:unit??null,station:unit?(synthetic?'합성역':match?.[1]??null):null,number:match?.[2]??null,notices:[],periods:[]})
  const line=groups.get(key)
  line.notices.push(index)
  line.periods.push(...periods)
 })
 const lines=Array.from(groups.values(),({periods,...line})=>{
  const edges=coverageEvents(periods,-Infinity,Infinity),spans=[]
  for(let i=0;i<edges.length;i+=2)spans.push({start:edges[i].at,end:edges[i+1]?.at??Infinity})
  const current=spans.find(s=>s.start<=t&&t<s.end)
  return {...line,spans,since:current?.start??null,until:current?.end??null,
   status:current?'active':spans.some(s=>s.start>t)?'planned':'ended',
   held:spans.reduce((sum,s)=>sum+Math.max(0,Math.min(s.end,t)-s.start),0)}
 })
 const stations=new Map(),place=line=>line.station?.toLowerCase()
 for(const line of lines)if(line.station){
  const s=stations.get(place(line))??{station:line.station,count:0,held:0}
  if(line.status==='active')s.count++
  s.held=Math.max(s.held,line.held)
  stations.set(place(line),s)
 }
 const active=lines.filter(line=>line.status==='active'),known=active.filter(line=>line.station)
 // Stations with several closed elevators, then the longest covered. Lines of one station stay together.
 const order=(x,y)=>y.count-x.count||y.held-x.held||x.station.localeCompare(y.station)
 const rank=line=>line.station?stations.get(place(line)):{station:'',count:-1,held:0}
 lines.sort((a,b)=>order(rank(a),rank(b))||b.held-a.held||a.key.localeCompare(b.key))
 const affected=[...stations.values()].filter(s=>s.count).sort(order)
 return {lines,stations:affected.length,units:known.length,open:known.filter(line=>line.until===Infinity).length,
  unknown:active.length-known.length,several:affected.filter(s=>s.count>1),
  longest:known.reduce((a,b)=>!a||b.held>a.held||b.held===a.held&&b.unit.localeCompare(a.unit)<0?b:a,null)}
}
if(typeof module!=='undefined')module.exports.closureBoard=closureBoard
