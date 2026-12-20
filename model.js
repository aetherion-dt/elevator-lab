function simulate(n,seed,zoned,service=true,skew=false,limit=600){
 if(!Number.isInteger(limit)||limit<600||limit>3600)throw new RangeError('Expected 600–3600 seconds')
 let random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
 let people=Array.from({length:n},(_,id)=>({id,t:Math.floor(random()*300),f:2+Math.floor(random()*(skew?7:15))})).sort((a,b)=>a.t-b.t)
 let cars=[0,1,2].map(()=>({f:1,next:0,stops:[],load:[],job:''}))
 let exits=Array(17).fill(0)
 let frames=[],q=[],i=0,wait=[],done=0
 let sorted=[]
 for(let t=0;t<=limit;t++){
  while(i<n&&people[i].t===t) q.push(people[i++])
  cars.forEach((c,k)=>{
   if(t<c.next)return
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
     exits[dest]+=c.off
     done+=c.off
     c.next=t+2+(c.job==='화물'?35:c.job?12:4)
     return
    }
    c.job=''
   }
   if(service&&((k===1&&t>=60&&!c.robot)||(k===2&&t>=150&&!c.freight))){
    c.robot=c.freight=true
    c.job=k===1?'로봇':'화물'
    c.stops=[k===1?9:14,1]
    c.next=t+(k===1?8:20)+2
   }else if(q.length){
    let order=q.slice()
    if(zoned){
     let low=k===0||(k===2&&q[0].f<=8)
     let rank=p=>t-p.t>=75?0:(p.f<=8)===low?1:2
     order.sort((a,b)=>rank(a)-rank(b))
    }
    c.load=order.slice(0,10)
    q=q.filter(p=>!c.load.includes(p))
    for(const p of c.load){
     p.boarded=t
     wait.push(p.boarded-p.t)
    }
    c.stops=[...new Set(c.load.map(p=>p.f).sort((a,b)=>a-b)),1]
    c.next=t+7
   }
  })
  if(sorted.length!==wait.length)sorted=wait.slice().sort((a,b)=>a-b)
  // Unfinished waits can only grow. Include only passengers already present.
  const observed=q.length?sorted.concat(q.map(p=>t-p.t)).sort((a,b)=>a-b):sorted
  const lower95=observed[Math.ceil(i*.95)-1]??'–'
  let bins=[0,0,0,0]
  wait.forEach(w=>bins[Math.min(3,Math.floor(w/30))]++)
  let cabins=cars.map(c=>{
   let target=c.stops[0],remaining=c.next-t
   let dwell=remaining>2
   let phase=!target?'대기':dwell?(c.f===1?(c.job?'상차':'탑승'):(c.job?'하역':'하차')):target===1?'복귀':'상승'
   let position=c.f+(target&&remaining===1?Math.sign(target-c.f)*0.5:0)
   return {position,phase,job:c.job,count:c.load.length,off:phase==='하차'?c.off:0}
  })
  frames.push({t,lower95,cabins,exits:exits.slice(),cars:cars.map(c=>[c.f,c.job||c.load.length+'명',c.stops.length]),q:q.length,done,bins,p95:sorted[Math.ceil(wait.length*.95)-1]??'–',board:wait.length,arr:i})
  if(t>=600&&done===n)break
 }
 if(limit>600){
  const end=frames.at(-1)
  frames.drain={
   complete:done===n,
   lastDelivery:done===n?frames.find(s=>s.done===n).t:null,
   final95:end.board===n&&n>0?end.p95:null
  }
 }
 frames.history=people
 return frames
}
if(typeof module!=='undefined')module.exports=simulate
