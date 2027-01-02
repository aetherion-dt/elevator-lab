const simulate=require('./model'),assert=require('node:assert/strict')
for(let n of [0,180,450,900])for(let z of [false,true]){
 let run=simulate(n,42,z)
 assert.deepEqual(run,simulate(n,42,z))
 for(let s of run){
  assert.equal(s.arr,s.q+s.board)
  assert.equal(s.board,s.bins.reduce((a,b)=>a+b))
  assert.equal(s.board,s.done+s.cars.reduce((a,c)=>a+(parseInt(c[1])||0),0))
  for(let [f,l] of s.cars)assert(f>=1&&f<=16&&!(parseInt(l)>10))
 }
 for(let job of ['로봇','화물'])assert(run.some(s=>s.cars.some(c=>c[1]===job)))
 let {q,p95,bins}=run.at(-1)
 if(n===900)assert(q>0)
 console.log(n,z,q,p95,bins)
}
assert(!simulate(180,42,true,false).some(s=>s.cars.some(c=>!c[1].endsWith('명'))))

for(const zoned of [false,true]){
 const run=simulate(900,42,zoned)
 const {board,q,p95,bins}=run.at(-1)
 assert.deepEqual([board,q,p95,bins],zoned?[188,712,517,[8,15,15,150]]:[178,722,512,[8,10,20,140]])
 for(const job of ['로봇','화물']){
  const trip=run.flatMap(s=>s.cabins.filter(c=>c.job===job))
  assert.deepEqual([...new Set(trip.map(c=>c.phase))],['상차','상승','하역','복귀'])
  assert.equal(trip.filter(c=>c.phase==='하역').length,job==='로봇'?12:35)
 }
 for(const [t,s] of run.entries()){
  assert.equal(s.t,t)
  assert.equal(s.arr,s.q+s.cabins.reduce((n,c)=>n+c.count,0)+s.done)
  assert.equal(s.done,s.exits.reduce((a,b)=>a+b))
  for(const [i,c] of s.cabins.entries()){
   assert(c.position>=1&&c.position<=16)
   if(c.job)assert.equal(c.count,0)
   const delta=c.count-(run[t-1]?.cabins[i].count??0)
   if(delta>0)assert(c.phase==='탑승'&&c.position===1)
   if(delta<0)assert(c.phase==='하차'&&c.off===-delta&&c.position>1)
  }
 }
}

// Reconstruct each cohort independently from passenger timestamps.
for(const n of [0,180,450,900]){
 const runs=[false,true].map(z=>simulate(n,42,z))
 const inputs=run=>run.history.map(({id,t,f})=>[id,t,f])
 assert.deepEqual(inputs(runs[0]),inputs(runs[1]))
 for(const [policy,run] of runs.entries()){
  assert.equal(run.history.length,n)
  assert.equal(new Set(run.history.map(p=>p.id)).size,n)
  for(const p of run.history){
   if(p.boarded!=null)assert(p.boarded>=p.t)
   if(p.delivered!=null)assert(p.delivered>p.boarded)
  }
  for(const s of run){
   const all=[],boarded=[]
   let delivered=0
   for(const p of run.history){
    if(p.t>s.t)continue
    const on=p.boarded<=s.t
    const seconds=(on?p.boarded:s.t)-p.t
    all.push(seconds)
    if(on)boarded.push(seconds)
    if(p.delivered<=s.t)delivered++
   }
   const percentile=a=>a.sort((a,b)=>a-b)[Math.ceil(95*a.length/100)-1]??'–'
   const riding=s.cabins.reduce((sum,c)=>sum+c.count,0)
   assert.deepEqual([s.arr,s.q,riding,s.done,s.board],
    [all.length,all.length-boarded.length,boarded.length-delivered,delivered,boarded.length])
   assert.equal(s.lower95,percentile(all))
   assert.equal(s.p95,percentile(boarded))
   if(!s.q)assert.equal(s.lower95,s.p95)
  }
  if(n===900)assert.equal(run.at(-1).lower95,[519,518][policy])
 }
}

