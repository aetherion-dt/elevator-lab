;(()=>{
const {T,lang,params,clock,span,signed,people,floor,el}=lab
const get=id=>document.getElementById(id),lift=document.getElementById('lab')
const names=[T('도착순','Arrival order','到着順'),T('구역 우선','Zone priority','ゾーン優先')]
const tone=['is-fifo','is-zone']
const jobs={
 robot:{name:T('로봇','Robot','ロボット'),lift:'B',board:T('승강기 탑승','Boards lift','乗車'),to:floor(9)},
 freight:{name:T('화물','Freight','貨物'),lift:'C',board:T('승강기에 실음','Loaded','積込'),to:floor(14)}
}
const phases={대기:T('대기','Idle','待機'),탑승:T('탑승','Boarding','乗車'),하차:T('하차','Exiting','降車'),상차:T('싣는 중','Loading','積込中'),하역:T('내리는 중','Unloading','荷降ろし'),복귀:T('복귀','Down','復帰'),상승:T('상승','Up','上昇')}
const mark=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const set=(id,text)=>{get(id).textContent=text}
lab.menu('index.html')
lab.themeButton()

/* State. Every field can be opened from the address. */
const seconds=(value,fallback)=>{
 if(value===null)return fallback
 if(value==='off')return null
 const part=value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
 const t=part?(part[1]-8)*3600+part[2]*60+ +(part[3]||0):value===''?NaN:Number(value)
 return Number.isInteger(t)&&t>=0&&t<=3300?t:fallback
}
const pick=(key,allowed,fallback)=>allowed.includes(params.get(key))?params.get(key):fallback
const state={
 n:+pick('passengers',['180','450','900'],'180'),low:pick('floors',['all','low'],'all')==='low',
 range:+pick('range',['600','1200','3600'],'3600'),policy:pick('policy',['fifo','zone'],'fifo')==='zone'?1:0,
 trip:pick('trip',['robot','freight'],'robot'),within:+pick('within',['0','5','10','20'],'5'),
 due:{robot:seconds(params.get('robot'),60),freight:seconds(params.get('freight'),150)}
}
const last={robot:state.due.robot??60,freight:state.due.freight??150}
function remember(){
 lab.remember({
  passengers:state.n===180?null:state.n,floors:state.low?'low':null,range:state.range===3600?null:state.range,
  policy:state.policy?'zone':null,trip:state.trip==='robot'?null:state.trip,within:state.within===5?null:state.within,
  robot:state.due.robot===null?'off':state.due.robot===60?null:clock(state.due.robot),
  freight:state.due.freight===null?'off':state.due.freight===150?null:clock(state.due.freight)
 })
}

/* Fixed labels */
lift.querySelector('h1').textContent=T('로봇·화물 출발 시각 비교','Robot and freight departure times','ロボット・貨物の出発時刻を比較')
;[T('승객 수','Passengers','乗客数'),T('목적층','Destinations','行き先')].forEach((x,i)=>get('setup').querySelectorAll('label>span')[i].textContent=x)
;[...get('demand').options].forEach((o,i)=>o.text=T(['출근 180명','혼잡 450명','과부하 900명'],['Peak · 180','Busy · 450','Overload · 900'],['通勤 180人','混雑 450人','過負荷 900人'])[i])
;[...get('floors').options].forEach((o,i)=>o.text=T(['2–16층','2–8층만'],['Floors 2–16','Floors 2–8 only'],['2〜16階','2〜8階のみ'])[i])
;[...get('range').options].forEach((o,i)=>o.text=T(['끝까지','08:10까지','08:20까지'],['Full run','To 08:10','To 08:20'],['最後まで','08:10まで','08:20まで'])[i])
get('range').setAttribute('aria-label',T('재생 범위','Replay range','再生範囲'))
get('within').append(...[0,5,10,20].map(v=>el('option',{value:v},T('+'+v+'초 이하','up to +'+v+' s','+'+v+'秒以内'))))
get('within').setAttribute('aria-label',T('승객 평균 대기 증가 기준','Limit on added passenger wait','乗客の平均待ち時間の増加の基準'))
get('within').value=state.within
get('within').previousElementSibling.textContent=T('허용','Accept','許容')
document.querySelector('.plotHead b').textContent=T('승객 평균 대기 증가','Added wait per passenger','乗客の平均待ち時間の増加')
set('outcomeTitle',T('이 시각에 보냈을 때','With this plan','この時刻に出した場合'))
get('trips').setAttribute('aria-label',T('시각을 정할 운행','Trip to schedule','時刻を決める運行'))
get('policy').setAttribute('aria-label',T('배차 방식','Dispatch policy','配車方式'))
get('trips').append(...Object.keys(jobs).map(key=>{
 const b=el('button',{class:'lb-tab trip',type:'button','data-trip':key})
 b.innerHTML=mark(key)+'<b></b><span></span><span></span>'
 return b
}))
get('policy').append(...names.map((name,i)=>el('button',{class:'lb-tab '+tone[i],type:'button','data-policy':i},el('i',{class:'lb-dot'}),name)))
set('watch',T('▶ 이 운행 재생','▶ Replay this trip','▶ この運行を再生'))
get('sheet').firstElementChild.textContent=T('모든 시각을 표로 보기','All departures as a table','すべての時刻を表で見る')
get('timeline').setAttribute('aria-label',T('재생 시각','Replay time','再生時刻'))
get('speed').setAttribute('aria-label',T('재생 속도','Playback speed','再生速度'))
get('rules').firstElementChild.textContent=T('계산 규칙','How it is calculated','計算ルール')
get('rules').lastElementChild.append(...T([
 '16층 건물, 10인승 승강기 A·B·C 3대. 08:00부터 5분 동안 1층에 도착하는 승객을 난수 시드 42로 만들었습니다. 실제 건물 기록이 아니며 승강기를 제어하지 않습니다.',
 '도착순은 먼저 온 10명부터 태웁니다. 구역 우선은 A가 2–8층, B가 9–16층, C가 가장 오래 기다린 승객의 구역을 먼저 태웁니다. 75초 이상 기다린 승객은 구역과 관계없이 먼저 탑니다.',
 '로봇은 B호기로 9층, 화물은 C호기로 14층에 갑니다. 보내는 시각이 지난 뒤 그 승강기가 1층에 돌아오면 승객 없이 전용으로 운행합니다.',
 '승객 승차 5초, 한 층 이동 2초, 정차 4초. 로봇은 싣는 데 8초·내리는 데 12초, 화물은 20초·35초가 걸립니다.',
 '승객 대기는 1층 도착부터 탑승까지입니다. 늦음은 승강기가 보내는 시각에 바로 있었을 때의 도착 시각과 비교합니다.',
 '구간 표시는 승객 대기 증가가 기준 이하로 1분 이상 이어지는 시간대입니다.'
],[
 'A 16-floor building with three 10-person lifts, A, B and C. Passengers reach the lobby between 08:00 and 08:05 and are generated with random seed 42. No building records are used and no lift is controlled.',
 'Arrival order loads the ten people who came first. Zone priority lets A favor floors 2–8, B floors 9–16 and C the zone of the longest waiter. Anyone waiting 75 s or more boards first.',
 'The robot takes lift B to 9F and freight takes lift C to 14F. After the send time, the lift makes a dedicated trip without passengers as soon as it is back in the lobby.',
 'Boarding takes 5 s, each floor 2 s and each stop 4 s. The robot loads in 8 s and unloads in 12 s, freight in 20 s and 35 s.',
 'A passenger waits from reaching the lobby until boarding. Lateness compares the arrival with a lift that is ready at the send time.',
 'Shaded windows are periods of at least one minute in which the added passenger wait stays within the limit.'
],[
 '16階建て、定員10人のエレベーターA・B・Cの3台です。08:00から5分間に1階へ到着する乗客を乱数シード42で作りました。実際の建物の記録ではなく、エレベーターの制御も行いません。',
 '到着順は先に来た10人から乗せます。ゾーン優先ではAが2〜8階、Bが9〜16階、Cが最も長く待つ人のゾーンを優先します。75秒以上待った人はゾーンに関係なく先に乗ります。',
 'ロボットはB号機で9階へ、貨物はC号機で14階へ行きます。出発時刻のあと、その号機が1階に戻ると乗客を乗せずに専用で運行します。',
 '乗車5秒、1階分の移動2秒、停止4秒。ロボットは積込8秒・荷降ろし12秒、貨物は20秒・35秒です。',
 '乗客の待ち時間は1階に着いてから乗るまでです。遅れは、出発時刻にエレベーターがすぐ使えた場合の到着と比べた時間です。',
 '色付きの区間は、待ち時間の増加が基準以内で1分以上続く時間帯です。'
]).map(x=>el('li',{},x)))
const scenes=[['',T('장면','Scenes','場面')],['board',T('첫 탑승','First boarding','最初の乗車')],['exit',T('첫 하차','First exit','最初の降車')],['robot',T('로봇 내리기','Robot unloads','ロボット荷降ろし')],['freight',T('화물 내리기','Freight unloads','貨物の荷降ろし')],['peak',T('대기 최대','Longest queue','待ち人数最多')],['ten',T('10분 시점','At 08:10','08:10時点')],['end',T('계산 끝','End','最後')]]
get('scene').append(...scenes.map(([value,text])=>el('option',{value},text)))
get('scene').setAttribute('aria-label',T('장면으로 이동','Jump to a scene','場面へ移動'))

/* Towers: one per policy, same geometry */
const floors=Array.from({length:16},(_,i)=>16-i)
get('towers').innerHTML='<div class="lb-seg choose"></div>'+tone.map(c=>`<div class="tower ${c}">
<div class="grid roof"><div>${T('층','F','階')}</div><div>A</div><div>B</div><div>C</div><div>${T('도착','Out','到着')}</div></div>
<div class="grid shafts"><div>${floors.map(f=>'<div>'+f+'</div>').join('')}</div>${'<div class="track"><div class="car"></div></div>'.repeat(3)}<div>${floors.map(()=>'<div class="exit"><span></span></div>').join('')}</div></div>
<div class="grid phases"><div></div><div></div><div></div><div></div><div></div></div>
<div class="lobby"><span class="crowd"></span><span></span>${mark('robot').replace('<svg','<svg class="ride"')}<span></span></div></div>`).join('')
get('towers').firstElementChild.append(...names.map((name,i)=>el('button',{class:'lb-tab '+tone[i],type:'button','data-policy':i},el('i',{class:'lb-dot'}),el('span',{},name),el('span',{},el('i',{class:'wide'},T('대기 ','','待ち ')),el('b'),el('i',{class:'wide'},T('',' waiting',''))))))
const towers=[...document.querySelectorAll('#towers .tower')],cars=towers.map(p=>[...p.querySelectorAll('.car')])

/* Waits so far */
const steps=[0,30,60,90].map((x,i)=>i<3?T(x+'–'+(x+29)+'초',x+'–'+(x+29)+' s',x+'〜'+(x+29)+'秒'):T('90초 이상','90 s or more','90秒以上'))
get('waits').lastElementChild.innerHTML='<div class="bins">'+steps.map(x=>'<div class="bin"><span>'+x+'</span><div class="bars">'+tone.map(c=>'<div class="bar '+c+'"><i></i><span></span></div>').join('')+'</div></div>').join('')+'</div><table class="lb-table"><thead><tr><td></td>'+names.map((x,i)=>'<th scope="col"><span><i class="lb-dot '+tone[i]+'"></i>'+x+'</span></th>').join('')+'</tr></thead><tbody></tbody></table><p class="lb-p fine"></p>'
const waitRows=[T('내린 승객','Out','降車'),T('승강기 안','Riding','乗車中'),T('1층에서 대기','Waiting in the lobby','1階で待機'),T('탑승한 승객의 95%가 이 시간 안에 탑승','95% of those boarded, within','乗車した人の95%がこの時間以内'),T('기다리는 승객까지 포함한 95% 대기','95% including people still waiting','待っている人も含めた95%')]
get('waits').querySelector('tbody').append(...waitRows.map(x=>el('tr',{},el('th',{scope:'row'},x),el('td'),el('td'))))
get('waits').open=matchMedia('(min-width:1001px)').matches
get('waits').querySelector('p').textContent=T('95% 기준(P95)은 100명 중 95명이 그 시간 안에 탑승했다는 뜻입니다. 아직 기다리는 승객은 지금까지 기다린 시간으로 세므로 최종 값은 이보다 길 수 있습니다.','The 95% figure (P95) means 95 of 100 passengers boarded within that time. People still waiting count with their wait so far, so the final value can be longer.','95%の基準（P95）は、100人中95人がその時間以内に乗車したという意味です。まだ待っている人はそれまでの待ち時間で数えるため、最終値はこれより長くなることがあります。')

/* Calculation */
const memo=new Map()
function cached(key,make){
 if(!memo.has(key)){if(memo.size>40)memo.clear();memo.set(key,make())}
 return memo.get(key)
}
let times,sweeps,outcomes,runs,peak
const planOf=p=>({n:state.n,zoned:!!p,skew:state.low,robot:state.due.robot,freight:state.due.freight})
function compute(){
 const {n,low,trip,due}=state,other=trip==='robot'?'freight':'robot'
 times=cached(['grid',n,low].join(),()=>simulate.departures({n,skew:low}))
 sweeps=[0,1].map(p=>cached(['sweep',n,low,p,trip,due[other]].join(),()=>simulate.sweep(planOf(p),trip,times)))
 outcomes=[0,1].map(p=>simulate.compare(simulate.outcome(planOf(p)),sweeps[p].without,trip))
 runs=[0,1].map(p=>simulate(n,42,!!p,true,low,state.range,false,due))
 peak=Math.max(1,...runs.flatMap(r=>r.map(s=>s.q)))
}

/* Departure chart: columns share one time axis, upper is passengers, lower is the trip itself */
const nice=max=>{const step=[1,2,5,10,15,20,30,60,120,300].find(s=>max/s<=3)||600;return {step,max:Math.ceil(max/step)*step}}
const size={}
function drawPlot(){
 const box=get('when'),width=Math.max(230,box.clientWidth),{trip,policy}=state
 const rows=sweeps[policy].rows,narrow=width<460
 const left=narrow?40:46,upper=narrow?92:104,lower=narrow?50:56,top=8,gap=38,axis=32
 const top2=top+upper+gap,bottom=top2+lower,height=bottom+axis
 const slot=(width-left-2)/rows.length,bar=Math.max(2,Math.min(16,slot-2)),step=times[1]
 const extras=sweeps.flatMap(s=>s.rows.map(r=>r.extra)),lates=sweeps.flatMap(s=>s.rows.map(r=>r.late))
 const up=nice(Math.max(4,state.within*1.15,...extras)),low=Math.min(0,...extras),down=nice(Math.max(4,...lates))
 const unit=upper/(up.max-low),zero=top+up.max*unit,unit2=lower/down.max
 const at=t=>left+(t/step+.5)*slot
 const unitText=v=>v%60||!v?v+T('초',' s','秒'):v/60+T('분',' min','分')
 const column=(x,y,h)=>{const r=Math.min(3,bar/2,h);return `M${x} ${y+h}v${-(h-r)}q0 ${-r} ${r} ${-r}h${bar-2*r}q${r} 0 ${r} ${r}v${h-r}z`}
 let out=''
 const spans=simulate.windows(rows,state.within).filter(s=>s.to-s.from>=60)
 for(const s of spans){
  const x=left+s.first*slot,w=(s.last-s.first+1)*slot
  out+=`<rect class="good" x="${x}" y="${top}" width="${w}" height="${bottom-top}" rx="4"/>`
 }
 for(let v=0;v<=up.max;v+=up.step)out+=`<path class="${v?'grid':'zero'}" d="M${left} ${zero-v*unit}H${width}"/><text x="${left-7}" y="${zero-v*unit+4.5}" text-anchor="end">${unitText(v)}</text>`
 for(let v=0;v<=down.max;v+=down.max>down.step?down.step:down.max)out+=`<path class="${v?'grid':'zero'}" d="M${left} ${bottom-v*unit2}H${width}"/>${v===0||v===down.max?`<text x="${left-7}" y="${bottom-v*unit2+4.5}" text-anchor="end">${unitText(v)}</text>`:''}`
 out+=`<g class="extra ${tone[policy]}">`+rows.map((r,i)=>{
  const h=Math.abs(r.extra)*unit,x=left+i*slot+(slot-bar)/2
  return h<.4?'':r.extra>0?`<path d="${column(x,zero-h,h)}"/>`:`<rect x="${x}" y="${zero}" width="${bar}" height="${h}" rx="2"/>`
 }).join('')+'</g><g class="late">'+rows.map((r,i)=>{
  const h=(r.late??0)*unit2,x=left+i*slot+(slot-bar)/2
  return h<.4?'':`<path d="${column(x,bottom-h,h)}"/>`
 }).join('')+'</g>'
 if(state.within)out+=`<path class="limit" d="M${left} ${zero-state.within*unit}H${width}"/>`
 out+=`<text class="name" x="0" y="${top2-13}">${T(jobs[trip].name+'이 늦는 시간',jobs[trip].name+' lateness',jobs[trip].name+'の遅れ')}</text>`
 const gridStep=[60,120,300,600].find(s=>times.at(-1)/s<=6.5)||600
 for(let t=0;t<=times.at(-1);t+=gridStep)if(at(t)<width-16)out+=`<path class="zero" d="M${at(t)} ${bottom}v5"/><text class="tick" x="${at(t)}" y="${bottom+21}" text-anchor="middle">${clock(t).slice(0,5)}</text>`
 out+=`<rect class="hover" y="${top}" height="${bottom-top}" width="${slot}" visibility="hidden"/><g class="cursor"><path d="M0 ${top-2}V${top+upper}M0 ${top2-4}V${bottom+5}"/><rect y="${bottom+5}" width="68" height="24" rx="7"/><text y="${bottom+21.5}"></text></g>`
 const svg=box.firstElementChild
 svg.setAttribute('viewBox','0 0 '+width+' '+height)
 svg.style.height=height+'px'
 svg.innerHTML=out
 Object.assign(size,{left,slot,step,width,at,top})
 drawCursor()
}
function drawCursor(){
 const g=get('when').querySelector('.cursor'),t=state.due[state.trip]
 g.setAttribute('visibility',t===null?'hidden':'visible')
 if(t===null)return
 const x=Math.min(size.width-1,size.at(t)),mid=Math.max(34,Math.min(size.width-34,x))
 g.children[0].setAttribute('transform','translate('+x+')')
 g.children[1].setAttribute('x',mid-34);g.children[2].setAttribute('x',mid)
 g.children[2].textContent=clock(t)
 get('when').querySelectorAll('.tick').forEach(x=>x.setAttribute('visibility',Math.abs(x.getAttribute('x')-mid)<58?'hidden':'visible'))
}
const lateText=late=>late?T(span(late)+' 늦음',span(late)+' late',span(late)+'遅れ'):T('바로 탑승','no delay','遅れなし')
function describe(row){
 const job=jobs[state.trip]
 return row.due===null?T(job.name+' 보내지 않음',job.name+' not sent',job.name+'は出さない'):
  clock(row.due)+' · '+T('승객 평균 '+signed(row.extra),signed(row.extra)+' per passenger','乗客平均 '+signed(row.extra))+' · '+job.name+' '+lateText(row.late)
}

/* Planner text, comparison table, suggestions */
const rowNames=()=>[
 T('승객 평균 대기','Average passenger wait','乗客の平均待ち時間'),
 T('승객 95%가 탄 대기 (P95)','95% of passengers board within (P95)','95%が乗るまでの待ち (P95)'),
 T('로봇 '+floor(9)+' 도착','Robot reaches 9F','ロボット 9階着'),
 T('화물 '+floor(14)+' 도착','Freight reaches 14F','貨物 14階着'),
 T('다른 모의 아침 20번의 증가','Added wait on 20 other simulated mornings','別の模擬の朝20回での増加')
]
get('result').append(
 el('thead',{},el('tr',{},el('td'),names.map((x,i)=>el('th',{scope:'col'},el('span',{},el('i',{class:'lb-dot '+tone[i]}),x))))),
 el('tbody',{},rowNames().map(x=>el('tr',{},el('th',{scope:'row'},x),el('td'),el('td')))))
function drawPlan(){
 const {trip,policy,due}=state,job=jobs[trip],on=due[trip]!==null
 const {n,low}=state
 set('setting',T('모의 계산입니다. 08:00부터 5분 동안 승객 '+n+'명이 1층에 모이고, 10인승 승강기 3대가 '+(low?'2–8층':'2–16층')+'으로 나릅니다.',
  'Simulated. '+n+' passengers reach the lobby between 08:00 and 08:05, and three 10-person lifts take them to floors '+(low?'2–8':'2–16')+'.',
  '模擬計算です。08:00から5分間に乗客'+n+'人が1階に集まり、定員10人のエレベーター3台が'+(low?'2〜8階':'2〜16階')+'へ運びます。'))
 set('planTitle',T(job.name+'을 언제 보낼까요?',trip==='robot'?'When should the robot go?':'When should freight go?',job.name+'をいつ出しますか？'))
 document.querySelectorAll('#trips .trip').forEach(b=>{
  const key=b.dataset.trip,row=outcomes[policy].result[key]
  b.setAttribute('aria-pressed',key===trip)
  const [name,send,reach]=b.querySelectorAll('b,span')
  name.textContent=jobs[key].name
  send.textContent=due[key]===null?T('보내지 않음','not sent','出さない'):T(clock(due[key])+' 출발',clock(due[key])+' out',clock(due[key])+' 発')
  reach.textContent=row?T(clock(row.arrive)+' '+jobs[key].to+' 도착',clock(row.arrive)+' at '+jobs[key].to,clock(row.arrive)+' '+jobs[key].to+'着'):T(jobs[key].lift+'호기 · 1층→'+jobs[key].to,'Lift '+jobs[key].lift+' · 1F to '+jobs[key].to,jobs[key].lift+'号機・1階→'+jobs[key].to)
 })
 document.querySelectorAll('[data-policy].lb-tab').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.policy===policy))
 get('towers').dataset.policy=policy
 const box=get('when'),row=outcomes[policy]
 box.setAttribute('aria-label',T(job.name+' 보내는 시각',job.name+' send time',job.name+'の出発時刻'))
 box.setAttribute('aria-valuemax',times.at(-1))
 box.setAttribute('aria-valuenow',due[trip]??last[trip])
 box.setAttribute('aria-valuetext',describe(row))
 const step=times[1]
 for(const [id,sign] of [['earlier','−'],['later','+']]){
  get(id).textContent=sign+' '+span(step)
  get(id).setAttribute('aria-label',T(span(step)+(sign==='−'?' 일찍':' 늦게'),span(step)+(sign==='−'?' earlier':' later'),span(step)+(sign==='−'?'早く':'遅く')))
 }
 get('earlier').disabled=!on||due[trip]<=0
 get('later').disabled=!on||due[trip]>=times.at(-1)
 get('send').checked=on
 get('send').nextElementSibling.textContent=T(job.name+' 보내기','Send '+(trip==='robot'?'robot':'freight'),job.name+'を出す')
 get('effect').replaceChildren(...on?[el('span',{},T('승객 평균 ','Passengers ','乗客平均 '),el('b',{},signed(row.extra))),el('span',{},job.name+' ',el('b',{},lateText(row.late)))]:[el('span',{},T(job.name+'을 보내지 않습니다',job.name+' is not sent',job.name+'は出しません'))])

 const cells=[...get('result').tBodies[0].rows]
 const value=(cell,main,note='')=>{cell.replaceChildren(el('b',{},main),el('i',{},note))}
 outcomes.forEach((o,p)=>{
  const r=o.result,base=sweeps[p].without
  value(cells[0].cells[p+1],span(r.mean),on?signed(o.extra):'')
  value(cells[1].cells[p+1],span(r.p95),on?signed(r.p95-base.p95):'')
  ;['robot','freight'].forEach((key,i)=>r[key]?value(cells[i+2].cells[p+1],clock(r[key].arrive),lateText(r[key].late)):value(cells[i+2].cells[p+1],T('안 보냄','Not sent','なし')))
 })
 set('resultNote',T('같은 승객이 모두 내릴 때까지 계산했습니다. +는 '+job.name+'이 없을 때보다 늘어난 시간입니다.','Same passengers, until everyone is out. + is the time added compared with no '+(trip==='robot'?'robot':'freight')+' trip.','同じ乗客が全員降りるまでの計算です。＋は'+job.name+'がない場合より増えた時間です。'))
 drawHints()
 otherMornings()
}
function drawHints(){
 const {policy,trip,due,within}=state,rows=sweeps[policy].rows,box=get('hints')
 // Earliest arrival inside the first lasting window, then the latest send time that still gives it.
 const same=arrive=>rows.filter(r=>r.arrive===arrive).at(-1)
 const window=simulate.windows(rows,within).find(s=>s.to-s.from>=60)
 const best=window&&same(rows[window.first].arrive)
 const [text,first,note,second]=box.children
 text.textContent=T('승객 대기 +'+within+'초 이하 중 가장 빠른 도착','Earliest arrival with passenger wait up to +'+within+' s','乗客の待ち+'+within+'秒以内で最も早い到着')
 const send=t=>T(clock(t)+'에 보내기','Send at '+clock(t),clock(t)+'に出す')
 const here=T('지금 시각','Selected','選択中')
 first.textContent=!best?T('해당 없음','None','なし'):due[trip]===best.due?here:send(best.due)
 first.disabled=!best||due[trip]===best.due
 first.onclick=()=>choose(best.due)
 const now=outcomes[policy],later=now.due===null?null:same(now.arrive)
 const useful=later&&later.due>now.due
 note.textContent=now.due===null?T('보내지 않으면 승객 대기는 늘지 않습니다.','Without the trip, nobody waits longer.','出さなければ乗客の待ち時間は増えません。'):
  useful?T('도착은 그대로, 가장 늦게 보내는 시각','Latest send time with the same arrival','同じ到着で最も遅い出発'):
  T('더 늦게 보내면 도착도 늦어집니다.','Sending later would also arrive later.','これより遅く出すと到着も遅れます。')
 second.textContent=useful?send(later.due):now.due===null?T('해당 없음','None','なし'):here
 second.disabled=!useful
 second.onclick=()=>choose(later.due)
}

