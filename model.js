// One dispatch engine for the replays, the departure planner and the campus views.
// Times are seconds after 08:00. A building holds its floors, lifts and handling times.
const defaultTrips={robot:60,freight:150}
const firstBuilding={top:16,lifts:3,capacity:10,robotFloor:9,freightFloor:14,
 travel:2,stop:4,lobby:5,transfer:0,robotLoad:8,robotUnload:12,freightLoad:20,freightUnload:35}
// Lift B carries the robot and the last lift carries freight.
const jobsOf=b=>({
 robot:{car:Math.min(1,b.lifts-1),job:'로봇',floor:b.robotFloor,load:b.robotLoad,unload:b.robotUnload},
 freight:{car:b.lifts-1,job:'화물',floor:b.freightFloor,load:b.freightLoad,unload:b.freightUnload}
})
const tripJobs=jobsOf(firstBuilding)
const middle=b=>Math.floor(b.top/2)
// Zone priority pairs lifts: the first of a pair prefers the lower half, the second the upper half. An odd last lift follows the longest waiter.
const zoneOf=(b,k)=>b.lifts%2&&k===b.lifts-1?'any':k%2?'high':'low'
function dispatch({n,seed,zoned,skew=false,limit=3600,pauseA=false,robot=null,freight=null,building=firstBuilding,together=false,yieldOnce=false},each){
 if(!Number.isInteger(limit)||limit<600||limit>3600)throw new RangeError('Expected 600–3600 seconds')
 for(const due of [robot,freight])if(due!==null&&(!Number.isInteger(due)||due<0||due>3600))throw new RangeError('Expected a departure within 0–3600 seconds')
 const {top,lifts,capacity,travel,stop,lobby,transfer}=building,mid=middle(building),jobs=jobsOf(building)
 let random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
 let people=Array.from({length:n},(_,id)=>({id,t:Math.floor(random()*300),f:2+Math.floor(random()*((skew?mid:top)-1))}))
 if(together)for(const p of people)p.t=0
 people.sort((a,b)=>a.t-b.t)
 let cars=Array.from({length:lifts},()=>({f:1,next:0,stops:[],load:[],job:''}))
 const trips=Object.fromEntries(Object.entries({robot,freight}).map(([name,due])=>[name,due===null?null:{due,start:null,arrive:null,back:null}]))
 const own=cars.map((c,k)=>Object.keys(jobs).filter(name=>trips[name]&&jobs[name].car===k).sort((a,b)=>trips[a].due-trips[b].due))
 const live={people,cars,trips,q:[],arrived:0,boarded:0,done:0,exits:Array(top+1).fill(0),last:null}
 // With a listener every floor is an event. Without one a lift goes straight to its next stop at the same second.
 const leave=(c,at)=>{c.next=at+travel*(each?1:Math.abs(c.stops[0]-c.f))}
 // One event of one lift. Returns false when it has nothing to do at second t.
 function step(c,k,t){
  if(c.stops.length){
   let dest=c.stops[0]
   c.f=each?c.f+Math.sign(dest-c.f):dest
   if(c.f!==dest){c.next+=travel;return true}
   c.stops.shift()
   if(dest!==1){
    let before=c.load.length
    for(const p of c.load)if(p.f===dest)p.delivered=t
    c.load=c.load.filter(p=>p.f!==dest)
    c.off=before-c.load.length
    live.exits[dest]+=c.off
    live.done+=c.off
    if(c.off)live.last=t
    if(c.job)trips[c.trip].arrive=t
    leave(c,c.next+(c.job?jobs[c.trip].unload:stop+c.off*transfer))
    return true
   }
   if(c.job)trips[c.trip].back=t
   c.job=''
  }
  // Finish existing trips, then withhold new A-car dispatches until 08:03.
  if(pauseA&&k===0&&t>=60&&t<180)return false
  const name=own[k].find(name=>trips[name].start===null&&t>=trips[name].due)
  // Only the robot can give up its first available lobby pickup.
  if(name==='robot'&&yieldOnce&&live.q.length&&trips.robot.yieldAt===undefined){
   trips.robot.yieldAt=t
   trips.robot.yieldCount=Math.min(capacity,live.q.length)
  }else if(name){
   trips[name].start=t
   c.trip=name
   c.job=jobs[name].job
   c.stops=[jobs[name].floor,1]
   leave(c,t+jobs[name].load)
   return true
  }
  if(!live.q.length)return false
  if(zoned){
   // Long waits first, then the preferred half, then everyone else, each in order of arrival.
   const zone=zoneOf(building,k),low=zone==='any'?live.q[0].f<=mid:zone==='low',ranks=[[],[],[]]
   for(const p of live.q)ranks[t-p.t>=75?0:(p.f<=mid)===low?1:2].push(p)
   c.load=ranks.flat().slice(0,capacity)
   for(const p of c.load){p.boarded=t;p.car=k}
   live.q=live.q.filter(p=>p.boarded===undefined)
  }else{
   c.load=live.q.splice(0,capacity)
   for(const p of c.load){p.boarded=t;p.car=k}
  }
  live.boarded+=c.load.length
  c.stops=[...new Set(c.load.map(p=>p.f).sort((a,b)=>a-b)),1]
  if(trips.robot?.yieldAt===t&&k===jobs.robot.car)trips.robot.yieldStops=c.stops.length-1
  leave(c,t+lobby+c.load.length*transfer)
  return true
 }
 for(let t=0;t<=limit;t++){
  while(live.arrived<n&&people[live.arrived].t===t)live.q.push(people[live.arrived++])
  for(let k=0;k<lifts;k++)while(t>=cars[k].next-1e-6&&step(cars[k],k,t));
  each?.(t,live)
  if((t>=600||!each)&&live.done===n&&Object.values(trips).every(x=>!x||x.back!==null))break
  if(each||pauseA)continue
  // Skip the seconds in which no lift, arrival or departure is due.
  let next=limit
  for(const c of cars)if(c.next-1e-6>t)next=Math.min(next,Math.ceil(c.next-1e-6))
  if(live.arrived<n)next=Math.min(next,people[live.arrived].t)
  for(const trip of Object.values(trips))if(trip&&trip.start===null&&trip.due>t)next=Math.min(next,trip.due)
  t=Math.max(t,next-1)
 }
 return live
}