// The extended run must preserve every original frame without new arrivals.
for(const zoned of [false,true]){
 const run=limit=>simulate(900,42,zoned,true,false,limit)
 const full=run(3600),cut=run(1200)
 assert.deepEqual(full.slice(0,601),run(600).slice())
 assert.deepEqual(full.slice(0,1201),cut.slice())
 assert.equal(cut.drain.complete,false)
 assert.equal(cut.drain.final95,null)
 assert.equal(cut.drain.lastDelivery,null)
 assert(cut.at(-1).q>0)
 assert.equal(full.drain.complete,true)
 assert.equal(full.drain.lastDelivery,zoned?2842:2881)
 assert.equal(full.drain.final95,zoned?2357:2405)
 const waits=full.history.map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 assert.equal(waits[854],full.drain.final95)
 assert.equal(full.at(-1).done,900)
 assert.equal(new Set(full.history.map(p=>p.id)).size,900)
 for(const p of full.history)assert(p.t<300&&p.t<=p.boarded&&p.boarded<p.delivered)
 for(const s of full.slice(600)){
  const onboard=s.cabins.reduce((sum,c)=>sum+c.count,0)
  assert.equal(s.arr,900)
  assert.equal(s.q+onboard+s.done,900)
  assert.equal(s.board,s.done+onboard)
  assert.equal(s.done,s.exits.reduce((a,b)=>a+b))
  assert(s.lower95<=full.drain.final95)
 }
 const riding=run(full.length-2)
 assert(!riding.drain.complete&&riding.at(-1).q===0)
 assert.equal(riding.drain.final95,full.drain.final95)
 assert.throws(()=>run(3601),RangeError)
 console.log(zoned,cut.at(-1).q,cut.at(-1).board-cut.at(-1).done,full.drain)
}

// Arrivals exactly at restoration belong only to the later cohort.
const boundaryRiders=[119,120,179,180,239,240].map(t=>({t,boarded:t+20}))
assert.equal(simulate.tailWindow(boundaryRiders,120).n,2)
assert.equal(simulate.tailWindow(boundaryRiders,180).n,2)
assert.equal(simulate.tailWindow([{t:180}],180).mean,null)
assert.equal(simulate.tailWindow([],180).p95,null)
for(const z of [false,true]){
 const normal=simulate.recoveryRun(180,z,false),paused=simulate.recoveryRun(180,z,true)
 assert.deepEqual(normal.history.map(p=>[p.t,p.f]),paused.history.map(p=>[p.t,p.f]))
 assert(!paused.slice(60,180).some(s=>s.cabins[0].phase==='탑승'))
 assert.equal(paused[180].cabins[0].phase,'탑승')
 for(const r of [normal,paused]){
  assert.equal(r.at(-1).done,180)
  const tail=[120,180].map(t=>simulate.tailWindow(r.history,t))
  assert.deepEqual(tail.map(s=>[s.n,s.k]),[[41,3],[42,3]])
  assert.deepEqual(tail.map(s=>Math.round(s.mean*3)),r===normal?(z?[421,624]:[548,667]):(z?[566,696]:[616,725]))
 }
}

for(const zone of [false,true])for(const paused of [true,false]){
 const frames=simulate.recoveryRun(180,zone,paused)
 const changes=[]
 for(let t=0;t<frames.length;t++){
  const f=simulate.queueFlow(frames,t)
  assert.equal(f.change,f.arrivals-f.boarded)
  assert.equal(f.initial,frames[Math.max(0,t-30)].q)
  if(t>=30)changes.push(frames[t].q-frames[t-30].q)
 }
 const [rise,fall]=simulate.queueExtremes(frames)
 assert.equal(rise.to,30+changes.indexOf(Math.max(...changes)))
 assert.equal(fall.to,30+changes.indexOf(Math.min(...changes)))
 assert.equal(simulate.queueFlow(frames,frames.length+30).change,0)
 if(!zone&&paused)assert.deepEqual([rise.to,rise.change,fall.to,fall.change],[230,25,374,-30])
}
assert.deepEqual(simulate.queueExtremes(Array(31).fill({arr:0,board:0,q:0})),[null,null])

