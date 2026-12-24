// Discrete lobby dispatch events. Each car returns empty after its last stop. `each` people go to every floor.
function peak(key,zoned,seed=42,each=24){
 const [top,banks]=({A:[20,2],B:[32,3],C:[48,4]})[key]||[]
 if(!top)throw RangeError('Unknown building')
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const people=[]
 for(let floor=2;floor<=top;floor++)for(let i=0;i<each;i++)
  people.push({id:people.length,floor,arrival:Math.floor(random()*300),bank:Math.floor((floor-2)*banks/(top-1))})
 people.sort((a,b)=>a.arrival-b.arrival||a.id-b.id)
 const cars=Array.from({length:banks*3},(_,id)=>({id,bank:Math.floor(id/3),ready:0}))
 const trips=[],queue=[]
 let next=0,robot=null
 // Reserve the first eligible return at or after second 60.
 while(next<people.length||queue.length||!robot){
  const car=cars.reduce((a,b)=>a.ready<=b.ready?a:b)
  const t=car.ready
  while(next<people.length&&people[next].arrival<=t)queue.push(people[next++])
  const eligible=zoned?car.bank===banks-1:car.id===cars.length-1
  if(!robot&&eligible&&t>=60){
   robot={start:t,delay:t-60,car:car.id}
   car.ready=t+8+4*(top-1)+12
   continue
  }
  const riders=[]
  for(let i=0;i<queue.length&&riders.length<16;){
   if(!zoned||queue[i].bank===car.bank)riders.push(queue.splice(i,1)[0])
   else i++
  }
  if(!riders.length){
   car.ready=Math.min(people[next]?.arrival??Infinity,!robot&&eligible?60:Infinity)
   continue
  }
  const stops=[...new Set(riders.map(p=>p.floor))].sort((a,b)=>a-b)
  for(const p of riders){
   p.wait=t-p.arrival
   p.board=t
   p.exit=t+5+2*(p.floor-1)+4*stops.indexOf(p.floor)
  }
  car.ready=t+5+4*(stops.at(-1)-1)+4*stops.length
  trips.push({t,car:car.id,ids:riders.map(p=>p.id),back:car.ready})
 }
 function stats(list){
  const waits=list.map(p=>p.wait).sort((a,b)=>a-b)
  return {mean:waits.reduce((a,b)=>a+b,0)/list.length,p95:waits[Math.ceil(.95*list.length)-1],max:waits.at(-1),waiting:list.filter(p=>p.board>600).length}
 }
 const floors=Array.from({length:top-1},(_,i)=>({floor:i+2,...stats(people.filter(p=>p.floor===i+2))}))
 // Floors served by one bank when zoned. The same split summarizes the shared run for comparison.
 const zones=Array.from({length:banks},(_,bank)=>{
  const list=people.filter(p=>p.bank===bank),served=list.map(p=>p.floor)
  return {from:Math.min(...served),to:Math.max(...served),...stats(list)}
 })
 return {top,banks,people,trips,robot,floors,zones,...stats(people),full:trips.filter(t=>t.ids.length===16).length}
}
// 12% of the people who work on a floor arrive in the busiest five minutes: 5 of 40, or 24 of 200 as an overload.
// With 40 per floor the arrivals stay within what the standard round trip formula lets the shared lifts carry.
peak.staff=[40,200]
peak.arrivals=staff=>Math.round(staff*.12)
peak.seeds=Array.from({length:21},(_,i)=>42+i)
// The same measures over several mornings. Waits are pooled, counts are averages per morning.
peak.pooled=function(key,zoned,staff,seeds=peak.seeds){
 const runs=seeds.map(seed=>peak(key,zoned,seed,peak.arrivals(staff))),first=runs[0],mornings=seeds.length
 const everyone=runs.flatMap(r=>r.people),average=pick=>runs.reduce((a,r)=>a+pick(r),0)/mornings
 function stats(list){
  const waits=list.map(p=>p.wait).sort((a,b)=>a-b)
  return {mean:waits.reduce((a,b)=>a+b,0)/list.length,p95:waits[Math.ceil(.95*list.length)-1],max:waits.at(-1),waiting:list.filter(p=>p.board>600).length/mornings}
 }
 const byFloor=first.floors.map(()=>[]),byZone=first.zones.map(()=>[])
 for(const p of everyone){byFloor[p.floor-2].push(p);byZone[p.bank].push(p)}
 return {top:first.top,banks:first.banks,count:first.people.length,mornings,robot:{delay:average(r=>r.robot.delay)},
  floors:byFloor.map((list,i)=>({floor:i+2,...stats(list)})),zones:byZone.map((list,i)=>({from:first.zones[i].from,to:first.zones[i].to,...stats(list)})),
  ...stats(everyone),full:average(r=>r.full),trips:average(r=>r.trips.length)}
}
if(typeof module!=='undefined')module.exports=peak
