const simulate=require('./model'),assert=require('node:assert/strict')

// Rebuild every planner figure from the passenger timestamps of the matching full replay.
for(const n of [180,450,900])for(const zoned of [false,true])for(const [robot,freight] of [[60,150],[405,150],[0,0],[null,150],[600,null],[null,null]]){
 const run=simulate(n,42,zoned,true,false,3600,false,{robot,freight}),out=simulate.outcome({n,zoned,robot,freight})
 const waits=run.history.map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 assert.equal(out.complete,true)
 assert.equal(out.mean,waits.reduce((a,b)=>a+b,0)/n)
 assert.equal(out.p95,run.drain.final95)
 assert.equal(out.longest,waits.at(-1))
 assert.equal(out.cleared,run.drain.lastDelivery)
 for(const [name,due] of [['robot',robot],['freight',freight]]){
  const spec=simulate.tripJobs[name],trip=run.trips[name]
  if(due===null){
   assert.equal(trip,null)
   assert.equal(out[name],null)
   assert(!run.some(s=>s.cabins.some(c=>c.job===spec.job)))
   continue
  }
  const {start,arrive,back,late}=out[name]
  assert.deepEqual([start,arrive,back],[trip.start,trip.arrive,trip.back])
  assert.equal(late,start-due)
  assert.equal(arrive-start,simulate.directTime(name))
  // The replay shows the same trip: loading at the start, unloading from the arrival, empty until back.
  const car=t=>run[t].cabins[spec.car]
  assert.equal(car(start).phase,'상차')
  assert.equal(car(arrive).phase,'하역')
  assert.equal(car(arrive).position,spec.floor)
  assert.notEqual(car(arrive-1).phase,'하역')
  assert.equal(run.filter(s=>s.cabins[spec.car].job===spec.job).length,back-start)
 }
 // The replay ends only when passengers are out and every requested trip is back.
 assert.equal(run.at(-1).done,n)
 for(const trip of Object.values(run.trips))if(trip)assert(trip.back<=run.length-1)
}

// The default run is the 08:01:00 robot and 08:02:30 freight plan.
for(const zoned of [false,true])assert.deepEqual(simulate(180,42,zoned),simulate(180,42,zoned,true,false,600,false,{robot:60,freight:150}))
assert.deepEqual(simulate(180,42,true,false),simulate(180,42,true,true,false,600,false,{robot:null,freight:null}))

for(const n of [180,450,900])for(const skew of [false,true]){
 const times=simulate.departures({n,skew}),step=times[1]
 assert.equal(times[0],0)
 assert([15,30,60].includes(step)&&times.length<=60)
 times.forEach((t,i)=>assert.equal(t,i*step))
 for(const zoned of [false,true]){
  const plan={n,zoned,skew,robot:60,freight:150}
  // The last departures leave after the lobby has cleared, so the chart always reaches a quiet end.
  assert(times.at(-1)>simulate.outcome({...plan,robot:null,freight:null}).cleared)
  for(const name of ['robot','freight']){
   const {without,rows}=simulate.sweep(plan,name,times)
   assert.equal(without[name],null)
   assert.deepEqual(rows.map(r=>r.due),times)
   for(const r of rows){
    assert(r.late>=0)
    assert.equal(r.arrive,r.due+r.late+simulate.directTime(name))
    assert.equal(r.extra,r.result.mean-without.mean)
    // A departure in the chart opens that exact run.
    assert.deepEqual(r.result,simulate.outcome({...plan,[name]:r.due}))
   }
   // Later requests never arrive earlier.
   rows.slice(1).forEach((r,i)=>assert(r.arrive>=rows[i].arrive))
   assert.equal(rows.at(-1).late,0)
   assert.equal(rows.at(-1).extra,0)
  }
 }
}

// The figures shown when the page opens.
{
 const open=zoned=>simulate.outcome({n:180,zoned,robot:60,freight:150})
 assert.deepEqual([false,true].map(z=>{const o=open(z);return [Math.round(o.mean),o.p95,o.robot.arrive,o.robot.late,o.freight.arrive,o.freight.late]}),
  [[153,274,168,84,202,6],[122,235,164,80,251,55]])
}

// Shaded windows are unbroken and include the limit itself.
{
 const rows=[9,5,5.1,4,null,2,0].map((extra,i)=>({due:i*15,extra}))
 assert.deepEqual(simulate.windows(rows,5),[{first:1,last:1,from:15,to:15},{first:3,last:3,from:45,to:45},{first:5,last:6,from:75,to:90}])
 assert.deepEqual(simulate.windows(rows,-1),[])
}
// Any building: one to eight lifts, up to forty floors, fractional handling times.
const {buildings}=simulate,drain=steps=>{let r;while(!(r=steps.next()).done);return r.value}
const shapes=[...Object.values(buildings),
 {...buildings.mid,top:40,lifts:8,capacity:24,robotFloor:33,freightFloor:20,people:2400},
 {...buildings.low,top:3,lifts:1,capacity:4,robotFloor:3,freightFloor:2,people:200},
 {...buildings.low,top:7,lifts:3,travel:2.3,stop:7.7,transfer:.9,robotFloor:7,freightFloor:7}]