// Robot route links and exact phase boundaries
{
 const input={lang:'ko',job:'delivery',fromFloor:1,toFloor:2,waitSec:5,rideSec:10}
 const trip=patch=>simulate.robotTrip(new URLSearchParams({...input,...patch}))
 const route=trip()
 assert.deepEqual(route.marks,[0,5,6,14,15])
 assert.deepEqual(route.marks.map(t=>route.sample(t).phase),[0,1,2,3,4])
 assert.equal(route.sample(10).level,1.5)
 assert.equal(route.sample(5.5).horizontal,-.5)
 assert.equal(route.sample(14.5).horizontal,.5)
 assert.equal(route.sample(16).level,2)
 for(const job of ['patrol','cleaning','delivery'])for(const lang of ['ja','ko','en']){
  const down=trip({fromFloor:100,toFloor:1,waitSec:0,rideSec:1,lang,job})
  assert.equal(down.sample(0).phase,1)
  assert.ok(Math.abs(down.sample(.5).level-50.5)<1e-8)
  assert.equal(down.sample(1).level,1)
 }
 assert.equal(trip({waitSec:3600,rideSec:3600}).total,7200)
 for(const patch of [{lang:'es'},{job:'other'},{fromFloor:0},{toFloor:101},{toFloor:1},
  {rideSec:0},{waitSec:-1},{rideSec:3601},{waitSec:3601},{rideSec:'2.2'},{waitSec:'1e2'},{fromFloor:' 2'}])
  assert.equal(trip(patch),null)
 for(const key of ['fromFloor','toFloor','job','rideSec','waitSec']){
  const params=new URLSearchParams(input)
  params.delete(key)
  assert.equal(simulate.robotTrip(params),null)
  params.append(key,input[key]);params.append(key,input[key])
  assert.equal(simulate.robotTrip(params),null)
 }
}

// A waiting robot can defer exactly one pickup to waiting passengers.
for(const zoned of [false,true]){
 const replay=yieldOnce=>simulate(180,42,zoned,true,false,3600,false,{robot:60,freight:150,yieldOnce})
 const normal=replay(false),deferred=replay(true)
 const trip=deferred.trips.robot,t=normal.trips.robot.start
 assert.equal(trip.yieldAt,t)
 assert.equal(trip.yieldCount,10)
 assert.deepEqual(normal.slice(0,t),deferred.slice(0,t))
 assert.equal(normal[t].q-deferred[t].q,10)
 assert.equal(deferred[t].cabins[1].count,10)
 assert.equal(deferred[trip.start].cabins[1].job,'로봇')
 const exits=deferred.slice(t,trip.start).filter((s,i)=>s.cabins[1].off&&!deferred[t+i-1].cabins[1].off)
 assert.equal(exits.length,trip.yieldStops)
 assert.equal(exits.reduce((n,s)=>n+s.cabins[1].off,0),10)
 assert.equal(deferred.at(-1).done,180)
 assert.ok(deferred.every(s=>s.arr===s.q+s.board&&s.board===s.done+s.cabins.reduce((n,c)=>n+c.count,0)))
 if(!zoned)assert.deepEqual([t,normal[t].q,deferred[t].q,trip.start,trip.yieldStops,exits[0].t],[144,39,29,233,7,157])
}
assert.deepEqual(simulate(0,42,false,true,false,600,false,{robot:60,yieldOnce:true}).trips.robot,
 simulate(0,42,false,true,false,600,false,{robot:60}).trips.robot)

