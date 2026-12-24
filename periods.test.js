const assert=require('node:assert/strict')
const {periodAt,totalsAt,boundaries}=require('./periods')
const rows=[[[0,20],[10,30]],[[15,40]],[[30,50]]].map(list=>({periods:list.map(([start,end])=>({start,end}))}))
for(const [t,유효,만료,예정] of [[-1,0,0,3],[0,1,0,2],[15,2,0,1],[20,2,0,1],[29,2,0,1],[30,2,1,0],[40,1,2,0],[50,0,3,0]]){
 assert.deepEqual(totalsAt(rows,t),{유효,만료,예정})
}
assert.deepEqual(boundaries(rows,20),[0,10,15,19,20,29,30,39,40,49,50])
assert.equal(periodAt([{start:0,end:5},{start:10,end:20}],5).status,'예정')
assert.equal(periodAt([{start:0,end:Infinity}],99999).status,'유효')
assert.equal(periodAt([{start:0,end:50},{start:1,end:20}],50).period.end,50)
assert.deepEqual(totalsAt([],0),{유효:0,만료:0,예정:0})

const {equipment,impact}=require('./periods')
assert.equal(equipment('Central Elevator 12 (platform)'),'Central Elevator 12')
assert.equal(equipment('Elevator unknown'),null)
const sample=rows.map((r,i)=>({...r,unit:i<2?'A':'B'}))
for(const [t,gross,net] of [[0,0,0],[15,15,15],[20,25,20],[30,45,30],[40,55,40],[50,55,40]]){
 assert.deepEqual(impact(sample,t)[0],{unit:'A',count:2,gross,net,duplicate:gross-net})
}
const triple=[[[0,10],[20,Infinity]],[[10,25]],[[22,24]]].map(list=>({unit:'A',periods:list.map(([start,end])=>({start,end}))}))
assert.deepEqual(impact([...triple,...rows],30),[{unit:'A',count:3,gross:37,net:30,duplicate:7}])
assert.equal(impact(sample,50)[1].net,20)

const {priorityUnit}=require('./periods')
assert.equal(priorityUnit(sample,39).unit,'A')
assert.equal(priorityUnit(sample,40).unit,'B')
assert.equal(priorityUnit(sample,50),null)
assert.equal(priorityUnit([...sample,{unit:null,periods:[{start:-500,end:Infinity}]}],40).net,10)
assert.equal(priorityUnit([...sample,{unit:'C',periods:[{start:-1,end:31}]}],30).unit,'C')

const {checkedClosures}=require('./periods')
const start='2026-01-01T01:00:00Z'
const alertRow={id:'1',attributes:{effect:'ELEVATOR_CLOSURE',header:'Example',updated_at:start,active_period:[{start,end:null}]}}
const other={id:'2',attributes:{effect:'DELAY'}}
assert.deepEqual(checkedClosures({data:[]}),[])
assert.deepEqual(checkedClosures({data:[other]}),[])
assert.deepEqual(checkedClosures({data:[other,alertRow]}),[alertRow])
for(const feed of [null,{}, {data:[],links:{next:'more'}},{data:[],errors:[{}]},
 {data:[alertRow,alertRow]},{data:[{id:'3',attributes:{}}]}])assert.throws(()=>checkedClosures(feed))
for(const interval of [{start},{start,end:start},{start:'2026-01-01T01:00:00',end:null},null]){
 assert.throws(()=>checkedClosures({data:[other,{...alertRow,attributes:{...alertRow.attributes,active_period:[interval]}}]}))
}

const {feedReason}=require('./periods')
for(const [feed,reason] of [
 [{errors:[{detail:'private'}]},'제공처 오류 응답'],
 [{data:[],links:{next:'private'}},'다음 페이지가 있어 목록 불완전'],
 [{data:[other,alertRow,alertRow]},'응답 3번째 · 공지 ID 중복'],
 [{data:[other,{...alertRow,attributes:{...alertRow.attributes,active_period:[]}}]},'응답 2번째 · 적용 기간 오류'],
 [{data:[null]},'응답 1번째 · 공지 ID 또는 유형 누락']
])assert.throws(()=>checkedClosures(feed),error=>feedReason(error)===reason)
assert.equal(feedReason(new SyntaxError('private')),'JSON 형식 오류')
assert.equal(feedReason({name:'TimeoutError'}),'응답 시간 10초 초과')
assert.equal(feedReason(new Error('private')),'연결 또는 응답 처리 실패')

