// One dispatch engine for the replays, the departure planner and the campus views.
// Car B takes the robot to floor 9 and car C takes freight to floor 14. Times are seconds after 08:00.
const defaultTrips={robot:60,freight:150}
const tripJobs={
 robot:{car:1,job:'로봇',floor:9,load:8,unload:12},
 freight:{car:2,job:'화물',floor:14,load:20,unload:35}
}
function dispatch({n,seed,zoned,skew=false,limit=3600,pauseA=false,robot=null,freight=null},each){
 if(!Number.isInteger(limit)||limit<600||limit>3600)throw new RangeError('Expected 600–3600 seconds')
 for(const due of [robot,freight])if(due!==null&&(!Number.isInteger(due)||due<0||due>3600))throw new RangeError('Expected a departure within 0–3600 seconds')
 let random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
 let people=Array.from({length:n},(_,id)=>({id,t:Math.floor(random()*300),f:2+Math.floor(random()*(skew?7:15))})).sort((a,b)=>a.t-b.t)
 let cars=[0,1,2].map(()=>({f:1,next:0,stops:[],load:[],job:''}))
 const trips=Object.fromEntries(Object.entries({robot,freight}).map(([name,due])=>[name,due===null?null:{due,start:null,arrive:null,back:null}]))
 const live={people,cars,trips,q:[],arrived:0,boarded:0,done:0,exits:Array(17).fill(0),last:null}
 for(let t=0;t<=limit;t++){
  while(live.arrived<n&&people[live.arrived].t===t)live.q.push(people[live.arrived++])
  cars.forEach((c,k)=>{
   if(t<c.next)return
   const name=['','robot','freight'][k],spec=tripJobs[name],trip=trips[name]
   if(c.stops.length){
    let dest=c.stops[0]
    c.f+=Math.sign(dest-c.f)
    if(c.f!==dest){c.next=t+2;return}
    c.stops.shift()
    if(dest!==1){
     let before=c.load.length
     for(const p of c.load)if(p.f===dest)p.delivered=t
     c.load=c.load.filter(p=>p.f!==dest)
     c.off=before-c.load.length
     live.exits[dest]+=c.off
     live.done+=c.off
     if(c.off)live.last=t
     if(c.job)trip.arrive=t
     c.next=t+2+(c.job?spec.unload:4)
     return
    }
    if(c.job)trip.back=t
    c.job=''
   }
   // Finish existing trips, then withhold new A-car dispatches until 08:03.
   if(pauseA&&k===0&&t>=60&&t<180)return
   if(trip&&trip.start===null&&t>=trip.due){
    trip.start=t
    c.job=spec.job
    c.stops=[spec.floor,1]
    c.next=t+spec.load+2
   }else if(live.q.length){
    let order=live.q
    if(zoned){
     let low=k===0||(k===2&&order[0].f<=8)
     let rank=p=>t-p.t>=75?0:(p.f<=8)===low?1:2
     order=order.slice().sort((a,b)=>rank(a)-rank(b))
    }
    c.load=order.slice(0,10)
    for(const p of c.load)p.boarded=t
    live.q=live.q.filter(p=>p.boarded===undefined)
    live.boarded+=c.load.length
    c.stops=[...new Set(c.load.map(p=>p.f).sort((a,b)=>a-b)),1]
    c.next=t+7
   }
  })
  each?.(t,live)
  if(t>=600&&live.done===n&&Object.values(trips).every(x=>!x||x.back!==null))break
 }
 return live
}

function simulate(n,seed,zoned,service=true,skew=false,limit=600,pauseA=false,plan=defaultTrips){
 const {robot=null,freight=null}=service?plan:{}
 let frames=[],wait=[],sorted=[]
 const live=dispatch({n,seed,zoned,skew,limit,pauseA,robot,freight},(t,{people,cars,q,arrived,done,exits})=>{
  if(wait.length!==arrived-q.length){
   wait=[]
   for(let i=0;i<arrived;i++)if(people[i].boarded!==undefined)wait.push(people[i].boarded-people[i].t)
   sorted=wait.slice().sort((a,b)=>a-b)
  }
  let bins=[0,0,0,0]
  wait.forEach(w=>bins[Math.min(3,Math.floor(w/30))]++)
  let cabins=cars.map(c=>{
   let target=c.stops[0],remaining=c.next-t
   let dwell=remaining>2
   let phase=!target?'대기':dwell?(c.f===1?(c.job?'상차':'탑승'):(c.job?'하역':'하차')):target===1?'복귀':'상승'
   let position=c.f+(target&&remaining===1?Math.sign(target-c.f)*0.5:0)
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
simulate.directTime=name=>tripJobs[name].load+2*(tripJobs[name].floor-1)
simulate.outcome=function({n,seed=42,zoned,skew=false,robot=null,freight=null}){
 const {people,trips,done,last}=dispatch({n,seed,zoned,skew,robot,freight})
 const waits=people.filter(p=>p.boarded!==undefined).map(p=>p.boarded-p.t).sort((a,b)=>a-b)
 const complete=done===n
 for(const trip of Object.values(trips))if(trip)trip.late=trip.start===null?null:trip.start-trip.due
 return {complete,cleared:complete&&n?last:null,...trips,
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

// Departure grid from 08:00 until the lobby has cleared under either policy, in 15, 30 or 60 second steps.
simulate.departures=function({n,seed=42,skew=false}){
 const cleared=Math.max(...[false,true].map(zoned=>simulate.outcome({n,seed,skew,zoned}).cleared??0))
 const step=[15,30,60].find(s=>cleared/s<=48)??60
 const end=Math.min(3300,(Math.floor(cleared/step)+3)*step)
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
