;(()=>{
const {T,params,clock,span,signed,people,floor,el,link,table,named}=lab
const get=id=>document.getElementById(id),root=get('lab'),view=get('pane'),set=(id,text)=>{get(id).textContent=text}
const tone=['is-fifo','is-zone'],names=[T('도착순','Arrival order','到着順'),T('구역 우선','Zone priority','ゾーン優先')]
const phases={대기:T('대기','Idle','待機'),탑승:T('탑승','Boarding','乗車'),하차:T('하차','Exiting','降車'),복귀:T('복귀','Down','復帰'),상승:T('상승','Up','上昇'),상차:T('싣는 중','Loading','積込中'),하역:T('내리는 중','Unloading','荷降ろし')}
const roles={
 desk:[T('관리실','Control desk','管理室'),T('관리실','Desk','管理室')],
 field:[T('현장 점검','Field check','現場点検'),T('현장','Field','現場')],
 owner:[T('건물 소유주','Building owner','オーナー'),T('소유주','Owner','オーナー')],
 staff:[T('입주사 직원','Office worker','入居企業の社員'),T('직원','Worker','社員')],
 guest:[T('방문객','Visitor','来訪者'),T('방문객','Visitor','来訪者')]
}
const groups=[['admin',T('관리자','Building team','管理者'),['desk','field','owner']],['rider',T('이용자','Passengers','利用者'),['staff','guest']]]
const slots=Array.from({length:11},(_,i)=>i*30)
const pick=(key,allowed,fallback)=>allowed.includes(params.get(key))?params.get(key):fallback
const slotOf=text=>text==='off'?null:slots.find(t=>clock(t)===text)??60
const roleOf=query=>roles[query.get('role')]?query.get('role'):query.has('role')?'guest':'desk'
const state={
 role:roleOf(params),n:+pick('passengers',['180','450','900'],'180'),low:pick('floors',['all','low'],'all')==='low',
 policy:pick('policy',['fifo','zone'],'fifo')==='zone'?1:0,robot:slotOf(params.get('robot')),
 floor:/^\d+$/.test(params.get('floor')||'')&&+params.get('floor')>=2&&+params.get('floor')<=16?+params.get('floor'):9
}
const address=role=>({role:role==='desk'?null:role,passengers:state.n===180?null:state.n,floors:state.low?'low':null,policy:state.policy?'zone':null,
 robot:state.robot===60?null:state.robot===null?'off':clock(state.robot),floor:['staff','guest'].includes(role)?state.floor:null})
const slotName=t=>t===null?T('보내지 않음','Not sent','出さない'):clock(t)

/* Fixed labels */
lab.title(T('역할별 승강기 화면','Elevator views by role','役割別のエレベーター画面'))
lab.menu('campus/index.html')
lab.themeButton()
;[T('승객 수','Passengers','乗客数'),T('목적층','Destinations','行き先'),T('배차 방식','Dispatch','配車方式')].forEach((x,i)=>document.querySelectorAll('.setup label>span')[i].textContent=x)
;[...get('demand').options].forEach((o,i)=>o.text=T(['출근 180명','혼잡 450명','과부하 900명'],['Peak · 180','Busy · 450','Overload · 900'],['通勤 180人','混雑 450人','過負荷 900人'])[i])
;[...get('floors').options].forEach((o,i)=>o.text=T(['2–16층','2–8층만'],['2–16F','2–8F only'],['2〜16階','2〜8階のみ'])[i])
;[...get('policy').options].forEach((o,i)=>o.text=names[i])
get('rules').firstElementChild.textContent=T('계산 규칙','How it is calculated','計算ルール')
get('rules').lastElementChild.append(...T([
 '16층 건물에 10인승 승강기 A·B·C 3대가 있다고 보고 계산합니다. 재생 화면은 난수 시드 42의 하루이고, 평균은 시드 42–62의 모의 아침 21번으로 냅니다. 실제 승강기나 예약과 연결되어 있지 않습니다.',
 '도착순은 먼저 온 10명부터 태웁니다. 구역 우선은 A가 2–8층, B가 9–16층, C가 가장 오래 기다린 승객의 구역을 먼저 태웁니다.',
 '로봇은 B호기로 9층, 화물은 08:02:30에 C호기로 14층에 갑니다. 지정한 승강기가 1층에 돌아와야 실을 수 있습니다.',
 '대기는 1층 도착부터 탑승까지, 타는 시간은 탑승부터 목적층에 내릴 때까지입니다.',
 '인·분은 기다린 사람 수에 기다린 분을 곱한 값입니다. 아직 타지 못한 승객은 고른 시각까지 기다린 시간만 셉니다.',
 '역할은 보기를 나눈 것이며 접근 권한이 아닙니다. 여기서 바꾼 배차 방식과 로봇 시각은 다른 역할 화면에도 이어집니다.'
],[
 'A 16-floor building with three 10-person lifts, A, B and C. The replay is one morning made with random seed 42; averages use 21 simulated mornings, seeds 42–62. No real lift or booking is connected.',
 'Arrival order loads the ten people who came first. Zone priority lets A favor floors 2–8, B floors 9–16 and C the zone of the longest waiter.',
 'The robot takes lift B to 9F, and freight takes lift C to 14F at 08:02:30. The assigned lift must be back in the lobby before loading.',
 'A wait runs from reaching the lobby to boarding, a ride from boarding to getting out at the destination.',
 'Person-minutes multiply the number of people waiting by the minutes they wait. Anyone not yet aboard counts up to the chosen time.',
 'Roles only split the view; they are not access rights. A dispatch rule or robot time changed here carries over to the other roles.'
],[
 '16階建てのビルに定員10人のエレベーターA・B・Cの3台がある前提で計算します。再生画面は乱数シード42の1日、平均はシード42〜62の模擬の朝21回です。実際のエレベーターや予約とはつながっていません。',
 '到着順は先に来た10人から乗せます。ゾーン優先ではAが2〜8階、Bが9〜16階、Cが最も長く待つ人のゾーンを先に乗せます。',
 'ロボットはB号機で9階へ、貨物は08:02:30にC号機で14階へ行きます。指定の号機が1階に戻らないと積み込めません。',
 '待ち時間は1階に着いてから乗るまで、乗車時間は乗ってから目的階で降りるまでです。',
 '人分は、待った人数に待った分数を掛けた値です。まだ乗れていない人は選んだ時刻までの待ち時間だけを数えます。',
 '役割は表示を分けたもので、アクセス権限ではありません。ここで変えた配車方式とロボットの時刻は、ほかの役割の画面にも引き継がれます。'
]).map(x=>el('li',{},x)))

/* Calculation */
const memo=new Map()
function cached(key,make){
 if(!memo.has(key)){if(memo.size>30)memo.clear();memo.set(key,make())}
 return memo.get(key)
}
const runOf=(policy,robot=state.robot)=>cached(['run',state.n,state.low,policy,robot].join(),()=>campus(state.n,42,!!policy,true,state.low,3600,robot))
const morningsOf=(policy,robot=state.robot)=>cached(['mornings',state.n,state.low,policy,robot].join(),()=>campus.mornings({n:state.n,zoned:!!policy,skew:state.low,robot}))
const both=()=>[0,1].map(p=>runOf(p))
const at=(run,t)=>run[Math.min(t,run.length-1)]
const peakOf=run=>run.reduce((a,b)=>b.q>a.q?b:a)
const tripOf=run=>run.trips.robot
const averageWait=run=>run.history.reduce((n,p)=>n+p.boarded-p.t,0)/run.history.length

/* Replay controls with the lobby queue drawn over the slider */
let leave=()=>{},time=null
const shape=(tag,data)=>el(tag,{svg:true,...data})
function replay({tall,tones,draw,move=()=>{}}){
 const play=el('button',{class:'lb-btn main',id:'play',type:'button'}),now=el('time',{id:'clock'})
 const speed=el('select',{class:'lb-select',id:'speed','aria-label':T('재생 속도','Playback speed','再生速度')},[10,1,30].map(v=>el('option',{value:v},v+'×')))
 const slider=el('input',{class:'lb-range',id:'timeline',type:'range',min:0,'aria-label':T('재생 시각','Replay time','再生時刻')})
 const marks=shape('g',{class:'marks'}),lines=tones.map(c=>shape('polyline',{class:c})),cursor=shape('line',{y1:0,y2:50}),heights=el('div',{class:'heights','aria-hidden':true})
 const plot=el('svg',{viewBox:'0 0 600 50',preserveAspectRatio:'none','aria-hidden':true},marks,lines,cursor)
 const scrub=el('div',{class:'scrub'+(tall?' tall':'')},heights,plot,slider)
 const ends=el('div',{class:'ends'},el('span',{},'08:00'),el('span'),el('span')),steps=el('div',{class:'route'})
 const place=t=>{const x=600*t/slider.max;cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);move(t)}
 const player=lab.player({slider,button:play,speed,move:place,draw:t=>{
  time=t
  now.textContent=clock(t)
  slider.setAttribute('aria-valuetext',clock(t))
  const past=[...steps.children].map(b=>+b.dataset.t).filter(x=>x<=t),last=past.length?Math.max(...past):-1
  for(const b of steps.children)b.classList.toggle('now',+b.dataset.t===last)
  draw(t)
  place(t)
 }})
 if(tall)plot.addEventListener('pointerdown',e=>{const b=plot.getBoundingClientRect();player.seek(Math.round(slider.max*(e.clientX-b.left)/b.width))})
 leave=player.stop
 // One queue per line, one scale for all of them.
 function fill(runs,{end,jumps=[],bands=[]}){
  const most=Math.max(1,...runs.flatMap(r=>r.slice(0,end+1).map(s=>s.q))),step=[5,10,20,50,100,200,500].find(s=>most/s<=3.2)||1000,top=tall?Math.ceil(most/step)*step:most
  slider.max=end
  const x=t=>(600*t/end).toFixed(1),y=q=>(49-(tall?49:45)*q/top).toFixed(2)
  lines.forEach((line,k)=>line.setAttribute('points',runs[k].slice(0,end+1).map(s=>x(s.t)+','+y(s.q)).join(' ')+' 600,'+y(at(runs[k],end).q)))
  marks.replaceChildren(...bands.map(([from,to,cls])=>shape('rect',{class:cls,x:x(from),width:Math.max(2,x(to)-x(from)),y:tall?0:46,height:tall?50:5})))
  heights.replaceChildren(...tall?Array.from({length:top/step+1},(_,i)=>{const s=el('span',{},i?people(i*step):'0');s.style.bottom=100*i*step/top+'%';return s}):[])
  ends.children[1].textContent=tall?T('1층 대기 인원','People in the lobby','1階の待ち人数'):T('1층 대기 인원 · 최대 '+most+'명','In the lobby · max '+most,'1階の待ち人数・最大'+most+'人')
  ends.children[2].textContent=clock(end)
  steps.replaceChildren(...jumps.map(([name,t])=>{
   const b=el('button',{class:'step',type:'button','data-t':t??''},el('span',{},name),el('b',{},t===null?'–':clock(t)))
   b.disabled=t===null||t>end
   b.onclick=()=>player.seek(t)
   return b
  }))
 }
 return {top:el('div',{class:'transport'},play,now,speed),scrub,ends,steps,fill,...player}
}
// Printed totals add up the printed parts.
const sum=(wait,ride)=>span(Math.round(wait)+Math.round(ride))
const section=(cls,...children)=>el('section',{class:'lb-card '+cls},...children)
const heading=id=>el('h2',{class:'lb-h',id}),text=(id,cls='')=>el('p',{class:'lb-p'+cls,id})

/* Robot slot: preview first, then apply. Undo returns to the slot before the last change. */
const undo=[]
function robotCard(changed){
 const choice=el('select',{class:'lb-select',id:'due'},[...slots,null].map(t=>el('option',{value:t??'off'},slotName(t))))
 const apply=el('button',{class:'lb-btn main',id:'apply',type:'button'},T('모의 적용','Apply','適用')),back=el('button',{class:'lb-btn',id:'undo',type:'button'},T('되돌리기','Undo','元に戻す'))
 const holder=el('div'),said=el('p',{class:'lb-p',id:'said',role:'status'}),all=el('a',{class:'lb-btn',id:'planner'},T('모든 출발 시각 비교','Compare all departure times','すべての出発時刻を比較'))
 const read=()=>choice.value==='off'?null:+choice.value
 const figures=robot=>{const run=runOf(state.policy,robot),trip=tripOf(run);return [trip?clock(trip.start):'–',trip?clock(trip.arrive):'–',span(averageWait(run)),people(at(run,600).q)]}
 function preview(){
  const next=read(),same=next===state.robot,now=figures(state.robot),then=same?now.map(()=>'–'):figures(next)
  holder.replaceChildren(table(['',el('span',{},T('지금 ','Now ','今 '),el('b',{},slotName(state.robot))),el('span',{},same?T('바꾸면','If changed','変更後'):[T('바꾸면 ','Then ','変更後 '),el('b',{},slotName(next))])],
   [T('로봇 탑승','Robot boards','ロボット乗車'),T('9층 도착','Reaches 9F','9階着'),T('승객 평균 대기','Average wait','乗客の平均待ち'),T('08:10 1층 대기','Lobby at 08:10','08:10の1階待ち')].map((x,i)=>[x,now[i],then[i]])))
  apply.disabled=same
  back.disabled=!undo.length
  all.href=link('index.html',{trip:'robot',passengers:state.n,floors:state.low?'low':null,policy:state.policy?'zone':null,robot:state.robot===60?null:state.robot===null?'off':clock(state.robot)})
 }
 function change(next,word){
  const from=state.robot,a=at(runOf(state.policy),600).q
  state.robot=next
  choice.value=next??'off'
  changed()
  preview()
  const b=at(runOf(state.policy),600).q
  said.textContent=slotName(from)+' → '+slotName(next)+' '+word+T('. ','. ','。')+T('08:10 1층 대기 '+a+'명 → '+b+'명','Lobby at 08:10: '+a+' → '+b,'08:10の1階待ち '+a+'人 → '+b+'人')
 }
 choice.onchange=()=>{said.textContent='';preview()}
 apply.onclick=()=>{undo.push(state.robot);change(read(),T('적용','applied','適用'));back.focus()}
 back.onclick=()=>{change(undo.pop(),T('복원','restored','復元'));if(back.disabled)choice.focus()}
 const node=section('robot',el('h2',{class:'lb-h'},T('로봇 탑승 시각','Robot departure','ロボットの乗車時刻')),el('div',{class:'line'},el('label',{class:'lb-field',for:'due'},T('B호기 · 1층→9층','Lift B · 1F to 9F','B号機・1階→9階')),choice,apply,back),holder,said,all)
 return {node,update(){choice.value=state.robot??'off';said.textContent='';preview()}}
}

/* Time by destination: lobby wait and ride, averaged over the 21 mornings */
function floorsCard(){
 const title=heading('floorsTitle'),note=text('floorsNote'),keys=el('p',{class:'keys'}),plot=el('div',{id:'profile'}),more=el('a',{class:'lb-btn',href:link('campus/peak.html',{role:'desk'})},T('층별 차이가 큰 고층 건물 보기','Tall buildings, where floors differ','階で差が出る高層ビルを見る'))
 let rows=[],today=[]
 const chart=lab.floorChart(plot,{label:T('가는 층','Destination floor','行き先の階'),pick:f=>{state.floor=f;chart.select(f)}})
 const node=section('byfloor',title,note,keys,plot,more)
 return {node,update(){
  const mornings=morningsOf(state.policy),top=state.low?8:16,list=Array.from({length:top-1},(_,i)=>i+2)
  rows=list.map(f=>campus.floorTime(mornings,f));today=list.map(f=>campus.floorTime([mornings[0]],f))
  const waits=rows.map(r=>r.wait),spread=Math.max(...waits)-Math.min(...waits),mean=waits.reduce((a,b)=>a+b,0)/waits.length
  const worst=today.reduce((a,b)=>b.wait>a.wait?b:a),usual=rows[worst.floor-2]
  title.textContent=T('모의 아침 21번을 평균하면 층별 대기 차이는 '+span(spread)+'입니다.','Across 21 simulated mornings, waits differ by '+span(spread)+' between floors.','模擬の朝21回を平均すると、階による待ち時間の差は'+span(spread)+'です。')
  note.textContent=T('재생 중인 하루에는 '+worst.floor+'층 승객이 '+span(worst.wait)+'로 가장 오래 기다렸지만, 평균은 '+span(usual.wait)+'입니다. 높은 층은 타는 시간이 깁니다.',
   'In the replayed morning people to '+worst.floor+'F waited longest, '+span(worst.wait)+', but their average is '+span(usual.wait)+'. Higher floors ride longer.',
   '再生中の1日では'+worst.floor+'階へ行く人が'+span(worst.wait)+'で最も長く待ちましたが、平均は'+span(usual.wait)+'です。高い階ほど乗車時間が長くなります。')
  keys.replaceChildren(named(tone[state.policy],T('1층 대기','Lobby wait','1階の待ち')),named('is-ride',T('타는 시간','Ride','乗車')),named('is-day',T('재생 중인 하루의 대기','Wait on the replayed morning','再生中の1日の待ち')))
  const most=Math.max(...rows.map(r=>r.wait+r.ride),...today.map(r=>r.wait)),step=[30,60,120,300,600].find(s=>most/s<=4)||900,scale=Math.max(most*1.02,Math.ceil(most/step*2)/2*step),ticks=[]
  for(let t=0;t<=scale;t+=step)ticks.push([t/scale,t?span(t):'0'])
  chart.draw({to:top,ticks,stack:true,mark:f=>today[f-2].wait/scale,
   bars:f=>[{tone:tone[state.policy],size:rows[f-2].wait/scale},{tone:'is-ride',size:rows[f-2].ride/scale}],
   text:f=>[floor(f)+' · '+T('합계 ','total ','合計 ')+sum(rows[f-2].wait,rows[f-2].ride),T('1층 대기 ','Lobby ','1階の待ち ')+span(rows[f-2].wait),T('타는 시간 ','Ride ','乗車 ')+span(rows[f-2].ride),T('재생 중인 하루 ','This morning ','再生中の1日 ')+span(today[f-2].wait)]})
  chart.select(Math.min(top,state.floor))
 }}
}

/* Control desk */
function desk(){
 const title=heading('answer'),note=text('share'),holder=el('div')
 const player=replay({tall:true,tones:tone,draw(t){
  const cells=both().map(run=>{
   const s=at(run,t),w=campus.waitComparison(run,Math.min(t,run.length-1)),m=w.longest
   return [people(s.q),people(s.board-s.done),people(s.done),w.mean===null?'–':span(w.mean),
    m?[span(m.seconds),el('i',{},T(m.floor+'층행 · ',m.floor+'F · ',m.floor+'階・')+(m.boarded?T('탑승','aboard','乗車'):T('대기 중','waiting','待機中')))]:['–',el('i')],
    w.freight===null?[T('예약 전','Not due yet','予約前'),el('i')]:[span(w.freight),el('i',{},w.loaded?T('실음','loaded','積込済み'):T('대기 중','waiting','待機中'))]]
  })
  holder.replaceChildren(table(['',...names.map((x,i)=>named(tone[i],x))],[T('1층 대기','In the lobby','1階の待ち'),T('승강기 안','Riding','乗車中'),T('내린 승객','Out','降車'),T('탑승한 승객의 평균 대기','Average wait of those aboard','乗車した人の平均待ち'),T('가장 오래 기다린 승객','Longest wait','最も長く待った人'),T('화물이 기다린 시간','Freight wait','貨物の待ち')].map((x,i)=>[x,cells[0][i],cells[1][i]]),{class:'lb-table live'}))
 }})
 const robot=robotCard(update),floors=floorsCard()
 view.replaceChildren(el('div',{class:'two'},section('queue',title,note,player.top,player.scrub,player.ends,player.steps,holder),el('div',{class:'side'},robot.node,floors.node)))
 function update(){
  const runs=both(),tops=runs.map(peakOf),own=runs[state.policy],end=Math.max(...runs.map(r=>r.drain.lastDelivery??r.length-1)),trip=tripOf(own),top=tops[state.policy],other=tops[1-state.policy]
  title.textContent=T('1층 대기는 '+clock(top.t)+'에 '+top.q+'명까지 늘어납니다.','The lobby fills to '+people(top.q)+' at '+clock(top.t)+'.','1階の待ちは'+clock(top.t)+'に'+top.q+'人まで増えます。')
  note.textContent=T(names[1-state.policy]+' 배차에서는 '+clock(other.t)+'에 최대 '+other.q+'명입니다.','With '+names[1-state.policy].toLowerCase()+' the peak is '+other.q+' at '+clock(other.t)+'.',names[1-state.policy]+'の配車では'+clock(other.t)+'に最大'+other.q+'人です。')
  player.fill(runs,{end,bands:[[0,300,'arrive']],jumps:[...tops.map((s,i)=>[T(names[i]+' 최대',names[i]+' peak',names[i]+' 最多'),s.t]),[T('로봇 탑승','Robot boards','ロボット乗車'),trip?.start??null],[T('10분 시점','At 08:10','08:10時点'),600]]})
  player.seek(Math.min(time??top.t,end))
  floors.update()
  sync()
 }
 return ()=>{update();robot.update()}
}

/* Field check of the robot trip */
let checked=false,confirming=false,lastSlot=60
function field(){
 const title=heading('answer'),note=text('share'),choice=el('select',{class:'lb-select',id:'due'},slots.map(t=>el('option',{value:t},clock(t))))
 const actions=el('div',{class:'line'}),said=el('p',{class:'lb-p',id:'said',role:'status'}),same=text('same'),facts=el('div'),effect=el('div')
 const levels=el('div',{class:'levels','aria-hidden':true},Array.from({length:16},(_,i)=>el('span',{},floor(16-i)))),car=el('div',{class:'cab'}),well=el('div',{class:'well'},el('span',{class:'goal'},T('로봇 목적지','Robot stop','目的階')),car)
 const button=(id,name,act,main)=>{const b=el('button',{class:'lb-btn'+(main?' main':''),id,type:'button'},name);b.onclick=()=>{act();actions.querySelector('button')?.focus()};return b}
 const player=replay({tones:[tone[state.policy],'is-none'],draw(t){
  const run=runOf(state.policy),none=runOf(state.policy,null),s=at(run,t),c=s.cabins[1],diff=s.q-at(none,t).q
  car.textContent=c.job?(c.phase==='복귀'?T('빈 차','Empty','空車'):T('로봇','Robot','ロボット')):people(c.count)
  car.className='cab'+(c.job?' is-service':'')
  facts.replaceChildren(table([T('B호기','Lift B','B号機'),clock(t)],[
   [T('위치','Position','位置'),floor(Math.round(c.position))],[T('상태','State','状態'),phases[c.phase]],
   [T('1층 대기','In the lobby','1階の待ち'),people(s.q)],
   [T('로봇이 없을 때와 비교','Compared with no robot','ロボットなしとの差'),state.robot===null?'–':diff?(diff>0?'+':'−')+people(Math.abs(diff)):T('차이 없음','Same','差なし')]]))
 },move(t){
  const run=runOf(state.policy),i=Math.min(Math.floor(t),run.length-1),a=run[i].cabins[1].position,b=(run[i+1]||run[i]).cabins[1].position
  car.style.bottom=(a-1+(b-a)*(t-i))*6.25+'%'
 }})
 view.replaceChildren(el('div',{class:'two field'},section('job',title,note,el('label',{class:'lb-field wide'},el('span',{},T('예약 시각','Booked for','予約時刻')),choice),same,actions,said,effect),section('ride',player.top,player.scrub,player.ends,player.steps,el('div',{class:'shaft'},el('div',{class:'tower'},levels,well),facts))))
 choice.onchange=()=>{state.robot=+choice.value;checked=confirming=false;said.textContent='';time=null;update();choice.focus()}
 function update(){
  const off=state.robot===null,run=runOf(state.policy),none=runOf(state.policy,null),trip=tripOf(run)
  if(!off)lastSlot=state.robot
  choice.value=off?lastSlot:state.robot
  choice.disabled=off
  title.textContent=off?T('로봇 예약을 취소했습니다.','The robot booking is cancelled.','ロボットの予約を取り消しました。'):trip.start===trip.due?T('로봇이 예약한 시각에 바로 탑니다.','The robot boards at the booked time.','ロボットは予約どおりの時刻に乗ります。'):T('로봇이 예약보다 '+span(trip.start-trip.due)+' 늦게 탑니다.','The robot boards '+span(trip.start-trip.due)+' after the booked time.','ロボットは予約より'+span(trip.start-trip.due)+'遅れて乗ります。')
  note.textContent=off?T('승객과 화물만 운행합니다. 화물은 그대로 08:02:30에 예약되어 있습니다.','Only passengers and freight run. Freight stays booked for 08:02:30.','乗客と貨物だけを運びます。貨物の予約は08:02:30のままです。'):
   T('B호기가 1층에 돌아와야 실을 수 있습니다. '+clock(trip.start)+'에 싣고 '+clock(trip.arrive)+'에 9층에 닿습니다.','Lift B has to be back in the lobby first. It loads at '+clock(trip.start)+' and reaches 9F at '+clock(trip.arrive)+'.','B号機が1階に戻らないと積み込めません。'+clock(trip.start)+'に積み込み、'+clock(trip.arrive)+'に9階へ着きます。')
  // The latest slot that still catches the same trip.
  const later=off?null:slots.filter(t=>t>state.robot&&tripOf(runOf(state.policy,t)).arrive===trip.arrive).at(-1)
  same.textContent=later?T(clock(later)+'에 예약해도 도착 시각은 같습니다.','Booking '+clock(later)+' gives the same arrival.',clock(later)+'に予約しても到着時刻は同じです。'):''
  same.hidden=!later
  actions.replaceChildren(...off?[button('restore',T('예약 복원','Restore booking','予約を戻す'),()=>{state.robot=lastSlot;said.textContent=T('예약을 되돌렸습니다.','Booking restored.','予約を戻しました。');time=null;update()},true)]:
   confirming?[button('keep',T('돌아가기','Keep it','戻る'),()=>{confirming=false;said.textContent='';update()}),button('drop',T('취소 확정','Cancel it','取り消す'),()=>{confirming=checked=false;state.robot=null;said.textContent='';update()},true)]:
   [checked?null:button('check',T('예약 확인 완료','Mark as checked','確認済みにする'),()=>{checked=true;said.textContent=T('점검을 마쳤습니다. 예약은 유지됩니다.','Checked. The booking stays.','点検を終えました。予約はそのままです。');update()},true),
    button('cancel',T('모의 예약 취소','Cancel booking','予約を取り消す'),()=>{confirming=true;said.textContent=T('로봇 예약을 취소할까요? 화물은 그대로 운행합니다.','Cancel the robot booking? Freight still runs.','ロボットの予約を取り消しますか？ 貨物はそのまま運行します。');update()})].filter(Boolean))
  effect.replaceChildren(table(['',T('로봇 운행','With robot','ロボットあり'),T('로봇 없음','No robot','ロボットなし')],[
   [T('08:10 1층 대기','Lobby at 08:10','08:10の1階待ち'),off?'–':people(at(run,600).q),people(at(none,600).q)],
   [T('승객 평균 대기','Average wait','乗客の平均待ち'),off?'–':span(averageWait(run)),span(averageWait(none))]]))
  player.scrub.querySelector('polyline').setAttribute('class',tone[state.policy])
  const end=Math.max(run.drain.lastDelivery??0,none.drain.lastDelivery??0,trip?.back??0)
  player.fill([run,none],{end,bands:trip?[[trip.due,trip.start,'due'],[trip.start,trip.arrive,'go']]:[],jumps:[[T('예약','Booked','予約'),trip?.due??null],[T('로봇 탑승','Robot boards','ロボット乗車'),trip?.start??null],[T('9층 도착','At 9F','9階着'),trip?.arrive??null],[T('1층 복귀','Back at 1F','1階に復帰'),trip?.back??null]]})
  player.seek(Math.min(time??trip?.start??150,end))
  sync()
 }
 return update
}

/* Owner: lobby time under both rules, up to a chosen moment */
function owner(){
 const title=heading('answer'),note=text('share'),pair=el('div',{class:'figures'}),holder=el('div'),others=text('others'),pending=el('details',{class:'lb-more'},el('summary',{}),el('div'))
 const player=replay({tall:true,tones:tone,draw(t){
  const runs=both(),mornings=[0,1].map(p=>morningsOf(p)),total=runs.map(r=>campus.lobbyTime(r.history,t)),change=total[0]?100*(total[1]/total[0]-1):0
  const percent=x=>Math.abs(x).toFixed(1)+'%',when=clock(t),minutes=x=>(x/60).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})
  title.textContent=Math.abs(change)<.05?T(when+'까지는 두 방식의 대기가 같습니다.','Until '+when+' both rules wait the same.',when+'まではどちらも同じ待ち時間です。'):
   T('구역 우선 배차는 '+when+'까지의 1층 대기를 '+percent(change)+(change<0?' 줄입니다.':' 늘립니다.'),'Zone priority '+(change<0?'cuts':'adds')+' '+percent(change)+(change<0?' of':' to')+' the lobby wait until '+when+'.','ゾーン優先の配車は'+when+'までの1階の待ちを'+percent(change)+(change<0?'減らします。':'増やします。'))
  pair.replaceChildren(...total.map((x,i)=>el('div',{},named(tone[i],names[i]),el('b',{},minutes(x),el('small',{},T('인·분',' person-min','人分'))),el('span',{},T('1인당 '+span(x/state.n),span(x/state.n)+' each','1人あたり'+span(x/state.n))))))
  const rest=mornings[0].slice(1).map((a,i)=>{const base=campus.lobbyTime(a,t);return base?100*(campus.lobbyTime(mornings[1][i+1],t)/base-1):0}),less=rest.filter(x=>x<-.05).length,sign=x=>(x>.05?'+':x<-.05?'−':'')+percent(x)
  others.textContent=rest.every(x=>Math.abs(x)<.05)?T('다른 모의 아침 20번에서도 차이가 없습니다.','On 20 other simulated mornings there is no difference either.','別の模擬の朝20回でも差はありません。'):T('다른 모의 아침 20번에서는 '+less+'번 줄었고, 변화는 '+sign(Math.min(...rest))+'에서 '+sign(Math.max(...rest))+' 사이입니다.','On 20 other simulated mornings it fell '+less+' times, ranging from '+sign(Math.min(...rest))+' to '+sign(Math.max(...rest))+'.','別の模擬の朝20回では'+less+'回減り、変化は'+sign(Math.min(...rest))+'から'+sign(Math.max(...rest))+'の間です。')
  const cells=runs.map(run=>{const s=at(run,t);return [people(s.q),people(s.board-s.done),people(s.done),typeof s.p95==='number'?span(s.p95):'–']})
  holder.replaceChildren(table([clock(t),...names.map((x,i)=>named(tone[i],x))],[T('1층 대기','In the lobby','1階の待ち'),T('승강기 안','Riding','乗車中'),T('내린 승객','Out','降車'),T('탑승한 승객의 95%가 탄 시간','95% of those aboard waited up to','乗車した人の95%が乗った時間')].map((x,i)=>[x,cells[0][i],cells[1][i]])))
  pending.firstElementChild.textContent=T(when+'까지 타지 못한 승객의 목적층','Destinations of people not aboard at '+when,when+'までに乗れていない人の行き先')
  pending.lastElementChild.replaceChildren(...runs.map((run,i)=>{
   const left=run.history.filter(p=>p.t<=t&&!(p.boarded<=t)),list=[...new Set(left.map(p=>p.f))].sort((a,b)=>a-b)
   return el('p',{class:'lb-p'},el('b',{},names[i]+' '),list.map(f=>floor(f)+' '+people(left.filter(p=>p.f===f).length)).join(' · ')||T('없음','None','なし'))
  }))
 }})
 view.replaceChildren(el('div',{class:'two'},section('queue',title,pair,others,player.top,player.scrub,player.ends,player.steps),el('div',{class:'side'},section('then',holder,pending),section('next',el('h2',{class:'lb-h'},T('건물이 더 높다면','In a taller building','もっと高いビルなら')),el('p',{class:'lb-p'},T('20층, 32층, 48층 건물에서 구역을 나눴을 때 층마다 대기가 어떻게 달라지는지 비교합니다.','Compare how zoning changes the wait for each floor of a 20, 32 or 48-floor building.','20階、32階、48階建てのビルでゾーンを分けたとき、階ごとの待ち時間がどう変わるかを比べます。')),el('a',{class:'lb-btn',id:'peakLink',href:link('campus/peak.html',{role:'owner'})},T('고층 건물 비교','Compare tall buildings','高層ビルを比較'))))))
 return ()=>{
  const runs=both(),end=Math.max(...runs.map(r=>r.drain.lastDelivery??r.length-1))
  player.fill(runs,{end,bands:[[0,300,'arrive']],jumps:[[T('도착 끝','Arrivals end','到着終了'),300],[T('10분 시점','At 08:10','08:10時点'),600],[T('마지막 하차','Last exit','最後の降車'),end]]})
  player.seek(Math.min(600,end))
  sync()
 }
}

