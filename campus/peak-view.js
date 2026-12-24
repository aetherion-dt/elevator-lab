;(()=>{
const {T,params,span,signed,people,floor,el,table,named}=lab
const get=id=>document.getElementById(id),root=get('lab'),set=(id,text)=>{get(id).textContent=text}
const role=['owner','desk','staff'].includes(params.get('role'))?params.get('role'):null
lab.menu('campus/peak.html',{'campus/index.html':{role}})
lab.themeButton()

const tone=['is-fifo','is-zone'],names=[T('공동 운행','Shared','共用運行'),T('구역 전담','Zoned','ゾーン専用')]
const buildings={A:20,B:32,C:48},staffs=peak.staff
const measures={mean:T('평균','Average','平均'),p95:T('95%가 탄 시간','95% boarded','95%が乗った時間'),max:T('가장 오래','Longest','最長')}
const state={building:buildings[params.get('building')]?params.get('building'):'C',staff:staffs.find(n=>String(n)===params.get('perfloor'))??staffs[0],measure:measures[params.get('measure')]?params.get('measure'):'p95',floor:Number(params.get('floor'))}
const range=z=>z.from===z.to?floor(z.from):T(z.from+'–\u2060'+z.to+'층',z.from+'–\u2060'+z.to+'F',z.from+'〜\u2060'+z.to+'階')
const memo={}
let runs

/* Fixed labels */
lab.title(role==='owner'?T('고층 건물 출근 대기 요약','High-rise morning waits, summary','高層ビルの朝の待ち時間・概要'):T('고층 건물 출근 대기','Morning waits in tall buildings','高層ビルの朝の待ち時間'))
get('building').setAttribute('aria-label',T('건물 높이','Building height','建物の高さ'))
get('building').append(...Object.entries(buildings).map(([key,top])=>el('button',{class:'lb-tab',type:'button','data-key':key},T(top+'층',top+' floors',top+'階'))))
get('staff').setAttribute('aria-label',T('층당 근무 인원','People working per floor','1階あたりの在館人数'))
get('staff').append(...staffs.map((n,i)=>el('button',{class:'lb-tab',type:'button','data-staff':n},i?T('층당 '+n+'명 · 과부하',n+' per floor, overload','各階'+n+'人・過負荷'):T('층당 '+n+'명',n+' per floor','各階'+n+'人'))))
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
 '2층부터 층마다 근무 인원의 12%가 08:00부터 5분 동안 1층에 고르게 도착합니다. 층당 40명이면 5명, 200명이면 24명입니다. 12%는 첫 화면과 같은 설계 참고값이고, 층당 인원은 가정입니다.',
 '난수 시드 42–62로 만든 모의 아침 21번의 승객을 모두 모아 계산합니다. 인원과 운행 횟수는 아침 한 번의 평균입니다. 실제 운행 기록은 쓰지 않습니다.',
 '층당 200명은 승강기 수에 비해 승객이 너무 많은 과부하 조건입니다. 실제 건물이라면 승강기를 더 두어야 합니다.',
 '‘가장 오래 기다리는 층’은 구역 전담 결과에서 고른 기준으로 가장 긴 층입니다.',
 '16인승 승강기 3대를 한 묶음으로 봅니다. 20층은 2묶음, 32층은 3묶음, 48층은 4묶음이고 모두 1층에서 출발합니다.',
 '공동 운행은 모든 승강기가 먼저 온 순서로 태워 전 층에 갑니다. 구역 전담은 묶음마다 이어진 층만 맡습니다. 한 구역에 3대만 다니므로 붐비지 않을 때는 다음 승강기가 늦게 옵니다.',
 '로봇은 08:01부터 승강기를 기다려 최고층까지 한 번 전용으로 갑니다. 공동 운행은 마지막 호기가, 구역 전담은 최고층을 맡은 묶음에서 먼저 비는 승강기가 태웁니다. 두 조건이 함께 바뀌므로 각각의 효과를 나눌 수 없습니다.',
 '한 층 이동 2초, 승차 5초, 정차 4초, 로봇 싣기 8초와 내리기 12초입니다. 화물, 내려가는 승객, 가속과 감속은 넣지 않았습니다.',
 '대기는 1층 도착부터 탑승까지입니다. 95%가 탄 시간은 100명 중 95명이 탈 때까지 걸린 대기로, 통계에서는 P95라고 부릅니다.'
],[
 'From floor 2 up, 12% of the people on each floor reach the lobby evenly between 08:00 and 08:05: 5 of 40, or 24 of 200. The 12% is the design reference used on the first page; the number of people per floor is an assumption.',
 'Passengers of 21 simulated mornings, random seeds 42–62, are pooled. Counts of people and trips are averages per morning. No operating records are used.',
 '200 people per floor is an overload: far more passengers than this number of lifts can carry. A real building would need more lifts.',
 '“Longest wait” is the floor with the highest value of the chosen measure in the zoned run.',
 'Three 16-person lifts form a bank: two banks for 20 floors, three for 32 and four for 48. Every lift starts in the lobby.',
 'Shared: every lift takes the people who came first, to any floor. Zoned: each bank serves its own run of floors. With only three lifts per zone, the next one takes longer to come when it is not busy.',
 'One robot starts waiting at 08:01 and takes a dedicated trip to the top floor, on the last lift when shared and on the first free lift of the top bank when zoned. Both conditions change together, so their effects cannot be separated.',
 'Each floor takes 2 s, boarding 5 s, a stop 4 s, robot loading 8 s and unloading 12 s. Freight, people going down and acceleration are left out.',
 'A wait runs from reaching the lobby to boarding. “95% boarded” is the wait within which 95 of 100 got on, known in statistics as P95.'
],[
 '2階以上の各階で、在館人数の12%が08:00から5分間に均等に1階へ来ます。40人なら5人、200人なら24人です。12%は最初の画面と同じ設計の目安で、1階あたりの人数は仮定です。',
 '乱数シード42〜62で作った模擬の朝21回の乗客をまとめて計算します。人数と運行回数は1回の朝の平均です。実際の運行記録は使っていません。',
 '各階200人は、エレベーターの台数に対して乗客が多すぎる過負荷の条件です。実際の建物なら台数を増やす必要があります。',
 '「最も長く待つ階」は、ゾーン専用の結果で選んだ基準の値が最も大きい階です。',
 '定員16人のエレベーター3台を1群とします。20階建ては2群、32階建ては3群、48階建ては4群で、すべて1階から出発します。',
 '共用運行は全台が先に来た順に乗せて全階へ行きます。ゾーン専用は群ごとに連続した階だけを受け持ちます。1つのゾーンは3台だけなので、混んでいないときは次の到着が遅くなります。',
 'ロボットは08:01から待ち、最上階まで1回専用で運びます。共用運行では最後の号機、ゾーン専用では最上部を受け持つ群で先に空いた号機が乗せます。二つの条件が同時に変わるため、効果を分けることはできません。',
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
 // The whole building first, then the zones that gain and lose the most, in the figures shown in the table.
 const small=(by,from)=>Math.abs(by)<=Math.max(3,.05*from)
 const change=zoned.zones.map((z,i)=>({z,by:Math.round(z[measure])-Math.round(shared.zones[i][measure])}))
 const best=change.reduce((a,b)=>b.by<a.by?b:a),last=change.reduce((a,b)=>b.by>a.by?b:a),all=Math.round(zoned[measure])-Math.round(shared[measure])
 set('headline',small(all,shared[measure])?T('구역을 나눠도 건물 전체의 대기는 거의 같습니다','Zoning barely changes the wait for the whole building','ゾーンに分けても建物全体の待ちはほとんど変わりません'):
  all>0?T('구역을 나누면 건물 전체로는 '+span(all)+' 더 기다립니다','Zoning makes the building wait '+span(all)+' longer','ゾーンに分けると建物全体では'+span(all)+'長く待ちます'):
  T('구역을 나누면 건물 전체의 대기가 '+span(all)+' 줄어듭니다','Zoning cuts the wait for the building by '+span(all),'ゾーンに分けると建物全体の待ちが'+span(all)+'短くなります'))
 const tell=c=>small(c.by,shared.zones[change.indexOf(c)][measure])?T(range(c.z)+'은 거의 그대로입니다',range(c.z)+' barely change',range(c.z)+'はほとんど変わりません'):
  c.by<0?T(range(c.z)+'은 '+span(c.by)+' 줄어듭니다',range(c.z)+' save '+span(c.by),range(c.z)+'は'+span(c.by)+'短くなります'):
  T(range(c.z)+'은 '+span(c.by)+' 늘어납니다',range(c.z)+' wait '+span(c.by)+' longer',range(c.z)+'は'+span(c.by)+'長くなります')
 set('zones',tell(best)+T('. ','. ','。')+tell(last)+T('.','.','。'))
 const row=(name,a,b,show=span,diff=signed)=>[name,show(a),show(b),diff(Math.round(b)-Math.round(a))]
 const count=n=>(n>0?'+':n<0?'−':'±')+Math.abs(n)
 get('whole').lastElementChild.replaceChildren(table(['',named(tone[0],names[0]),named(tone[1],names[1]),T('차이','Change','差')],[
  ...zoned.zones.map((z,i)=>row(range(z),shared.zones[i][measure],z[measure])),
  row(T('전체','All','全体'),shared[measure],zoned[measure]),
  row(T('08:10에 대기','Waiting at 08:10','08:10の待ち人数'),shared.waiting,zoned.waiting,n=>people(Math.round(n)),count),
  row(T('로봇 대기','Robot wait','ロボットの待ち'),shared.robot.delay,zoned.robot.delay),
  [T('정원 16명을 채운 운행','Trips leaving full','満員で出た運行'),...runs.map(r=>Math.round(r.full)+' / '+Math.round(r.trips)),'']
 ],{class:'lb-table whole'}))
}

/* One floor */
const bounds=f=>{get('down').disabled=f===2;get('up').disabled=f===runs[0].top}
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
 bounds(f)
 chart.select(f)
 const [a,b]=runs.map(r=>r.floors[f-2]),each=peak.arrivals(state.staff)
 const cells=(name,key)=>[name,span(a[key]),span(b[key]),signed(Math.round(b[key])-Math.round(a[key]))]
 get('answer').replaceChildren(el('h2',{class:'lb-h'},T(f+'층 승객, 아침마다 '+people(each),'People going to '+f+'F, '+each+' each morning',f+'階へ行く人、毎朝'+people(each))),
  table(['',named(tone[0],names[0]),named(tone[1],names[1]),T('차이','Change','差')],[
   cells(T('평균 대기','Average wait','平均の待ち'),'mean'),
   cells(T('95%가 탄 시간','95% boarded','95%が乗った時間'),'p95'),
   cells(T('가장 오래 기다린 사람','Longest wait','最も長く待った人'),'max')
  ],{class:'lb-table one'}))
 lab.remember({building:state.building==='C'?null:state.building,perfloor:state.staff===staffs[0]?null:state.staff,measure:state.measure==='p95'?null:state.measure,floor:f===longest()?null:f})
 return true
}
function choose(f){show(f)}

