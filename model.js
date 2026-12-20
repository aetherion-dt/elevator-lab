function simulate(n,seed,zoned,service=true,skew=false){
 let random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
 let people=Array.from({length:n},(_,id)=>({id,t:Math.floor(random()*300),f:2+Math.floor(random()*(skew?7:15))})).sort((a,b)=>a.t-b.t)
 let cars=[0,1,2].map(()=>({f:1,next:0,stops:[],load:[],job:''}))
 let frames=[],q=[],i=0,wait=[],done=0
 for(let t=0;t<=600;t++){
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
     c.load=c.load.filter(p=>p.f!==dest)
     done+=before-c.load.length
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
    wait.push(...c.load.map(p=>t-p.t))
    c.stops=[...new Set(c.load.map(p=>p.f).sort((a,b)=>a-b)),1]
    c.next=t+7
   }
  })
  let sorted=wait.slice().sort((a,b)=>a-b)
  let bins=[0,0,0,0]
  wait.forEach(w=>bins[Math.min(3,Math.floor(w/30))]++)
  frames.push({cars:cars.map(c=>[c.f,c.job||c.load.length+'명',c.stops.length]),q:q.length,done,bins,p95:sorted[Math.ceil(wait.length*.95)-1]??'–',board:wait.length,arr:i})
 }
 return frames
}
if(typeof module!=='undefined')module.exports=simulate