const {closureChanges}=require('./periods')
const second={...alertRow,id:'2'}
const revised={...alertRow,attributes:{...alertRow.attributes,header:'Revised'}}
const equivalent={...alertRow,attributes:{...alertRow.attributes,
 active_period:[{start:'2026-01-01T02:00:00+01:00',end:null}]}}
assert.deepEqual(closureChanges([alertRow,second],[second,equivalent]),[])
assert.deepEqual(closureChanges([alertRow,second],[revised,{...alertRow,id:'3'}]).map(c=>c.kind),
 ['changed','added','missing'])
assert.equal(closureChanges([alertRow],[{...alertRow,attributes:{...alertRow.attributes,
 active_period:[{start,end:'2026-01-01T02:00:00Z'}]}}])[0].kind,'changed')
assert.equal(closureChanges([alertRow],[])[0].kind,'missing')
assert.deepEqual(closureChanges([],[]),[])

const earlyEnd='2026-01-01T02:00:00Z',lateEnd='2026-01-01T03:00:00Z'
function revision(left,right){
 const notice=active_period=>({...alertRow,attributes:{...alertRow.attributes,active_period}})
 return closureChanges([notice(left)],[notice(right)])[0].ends
}
for(const [from,to,kind] of [[earlyEnd,lateEnd,'later'],[lateEnd,earlyEnd,'earlier'],
 [null,earlyEnd,'scheduled'],[earlyEnd,null,'open']]){
 assert.deepEqual(revision([{start,end:from}],[{start:equivalent.attributes.active_period[0].start,end:to}]),
  [{start:Date.parse(start),from:from&&Date.parse(from),to:to&&Date.parse(to),kind}])
}
const firstPeriod={start,end:earlyEnd},nextPeriod={start:earlyEnd,end:lateEnd}
assert.deepEqual(revision([firstPeriod],[nextPeriod]),[])
assert.deepEqual(revision([firstPeriod,firstPeriod],[{start,end:null}]),[])
assert.deepEqual(revision([firstPeriod],[{start,end:null},firstPeriod]),[])
assert.deepEqual(revision([firstPeriod,nextPeriod],[{...nextPeriod,end:null},firstPeriod]).map(x=>x.kind),['open'])
assert.deepEqual(closureChanges([alertRow],[revised])[0].ends,[])

// Transition counts are per unchanged notice, not per interval or event.
const ms=Date.parse(start)
const windowRow=pairs=>({...alertRow,attributes:{...alertRow.attributes,
 active_period:pairs.map(([a,b])=>({start:new Date(ms+a).toISOString(),end:b===null?null:new Date(ms+b).toISOString()}))}})
const windows=windowRow([[30,40],[0,20],[10,30],[50,null]])
const elapsed=(a,b)=>closureChanges([windows],[windows],ms+a,ms+b)
assert.deepEqual(elapsed(-1,40)[0].events,[{at:ms,active:true},{at:ms+40,active:false}])
assert.deepEqual(elapsed(0,39),[])
assert.deepEqual(elapsed(40,50)[0].events,[{at:ms+50,active:true}])
assert.deepEqual(elapsed(50,500),[])
assert.deepEqual(elapsed(50,0),[])
assert.deepEqual(closureChanges([windows],[alertRow],ms-1,ms+50).map(x=>x.kind),['changed'])
assert.deepEqual(closureChanges([windows],[],ms-1,ms+50).map(x=>x.kind),['missing'])

const {nextCoverage}=require('./periods')
assert.deepEqual(nextCoverage(sample,20),{at:30,changes:[{index:0,active:false},{index:2,active:true}]})
assert.deepEqual(nextCoverage(sample,30),{at:40,changes:[{index:1,active:false}]})
assert.equal(nextCoverage(sample,50),null)
assert.equal(nextCoverage([],0),null)
assert.equal(nextCoverage([{periods:[{start:10,end:Infinity},{start:0,end:10}]}],0),null)
assert.equal(nextCoverage([{periods:[{start:0,end:10},{start:11,end:Infinity}]}],10).at,11)