/* One passenger: how long to a floor, and when to come */
function journey(){
 const worker=state.role==='staff'
 const choice=el('select',{class:'lb-select',id:'floor'},Array.from({length:15},(_,i)=>el('option',{value:i+2},floor(i+2))))
 const title=heading('answer'),note=text('share'),legs=el('div',{class:'legs'}),holder=el('div'),compare=worker?el('div'):el('details',{class:'lb-more'},el('summary',{},T('배차 방식별 비교','By dispatch rule','配車方式ごとの比較')),holder)
 if(worker)compare.append(el('h2',{class:'lb-h'},T('배차 방식이 바뀌면','If the dispatch rule changes','配車方式が変わると')),holder,el('p',{class:'lb-p fine'},T('배차 방식은 건물에서 정하며 승객이 고를 수 없습니다.','The building sets the rule; passengers cannot choose it.','配車方式は建物側が決めるもので、乗客は選べません。')))
 const come=heading('comeTitle'),columns=el('div',{class:'plot',id:'arrivals',role:'group','aria-label':T('1층에 오는 시각','Arrival time','1階に来る時刻')}),said=el('p',{class:'lb-p',id:'said',role:'status'})
 const visit=el('a',{class:'lb-btn',id:'visit'},T('방문객 화면으로 보기','Open the visitor view','来訪者の画面で見る')),tall=el('a',{class:'lb-btn',id:'peakLink'},T('고층 건물의 같은 층','Same floor in a tall building','高層ビルの同じ階'))
 const cards=[section('trip',el('label',{class:'lb-field wide'},el('span',{},T('1층에서 가는 층','From the lobby to','1階からの行き先')),choice),title,note,legs,compare)]
 cards.push(section('come',come,columns,said))
 view.replaceChildren(el('div',{class:'two journey'},cards,worker?el('div',{class:'line links'},visit,tall):null))
 let half=null
 choice.onchange=()=>{state.floor=+choice.value;update()}
 function update(){
  const mornings=morningsOf(state.policy),mine=campus.floorTime(mornings,state.floor),name=floor(state.floor)
  choice.value=state.floor
  visit.href=link('campus/index.html',{...address('guest'),role:'guest'})
  tall.href=link('campus/peak.html',{role:'staff',floor:state.floor})
  const none=!mine.count
  for(const node of [legs,compare,columns.parentElement])node.hidden=none
  if(none){
   title.textContent=T(name+'으로 가는 모의 승객이 없습니다.','No simulated passengers go to '+name+'.',name+'へ行く模擬の乗客はいません。')
   note.textContent=T('목적층이 2–8층으로 제한되어 있습니다. 다른 층을 고르세요.','Destinations are limited to floors 2–8. Choose another floor.','行き先が2〜8階に限られています。別の階を選んでください。')
   return sync()
  }
  title.textContent=T('1층에서 '+name+'까지 평균 '+sum(mine.wait,mine.ride)+' 걸립니다.','From the lobby to '+name+' takes '+sum(mine.wait,mine.ride)+' on average.','1階から'+name+'まで平均'+sum(mine.wait,mine.ride)+'かかります。')
  note.textContent=T('모의 아침 21번의 '+name+' 승객 '+mine.count+'명 기준입니다. 10명 중 9명은 '+span(mine.low)+'에서 '+span(mine.high)+' 사이였습니다.','Based on '+mine.count+' passengers to '+name+' over 21 simulated mornings. Nine in ten took between '+span(mine.low)+' and '+span(mine.high)+'.','模擬の朝21回で'+name+'へ行った'+mine.count+'人の結果です。10人中9人は'+span(mine.low)+'から'+span(mine.high)+'の間でした。')
  const total=mine.wait+mine.ride,part=(cls,label,s)=>{const x=el('div',{class:cls},el('i',{}),named(cls,label),el('b',{},span(s)));x.style.setProperty('--w',100*s/total+'%');return x}
  legs.replaceChildren(part(tone[state.policy],T('1층 대기','Lobby wait','1階の待ち'),mine.wait),part('is-ride',T('타는 시간','Ride','乗車'),mine.ride))
  const rules=[0,1].map(p=>campus.floorTime(morningsOf(p),state.floor))
  holder.replaceChildren(table(['',T('1층 대기','Lobby wait','1階の待ち'),T('타는 시간','Ride','乗車'),T('합계','Total','合計')],rules.map((r,i)=>[named(tone[i],names[i]),span(r.wait),span(r.ride),sum(r.wait,r.ride)])))
  const arrivals=campus.arrivalTimes(mornings),most=Math.max(...arrivals.map(a=>a.wait+mine.ride)),first=arrivals[0],last=arrivals.at(-1)
  come.textContent=T('08:00에 오면 '+sum(first.wait,mine.ride)+', 08:04:30에 오면 '+sum(last.wait,mine.ride)+' 걸립니다.','Arriving at 08:00 takes '+sum(first.wait,mine.ride)+'; at 08:04:30, '+sum(last.wait,mine.ride)+'.','08:00に来ると'+sum(first.wait,mine.ride)+'、08:04:30に来ると'+sum(last.wait,mine.ride)+'かかります。')
  function choose(i){
   half=i
   ;[...columns.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
   const a=arrivals[i]
   said.textContent=T(clock(a.from)+'–'+clock(a.to)+'에 1층에 오면 평균 '+span(a.wait)+' 기다린 뒤 '+span(mine.ride)+' 동안 타고 올라갑니다.','Arriving between '+clock(a.from)+' and '+clock(a.to)+', people wait '+span(a.wait)+' and ride '+span(mine.ride)+' on average.',clock(a.from)+'〜'+clock(a.to)+'に1階へ来ると、平均'+span(a.wait)+'待ち、'+span(mine.ride)+'乗ります。')
  }
  columns.replaceChildren(...arrivals.map((a,i)=>{
   const ride=el('i',{class:'is-ride'}),wait=el('i',{class:tone[state.policy]})
   ride.style.height=100*mine.ride/most+'%'
   wait.style.height=100*a.wait/most+'%'
   const b=el('button',{class:'half',type:'button','aria-label':clock(a.from)+' · '+sum(a.wait,mine.ride)},el('span',{class:'pile','aria-hidden':true},el('b',{},sum(a.wait,mine.ride)),ride,wait),el('span',{},i%2?'':clock(a.from).slice(0,5)))
   b.onclick=()=>choose(i)
   return b
  }))
  choose(half??0)
  sync()
 }
 return update
}

/* Role menu and wiring */
let update=()=>{}
function sync(){
 lab.remember(address(state.role))
 for(const a of get('roles').querySelectorAll('a'))a.href=link('campus/index.html',address(a.dataset.role))
}
function open(role){
 leave()
 leave=()=>{}
 time=null
 state.role=role
 confirming=false
 document.title=roles[role][0]+' · '+T('승강기 모의 화면','Elevator simulation','エレベーターの模擬画面')+' · Aetherion'
 for(const a of get('roles').querySelectorAll('a'))a.dataset.role===role?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')
 root.dataset.role=role
 update={desk,field,owner,staff:journey,guest:journey}[role]()
 refresh()
}
function refresh(){
 const own=['staff','guest'].includes(state.role)
 if(own)set('setting',T('모의 계산이며 실시간 안내가 아닙니다. 08:00부터 5분 동안 승객 '+state.n+'명이 오는 아침, '+names[state.policy]+' 배차 기준입니다.','Simulated, not live guidance. A morning with '+state.n+' passengers between 08:00 and 08:05, dispatched by '+names[state.policy].toLowerCase()+'.','模擬計算で、リアルタイムの案内ではありません。08:00から5分間に乗客'+state.n+'人が来る朝を、'+names[state.policy]+'の配車で計算しています。'))
 else set('setting',T('모의 계산입니다. 08:00부터 5분 동안 승객 '+state.n+'명이 1층에 오고, 10인승 승강기 3대가 '+(state.low?'2–8층':'2–16층')+'으로 나릅니다.','Simulated. '+state.n+' passengers reach the lobby between 08:00 and 08:05, and three 10-person lifts take them to floors '+(state.low?'2–8':'2–16')+'.','模擬計算です。08:00から5分間に乗客'+state.n+'人が1階に来て、定員10人のエレベーター3台が'+(state.low?'2〜8階':'2〜16階')+'へ運びます。'))
 get('demand').value=state.n
 get('floors').value=state.low?'low':'all'
 get('policy').value=state.policy
 update()
}
get('roles').setAttribute('aria-label',T('역할','Role','役割'))
get('roles').append(...groups.map(([id,name,list])=>el('div',{},el('span',{},name),el('div',{class:'lb-seg'},list.map((role,i)=>{
 const a=el('a',{class:'lb-tab','data-role':role,id:i?undefined:id,href:'#'},el('span',{class:'lb-short'},roles[role][1]),el('span',{class:'lb-full'},roles[role][0]))
 a.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return
  e.preventDefault()
  if(role===state.role)return
  history.pushState(null,'',a.href)
  open(role)
 }
 return a
})))))
addEventListener('popstate',()=>{const role=roleOf(new URLSearchParams(location.search));if(role!==state.role)open(role)})
get('demand').onchange=e=>{state.n=+e.target.value;time=null;refresh()}
get('floors').onchange=e=>{state.low=e.target.value==='low';time=null;refresh()}
get('policy').onchange=e=>{state.policy=+e.target.value;refresh()}
open(state.role)
})()
