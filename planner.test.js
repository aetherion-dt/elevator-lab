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
for(const bad of [-1,1.5,3601,NaN])assert.throws(()=>simulate.outcome({n:180,zoned:false,robot:bad}),RangeError)

console.log('planner ok')