const {peakCoverage}=require('./periods')
assert.deepEqual(peakCoverage(sample,20,80),{start:30,end:40,units:['A','B']})
assert.deepEqual(peakCoverage(sample,30,35),{start:30,end:35,units:['A','B']})
assert.deepEqual(peakCoverage(sample,0,30),{start:0,end:30,units:['A']})
assert.equal(peakCoverage(sample,50),null)
assert.deepEqual(peakCoverage([{unit:"A",periods:[{start:0,end:10}]},{unit:"B",periods:[{start:10,end:20}]}],0,20),{start:0,end:10,units:['A']})
assert.deepEqual(peakCoverage([...triple,...rows],22),{start:22,end:3600022,units:['A']})
assert.equal(peakCoverage([{unit:'B',periods:[{start:3600000,end:Infinity}]}],0),null)

const {coverageSensitivity}=require('./periods')
const interval=(unit,start,end)=>({unit,periods:[{start,end}]})
const scenarios=[interval('A',0,Infinity),interval('A',10,20),interval('B',0,Infinity),
 interval('C',10,20),interval(null,0,Infinity),interval(null,20,Infinity)]
const comparison=coverageSensitivity(scenarios,0,20)
assert.deepEqual(comparison.peak,{start:10,end:20,units:['A','B','C']})
assert.deepEqual(comparison.fixed,{start:10,end:20,units:['A','C']})
assert.deepEqual(comparison.openOnly,['B'])
assert.equal(comparison.excluded,1)
const shifted=coverageSensitivity([interval('A',0,Infinity),interval('B',0,10),
 interval('C',10,20),interval('A',10,20)],0,20)
assert.equal(shifted.peak.start,0)
assert.equal(shifted.fixed.start,10)
assert.deepEqual(shifted.openOnly,['A'])
assert.equal(coverageSensitivity([interval('A',0,Infinity)],0).fixed,null)
assert.deepEqual(coverageSensitivity([],0),{peak:null,fixed:null,openOnly:[],excluded:0})

const {pollHistory}=require('./periods')
const observation=(minute,data=[])=>({at:new Date(ms+minute*60000).toISOString(),data})
const polls=pollHistory(observation(0,[alertRow]))
assert.equal(polls.failed(),1)
assert.equal(polls.failed(),2)
const recovered=polls.accept(observation(180,[alertRow]))
assert.equal(recovered.interval,10800000)
assert.equal(recovered.failures,2)
assert.deepEqual(recovered.changes,[])
assert.equal(polls.accept(observation(181)).failures,0)
assert.equal(polls.accept(observation(181,[alertRow])).changes,null)
assert.equal(polls.accept(observation(179)).interval,null)
assert.throws(()=>polls.accept({at:'invalid',data:[]}))
assert.equal(polls.accept(observation(180,[alertRow])).changes[0].kind,'added')

const {unitSpan}=require('./periods')
const swap=[interval('A',0,10),interval('B',10,20),interval('C',2,8),
 interval('C',3,6),interval(null,0,Infinity)]
const span=unitSpan(swap,0,10)
assert.deepEqual([span.before,span.after,span.excluded],[1,1,1])
assert.deepEqual(span.changes.map(c=>[c.unit,c.initial,c.final,c.events.length]),
 [['A',true,false,1],['B',false,true,1],['C',false,false,2]])
assert.deepEqual(unitSpan(swap,10,0),span)
assert.deepEqual(unitSpan(swap,10,10).changes,[])
assert.deepEqual(unitSpan([interval('A',0,10),interval('A',10,Infinity)],0,20).changes,[])
assert.deepEqual(unitSpan([interval('A',0,2),interval('A',3,Infinity)],0,4).changes[0].events,
 [{at:2,active:false},{at:3,active:true}])

const {busiestStart}=require('./periods')
const focusRows=[interval('A',0,10),interval('B',10,20),interval('C',10,15),
 interval('B',10,18),interval('D',5,15),interval(null,5,20)]
assert.deepEqual(busiestStart(unitSpan(focusRows,20,0)),{at:10,starts:['B','C'],ends:['A']})
assert.equal(busiestStart(unitSpan(focusRows,10,20)),null)
assert.equal(busiestStart(unitSpan(focusRows,0,10)).at,10)
assert.deepEqual(busiestStart(unitSpan(swap,0,10)),{at:2,starts:['C'],ends:[]})
assert.equal(busiestStart(unitSpan([],0,1)),null)
assert.deepEqual(busiestStart(unitSpan(sample,20,50)),{at:30,starts:['B'],ends:[]})

