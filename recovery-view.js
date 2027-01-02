;(()=>{
const {T,lang,params,reduced,clock,span,signed,people,floor,el}=lab
const get=id=>document.getElementById(id),root=get('lab'),set=(id,text)=>{get(id).textContent=text}
lab.menu('recovery.html')
lab.themeButton()

// Car A takes no new passengers from 08:01 to 08:03. Both runs share the same 180 arrivals.
const OFF=60,ON=180,minutes=[0,60,120,180,240]
const policies=[T('도착순','Arrival order','到着順'),T('구역 우선','Zone priority','ゾーン優先')]
const cases=[T('중단 후 복구','With outage','停止あり'),T('중단 없음','No stop','停止なし')]
const measures={mean:T('최장 대기 5% 평균','Top 5% mean','長く待った5%'),p95:T('95% 탑승 시간','95% boarded','95%が乗った時間')}
const states={대기:T('대기','Idle','待機'),탑승:T('탑승','Boarding','乗車'),하차:T('하차','Exiting','降車'),복귀:T('복귀','Down','復帰'),상승:T('상승','Up','上昇'),상차:T('싣는 중','Loading','積込中'),하역:T('내리는 중','Unloading','荷降ろし'),로봇:T('로봇','Robot','ロボット'),화물:T('화물','Freight','貨物')}
const state={policy:params.get('policy')==='zone'?1:0,measure:params.get('measure')==='p95'?'p95':'mean',mode:params.get('case')==='none'?1:0,minute:3}
const memo=[]
let runs,series

/* Fixed labels */
lab.title(T('승강기가 운행 재개하면 얼마나 기다릴까요?','After an elevator outage','エレベーターの停止と復旧'))
set('setting',T('출근길 승객 180명을 가정한 모의 운행입니다. A호기가 08:01부터 2분간 새 승객을 받지 않을 때와 정상 운행할 때를 비교합니다.',
 'Simulated. While 180 commuters arrive, lift A takes no new passengers from 08:01 to 08:03. The same passengers are run again without the stop.',
 '模擬計算です。通勤客180人が来る間、A号機が08:01から08:03まで新しい乗客を乗せません。同じ乗客で停止しない場合と比べます。'))
document.querySelector('.setup span').textContent=T('배차 방식','Dispatch','配車方式')
;[...get('policy').options].forEach((o,i)=>o.text=policies[i])
get('speed').setAttribute('aria-label',T('재생 속도','Playback speed','再生速度'))
get('timeline').setAttribute('aria-label',T('재생 시각','Replay time','再生時刻'))
get('measure').setAttribute('aria-label',T('비교 기준','Measure','比較の基準'))
get('measure').append(...Object.entries(measures).map(([key,name])=>el('button',{class:'lb-tab',type:'button','data-measure':key},name)))
document.querySelector('.head b').textContent=T('도착 시각별 대기시간','Wait by arrival minute','到着した時刻ごとの待ち時間')
get('exits').firstElementChild.textContent=T('층별 누적 하차','Exits by floor so far','階別の降車累計')
get('rules').firstElementChild.textContent=T('계산 방법','How it is calculated','計算ルール')
get('rules').lastElementChild.append(...T([
 '16층 건물, 10인승 승강기 3대, 난수 시드 42로 만든 승객 180명입니다. 실제 공지나 승객 기록은 쓰지 않습니다.',
 'A호기는 08:01 전에 태운 승객을 내려 준 뒤 08:03까지 1층에서 새 승객을 태우지 않습니다. 로봇(08:01)과 화물(08:02:30) 운행은 두 경우 모두 그대로입니다.',
 '대기는 1층 도착부터 탑승까지입니다. 08:03 정각에 온 승객은 복구 뒤로 셉니다.',
 '‘최장 대기 5% 평균’은 그 1분에 온 승객 가운데 가장 오래 기다린 5%(올림)의 평균입니다. ‘95% 탑승 시간’은 100명 중 95명이 탈 때까지 걸린 대기로, 통계에서는 P95라고 부릅니다.',
 '시간은 초 단위로 반올림했고, 차이는 반올림한 값끼리 뺀 것입니다.',
 '하루를 가정한 결과입니다. 승객 도착 순서가 바뀌면 결과도 달라집니다.'
],[
 'A 16-floor building with three 10-person lifts and 180 passengers generated with random seed 42. No notices or passenger records are used.',
 'Lift A drops off anyone it picked up before 08:01, then takes no new passengers until 08:03. The robot (08:01) and freight (08:02:30) trips run in both cases.',
 'A wait runs from reaching the lobby to boarding. Someone arriving at 08:03 sharp counts as after the restoration.',
 '“Top 5% mean” is the mean wait of the 5% (rounded up) who waited longest among the people who arrived in that minute. “95% boarded” is the wait within which 95 of 100 got on, known in statistics as P95.',
 'Times are rounded to whole seconds, and differences subtract the rounded values.',
 'This is one random seed. Other mornings may not rank the same way.'
],[
 '16階建て、定員10人のエレベーター3台、乱数シード42で作った乗客180人です。実際のお知らせや乗客の記録は使っていません。',
 'A号機は08:01より前に乗せた人を降ろしたあと、08:03まで1階で新しい乗客を乗せません。ロボット（08:01）と貨物（08:02:30）の運行はどちらの条件でも同じです。',
 '待ち時間は1階に着いてから乗るまでです。08:03ちょうどに来た人は復旧後に数えます。',
 '「長く待った5%」は、その1分に来た人のうち最も長く待った5%（切り上げ）の平均です。「95%が乗った時間」は100人中95人が乗るまでの待ち時間で、統計ではP95と呼びます。',
 '時間は秒単位に四捨五入し、差は四捨五入した値どうしの引き算です。',
 '乱数シード1つの結果のため、別の日にも同じ順になるとは限りません。'
]).map(x=>el('li',{},x)))

/* Waits by arrival minute */
const value=s=>s[state.measure]===null?null:Math.round(s[state.measure])
const say=v=>v===null?T('미확정','Pending','未確定'):span(v)
const axis=el('div',{class:'levels','aria-hidden':true}),band=el('div',{class:'band','aria-hidden':true},el('span',{},T('A호기 중단','A stopped','A号機停止')))
const columns=minutes.map((t,i)=>{
 const b=el('button',{class:'minute',type:'button'},el('span',{class:'bars','aria-hidden':true},el('i',{class:'is-out'}),el('i',{class:'is-plain'})),el('span',{},clock(t).slice(0,5)))
 b.onclick=()=>{seek(t)}
 return b
})
get('plot').append(axis,band,...columns)
get('plot').setAttribute('aria-label',T('막대를 선택하면 해당 시각부터 볼 수 있습니다','Choose an arrival minute to see that time in the replay','到着した1分を選ぶとその時刻を再生画面で見られます'))
get('minutes').append(
 el('thead',{},el('tr',{},el('th',{scope:'col'},T('1층 도착','Arrived','1階到着')),cases.map((x,i)=>el('th',{scope:'col'},el('span',{},el('i',{class:'lb-dot '+['is-out','is-plain'][i]}),x))),el('th',{scope:'col'},T('차이','Added','差')))),
 el('tbody',{},minutes.map(t=>el('tr',{},el('th',{scope:'row'},clock(t).slice(0,5)),el('td'),el('td'),el('td')))))
function drawWaits(){
 const all=series.flat().map(value),top=Math.max(60,...all.map(v=>v??0)),step=[60,120,180,300,600].find(s=>top/s<=3)||1200,ceiling=Math.ceil(top/step)*step
 axis.replaceChildren(...Array.from({length:ceiling/step+1},(_,i)=>{const x=el('span',{},i?span(i*step):'0');x.style.bottom=100*i*step/ceiling+'%';return x}))
 columns.forEach((b,i)=>{
  const pair=series.map(row=>value(row[i]))
  b.querySelectorAll('i').forEach((bar,j)=>{bar.style.height=100*(pair[j]??0)/ceiling+'%'})
  b.setAttribute('aria-label',clock(minutes[i]).slice(0,5)+' · '+cases.map((name,j)=>name+' '+say(pair[j])).join(' · '))
  const cells=get('minutes').tBodies[0].rows[i].cells
  cells[1].textContent=say(pair[0]);cells[2].textContent=say(pair[1])
  cells[3].textContent=pair.includes(null)?'–':signed(pair[0]-pair[1])
 })
 const [before,after]=series[0].slice(2,4).map(value),[calm,later]=series[1].slice(2,4).map(value)
 const grew=after-before,base=later-calm
 set('answer',grew===0?T('복구 직후에 온 승객도 직전에 온 승객만큼 기다렸습니다.','People who came right after the restoration waited as long as those before it.','復旧直後に来た人も、直前に来た人と同じだけ待ちました。'):
  T('복구 직후 도착한 승객의 '+measures[state.measure]+'이 직전보다 '+span(grew)+(grew>0?' 늘었습니다.':' 줄었습니다.'),'People who came right after the restoration waited '+span(grew)+(grew>0?' longer':' less')+' than those just before.','復旧直後に来た人は、直前に来た人より'+span(grew)+(grew>0?'長く':'短く')+'待ちました。'))
 const cost=[before-calm,after-later].map(signed)
 set('share',T('정상 운행 시 전후 차이는 '+signed(base)+'입니다. 운행 중단에 따른 대기시간 차이는 08:02 도착자 '+cost[0]+', 08:03 도착자 '+cost[1]+'입니다.',
  'Without the stop that gap is '+signed(base)+'. The stop changed the wait by '+cost[0]+' for 08:02 arrivals and '+cost[1]+' for 08:03 arrivals.',
  'A号機が停止しなくてもこの差は'+signed(base)+'です。停止による変化は、08:02到着で'+cost[0]+'、08:03到着で'+cost[1]+'です。'))
 for(const b of get('measure').children)b.setAttribute('aria-pressed',String(b.dataset.measure===state.measure))
 drawMinute()
}
function drawMinute(){
 columns.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.minute)))
 ;[...get('minutes').tBodies[0].rows].forEach((row,i)=>row.classList.toggle('now',i===state.minute))
 const {n,k}=series[0][state.minute],at=clock(minutes[state.minute]).slice(0,5)
 set('meaning',state.measure==='mean'?
  T(at+'부터 1분 동안 온 '+n+'명 중 가장 오래 기다린 '+k+'명의 평균입니다.','Mean wait of the slowest '+k+' of the '+n+' people who arrived in the minute from '+at+'.',at+'から1分間に来た'+n+'人のうち、最も長く待った'+k+'人の平均です。'):
  T(at+'부터 1분 동안 온 '+n+'명 중 95%가 이 시간 안에 탔습니다.','95% of the '+n+' people who arrived in the minute from '+at+' boarded within this time.',at+'から1分間に来た'+n+'人の95%がこの時間以内に乗りました。'))
}