// Repeat the selected departure on 20 other arrival sequences. One morning can be lucky.
let waiting
function otherMornings(){
 clearTimeout(waiting)
 const cells=[...get('result').tBodies[0].rows[4].cells].slice(1),{trip}=state
 if(state.due[trip]===null){cells.forEach(c=>{c.replaceChildren(el('b',{},'–'));c.classList.remove('wait')});return}
 cells.forEach(c=>c.classList.add('wait'))
 waiting=setTimeout(()=>{
  cells.forEach((cell,p)=>{
   const plan=planOf(p)
   const extra=cached(['others',...Object.values(plan),trip].join(),()=>Array.from({length:20},(_,i)=>simulate.outcome({...plan,seed:43+i}).mean-simulate.outcome({...plan,seed:43+i,[trip]:null}).mean))
   const [a,b]=[Math.min(...extra),Math.max(...extra)].map(x=>{const r=Math.round(x);return r?(r>0?'+':'−')+Math.abs(r):'0'})
   cell.replaceChildren(el('b',{},a===b?a+T('초',' s','秒'):a[0]===b[0]&&a!=='0'?a[0]+[a,b].map(x=>+x.slice(1)).sort((x,y)=>x-y).join(T('–','–','〜'))+T('초',' s','秒'):a+T(' ~ ',' to ','〜')+b+T('초',' s','秒')))
   cell.classList.remove('wait')
  })
 },90)
}
function drawSheet(){
 if(!get('sheet').open)return
 const {trip,policy,due}=state,job=jobs[trip],holder=get('sheet').lastElementChild
 const head=[T('보내는 시각','Send at','出発時刻'),job.board,T(job.to+' 도착','Reaches '+job.to,job.to+'着'),T('늦음','Late','遅れ'),T('승객 평균 대기','Average wait','平均待ち'),T('증가','Added','増加')]
 holder.replaceChildren(el('table',{class:'lb-table'},el('thead',{},el('tr',{},head.map(x=>el('th',{scope:'col'},x)))),el('tbody',{},sweeps[policy].rows.map(r=>{
  const go=el('button',{class:'lb-btn',type:'button'},clock(r.due))
  go.onclick=()=>choose(r.due)
  return el('tr',{class:r.due===due[trip]?'now':undefined},el('th',{scope:'row'},go),el('td',{},clock(r.result[trip].start)),el('td',{},clock(r.arrive)),el('td',{},span(r.late)),el('td',{},span(r.result.mean)),el('td',{},signed(r.extra)))
 }))))
}