function simulate(n,seed,zoned,service=true,skew=false,limit=600,pauseA=false,plan=defaultTrips,building=firstBuilding){
 const {robot=null,freight=null}=service?plan:{}
 let frames=[],wait=[],sorted=[]
 const {travel}=building
 const live=dispatch({n,seed,zoned,skew,limit,pauseA,robot,freight,building,yieldOnce:plan.yieldOnce},(t,{people,cars,q,arrived,done,exits})=>{
  if(wait.length!==arrived-q.length){
   wait=[]
   for(let i=0;i<arrived;i++)if(people[i].boarded!==undefined)wait.push(people[i].boarded-people[i].t)
   sorted=wait.slice().sort((a,b)=>a-b)
  }
  let bins=[0,0,0,0]
  wait.forEach(w=>bins[Math.min(3,Math.floor(w/30))]++)
  let cabins=cars.map(c=>{
   let target=c.stops[0],remaining=c.next-t
   let dwell=remaining>travel
   let phase=!target?'대기':dwell?(c.f===1?(c.job?'상차':'탑승'):(c.job?'하역':'하차')):target===1?'복귀':'상승'
   let position=c.f+(target&&!dwell?Math.sign(target-c.f)*(1-remaining/travel):0)
   return {position,phase,job:c.job,count:c.load.length,off:phase==='하차'?c.off:0}
  })
  let lower
  const pending=q.map(p=>t-p.t),boarded=sorted
  frames.push({t,
   // Unfinished waits can only grow. Include only passengers already present. Sorted on first read.
   get lower95(){return lower??=(pending.length?boarded.concat(pending).sort((a,b)=>a-b):boarded)[Math.ceil(arrived*.95)-1]??'–'},
   cabins,exits:exits.slice(),cars:cars.map(c=>[c.f,c.job||c.load.length+'명',c.stops.length]),q:q.length,done,bins,p95:sorted[Math.ceil(wait.length*.95)-1]??'–',board:wait.length,arr:arrived})
 })
 if(limit>600){
  const end=frames.at(-1)
  frames.drain={
   complete:live.done===n,
   lastDelivery:live.done===n?frames.find(s=>s.done===n).t:null,
   final95:end.board===n&&n>0?end.p95:null
  }
 }
 frames.history=live.people
 frames.trips=live.trips
 return frames
}
if(typeof module!=='undefined')module.exports=simulate

simulate.recoveryRun=function(n,zoned,paused){
 return simulate(n,42,zoned,true,false,3600,paused)
}