/* Replay */
const slider=get('timeline'),scrub=document.querySelector('.scrub svg')
const run=()=>runs[state.mode]
const paused=t=>!state.mode&&t>=OFF&&t<ON
let steps=[]
const counts=[T('1층 대기','In the lobby','1階の待ち'),T('승강기 안','Riding','乗車中'),T('내린 승객','Out','降車'),'']
get('counts').append(...counts.map(name=>el('div',{},el('dt',{},name),el('dd'))))
// The line styles and the order stay fixed when the replay switches cases.
const queueNames=[T('중단 후 복구','With outage','停止あり'),T('정상 운행','No outage','停止なし')]
const queues=get('queues')
queues.setAttribute('aria-label',T('같은 시각의 1층 대기 인원입니다. 비교할 운행 조건을 선택하세요.','Lobby queues at the same time. Choose a case to replay.','同じ時刻の1階の待ち人数。再生する条件を選択'))
const queueKeys=queueNames.map((name,i)=>{
 const button=el('button',{type:'button',class:i?'is-plain':'is-out','aria-controls':'cutaway fleet counts'},el('span',{},name),el('b'))
 button.onclick=()=>{
  if(i===state.mode)return
  state.mode=i
  refresh(+slider.value)
 }
 queues.append(button)
 return button
})
slider.setAttribute('aria-describedby','flowRead')
const flowKeys=[T('30초간 최대 증가','Biggest 30s rise','30秒間の最大増加'),T('30초간 최대 감소','Biggest 30s drop','30秒間の最大減少')].map(label=>{
 const button=el('button',{type:'button','aria-controls':'timeline flowRead cutaway'},el('span',{},label),el('b'))
 get('flowKeys').append(button)
 return button
})
const longest=el('button',{type:'button',id:'longWait','aria-controls':'timeline flowRead cutaway'})
get('flowKeys').prepend(longest)
let following=false,rider
const shortLabels=flowKeys.map(b=>b.firstChild.textContent)
const arrival=el('button',{type:'button',id:'riderArrival'})
let journey
const exitRide=el('button',{type:'button',id:'riderExit'})
const travelBand=el('rect',{svg:true,id:'travelBand',y:0,height:50,fill:'var(--zone)',opacity:.55})
scrub.querySelector('polyline').before(travelBand)
const reason=el('div',{id:'riderReason'})
get('route').after(reason)
const events=el('div',{id:'rideEvents'},arrival)
reason.append(events,el('div',{id:'riderImpact'}))
const boarding=el('button',{type:'button',id:'riderBoard'})
const progress=el('b',{id:'riderState'})
events.append(boarding,exitRide)
arrival.onclick=()=>seek(rider.arrival)
exitRide.onclick=()=>seek(journey.delivered)
boarding.onclick=()=>seek(rider.boards[state.policy])
longest.onclick=()=>{
 following=!following
 refresh(following?rider.arrival:+slider.value)
 if(following)get('replay').scrollIntoView({block:'start',behavior:'instant'})
}
function riderKeys(){
 rider=simulate.longestRider([0,1].map(i=>memo[i][state.mode].history),state.policy)
 journey=rider&&simulate.riderJourney(runs,rider.id,state.mode)
 if(!journey)following=false
 longest.disabled=!journey
 longest.setAttribute('aria-label',following?T('대기열 변화로 돌아가기','Back to queue changes','待ち列の変化に戻る'):T('최장 대기 승객의 도착 시각으로 이동','Go to the arrival of the passenger with the longest wait','最も長く待った乗客の到着時刻へ'))
 longest.textContent=following?T('← 대기열','← Queue','← 待ち列'):T('최장 대기','Longest wait','最長待ち')
 longest.setAttribute('aria-pressed',String(following))
 get('flow').classList.toggle('tracking',following)
 slider.setAttribute('aria-describedby',following?'flowRead riderImpact':'flowRead')
 reason.hidden=!following
 get('route').hidden=following
 travelBand.setAttribute('visibility',following?'visible':'hidden')
 if(!following)return
 const board=rider.boards[state.policy]
 const car='ABC'[journey.car]
 const points=[[arrival,T('호출','Call','呼出'),journey.t],[boarding,T(car+'호기 탑승','Board '+car,car+'号機乗車'),board],[exitRide,T(floor(journey.f)+' 하차','Exit '+floor(journey.f),floor(journey.f)+'降車'),journey.delivered]]
 for(const [button,name,time] of points)button.replaceChildren(el('span',{},name),el('b',{},clock(time)))
 const delta=signed(journey.extra)
 const load=runs.map(r=>r.history.filter(p=>p.car===0&&p.boarded>=OFF&&p.boarded<ON).length)
 const change=load[1]+' → '+load[0]
 const effect=T('정상 → 중단 · 이 승객 대기 '+delta,'Normal → outage · rider wait '+delta,'通常 → 停止・この乗客の待ち時間 '+delta)
 get('riderImpact').replaceChildren(el('span',{},T('08:01–08:03 A호기 탑승 ','08:01–08:03 · A boardings ','08:01–08:03 A号機乗車 ')+change),el('b',{},effect))
 const source=el('span',{},T('모의 운행 · 1층 도착을 호출로 가정','Simulation · lobby arrival counts as a call','模擬運行・1階到着を呼出と仮定'))
 get('flowRead').replaceChildren(progress,source)
 flowKeys.forEach((b,i)=>{
  b.disabled=false
  b.removeAttribute('aria-label')
  b.firstChild.textContent=policies[i]
  b.lastChild.textContent=span(rider.boards[i]-rider.arrival)
  b.setAttribute('aria-pressed',String(i===state.policy))
  b.onclick=()=>{get('policy').value=i;state.policy=i;refresh(+slider.value)}
 })
}
const net=n=>(n>0?'+':'')+n
function displayFlow(t){
 if(following){
  const {arrival,boards}=rider,board=boards[state.policy],band=get('flowBand')
  band.setAttribute('x',600*arrival/slider.max)
  band.setAttribute('width',600*(board-arrival)/slider.max)
  travelBand.setAttribute('x',600*board/slider.max)
  travelBand.setAttribute('width',600*(journey.delivered-board)/slider.max)
  const done=t>=journey.delivered,aboard=t>=board&&!done
  const car='ABC'[journey.car]
  const status=t<arrival?T('호출 전','Before call','呼出前'):done?T('하차 완료','Exited','降車済み'):aboard?
   T(car+'호기 탑승 중', 'In car '+car,car+'号機乗車中'):T('대기 ','Wait ','待ち ')+span(t-arrival)
  ;[...events.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(t<arrival?-1:done?2:aboard?1:0))))
  progress.textContent=T(rider.floor+'층행','To '+floor(rider.floor),floor(rider.floor)+'行き')+' · '+status
  return
 }
 const f=simulate.queueFlow(run(),t)
 const band=get('flowBand')
 band.setAttribute('x',600*f.from/slider.max)
 band.setAttribute('width',600*(t-f.from)/slider.max)
 const range=clock(f.from)+' – '+clock(t)
 const text=T('도착 '+f.arrivals+'명 · 탑승 '+f.boarded+'명',f.arrivals+' arrived · '+f.boarded+' boarded','到着 '+f.arrivals+'人 · 乗車 '+f.boarded+'人')
 const result=T('대기 인원 ','Waiting ','待ち ')+f.initial+' → '+f.final+' ('+net(f.change)+')'
 get('flowRead').replaceChildren(el('span',{},range),el('b',{},result),el('span',{},text))
 flowKeys.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.time===String(t))))
}
function drawReplay(){
 queueKeys.forEach((key,i)=>key.setAttribute('aria-pressed',String(i===state.mode)))
 riderKeys()
 const end=Math.max(...memo.flat().map(r=>r.length-1)),peak=Math.max(1,...memo.flat().flatMap(r=>r.map(s=>s.q))),x=t=>600*t/end
 slider.max=end
 scrub.querySelectorAll('polyline').forEach((line,k)=>line.setAttribute('points',runs[k].map(s=>x(s.t).toFixed(1)+','+(47-43*s.q/peak).toFixed(1)).join(' ')+' 600,'+(47-43*runs[k].at(-1).q/peak)))
 scrub.querySelector('.off').setAttribute('x',x(OFF));scrub.querySelector('.off').setAttribute('width',x(ON)-x(OFF))
 get('ends').children[1].textContent=T('1층 대기 · 최대 '+peak+'명','Lobby · shared max '+peak,'1階の待ち人数・共通上限'+peak+'人')
 get('ends').children[2].textContent=clock(end)
 const r=run(),top=r.reduce((a,b)=>a.q>=b.q?a:b).t,out=r.drain.lastDelivery??r.length-1
 steps=[[state.mode?T('중단 없음','No stop','停止なし'):T('A호기 중단','A stops','A号機停止'),OFF],[state.mode?T('비교 시각','Reference','比較時刻'):T('운행 재개','A restored','運転再開'),ON],[T('가장 붐빌 때','Longest queue','待ち最多'),top],[T('마지막 하차','Last exit','最後の降車'),out]]
 if(!following)simulate.queueExtremes(r).forEach((flow,i)=>{
  const b=flowKeys[i]
  b.firstChild.textContent=shortLabels[i]
  b.disabled=!flow
  b.dataset.time=flow?.to??''
  b.lastElementChild.textContent=flow?net(flow.change):'–'
  if(flow)b.setAttribute('aria-label',[b.firstElementChild.textContent,net(flow.change),clock(flow.from)+' – '+clock(flow.to),people(flow.initial)+' → '+people(flow.final)].join(', '))
  else b.removeAttribute('aria-label')
  b.onclick=flow?()=>seek(flow.to):null
 })
 get('route').replaceChildren(...steps.map(([name,t])=>{
  const b=el('button',{class:'step',type:'button'},el('span',{},name),el('b',{},clock(t)))
  b.onclick=()=>seek(t)
  return b
 }))
 get('counts').lastElementChild.firstElementChild.textContent=state.mode?T('중단 시 대기','Lobby if stopped','停止ありの待ち'):T('정상 운행 시 대기','Lobby, no stop','停止なしの待ち')
}
const at=(r,t)=>r[t]||r.at(-1)
function draw(t){
 const s=at(run(),t),other=at(runs[1-state.mode],t)
 set('clock',clock(t))
 displayFlow(t)
 const queueValues=runs.map(r=>people(at(r,t).q))
 queueKeys.forEach((key,i)=>key.lastElementChild.textContent=queueValues[i])
 slider.setAttribute('aria-valuetext',[clock(t),...queueNames.map((name,i)=>name+' '+queueValues[i])].join(', '))
 const minute=Math.min(4,Math.floor(t/60))
 if(state.minute!==minute){state.minute=minute;drawMinute()}
 const passed=steps.map(x=>x[1]).filter(x=>x<=t),now=passed.length?steps.findLastIndex(x=>x[1]===Math.max(...passed)):-1
 ;[...get('route').children].forEach((b,i)=>b.classList.toggle('now',i===now))
 s.cabins.forEach((c,i)=>{
  const off=!i&&paused(t)&&c.position===1&&c.phase==='대기'
  get('fleet').children[i].replaceChildren(el('b',{},'ABC'[i]+' · '+floor(Math.round(c.position))),...(off?[T('운행 중단','Stopped','停止中')]:[states[c.phase],states[c.job]||(c.count?people(c.count):'')]).map(x=>el('span',{},x)))
  get('fleet').children[i].classList.toggle('off',!i&&paused(t))
 })
 ;[s.q,s.board-s.done,s.done,other.q].forEach((n,i)=>get('counts').children[i].lastElementChild.textContent=T(n+'명',n,n+'人'))
 get('exits').lastElementChild.textContent=s.exits.slice(2).map((n,i)=>floor(i+2)+' '+people(n)).join(' · ')
 move(t)
}
function move(t){
 const r=run()
 scrub.querySelector('line').setAttribute('x1',600*t/slider.max);scrub.querySelector('line').setAttribute('x2',600*t/slider.max)
 ride(r,t,!!state.policy,paused(t),following?rider.floor:0,following?journey:null)
}
const ride=rideView(true)

/* Wiring */
const {seek}=lab.player({slider,button:get('play'),speed:get('speed'),draw,move})
function refresh(t){
 for(const p of [0,1])memo[p]??=[true,false].map(stop=>simulate.recoveryRun(180,!!p,stop))
 runs=memo[state.policy]
 series=runs.map(r=>minutes.map(t=>simulate.tailWindow(r.history,t)))
 root.dataset.policy=state.policy
 drawWaits()
 drawReplay()
 seek(t)
 lab.remember({policy:state.policy?'zone':null,case:state.mode?'none':null,measure:state.measure==='p95'?'p95':null})
}
get('policy').value=state.policy
get('policy').onchange=e=>{state.policy=+e.target.value;refresh(+slider.value)}
for(const b of get('measure').children)b.onclick=()=>{state.measure=b.dataset.measure;drawWaits();lab.remember({measure:state.measure==='p95'?'p95':null})}
slider.max=600
refresh(ON)
})()