/* Wiring */
function refresh(f){
 const {building,measure,staff}=state
 runs=memo[building+staff]??=[false,true].map(zoned=>peak.pooled(building,zoned,staff))
 for(const b of get('staff').children)b.setAttribute('aria-pressed',String(+b.dataset.staff===staff))
 for(const b of get('building').children)b.setAttribute('aria-pressed',String(b.dataset.key===building))
 for(const b of get('measure').children)b.setAttribute('aria-pressed',String(b.dataset.measure===measure))
 const {top,banks,count}=runs[0]
 set('setting',T('모의 계산입니다. '+top+'층 건물에 5분 동안 '+people(count)+'이 출근하고 16인승 승강기 '+banks*3+'대가 나릅니다. 아침 21번을 모은 값입니다.',
  'Simulated. '+people(count)+' reach a '+top+'-floor building in five minutes and '+banks*3+' lifts for 16 people carry them up. Results pool 21 mornings.',
  '模擬計算です。'+top+'階建てのビルに5分間で'+people(count)+'が出勤し、定員16人のエレベーター'+banks*3+'台が運びます。朝21回をまとめた値です。'))
 drawFloors()
 show(Number.isInteger(f)&&f>=2&&f<=top?f:longest())
}
for(const b of get('building').children)b.onclick=()=>{state.building=b.dataset.key;refresh(state.floor)}
for(const b of get('staff').children)b.onclick=()=>{state.staff=+b.dataset.staff;refresh(state.floor)}
for(const b of get('measure').children)b.onclick=()=>{state.measure=b.dataset.measure;refresh(state.floor)}
const typed=()=>{const text=get('floor').value.trim();return text===''?NaN:Number(text)}
get('lookup').onsubmit=e=>{
 e.preventDefault()
 if(show(typed(),true)&&document.activeElement===get('floor'))get('answer').focus({preventScroll:true})
}
// Leaving the box looks the floor up, so the buttons beside it always step from the number on screen.
get('floor').oninput=()=>bounds(typed())
get('floor').onchange=()=>show(typed())
get('down').onclick=()=>show(state.floor-1)
get('up').onclick=()=>show(state.floor+1)
get('worst').onclick=()=>show(longest())
refresh(state.floor)
})()