const {travelWindows}=require('./periods')
assert.deepEqual(travelWindows(sample,20,10,80),[
 {unit:'A',windows:[{first:40,last:70}]},
 {unit:'B',windows:[{first:20,last:20},{first:50,last:70}]}
])
assert.deepEqual(travelWindows(sample,20,15,80)[1].windows,[{first:50,last:65}])
assert.deepEqual(travelWindows([interval('A',0,10),interval('A',10,20),
 interval('A',30,Infinity),interval(null,0,30)],5,10,60),
 [{unit:'A',windows:[{first:20,last:20}]}])
assert.deepEqual(travelWindows([interval('A',0,Infinity)],10,1)[0].windows,[])
assert.deepEqual(travelWindows([interval('A',60,70)],0,60,60)[0].windows,[{first:0,last:0}])
assert.deepEqual(travelWindows([],0,10),[])
assert.throws(()=>travelWindows([],0,0),RangeError)

const {detourWindows}=require('./periods')
const paired=sample.map(r=>({...r,periods:r.periods.map(p=>({start:p.start*60000,end:p.end*60000}))}))
const detour=m=>detourWindows(travelWindows(paired,1200000,m*60000),'A','B')
assert.deepEqual(detour(5),[{first:1200000,last:1500000}])
assert.deepEqual(detour(10),[{first:1200000,last:1200000}])
assert.deepEqual(detour(15),[])
assert.equal(detourWindows([], 'A','B'),null)
const split=[{unit:'A',windows:[{first:1000,last:2000},{first:4000,last:4000}]},
 {unit:'B',windows:[{first:0,last:5999}]}]
assert.deepEqual(detourWindows(split,'A','B'),[{first:0,last:0},{first:3000,last:3000},{first:5000,last:5000}])
assert.equal(detourWindows(split,'A','A'),null)

const {stationQueue}=require('./periods')
const multi=[interval('West Elevator 1',0,10),interval('WEST Elevator 1',1,Infinity),
 interval('West Elevator 2',0,10),interval('East Elevator 1',0,20),
 interval('East Elevator 2',0,20),interval('East Elevator 3',5,10),
 interval(null,0,10),interval('South Elevator 1',0,Infinity)]
const reviewAt=t=>stationQueue(multi,t).ranked.map(g=>[g.station,g.items.length,g.open])
assert.deepEqual(reviewAt(1),[['West',2,1],['East',2,0]])
assert.deepEqual(reviewAt(5),[['East',3,0],['West',2,1]])
assert.deepEqual(reviewAt(10),[['East',2,0]])
assert.deepEqual(reviewAt(20),[])
assert.equal(stationQueue(multi,5).unknown,1)
assert.equal(stationQueue(multi,10).unknown,0)
assert.equal(stationQueue(sample,30,true).ranked[0].items.length,2)
assert.equal(stationQueue(sample,40,true).ranked.length,0)

const {recoveryQueue}=require('./periods')
assert.deepEqual(recoveryQueue(sample,30),[])
assert.deepEqual(recoveryQueue(sample,40),[{unit:'A',start:0,end:40,duration:40}])
assert.deepEqual(recoveryQueue(sample,50).map(r=>r.duration),[40,20])
const episodes=[interval('A',0,10),interval('a',10,20),interval('A',30,35),
 interval('B',0,5),interval(null,0,50),interval('C',0,Infinity)]
assert.deepEqual(recoveryQueue(episodes,10).map(r=>r.unit),['B'])
assert.equal(recoveryQueue(episodes,20)[0].duration,20)
assert.deepEqual(recoveryQueue(episodes,30).map(r=>r.unit),['B'])
assert.deepEqual(recoveryQueue(episodes,35).map(r=>[r.unit,r.duration]),[['B',5],['A',5]])

const {noticeAvailability}=require('./periods')
const episode={start:10,end:30}
const cohort=[interval('A',10,30),interval('B',0,5),interval('b',1,4),
 interval('B',30,40),interval(null,0,Infinity)]