// Follow arrivals through boarding even when the wait crosses restoration.
simulate.tailWindow=function(history,start){
 const arrivals=history.filter(p=>p.t>=start&&p.t<start+60)
 const waits=arrivals.filter(p=>p.boarded!=null).map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 const n=arrivals.length,k=Math.ceil(n/20)
 const complete=n>0&&waits.length===n
 return {n,k,pending:n-waits.length,p95:complete?waits[Math.ceil(.95*n)-1]:null,
  mean:complete?waits.slice(-k).reduce((a,b)=>a+b,0)/k:null}
}

// Final passenger waits and service arrivals for one plan, without recording frames.
simulate.tripJobs=tripJobs
simulate.riders=plan=>dispatch(plan).people
simulate.building=firstBuilding
simulate.jobs=jobsOf
simulate.middle=middle
simulate.zoneOf=zoneOf
simulate.directTime=(name,building=firstBuilding)=>{const j=jobsOf(building)[name];return j.load+building.travel*(j.floor-1)}
simulate.outcome=function({n,seed=42,zoned,skew=false,robot=null,freight=null,building}){
 const {people,trips,done,last}=dispatch({n,seed,zoned,skew,robot,freight,building})
 const waits=people.filter(p=>p.boarded!==undefined).map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 const complete=done===n
 for(const trip of Object.values(trips))if(trip)trip.late=trip.start===null?null:trip.start-trip.due
 return {complete,cleared:complete&&n?last:null,...trips,
  // People still in the lobby ten minutes after 08:00, and the second in which the last one boards.
  waiting:people.filter(p=>!(p.boarded<=600)).length,
  boarded:complete&&n?people.reduce((a,p)=>Math.max(a,p.boarded),0):null,
  mean:complete&&n?waits.reduce((a,b)=>a+b,0)/n:null,
  p95:complete&&n?waits[Math.ceil(.95*n)-1]:null,
  longest:complete&&n?waits[n-1]:null}
}

// Same passengers, one requested departure per row. `without` leaves only that trip out.
simulate.sweep=function(plan,name,times){
 const without=simulate.outcome({...plan,[name]:null})
 return {name,without,rows:times.map(due=>simulate.compare(simulate.outcome({...plan,[name]:due}),without,name))}
}
simulate.compare=function(result,without,name){
 return {due:result[name]?.due??null,extra:result.mean===null||without.mean===null?null:result.mean-without.mean,
  late:result[name]?.late??null,arrive:result[name]?.arrive??null,result}
}

// Departure grid from 08:00 in 15, 30 or 60 second steps. It runs for at least a minute after the lobby has cleared
// on every morning and under either policy, so a trip that delays nobody always has a window to show.
// Name the other trip in the plan: it can hold a lift and keep people waiting longer.
simulate.departures=function({n,skew=false,building,robot=null,freight=null},seeds=simulate.seeds){
 const cleared=Math.max(...seeds.flatMap(seed=>[false,true].map(zoned=>simulate.outcome({n,seed,skew,zoned,building,robot,freight}).cleared??0)))
 const step=[15,30,60].find(s=>cleared/s<=48)??60
 const end=Math.min(3300,Math.ceil(cleared/step)*step+60)
 return Array.from({length:end/step+1},(_,i)=>i*step)
}

// Contiguous departures that add no more than `limit` seconds to the average wait.
simulate.windows=function(rows,limit){
 const spans=[]
 rows.forEach((row,i)=>{
  if(row.extra===null||row.extra>limit+1e-9)return
  const open=spans.at(-1)
  if(open&&open.last===i-1){open.last=i;open.to=row.due}
  else spans.push({first:i,last:i,from:row.due,to:row.due})
 })
 return spans
}

// Standard up-peak round trip: 2·H·tv + S·ts + lobby + 2·P·tp, for P people going to equally likely floors.
simulate.roundTrip=function(building=firstBuilding,riders=building.capacity){
 const {top,lifts,travel,stop,lobby,transfer}=building,N=top-1
 const stops=N*(1-(1-1/N)**riders)
 let reversal=N
 for(let i=1;i<N;i++)reversal-=(i/N)**riders
 const seconds=2*reversal*travel+stops*stop+lobby+2*riders*transfer
 return {stops,reversal,seconds,interval:seconds/lifts,five:300*lifts*riders/seconds}
}
// People carried per five minutes while the queue never empties, from the engine itself.
simulate.saturated=function(building=firstBuilding,seed=42){
 const from=900,to=3600,n=Math.ceil(simulate.roundTrip(building).five*12*1.15)+building.lifts*building.capacity
 const {people}=dispatch({n,seed,zoned:false,building,together:true})
 return people.filter(p=>p.boarded>=from&&p.boarded<to).length*300/(to-from)
}

