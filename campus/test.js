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

// Freight is a single reservation. A pending wait must never become a final gap.
for(const zoned of [false,true]){
 const run=simulate(900,42,zoned)
 const at=t=>simulate.waitComparison(run,t)
 const start=zoned?225:172
 assert.equal(at(149).freight,null)
 assert.equal(at(150).freight,0)
 assert.equal(at(start-1).gap,null)
 assert.equal(at(start).freight,start-150)
 assert.equal(at(start).gap,at(start).mean-(start-150))
 assert.equal(at(600).gap.toFixed(1),zoned?'190.4':'262.8')
 for(const s of run){
  const w=at(s.t)
  const values=run.history.filter(p=>p.t<=s.t).map(p=>Math.min(s.t,p.boarded??Infinity)-p.t)
  assert.equal(w.longest?.seconds,values.length?Math.max(...values):undefined)
 }
}
const idle=simulate.waitComparison(simulate(0,42,false,false),600)
assert.deepEqual([idle.mean,idle.longest,idle.freight,idle.gap,idle.enabled],[null,null,null,null,false])

// Changing only the robot reservation preserves the passenger stream.
for(const zoned of [false,true]){
 const base=simulate(180,42,zoned)
 const delayed=simulate(180,42,zoned,true,false,600,300)
 assert.deepEqual(base,simulate(180,42,zoned,true,false,600,60))
 const inputs=r=>r.history.map(({id,t,f})=>[id,t,f])
 assert.deepEqual(inputs(base),inputs(delayed))
 assert.equal(delayed.findIndex(s=>s.cabins[1].job==='로봇'),zoned?310:326)
 for(const s of delayed)assert.equal(s.arr,s.q+s.done+s.cabins.reduce((n,c)=>n+c.count,0))
 assert.deepEqual(simulate.destination(base,9),{count:10,waiting:0,mean:zoned?97:127.2})
 assert.equal(simulate.destination(delayed,9).mean,zoned?92.3:114.4)
 assert.deepEqual(simulate.destination(simulate(180,42,zoned,true,true),9),{count:0,waiting:0,mean:null})
 const full=simulate(900,42,zoned,true,false,3600)
 const floors=Array.from({length:15},(_,i)=>simulate.destination(full,i+2))
 assert.equal(floors.reduce((n,f)=>n+f.waiting,0),full[600].q)
 assert.equal(floors.reduce((n,f)=>n+f.count,0),900)
}
assert.throws(()=>simulate(180,42,false,true,false,600,301),RangeError)

// Field cancellation removes only the robot job.
const cancelled=simulate(180,42,false,true,false,600,null)
assert(!cancelled.some(s=>s.cabins.some(c=>c.job==='로봇')))
assert(cancelled.some(s=>s.cabins[2].job==='화물'))
for(const s of cancelled)assert.equal(s.arr,s.q+s.done+s.cabins.reduce((a,c)=>a+c.count,0))

const peak=require('./peak')
for(const [key,n,expected] of [['A',456,[268,256]],['B',744,[580,494]],['C',1128,[1086,845]]]){
 const pair=[peak(key,false),peak(key,true)]
 const input=r=>r.people.map(p=>[p.id,p.arrival,p.floor])
 assert.deepEqual(input(pair[0]),input(pair[1]))
 for(const [i,r] of pair.entries()){
  assert.deepEqual(r,peak(key,!!i))
  assert.equal(r.p95,expected[i])
  assert.equal(r.people.length,n)
  assert.deepEqual(r.trips.flatMap(t=>t.ids).sort((a,b)=>a-b),Array.from({length:n},(_,j)=>j))
  const busy=Array(r.banks*3).fill(0)
  for(const t of r.trips){
   assert(t.ids.length>0&&t.ids.length<=16&&busy[t.car]<=t.t)
   busy[t.car]=t.back
   if(t.car===r.robot.car)assert(t.back<=r.robot.start||t.t>=r.robot.start+20+4*(r.top-1))
  }
  assert(r.robot.start>=60)
  assert(r.people.every(p=>p.wait>=0&&p.board<p.exit&&p.arrival<300))
  assert.equal(r.floors.reduce((a,f)=>a+f.waiting,0),r.waiting)
  // Zones cover every floor once and repeat the figures of the people they serve.
  assert.deepEqual(r.zones.flatMap(z=>Array.from({length:z.to-z.from+1},(_,j)=>z.from+j)),r.floors.map(f=>f.floor))
  for(const z of r.zones){
   const waits=r.people.filter(p=>p.floor>=z.from&&p.floor<=z.to).map(p=>p.wait).sort((a,b)=>a-b)
   assert.equal(waits.length,24*(z.to-z.from+1))
   assert.equal(z.p95,waits[Math.ceil(.95*waits.length)-1])
   assert.equal(z.max,waits.at(-1))
   assert(Math.abs(z.mean-waits.reduce((a,b)=>a+b)/waits.length)<1e-9)
  }
  if(i)for(const t of r.trips){
   const served=r.zones[Math.floor(t.car/3)]
   assert(t.ids.every(id=>{const f=r.people.find(p=>p.id===id).floor;return f>=served.from&&f<=served.to}))
  }
  console.log(key,i,r.p95,r.max,r.full,r.trips.length,r.robot.delay,r.waiting)
 }
}

// The tall building page states that zoning helps the lowest zone most and the top zone least.
for(const [key,first,last] of [['A',-180,-10],['B',-417,0],['C',-879,-61]]){
 const [shared,zoned]=[peak(key,false),peak(key,true)]
 const change=zoned.zones.map((z,i)=>z.p95-shared.zones[i].p95)
 assert.deepEqual([change[0],change.at(-1)],[first,last])
 assert.equal(Math.min(...change),change[0])
 assert.equal(Math.max(...change),change.at(-1))
}