assert.deepEqual(noticeAvailability(cohort,episode,40,10),{count:2,before:75,after:50,delta:-25})
assert.deepEqual(noticeAvailability(cohort,episode,39,10),{count:2,before:75,after:null,delta:null})
assert.equal(noticeAvailability([],episode,40,10).delta,null)
assert.equal(noticeAvailability(cohort,{start:10,end:Infinity},40,10).after,null)
assert.equal(noticeAvailability(sample,{start:0,end:40},50,10).delta,-50)
assert.equal(noticeAvailability(sample,{start:30,end:50},60,10).delta,50)
assert.throws(()=>noticeAvailability(sample,episode,50,0),RangeError)

// The board says which stations are affected at one instant and agrees with the other summaries.
{
 const {closureBoard,impact,priorityUnit,stationQueue,checkedClosures,equipment}=require('./periods')
 const saved=require('./alerts-data'),at=Date.parse(saved.at),utc=Date.parse
 const rows=checkedClosures({data:saved.data}).map(({attributes:a})=>({unit:equipment(a.header),header:a.header,
  periods:a.active_period.map(p=>({start:utc(p.start),end:p.end===null?Infinity:utc(p.end)}))}))
 const board=closureBoard(rows,at)
 assert.deepEqual([board.stations,board.units,board.open,board.unknown],[8,10,10,0])
 assert.deepEqual(board.several.map(s=>[s.station,s.count]),[['Salem',2],['Framingham',2]])
 assert.deepEqual(board.several.map(s=>s.station+s.count).sort(),stationQueue(rows,at).ranked.map(s=>s.station+s.items.length).sort())
 assert.equal(board.longest.unit,priorityUnit(rows,at).unit)
 assert.equal(board.longest.unit,'Natick Center Elevator 751')
 assert.equal(Math.floor(board.longest.held/86400000),84)
 // Lines of one station stay together and stations with two closed elevators come first.
 assert.deepEqual(board.lines.slice(0,4).map(l=>l.station+l.number),['Salem997','Salem996','Framingham50','Framingham51'])
 for(const line of board.lines){
  assert.equal(line.held,impact(rows,at).find(x=>x.unit===line.unit).net)
  assert.equal(line.status,'active')
  assert.equal(line.until,Infinity)
 }
 // Before the first notice nobody is affected.
 const early=closureBoard(rows,Math.min(...rows.flatMap(r=>r.periods.map(p=>p.start)))-1)
 assert.deepEqual([early.stations,early.units,early.longest,early.several.length],[0,0,null,0])
 assert(early.lines.every(l=>l.status==='planned'&&l.held===0))

 const example=t=>closureBoard(sample,t,true),states=t=>example(t).lines.map(l=>[l.unit,l.status,l.held]).sort()
 assert.deepEqual(states(20),[['A','active',20],['B','planned',0]])
 assert.deepEqual(states(30),[['A','active',30],['B','active',0]])
 assert.deepEqual(states(40),[['A','ended',40],['B','active',10]])
 assert.deepEqual(states(50),[['A','ended',40],['B','ended',20]])
 for(const t of [0,10,20,30,39,40,50])assert.equal(example(t).longest?.unit??null,priorityUnit(sample,t)?.unit??null)
 assert.equal(example(30).several[0].count,2)
 // Overlapping notices of one elevator make a single closure that starts and ends once.
 assert.deepEqual(example(20).lines.find(l=>l.unit==='A').spans,[{start:0,end:40}])

 // Unreadable titles are listed and counted, never merged into a station.
 const mixed=closureBoard([{unit:null,periods:[{start:0,end:9}]},{unit:null,periods:[{start:0,end:9}]},
  {unit:'Oak Elevator 1',periods:[{start:0,end:9}]},{unit:'oak elevator 1',periods:[{start:9,end:12}]},{unit:'Oak Elevator 2',periods:[{start:3,end:Infinity}]}],5)
 assert.deepEqual([mixed.stations,mixed.units,mixed.open,mixed.unknown,mixed.lines.length],[1,2,1,2,4])
 assert.deepEqual(mixed.lines.map(l=>l.unit),['Oak Elevator 1','Oak Elevator 2',null,null])
 assert.equal(mixed.lines[0].until,12)
}