// Four cases to start from. The door time of 10.5 s per stop, 1.2 s per person and 1.5 s per floor follow the
// worked example in R. Peters, "The Application of Simulation to Traffic Design and Dispatcher Testing",
// 3rd Symposium on Lift and Escalator Technologies: 2.5 m/s, 3.8 m floors, 0.8 m/s², doors 1.8 + 2 + 2.9 s, 0.5 s start delay.
// `mid` is that building with 672 people. `overload` keeps the lifts and times of the first version of this demo.
const exampleTimes={travel:1.5,stop:10.5,lobby:10.5,transfer:1.2,robotLoad:8,robotUnload:12,freightLoad:20,freightUnload:35}
simulate.buildings={
 low:{top:8,lifts:2,capacity:13,people:400,share:12,robotFloor:6,freightFloor:4,...exampleTimes,travel:2},
 mid:{top:15,lifts:5,capacity:13,people:672,share:12,robotFloor:9,freightFloor:12,...exampleTimes},
 high:{top:25,lifts:8,capacity:21,people:1400,share:12,robotFloor:18,freightFloor:12,...exampleTimes,travel:1},
 overload:{...firstBuilding,people:7500,share:12}
}
simulate.arrivals=b=>Math.round(b.people*b.share/100)

// Seed 42 is the morning in the replay, 43 to 62 are other arrival sequences with the same demand.
simulate.seeds=Array.from({length:21},(_,i)=>42+i)
// Averages of one departure over several mornings. `base` holds the same mornings without the trip.
simulate.average=function(runs,base,name){
 const mean=pick=>{const list=runs.map(pick);return list.some(x=>x===null||x===undefined)?null:list.reduce((a,b)=>a+b,0)/list.length}
 const whole=runs.every(r=>r.complete)&&(!base||base.every(r=>r.complete)),trip=key=>runs[0][key]?{due:runs[0][key].due,late:mean(r=>r[key].late),start:mean(r=>r[key].start),arrive:mean(r=>r[key].arrive)}:null
 const added=base&&whole?runs.map((r,i)=>r.mean-base[i].mean):null
 return {due:name?runs[0][name]?.due??null:null,mean:mean(r=>r.mean),p95:mean(r=>r.p95),waiting:mean(r=>r.waiting),boarded:mean(r=>r.boarded),
  robot:trip('robot'),freight:trip('freight'),late:name&&runs[0][name]?mean(r=>r[name].late):null,arrive:name&&runs[0][name]?mean(r=>r[name].arrive):null,
  extra:added&&added.reduce((a,b)=>a+b,0)/added.length,most:added&&Math.max(...added)}
}
// Every departure on every morning, one run per step so that a page can stay responsive. Yields the finished share.
simulate.across=function*(plan,name,dues,seeds=simulate.seeds){
 const base=[],rows=[],total=seeds.length*(dues.length+1)
 let count=0
 for(const seed of seeds){base.push(simulate.outcome({...plan,seed,[name]:null}));yield ++count/total}
 for(const due of dues){
  const runs=[]
  for(const seed of seeds){runs.push(simulate.outcome({...plan,seed,[name]:due}));yield ++count/total}
  rows.push(simulate.average(runs,base,name))
 }
 return {name,without:simulate.average(base),base,rows}
}
// The earliest average arrival inside a window of at least a minute that keeps the added wait within the limit.
// Added waits are compared in whole seconds, as they are shown.
simulate.best=function(rows,limit){
 const spans=simulate.windows(rows,limit+.4999).filter(s=>s.to-s.from>=60)
 const inside=spans.flatMap(s=>rows.slice(s.first,s.last+1))
 return {spans,any:!!rows.length&&spans.length===1&&spans[0].first===0&&spans[0].last===rows.length-1,
  row:inside.length?inside.reduce((a,b)=>b.arrive<a.arrive?b:a):null}
}