/* Replay */
const slider=get('timeline'),play=get('play')
let timer,position
function drawReplay(){
 const {trip,policy}=state
 slider.max=Math.max(...runs.map(r=>r.length-1))
 const x=t=>600*t/slider.max,y=q=>47-43*q/peak
 document.querySelectorAll('.scrub polyline').forEach((line,k)=>line.setAttribute('points',runs[k].map(s=>x(s.t).toFixed(1)+','+y(s.q).toFixed(1)).join(' ')+' 600,'+y(runs[k].at(-1).q).toFixed(1)))
 get('axis').children[1].textContent=T('1층 대기 인원 · 최대 '+peak+'명','People in the lobby · max '+peak,'1階の待ち人数・最大'+peak+'人')
 get('axis').children[2].textContent=clock(+slider.max)
 const own=runs[policy].trips[trip],job=jobs[trip]
 const mark=(cls,a,b)=>a===null||b===null?'':`<rect class="${cls}" x="${x(a)}" width="${Math.max(2,x(b)-x(a))}" y="46" height="5"/>`
 document.querySelector('.scrub .marks').innerHTML=own?mark('due',own.due,own.start??+slider.max)+mark('go',own.start,own.arrive??+slider.max):''
 const rows=own?[[T('보내는 시각','Sent','出発時刻'),own.due],[job.board,own.start],[T(job.to+' 도착','At '+job.to,job.to+'着'),own.arrive]]:[[T(job.name+'을 보내지 않습니다',job.name+' is not sent',job.name+'は出しません'),null],[job.board,null],[T(job.to+' 도착','At '+job.to,job.to+'着'),null]]
 get('route').replaceChildren(...rows.map(([name,t])=>{
  const b=el('button',{class:'step',type:'button'},el('span',{},name),el('b',{},t===null?'–':clock(t)))
  b.disabled=t===null||t>+slider.max
  b.dataset.t=t??''
  b.onclick=()=>seek(t)
  return b
 }))
 const seen=(k,test)=>runs[k].findIndex(test)
 const first=test=>{const hits=[0,1].map(k=>seen(k,test)).filter(t=>t>=0);return hits.length?Math.min(...hits):null}
 scenes.at=({
  board:first(s=>s.cabins.some(c=>c.phase==='탑승')),exit:first(s=>s.cabins.some(c=>c.phase==='하차')),
  robot:runs[policy].trips.robot?.arrive??null,freight:runs[policy].trips.freight?.arrive??null,
  peak:runs[policy].findIndex(s=>s.q===Math.max(...runs[policy].map(x=>x.q))),ten:600,end:+slider.max
 })
 for(const o of get('scene').options)if(o.value)o.disabled=scenes.at[o.value]===null
}
function draw(){
 const t=+slider.value,{trip,n}=state
 move(t)
 set('clock',clock(t))
 slider.setAttribute('aria-valuetext',clock(t))
 const route=[...get('route').children],passed=route.filter(b=>b.dataset.t!==''&&+b.dataset.t<=t)
 route.forEach(b=>b.classList.toggle('now',b===passed.at(-1)))
 const heads=get('towers').firstElementChild.children
 runs.forEach((run,k)=>{
  const s=run[t]||run.at(-1),p=towers[k],trips=run.trips
  heads[k].querySelector('b').textContent=T(s.q+'명',s.q,s.q+'人')
  cars[k].forEach((car,i)=>{
   const c=s.cabins[i],key=c.job?(i===1?'robot':'freight'):'',empty=!!key&&c.phase==='복귀'
   const look='car'+(key?' is-service':'')+(empty?' empty':'')
   if(car.className!==look)car.className=look
   const inside=empty?T('빈 차','Empty','空車'):key?mark(key)+jobs[key].name:mark('person')+c.count
   if(car.dataset.view!==inside){car.dataset.view=inside;car.innerHTML=inside}
   p.querySelector('.phases').children[i+1].textContent=phases[c.phase]
  })
  p.querySelectorAll('.exit').forEach((cell,i)=>{
   const f=16-i,leaving=s.cabins.reduce((sum,c)=>sum+(c.position===f?c.off:0),0)
   const guest=f===9&&trips.robot?'robot':f===14&&trips.freight?'freight':''
   if((cell.dataset.guest||'')!==guest){cell.dataset.guest=guest;cell.querySelector('svg')?.remove();if(guest)cell.insertAdjacentHTML('beforeend',mark(guest))}
   cell.classList.toggle('has',!!guest&&trips[guest].arrive!==null&&trips[guest].arrive<=t)
   cell.classList.toggle('active',leaving>0)
   cell.style.setProperty('--fill',100*s.exits[f]/Math.max(1,...s.exits)+'%')
   cell.firstElementChild.textContent=leaving?'+'+leaving:s.exits[f]||''
  })
  const lobby=p.querySelector('.lobby').children,shown=Math.min(10,s.q),own=trips[trip]
  if(+lobby[0].dataset.n!==shown){lobby[0].dataset.n=shown;lobby[0].innerHTML=mark('person').repeat(shown)}
  lobby[1].textContent=T('1층 '+s.q+'명','Lobby '+s.q,'1階 '+s.q+'人')
  const held=own&&t>=own.due&&(own.start===null||t<own.start)
  lobby[2].setAttribute('visibility',own&&(own.arrive===null||t<own.arrive)&&t>=own.due?'visible':'hidden')
  lobby[2].firstElementChild.setAttribute('href','#'+trip)
  lobby[3].textContent=held?t===own.due?T('승강기 호출','calls lift','呼び出し'):T(span(t-own.due)+'째 대기','waits '+span(t-own.due),span(t-own.due)+'待機'):own&&own.start!==null&&t>=own.start&&t<(own.arrive??Infinity)?T('운행 중','on its way','運行中'):''
  document.querySelectorAll('#waits .bin').forEach((bin,i)=>{
   const bar=bin.querySelectorAll('.bar')[k]
   bar.style.setProperty('--w',s.bins[i]*100/n+'%')
   bar.lastElementChild.textContent=s.bins[i]
  })
  const cells=[...get('waits').querySelector('tbody').rows].map(r=>r.cells[k+1])
  const time=x=>typeof x==='number'?span(x):'–'
  ;[s.done,s.board-s.done,s.q].forEach((x,i)=>cells[i].textContent=people(x))
  cells[3].textContent=time(s.p95)
  cells[4].textContent=s.arr?T(time(s.lower95)+(s.q?' 이상':''),(s.q?'at least ':'')+time(s.lower95),time(s.lower95)+(s.q?'以上':'')):'–'
 })
 get('waits').querySelector('h2').textContent=T(clock(t)+'까지 승객이 기다린 시간','Passenger waits up to '+clock(t),clock(t)+'までの乗客の待ち時間')
}
function move(t){
 const line=document.querySelector('.scrub line')
 line.setAttribute('x1',600*t/slider.max);line.setAttribute('x2',600*t/slider.max)
 runs.forEach((run,k)=>{
  const i=Math.min(Math.floor(t),run.length-1),a=run[i],b=run[i+1]||a
  cars[k].forEach((car,n)=>{
   const f=a.cabins[n].position
   car.style.bottom=(f-1+(b.cabins[n].position-f)*(t-i))*6.25+'%'
  })
 })
}
function label(on){play.innerHTML=on?'Ⅱ <span>'+T('정지','Pause','停止')+'</span>':'▶ <span>'+T('재생','Play','再生')+'</span>';play.setAttribute('aria-label',on?T('정지','Pause','停止'):T('재생','Play','再生'))}
function stop(){cancelAnimationFrame(timer);timer=null;label(false)}
function seek(t){stop();slider.value=Math.min(t,+slider.max);draw()}
function start(){
 if(+slider.value>=+slider.max)seek(0)
 label(true)
 position=+slider.value
 let prev=performance.now()
 function tick(now){
  position=Math.min(+slider.max,position+Math.max(0,Math.min(100,now-prev))*get('speed').value/1000)
  prev=now
  if(Math.floor(position)!==+slider.value){slider.value=Math.floor(position);draw()}
  if(!reduced.matches)move(position)
  if(position>=+slider.max)return stop()
  timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick)
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

/* Wiring */
function refresh(at){
 stop()
 compute()
 drawPlan()
 drawPlot()
 drawSheet()
 drawReplay()
 slider.value=Math.min(at??+slider.value,+slider.max)
 draw()
 remember()
}
function choose(t){
 state.due[state.trip]=t
 if(t!==null)last[state.trip]=t
 refresh(t??undefined)
}
get('demand').value=state.n
get('floors').value=state.low?'low':'all'
get('range').value=state.range
get('demand').onchange=e=>{state.n=+e.target.value;refresh()}
get('floors').onchange=e=>{state.low=e.target.value==='low';refresh()}
get('range').onchange=e=>{state.range=+e.target.value;refresh()}
document.querySelectorAll('.trip').forEach(b=>b.onclick=()=>{state.trip=b.dataset.trip;refresh(state.due[state.trip]??undefined)})
document.querySelectorAll('.lb-tab[data-policy]').forEach(b=>b.onclick=()=>{state.policy=+b.dataset.policy;const t=+slider.value;drawPlan();drawPlot();drawSheet();drawReplay();slider.value=t;draw();remember()})
get('send').onchange=e=>choose(e.target.checked?last[state.trip]:null)
const nudge=by=>{
 const step=times[1],now=state.due[state.trip]??last[state.trip]
 const next=by>0?Math.floor(now/step)*step+step*by:Math.ceil(now/step)*step+step*by
 choose(Math.max(0,Math.min(times.at(-1),next)))
}
get('earlier').onclick=()=>nudge(-1)
get('later').onclick=()=>nudge(1)
const plot=get('when'),tip=plot.querySelector('.tip')
const nearest=e=>Math.max(0,Math.min(times.length-1,Math.floor((e.clientX-plot.getBoundingClientRect().left-size.left)/size.slot)))
function showTip(i){
 const band=plot.querySelector('.hover')
 if(i===null){tip.hidden=true;band?.setAttribute('visibility','hidden');return}
 const row=sweeps[state.policy].rows[i],job=jobs[state.trip]
 band.setAttribute('visibility','visible')
 band.setAttribute('x',size.left+i*size.slot)
 tip.replaceChildren(el('b',{},T(clock(row.due)+'에 보내면','Sent at '+clock(row.due),clock(row.due)+'に出すと')),el('span',{},T('승객 평균 ','Per passenger ','乗客平均 '),el('b',{},signed(row.extra))),el('span',{},T(job.name+' '+job.to+' 도착 ',job.name+' reaches '+job.to+' ',job.name+' '+job.to+'着 '),el('b',{},clock(row.arrive))),el('span',{},lateText(row.late)))
 tip.hidden=false
 const x=size.at(row.due),room=plot.clientWidth-tip.offsetWidth
 tip.style.transform='translate('+Math.round(x+14<=room?x+14:Math.max(0,x-14-tip.offsetWidth))+'px,'+(size.top+2)+'px)'
}
let dragging=false
plot.onpointerdown=e=>{
 if(e.button)return
 dragging=true
 showTip(null)
 plot.setPointerCapture(e.pointerId)
 choose(times[nearest(e)])
}
plot.onpointermove=e=>{
 const i=nearest(e)
 if(dragging){if(times[i]!==state.due[state.trip])choose(times[i])}
 else if(e.pointerType==='mouse')showTip(i)
}
plot.onpointerup=plot.onpointercancel=()=>{dragging=false}
plot.onpointerleave=()=>showTip(null)
plot.onkeydown=e=>{
 const move={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-4,PageUp:4}[e.key]
 if(move)nudge(move)
 else if(e.key==='Home')choose(0)
 else if(e.key==='End')choose(times.at(-1))
 else return
 e.preventDefault()
}
get('within').onchange=e=>{state.within=+e.target.value;remember();drawPlot();drawHints()}
get('sheet').ontoggle=drawSheet
get('watch').onclick=()=>{
 get('replay').scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})
 seek(state.due[state.trip]??0)
 start()
}
slider.oninput=()=>seek(+slider.value)
play.onclick=()=>timer?stop():start()
get('scene').onchange=e=>{const t=scenes.at[e.target.value];e.target.value='';if(t!=null)seek(t)}
let width=0
new ResizeObserver(()=>{if(plot.clientWidth!==width){width=plot.clientWidth;drawPlot()}}).observe(plot)
label(false)
const opened=seconds(params.get('t'),null)
refresh(opened??state.due[state.trip]??60)
})()