// The high-rise page pools 21 mornings. Waits come from every passenger, counts are averages per morning.
assert.deepEqual(peak.staff.map(peak.arrivals),[5,24])
assert.equal(peak.seeds.length,21)
for(const key of ['A','C'])for(const staff of peak.staff)for(const zoned of [false,true]){
 const runs=peak.seeds.map(seed=>peak(key,zoned,seed,peak.arrivals(staff))),pool=peak.pooled(key,zoned,staff),everyone=runs.flatMap(r=>r.people)
 const measure=list=>{const w=list.map(p=>p.wait).sort((a,b)=>a-b);return [w.reduce((a,b)=>a+b,0)/w.length,w[Math.ceil(.95*w.length)-1],w.at(-1)]}
 assert.equal(pool.count,(pool.top-1)*peak.arrivals(staff))
 assert.equal(everyone.length,21*pool.count)
 assert.deepEqual([pool.mean,pool.p95,pool.max],measure(everyone))
 for(const f of [2,pool.top]){const {mean,p95,max}=pool.floors[f-2];assert.deepEqual([mean,p95,max],measure(everyone.filter(p=>p.floor===f)))}
 for(const z of pool.zones)assert.deepEqual([z.mean,z.p95,z.max],measure(everyone.filter(p=>p.floor>=z.from&&p.floor<=z.to)))
 assert(Math.abs(pool.waiting*21-everyone.filter(p=>p.board>600).length)<1e-6)
}
// With 40 people per floor the lifts can carry the arrivals, everyone boards by 08:10 and sharing all lifts is quicker. With 200 per floor zoning is.
for(const key of ['A','B','C']){
 const [quiet,busy]=peak.staff.map(staff=>[false,true].map(zoned=>peak.pooled(key,zoned,staff)))
 const lifts=require('../model').roundTrip({top:quiet[0].top,lifts:quiet[0].banks*3,capacity:16,travel:2,stop:4,lobby:5,transfer:0}).five
 assert(quiet[0].count<=lifts&&busy[0].count>1.5*lifts,key+' '+lifts)
 assert.deepEqual(quiet.map(r=>r.waiting),[0,0])
 assert(quiet[0].mean<quiet[1].mean&&quiet[0].p95<quiet[1].p95)
 assert(quiet[1].zones[0].p95<quiet[0].zones[0].p95)
 assert(busy[1].mean<busy[0].mean&&busy[1].p95<busy[0].p95)
}
assert.deepEqual(peak.staff.map(staff=>[false,true].map(zoned=>{const r=peak.pooled('C',zoned,staff);return [Math.round(r.mean),r.p95,Math.round(r.waiting)]})),[[[28,74,0],[50,152,0]],[[564,1082,688],[346,855,405]]])
// Arrivals per floor from which zoning gives the shorter average.
assert.deepEqual(['A','B','C'].map(key=>Array.from({length:24},(_,i)=>i+1).find(each=>{
 const [a,b]=[false,true].map(zoned=>{const w=peak.seeds.flatMap(seed=>peak(key,zoned,seed,each).people.map(p=>p.wait));return w.reduce((x,y)=>x+y,0)/w.length})
 return b<a
})),[13,10,7])

// Averages over 21 mornings start with the replayed one and count every passenger once.
for(const zoned of [false,true]){
 const mornings=simulate.mornings({n:180,zoned}),run=simulate(180,42,zoned,true,false,3600)
 assert.equal(mornings.length,21)
 assert.deepEqual(mornings[0].map(p=>[p.id,p.t,p.f,p.boarded,p.delivered]),run.history.map(p=>[p.id,p.t,p.f,p.boarded,p.delivered]))
 assert.notDeepEqual(mornings[1].map(p=>p.t),mornings[0].map(p=>p.t))
 const floors=Array.from({length:15},(_,i)=>simulate.floorTime(mornings,i+2)),all=mornings.flat()
 assert.equal(floors.reduce((n,f)=>n+f.count,0),21*180)
 const wait=all.reduce((n,p)=>n+p.boarded-p.t,0)
 assert(Math.abs(floors.reduce((n,f)=>n+f.wait*f.count,0)-wait)<1e-6)
 for(const f of floors)assert(f.low<=f.wait+f.ride&&f.wait+f.ride<=f.high)
 // One morning suggests a worst floor. Over 21 mornings waits barely depend on the floor and rides do.
 const spread=list=>Math.max(...list)-Math.min(...list),today=floors.map(f=>simulate.floorTime([mornings[0]],f.floor).wait)
 assert(spread(today)>75&&spread(floors.map(f=>f.wait))<25)
 assert(floors.every((f,i)=>!i||f.ride>floors[i-1].ride-3))
 const arrivals=simulate.arrivalTimes(mornings)
 assert.equal(arrivals.length,10)
 assert.equal(arrivals.reduce((n,a)=>n+a.count,0),21*180)
 assert(arrivals.at(-1).wait>4*arrivals[0].wait)
 // The lobby total equals the queue added up second by second.
 for(const until of [60,300,600])assert.equal(simulate.lobbyTime(run.history,until),run.slice(0,until).reduce((n,s)=>n+s.q,0))
}
assert.deepEqual(simulate.floorTime(simulate.mornings({n:180,zoned:false,skew:true}),9),{floor:9,count:0,wait:null,ride:null,low:null,high:null})