// Changes between sampled frames exclude events already counted at the start.
simulate.queueFlow=function(frames,t){
 const end=frames[Math.min(t,frames.length-1)]
 const start=frames[Math.min(Math.max(0,t-30),frames.length-1)]
 return {from:Math.max(0,t-30),to:t,initial:start.q,final:end.q,
  arrivals:end.arr-start.arr,boarded:end.board-start.board,change:end.q-start.q}
}
simulate.queueExtremes=function(frames){
 let rise=null,fall=null
 for(let t=30;t<frames.length;t++){
  const flow=simulate.queueFlow(frames,t)
  if(flow.change>0&&(!rise||flow.change>rise.change))rise=flow
  if(flow.change<0&&(!fall||flow.change<fall.change))fall=flow
 }
 return [rise,fall]
}

// A single scheduled robot trip, independent of the passenger dispatch simulation.
simulate.robotTrip=function(params){
 const one=key=>params.getAll(key).length===1?params.get(key):null
 const number=(key,min,max)=>{
  const raw=one(key)
  return /^\d+$/.test(raw)&&+raw>=min&&+raw<=max?+raw:null
 }
 const from=number('fromFloor',1,100),to=number('toFloor',1,100)
 const wait=number('waitSec',0,3600),ride=number('rideSec',1,3600),job=one('job')
 if(!from||!to||from===to||wait===null||!ride||!['delivery','cleaning','patrol'].includes(job))return null
 if(params.has('lang')&&!['ko','en','ja'].includes(one('lang')))return null
 const total=wait+ride,door=Math.min(1,ride/5)
 const marks=[0,wait,wait+door,total-door,total]
 function sample(seconds){
  const t=Math.max(0,Math.min(total,seconds))
  const phase=marks.findLastIndex(start=>start<=t)
  const fraction=phase===4?1:(t-marks[phase])/(marks[phase+1]-marks[phase])
  const travel=phase<2?0:phase===2?fraction:1
  const horizontal=phase===0?-1:phase===1?fraction-1:phase===2?0:fraction
  return {phase,travel,horizontal,level:from+(to-from)*travel}
 }
 return {from,to,wait,ride,total,job,marks,sample}
}

// Compare the same second even when one run has already cleared.
simulate.queueDifference=function(base,alternative,t){
 const waiting=run=>(run[t]??run.at(-1)).q
 return waiting(alternative)-waiting(base)
}

// Index lobby occupancy by destination. Arrival counts immediately, boarding
// removes the rider in the same second. Unfinished waits persist to the horizon.
simulate.destinationGap=function(base,alternative,end){
 const rows=new Map()
 function row(f){
  if(!rows.has(f))rows.set(f,{floor:f,values:new Int32Array(end+1),peak:0})
  return rows.get(f)
 }
 row(0)
 for(const [run,sign] of [[base,-1],[alternative,1]]){
  for(const rider of run.history){
   if(rider.t>end)continue
   for(const f of [0,rider.f]){
    const values=row(f).values
    values[rider.t]+=sign
    if(rider.boarded!=null&&rider.boarded<=end)values[rider.boarded]-=sign
   }
  }
 }
 for(const r of rows.values()){
  for(let t=1;t<=end;t++){
   r.values[t]+=r.values[t-1]
   if(Math.abs(r.values[t])>Math.abs(r.values[r.peak]))r.peak=t
  }
 }
 return [...rows.values()].sort((a,b)=>a.floor-b.floor)
}

// Compare one rider across identical arrival streams. An unfinished wait can
// still overtake the longest completed wait, so do not rank partial histories.
simulate.longestRider=function(histories,selected){
 const history=histories[selected]
 if(!history?.length||history.some(p=>p.boarded==null))return null
 const rider=history.reduce((a,b)=>b.boarded-b.t>a.boarded-a.t?b:a)
 const matches=histories.map(rows=>rows.find(p=>p.id===rider.id&&p.t===rider.t&&p.f===rider.f))
 if(matches.some(p=>p?.boarded==null))return null
 return {id:rider.id,floor:rider.f,arrival:rider.t,boards:matches.map(p=>p.boarded)}
}

// Lobby arrival stands in for a call. The two runs share passenger IDs.
simulate.riderJourney=function(runs,id,mode){
 const pair=runs.map(run=>run.history.find(p=>p.id===id))
 if(pair.some(p=>!p||p.boarded==null||p.delivered==null||p.car==null))return null
 if(pair[0].f!==pair[1].f||pair[0].t!==pair[1].t)return null
 const waits=pair.map(p=>p.boarded-p.t)
 return {...pair[mode],waits,extra:waits[0]-waits[1]}
}
