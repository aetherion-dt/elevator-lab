// Role views on the shared dispatch engine. The robot can leave within five minutes or stay home; freight leaves at 08:02:30.
const lobby=typeof require==='undefined'?simulate:require('../model')
const freightDue=150
function campus(n,seed,zoned,service=true,skew=false,limit=600,robotDue=60){
 if(robotDue!==null&&(!Number.isInteger(robotDue)||robotDue<0||robotDue>300))throw new RangeError('Expected 0–300 seconds')
 const frames=lobby(n,seed,zoned,service,skew,limit,false,{robot:robotDue,freight:freightDue})
 frames.freightStart=service?frames.findIndex(s=>s.cabins[2].job==='화물'):null
 return frames
}
// Derive waits at the selected second without exposing future boarding times.
campus.waitComparison=function(run,t){
 const now=run[t].t
 let longest=null,total=0,count=0
 for(const p of run.history){
  if(p.t>now)break
  const boarded=p.boarded<=now
  const seconds=(boarded?p.boarded:now)-p.t
  if(boarded){total+=seconds;count++}
  if(!longest||seconds>longest.seconds)
   longest={id:p.id,floor:p.f,arrival:p.t,seconds,boarded}
 }
 const mean=count?total/count:null
 const start=run.freightStart
 const loaded=start!=null&&start>=0&&start<=now
 const freight=start==null||now<freightDue?null:(loaded?start:now)-freightDue
 return {mean,longest,freight,loaded,enabled:start!=null,
  gap:loaded&&mean!=null?mean-freight:null}
}

// Fixed ten-minute cohort for comparable destination summaries.
campus.destination=function(run,floor){
 const riders=run.history.filter(p=>p.f===floor&&p.t<=600)
 const sum=riders.reduce((a,p)=>a+Math.min(600,p.boarded??Infinity)-p.t,0)
 return {count:riders.length,waiting:riders.filter(p=>!(p.boarded<=600)).length,
  mean:riders.length?sum/riders.length:null}
}

// The replayed morning (seed 42) followed by 20 other arrival sequences under the same plan.
campus.mornings=function({n,zoned,skew=false,robot=60,freight=freightDue,count=21}){
 return Array.from({length:count},(_,i)=>lobby.riders({n,seed:42+i,zoned,skew,robot,freight}))
}
const average=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null
const nth=(sorted,share)=>sorted[Math.max(0,Math.ceil(share*sorted.length)-1)]
// Lobby wait and ride of everyone going to one floor. low and high enclose nine in ten door-to-door times.
campus.floorTime=function(mornings,floor){
 const riders=mornings.flat().filter(p=>p.f===floor),all=riders.map(p=>p.delivered-p.t).sort((a,b)=>a-b)
 return {floor,count:riders.length,wait:average(riders.map(p=>p.boarded-p.t)),ride:average(riders.map(p=>p.delivered-p.boarded)),
  low:nth(all,.05)??null,high:nth(all,.95)??null}
}
// Average lobby wait by the half minute in which people arrive, whatever floor they go to.
campus.arrivalTimes=function(mornings,width=30){
 return Array.from({length:300/width},(_,i)=>{
  const list=mornings.flat().filter(p=>p.t>=i*width&&p.t<(i+1)*width)
  return {from:i*width,to:(i+1)*width,count:list.length,wait:average(list.map(p=>p.boarded-p.t))}
 })
}
// Person-seconds spent in the lobby before `until`, the same as adding up the queue of every second.
campus.lobbyTime=(people,until=600)=>people.reduce((sum,p)=>sum+Math.max(0,Math.min(until,p.boarded??Infinity)-p.t),0)
if(typeof module!=='undefined')module.exports=campus