for(const building of shapes)for(const zoned of [false,true])for(const skew of [false,true])for(const [robot,freight] of [[60,150],[75,null],[null,null]]){
 const n=Math.min(300,simulate.arrivals(building))
 const run=simulate(n,43,zoned,true,skew,3600,false,{robot,freight},building),out=simulate.outcome({n,seed:43,zoned,skew,robot,freight,building})
 const waits=run.history.map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 assert.equal(run.history.length,n)
 assert(run.history.every(p=>p.delivered>p.boarded&&p.f>=2&&p.f<=(skew?Math.max(2,Math.floor(building.top/2)):building.top)))
 // The planner skips idle seconds. It must still agree with the replay, which visits every second.
 assert.deepEqual([out.complete,out.mean,out.p95,out.cleared],[true,waits.reduce((a,b)=>a+b,0)/n,run.drain.final95,run.drain.lastDelivery])
 assert.equal(out.waiting,run.history.filter(p=>p.boarded>600).length)
 assert.equal(out.boarded,Math.max(...run.history.map(p=>p.boarded)))
 for(const name of ['robot','freight'])if(out[name])assert.deepEqual([out[name].start,out[name].arrive],[run.trips[name].start,run.trips[name].arrive])
 for(const s of run){
  assert.equal(s.arr,s.q+s.cabins.reduce((sum,c)=>sum+c.count,0)+s.done)
  assert.equal(s.cabins.length,building.lifts)
  for(const c of s.cabins)assert(c.count<=building.capacity&&c.position>=1&&c.position<=building.top)
 }
}

// The planner shows averages of the same 21 mornings with and without the trip.
for(const name of ['robot','freight']){
 const building=buildings.low,n=simulate.arrivals(building),plan={n,zoned:false,building,robot:60,freight:null,[name]:60},times=[0,165,330]
 const steps=[...simulate.across(plan,name,times)],{without,rows}=drain(simulate.across(plan,name,times))
 assert.equal(simulate.seeds.length,21)
 assert.equal(steps.length,21*4)
 assert.equal(steps.at(-1),1)
 rows.forEach((row,i)=>{
  const pairs=simulate.seeds.map(seed=>[times[i],null].map(due=>simulate.outcome({...plan,seed,[name]:due})))
  const mean=pick=>pairs.reduce((sum,p)=>sum+pick(p),0)/21,near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' '+b)
  near(row.extra,mean(([a,b])=>a.mean-b.mean))
  near(row.most,Math.max(...pairs.map(([a,b])=>a.mean-b.mean)))
  near(row.arrive,mean(([a])=>a[name].arrive))
  near(row.late,mean(([a])=>a[name].late))
  near(row.waiting,mean(([a])=>a.waiting))
  near(row.mean-row.extra,without.mean)
 })
}

// Advice: the earliest arrival inside an unbroken minute, judged in the whole seconds the page shows.
{
 const rows=[0,3,5.4,5.6,2,.4,.2,0,0,0].map((extra,i)=>({due:i*15,extra,arrive:100+i*15}))
 assert.equal(simulate.best(rows,0).row.due,75)
 assert.equal(simulate.best(rows,5).row.due,60)
 assert.equal(simulate.best(rows,6).any,true)
 assert.equal(simulate.best(rows.slice(0,5),0).row,null)
}
const advice=(building,name,limit,zoned=false)=>{
 const n=simulate.arrivals(building)
 return simulate.best(drain(simulate.across({n,zoned,building},name,simulate.departures({n,building}))).rows,limit)
}
assert.deepEqual(['low','mid','high'].map(key=>advice(buildings[key],'robot',0).row.due),[330,285,195])
assert(['low','mid','high'].every(key=>advice(buildings[key],'robot',5).any))
assert.equal(advice(buildings.low,'freight',0).row.due,345)

// Small buildings, one lift or few people: a trip after the last passenger delays nobody, so there is always an answer.
// It also holds when the other trip leaves on the same morning.
for(const [top,lifts,people] of [[5,1,100],[8,1,100],[5,1,200],[40,2,30],[3,1,10],[12,2,300]])for(const other of [null,150]){
 const building={...buildings.low,top,lifts,people,robotFloor:Math.min(6,top),freightFloor:Math.min(4,top)},n=simulate.arrivals(building)
 const plan={n,building,robot:null,freight:other}
 for(const zoned of [false,true]){
  const {rows}=drain(simulate.across({...plan,zoned},'robot',simulate.departures(plan))),{row,spans}=simulate.best(rows,0)
  assert(row&&row.extra<.5,[top,lifts,people,other,zoned].join())
  assert(rows.filter(r=>r.due>=rows.at(-1).due-60).every(r=>r.extra===0))
  assert.equal(spans.at(-1).to,rows.at(-1).due)
 }
}

// Theory. With a queue that never empties the lifts carry what the standard up-peak round trip formula predicts.
const compared=Object.entries(buildings).map(([key,b])=>{
 const theory=simulate.roundTrip(b).five,simulated=simulate.saturated(b)
 assert(Math.abs(simulated/theory-1)<.03,key+' '+simulated+' '+theory)
 return [key,simulate.arrivals(b),theory.toFixed(1),simulated.toFixed(1),(100*(simulated/theory-1)).toFixed(1)+'%']
})
console.log(compared.map(x=>x.join(' ')).join('\n'))
for(const building of shapes.slice(4,6))assert(Math.abs(simulate.saturated(building)/simulate.roundTrip(building).five-1)<.05)
{
 // The worked example of the cited paper: 13-person lifts loaded to 80%, 5% losses, an interval of 33.3 s and 14% of 672 people.
 const r=simulate.roundTrip(buildings.mid,10.4),interval=r.seconds*1.05/5
 assert(Math.abs(interval/33.3-1)<.05,String(interval))
 assert(Math.abs(300*10.4/interval/672/.14-1)<.05)
 console.log('published interval 33.3 s, formula '+interval.toFixed(1)+' s')
}
// Only the overload example receives more people than its lifts can carry.
assert.deepEqual(Object.keys(buildings).filter(key=>simulate.arrivals(buildings[key])>simulate.saturated(buildings[key])),['overload'])

for(const bad of [-1,1.5,3601,NaN])assert.throws(()=>simulate.outcome({n:180,zoned:false,robot:bad}),RangeError)

console.log('planner ok')
