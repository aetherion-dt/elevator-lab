;(()=>{
const {T,params,span,signed,people,floor,el,table,named}=lab
const get=id=>document.getElementById(id),root=get('lab'),set=(id,text)=>{get(id).textContent=text}
const role=['owner','desk','staff'].includes(params.get('role'))?params.get('role'):null
lab.menu('campus/peak.html',{'campus/index.html':{role}})
lab.themeButton()

const tone=['is-fifo','is-zone'],names=[T('공동 운행','Shared','共用運行'),T('구역 전담','Zoned','ゾーン専用')]
const buildings={A:20,B:32,C:48}
const measures={mean:T('평균','Average','平均'),p95:T('95%가 탄 시간','95% boarded','95%が乗った時間'),max:T('가장 오래','Longest','最長')}
const state={building:buildings[params.get('building')]?params.get('building'):'C',measure:measures[params.get('measure')]?params.get('measure'):'p95',floor:Number(params.get('floor'))}
const range=z=>z.from===z.to?floor(z.from):T(z.from+'–\u2060'+z.to+'층',z.from+'–\u2060'+z.to+'F',z.from+'〜\u2060'+z.to+'階')
const memo={}
let runs

/* Fixed labels */
root.querySelector('h1').textContent=role==='owner'?T('고층 건물 출근 대기 요약','High-rise morning waits, summary','高層ビルの朝の待ち時間・概要'):T('고층 건물 출근 대기','Morning waits in tall buildings','高層ビルの朝の待ち時間')
get('building').setAttribute('aria-label',T('건물 높이','Building height','建物の高さ'))
get('building').append(...Object.entries(buildings).map(([key,top])=>el('button',{class:'lb-tab',type:'button','data-key':key},T(top+'층',top+' floors',top+'階'))))
get('measure').setAttribute('aria-label',T('비교 기준','Measure','比較の基準'))
get('measure').append(...Object.entries(measures).map(([key,name])=>el('button',{class:'lb-tab',type:'button','data-measure':key},name)))
get('lookup').firstElementChild.textContent=T('가는 층','Floor','行き先')
get('down').setAttribute('aria-label',T('한 층 아래','One floor down','1階下'))
get('up').setAttribute('aria-label',T('한 층 위','One floor up','1階上'))
set('find',T('조회','Look up','表示'))
set('worst',T('가장 오래 기다리는 층','Longest wait','最も長く待つ階'))
get('whole').firstElementChild.textContent=T('건물 전체','Whole building','建物全体')
get('whole').hidden=role==='staff'
get('rules').firstElementChild.textContent=T('계산 규칙','How it is calculated','計算ルール')
get('rules').lastElementChild.append(...T([
 '2층부터 층마다 업무 좌석 120석의 20%인 24명이 08:00부터 5분 동안 1층에 고르게 도착합니다. 난수 시드 42로 만들었고 실제 운행 기록은 쓰지 않습니다.',
 '‘가장 오래 기다리는 층’은 구역 전담 결과에서 고른 기준으로 가장 긴 층입니다.',
 '16인승 승강기 3대를 한 묶음으로 봅니다. 20층은 2묶음, 32층은 3묶음, 48층은 4묶음이고 모두 1층에서 출발합니다.',
 '공동 운행은 모든 승강기가 먼저 온 순서로 태워 전 층에 갑니다. 구역 전담은 묶음마다 이어진 층만 맡습니다.',
 '로봇은 08:01부터 최고층까지 한 번 전용으로 갑니다. 공동 운행은 마지막 호기가, 구역 전담은 최고층을 맡은 묶음에서 먼저 비는 승강기가 태웁니다. 두 조건이 함께 바뀌므로 각각의 효과를 나눌 수 없습니다.',
 '한 층 이동 2초, 승차 5초, 정차 4초, 로봇 싣기 8초와 내리기 12초입니다. 화물, 내려가는 승객, 가속과 감속은 넣지 않았습니다.',
 '대기는 1층 도착부터 탑승까지입니다. 95%가 탄 시간은 100명 중 95명이 탈 때까지 걸린 대기로, 통계에서는 P95라고 부릅니다.'
],[
 'From floor 2 up, 24 people per floor (20% of 120 desks) reach the lobby evenly between 08:00 and 08:05. They are generated with random seed 42; no operating records are used.',
 '“Longest wait” is the floor with the highest value of the chosen measure in the zoned run.',
 'Three 16-person lifts form a bank: two banks for 20 floors, three for 32 and four for 48. Every lift starts in the lobby.',
 'Shared: every lift takes the people who came first, to any floor. Zoned: each bank serves its own run of floors.',
 'One robot takes a dedicated trip to the top floor from 08:01, on the last lift when shared and on the first free lift of the top bank when zoned. Both conditions change together, so their effects cannot be separated.',
 'Each floor takes 2 s, boarding 5 s, a stop 4 s, robot loading 8 s and unloading 12 s. Freight, people going down and acceleration are left out.',
 'A wait runs from reaching the lobby to boarding. “95% boarded” is the wait within which 95 of 100 got on, known in statistics as P95.'
],[
 '2階以上の各階で、執務席120席の20%にあたる24人が08:00から5分間に均等に1階へ来ます。乱数シード42で作った人数で、実際の運行記録は使っていません。',
 '「最も長く待つ階」は、ゾーン専用の結果で選んだ基準の値が最も大きい階です。',
 '定員16人のエレベーター3台を1群とします。20階建ては2群、32階建ては3群、48階建ては4群で、すべて1階から出発します。',
 '共用運行は全台が先に来た順に乗せて全階へ行きます。ゾーン専用は群ごとに連続した階だけを受け持ちます。',
 'ロボットは08:01から最上階まで1回専用で運びます。共用運行では最後の号機、ゾーン専用では最上部を受け持つ群で先に空いた号機が乗せます。二つの条件が同時に変わるため、効果を分けることはできません。',
 '1階分の移動2秒、乗車5秒、停止4秒、ロボットの積込8秒と荷降ろし12秒です。貨物、下りの利用者、加減速は含みません。',
 '待ち時間は1階に着いてから乗るまでです。「95%が乗った時間」は100人中95人が乗るまでの待ち時間で、統計ではP95と呼びます。'
]).map(x=>el('li',{},x)))

/* Waits by floor */
const chart=lab.floorChart(get('profile'),{label:T('가는 층','Destination floor','行き先の階'),pick:choose})
const longest=()=>{const m=state.measure,rows=runs.map(r=>r.floors);return rows[1].reduce((a,b)=>b[m]>a[m]?b:a).floor}
function drawFloors(){
 const {measure}=state,[shared,zoned]=runs
 const most=Math.max(...runs.flatMap(r=>r.floors.map(f=>f[measure]))),step=[60,120,300,600].find(s=>most/s<=4.2)||600
 const scale=Math.ceil(most/step*4)/4*step,ticks=[]
 for(let t=0;t<=scale;t+=step)ticks.push([t/scale,t?span(t):'0'])
 chart.draw({to:shared.top,ticks,every:shared.top>24?5:shared.top>16?2:1,
  bars:f=>runs.map((r,i)=>({tone:tone[i],size:r.floors[f-2][measure]/scale})),
  text:f=>[floor(f),...runs.map((r,i)=>names[i]+' '+span(r.floors[f-2][measure]))],
  groups:zoned.zones.map(z=>({from:z.from,to:z.to,name:[z.from+T('–','–','〜')+z.to,el('i',{},T('층','F','階'))]}))})
 get('keys').replaceChildren(...runs.map((r,i)=>el('span',{},named(tone[i],names[i]),el('b',{},span(r[measure])))))
 // Largest and smallest change among the zones, in the figures shown in the table.
 const change=zoned.zones.map((z,i)=>({z,by:Math.round(z[measure])-Math.round(shared.zones[i][measure])}))
 const best=change.reduce((a,b)=>b.by<a.by?b:a),last=change.reduce((a,b)=>b.by>a.by?b:a)
 const end=last.by<-20?T(range(last.z)+'은 '+span(last.by)+' 줄어듭니다',range(last.z)+' save '+span(last.by),range(last.z)+'は'+span(last.by)+'短くなります'):
  last.by>20?T(range(last.z)+'은 '+span(last.by)+' 늘어납니다',range(last.z)+' wait '+span(last.by)+' longer',range(last.z)+'は'+span(last.by)+'長くなります'):
  T(range(last.z)+'은 거의 그대로입니다',range(last.z)+' barely change',range(last.z)+'はほとんど変わりません')
 set('headline',T('구역을 나누면 '+range(best.z)+'의 대기가 '+span(best.by)+' 줄고, '+end+'.','With zones, '+range(best.z)+' save '+span(best.by)+'; '+end+'.','ゾーンに分けると'+range(best.z)+'の待ちが'+span(best.by)+'短くなり、'+end+'。'))
 const row=(name,a,b,show=span,diff=signed)=>[name,show(a),show(b),diff(Math.round(b)-Math.round(a))]
 const count=n=>(n>0?'+':n<0?'−':'±')+Math.abs(n)
 get('whole').lastElementChild.replaceChildren(table(['',named(tone[0],names[0]),named(tone[1],names[1]),T('차이','Change','差')],[
  ...zoned.zones.map((z,i)=>row(range(z),shared.zones[i][measure],z[measure])),
  row(T('전체','All','全体'),shared[measure],zoned[measure]),
  row(T('08:10까지 못 탄 승객','Not aboard by 08:10','08:10までに乗れない人'),shared.waiting,zoned.waiting,people,count),
  row(T('로봇이 08:01부터 기다린 시간','Robot wait from 08:01','ロボットが08:01から待った時間'),shared.robot.delay,zoned.robot.delay),
  [T('정원 16명을 채운 운행','Trips leaving full','満員で出た運行'),...runs.map(r=>r.full+' / '+r.trips.length),'']
 ],{class:'lb-table whole'}))
}

/* One floor */
function show(f,typed=false){
 const {top}=runs[0]
 if(!Number.isInteger(f)||f<2||f>top){
  set('error',T('2~'+top+'층 사이의 숫자를 입력하세요.','Enter a floor from 2 to '+top+'.','2〜'+top+'階の数字を入力してください。'))
  get('floor').setAttribute('aria-invalid','true')
  if(typed)get('floor').focus()
  return false
 }
 state.floor=f
 set('error','')
 get('floor').removeAttribute('aria-invalid')
 get('floor').value=f
 get('down').disabled=f===2
 get('up').disabled=f===top
 chart.select(f)
 const [a,b]=runs.map(r=>r.floors[f-2])
 const cells=(name,key)=>[name,span(a[key]),span(b[key]),signed(Math.round(b[key])-Math.round(a[key]))]
 get('answer').replaceChildren(el('h2',{class:'lb-h'},T(f+'층으로 가는 24명','24 people going to '+f+'F',f+'階へ行く24人')),
  table(['',named(tone[0],names[0]),named(tone[1],names[1]),T('차이','Change','差')],[
   cells(T('평균 대기','Average wait','平均の待ち'),'mean'),
   cells(T('95%가 탄 시간','95% boarded','95%が乗った時間'),'p95'),
   cells(T('가장 오래 기다린 사람','Longest wait','最も長く待った人'),'max')
  ],{class:'lb-table one'}))
 lab.remember({building:state.building==='C'?null:state.building,measure:state.measure==='p95'?null:state.measure,floor:f===longest()?null:f})
 return true
}
function choose(f){show(f)}

/* Wiring */
function refresh(f){
 const {building,measure}=state
 runs=memo[building]??=[peak(building,false),peak(building,true)]
 for(const b of get('building').children)b.setAttribute('aria-pressed',String(b.dataset.key===building))
 for(const b of get('measure').children)b.setAttribute('aria-pressed',String(b.dataset.measure===measure))
 const {top,banks,people:all}=runs[0]
 set('setting',T('모의 계산입니다. '+top+'층 건물의 출근 승객 '+people(all.length)+'이 08:00부터 5분 동안 1층에 오고, 16인승 승강기 '+banks*3+'대가 나릅니다.',
  'Simulated. In a '+top+'-floor building, '+people(all.length)+' reach the lobby between 08:00 and 08:05, and '+banks*3+' lifts for 16 people carry them up.',
  '模擬計算です。'+top+'階建てのビルで通勤客'+people(all.length)+'が08:00から5分間に1階へ来て、定員16人のエレベーター'+banks*3+'台が運びます。'))
 drawFloors()
 show(Number.isInteger(f)&&f>=2&&f<=top?f:longest())
}
for(const b of get('building').children)b.onclick=()=>{state.building=b.dataset.key;refresh(state.floor)}
for(const b of get('measure').children)b.onclick=()=>{state.measure=b.dataset.measure;refresh(state.floor)}
get('lookup').onsubmit=e=>{
 e.preventDefault()
 const typed=get('floor').value.trim()
 if(show(typed===''?NaN:Number(typed),true)&&document.activeElement===get('floor'))get('answer').focus({preventScroll:true})
}
get('down').onclick=()=>show(state.floor-1)
get('up').onclick=()=>show(state.floor+1)
get('worst').onclick=()=>show(longest())
refresh(state.floor)
})()