// The compact comparison reads both queues at one clock time, including after a shorter replay ends.
{
 const example=yieldOnce=>simulate(180,42,false,true,false,3600,false,{robot:60,freight:150,yieldOnce})
 const base=example(false),alternative=example(true)
 for(const [t,a,b] of [[0,0,0],[144,39,29],[157,42,32]]){
  assert.equal(base[t].q,a)
  assert.equal(alternative[t].q,b)
  assert.equal(simulate.queueDifference(base,alternative,t),b-a)
 }
 assert.equal(simulate.queueDifference([{q:2}],[{q:2},{q:5}],1),3)
 assert.equal(simulate.queueDifference(base,alternative,3600),0)
}

// Count the people physically waiting in the lobby for each destination.
for(const zoned of [false,true]){
 const replay=yieldOnce=>simulate(180,42,zoned,true,false,3600,false,{robot:60,freight:150,yieldOnce})
 const a=replay(false),b=replay(true),last=Math.max(a.length,b.length)-1
 const [all,...floors]=simulate.destinationGap(a,b,last)
 for(let t=0;t<=last;t++){
  assert.equal(all.values[t],simulate.queueDifference(a,b,t))
  assert.equal(floors.reduce((sum,r)=>sum+r.values[t],0),all.values[t])
 }
 for(const row of floors){
  const waiting=(run,t)=>run.history.filter(p=>p.f===row.floor&&p.t<=t&&!(p.boarded<=t)).length
  for(const t of [0,143,144,157,196,row.peak,last])assert.equal(row.values[t],waiting(b,t)-waiting(a,t))
 }
 if(!zoned){
  const f=floors.find(r=>r.floor===15)
  assert.deepEqual([f.peak,f.values[143],f.values[144],f.values[195],f.values[196]],[144,0,-3,-3,0])
 }
}

// Same rider, same arrival stream, different dispatch policies.
for(const outage of [true,false]){
 const histories=[false,true].map(zone=>simulate.recoveryRun(180,zone,outage).history)
 for(const i of [0,1]){
  const r=simulate.longestRider(histories,i)
  assert.deepEqual(r,{id:71,floor:2,arrival:291,boards:outage?[631,607]:[612,567]})
  assert.equal(r.boards[i]-r.arrival,Math.max(...histories[i].map(p=>p.boarded-p.t)))
 }
}
const riderFixture={id:0,t:10,f:2,boarded:10}
assert.equal(simulate.longestRider([[],[]],0),null)
assert.equal(simulate.longestRider([[riderFixture],[{...riderFixture,id:2}]],0),null)
assert.equal(simulate.longestRider([[{...riderFixture,boarded:null}],[riderFixture]],0),null)
assert.deepEqual(simulate.longestRider([[riderFixture],[riderFixture]],0).boards,[10,10])

// Trace boarding assignment through the last in-car frame and the exit.
for(const zone of [false,true]){
 const runs=[true,false].map(outage=>simulate.recoveryRun(180,zone,outage))
 for(const [mode,run] of runs.entries()){
  const journey=simulate.riderJourney(runs,71,mode)
  assert.equal(journey.extra,zone?40:19)
  assert.equal(journey.car,!zone&&mode===1?0:2)
  assert.equal(journey.delivered,journey.boarded+7)
  assert.equal(run[journey.boarded].cabins[journey.car].position,1)
  assert.equal(run[journey.delivered].cabins[journey.car].position,journey.f)
  assert.ok(run[journey.delivered].cabins[journey.car].off>0)
  assert.equal(run.history.filter(p=>p.car===0&&p.boarded>=60&&p.boarded<180).length,mode?10:0)
  for(const frame of run){
   const loads=frame.cabins.map(()=>0)
   for(const rider of run.history)if(rider.boarded<=frame.t&&frame.t<rider.delivered)loads[rider.car]++
   assert.deepEqual(loads,frame.cabins.map(c=>c.count))
  }
 }
 assert.equal(simulate.riderJourney(runs,-1,0),null)
}
const unfinished={history:[{id:1,t:0,f:2,car:0,boarded:2}]}
assert.equal(simulate.riderJourney([unfinished,unfinished],1,0),null)
