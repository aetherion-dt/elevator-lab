;(()=>{
const trip=simulate.robotTrip(lab.params)
if(trip)return showRobotTrip(trip)
const {T,params,reduced,clock,span,signed,people,floor,el}=lab
const get=id=>document.getElementById(id)
const names=[T('도착순','Arrival order','到着順'),T('구역 우선','Zone priority','ゾーン優先')]
const tone=['is-fifo','is-zone']
const phases={대기:T('대기','Idle','待機'),탑승:T('탑승','Boarding','乗車'),하차:T('하차','Exiting','降車'),상차:T('싣는 중','Loading','積込中'),하역:T('내리는 중','Unloading','荷降ろし'),복귀:T('복귀','Down','復帰'),상승:T('상승','Up','上昇')}
const arrows={상승:'↑',복귀:'↓'}
const mark=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const set=(id,text)=>{get(id).textContent=text}
const letter=k=>String.fromCharCode(65+k)
lab.menu('index.html')
lab.themeButton()

/* The building. Limits are what one group of lifts serving every floor can show. */
const fields=[
 {key:'top',param:'top',min:3,max:40,step:1,label:T('층수','Floors','階数')},
 {key:'lifts',param:'lifts',min:1,max:8,step:1,label:T('승강기(대)','Lifts','台数')},
 {key:'capacity',param:'capacity',min:4,max:30,step:1,label:T('정원(명)','Per lift','定員(人)')},
 {key:'people',param:'people',min:10,max:8000,step:10,label:T('근무 인원','People','在館人数')},
 {key:'share',param:'share',min:1,max:20,step:.5,label:T('5분 내 도착 비율(%)','% in 5 min','5分到着 %')},
 {key:'robotFloor',param:'robotfloor',min:2,max:40,step:1,label:T('로봇 목적층','Robot to','ロボット階')},
 {key:'freightFloor',param:'freightfloor',min:2,max:40,step:1,label:T('화물 목적층','Freight to','貨物階')}
]
const handling=[
 {key:'travel',min:.5,max:10,step:.1,label:T('한 층 이동','Per floor','1階分の移動')},
 {key:'stop',min:1,max:60,step:.5,label:T('정차 1회','Per stop','停車1回')},
 {key:'lobby',min:1,max:60,step:.5,label:T('1층 정차','Lobby stop','1階の停車')},
 {key:'transfer',min:0,max:10,step:.1,label:T('1인 승하차','Per person','1人の乗降')},
 {key:'robotLoad',min:0,max:300,step:1,label:T('로봇 탑승','Robot in','ロボット乗車')},
 {key:'robotUnload',min:0,max:300,step:1,label:T('로봇 하차','Robot out','ロボット降車')},
 {key:'freightLoad',min:0,max:300,step:1,label:T('화물 싣기','Freight in','貨物積込')},
 {key:'freightUnload',min:0,max:300,step:1,label:T('화물 내리기','Freight out','貨物降ろし')}
]
const every=[...fields,...handling],{buildings}=simulate
const presets={low:T('저층 8층','Low 8F','低層 8階'),mid:T('중층 15층','Mid 15F','中層 15階'),high:T('고층 25층','High 25F','高層 25階'),overload:T('과부하 예시','Overload','過負荷の例')}
const valid=(f,v)=>Number.isFinite(v)&&v>=f.min&&v<=f.max&&(f.step%1||Number.isInteger(v))
const presetOf=b=>Object.keys(buildings).find(key=>every.every(f=>buildings[key][f.key]===b[f.key]))??null

/* State. Every field can be opened from the address. */
const seconds=(value,fallback)=>{
 if(value===null)return fallback
 if(value==='off')return null
 const part=value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
 const t=part?(part[1]-8)*3600+part[2]*60+ +(part[3]||0):value===''?NaN:Number(value)
 return Number.isInteger(t)&&t>=0&&t<=3300?t:fallback
}
const pick=(key,allowed,fallback)=>allowed.includes(params.get(key))?params.get(key):fallback
// `passengers` is the address of the first version: 16 floors, three lifts for ten people, 180, 450 or 900 arrivals.
const first=pick('passengers',['180','450','900'],null)
function opened(){
 if(first)return {...buildings.overload,people:Math.round(first/.12)}
 const b={...buildings[pick('building',Object.keys(buildings),'low')]}
 const times=(params.get('times')??'').split(',').map(x=>x===''?NaN:Number(x))
 if(times.length===handling.length)handling.forEach((f,i)=>{if(valid(f,times[i]))b[f.key]=times[i]})
 for(const f of fields){const v=params.get(f.param);if(v&&valid(f,Number(v)))b[f.key]=Number(v)}
 return fit(b)
}
const fit=b=>({...b,robotFloor:Math.min(b.robotFloor,b.top),freightFloor:Math.min(b.freightFloor,b.top)})
const usual={robot:60,freight:150},swap={robot:'freight',freight:'robot'}
const state={
 b:opened(),low:pick('floors',['all','low'],'all')==='low',
 range:+pick('range',['600','1200','3600'],'3600'),policy:pick('policy',['fifo','zone'],'fifo')==='zone'?1:0,
 trip:pick('trip',['robot','freight'],'robot'),within:+pick('within',['0','5','10','20'],first?'5':'0')
}
// Seconds after 08:00, or null for a trip that is not sent. One trip runs unless the address names both.
// The overload example and first-version addresses start with both. A departure chosen by hand stays,
// otherwise the page follows its own recommendation.
{
 const pair=!!first||presetOf(state.b)==='overload',{trip}=state
 state.due={};state.picked={}
 for(const key of Object.keys(usual)){
  state.due[key]=seconds(params.get(key),pair||key===trip?usual[key]:null)
  state.picked[key]=!!first||params.has(key)
 }
 state.send=Object.values(state.due).every(t=>t===null)?'none':Object.values(state.due).some(t=>t===null)?'one':'both'
 if(state.send==='one'&&state.due[trip]===null)state.trip=swap[trip]
}
let view=null
const last={robot:state.due.robot??usual.robot,freight:state.due.freight??usual.freight}
const jobs={
 robot:{name:T('로봇','Robot','ロボット'),board:T('승강기 탑승','Boards lift','乗車'),get to(){return floor((view?.b??state.b).robotFloor)}},
 freight:{name:T('화물','Freight','貨物'),board:T('승강기에 실음','Loaded','積込'),get to(){return floor((view?.b??state.b).freightFloor)}}
}
function remember(){
 const {b,trip,due,picked}=state,key=presetOf(b),custom=key===null,pair=key==='overload'
 const sent=k=>due[k]===null?k===trip||pair?'off':null:pair&&due[k]===usual[k]||k===trip&&!picked[k]?null:clock(due[k])
 lab.remember({
  passengers:null,building:custom||key==='low'?null:key,
  ...Object.fromEntries(fields.map(f=>[f.param,custom?b[f.key]:null])),times:custom?handling.map(f=>b[f.key]).join(','):null,
  floors:state.low?'low':null,range:state.range===3600?null:state.range,
  policy:state.policy?'zone':null,trip:state.trip==='robot'?null:state.trip,within:state.within||null,
  robot:sent('robot'),freight:sent('freight')
 })
}

/* Fixed labels */
lab.title(T('로봇·화물 출발 시각 비교','Robot and freight departure times','ロボット・貨物の出発時刻を比較'))
set('siteTitle',T('내 건물','Your building','建物の条件'))
get('presets').setAttribute('aria-label',T('건물 예시','Example buildings','建物の例'))
get('presets').append(...Object.entries(presets).map(([key,name])=>el('button',{class:'lb-tab',type:'button','data-preset':key},name)))
const cell=f=>{
 const input=el('input',{class:'lb-select num',id:'f-'+f.key,type:'number',inputmode:f.step%1?'decimal':'numeric',min:f.min,max:f.max,step:f.step,autocomplete:'off','aria-describedby':'note'})
 f.input=input
 return el('label',{class:'lb-field'},el('span',{},f.label),input)
}
get('inputs').prepend(...fields.map(cell))
get('handling').append(el('h3',{},T('걸리는 시간(초)','Times in seconds','所要時間（秒）')),...handling.map(cell),
 el('label',{class:'lb-field wide'},el('span',{},T('승객이 가는 층','Where people go','乗客の行き先')),el('select',{class:'lb-select',id:'floors'},el('option',{value:'all'},T('모든 층','Every floor','すべての階')),el('option',{value:'low'},T('저층에 집중','Lower half only','下半分のみ')))))
set('more',T('세부 설정','Details','詳細設定'))
get('within').append(...[0,5,10,20].map(v=>el('option',{value:v},v?T(v+'초까지','up to '+v+' s',v+'秒まで'):T('없음','none','なし'))))
get('within').value=state.within
get('within').previousElementSibling.textContent=T('허용할 추가 대기시간','Added wait allowed','待ち増加の許容')
get('send').setAttribute('aria-label',T('운행할 대상','Trips that morning','この朝の運行'))
get('busy').setAttribute('aria-label',T('계산 진행','Calculation progress','計算の進み具合'))
get('figures').append(...[T('5분 동안 도착','Arrive in 5 min','5分間の到着'),T('5분 수송 능력','Carried in 5 min','5分間の輸送能力'),T('08:10 대기 인원','Waiting at 08:10','08:10の待ち人数'),T('평균 대기','Average wait','平均待ち')].map(x=>el('div',{},el('dt',{},x),el('dd',{}))))
;[...get('range').options].forEach((o,i)=>o.text=T(['끝까지','08:10까지','08:20까지'],['Full run','To 08:10','To 08:20'],['最後まで','08:10まで','08:20まで'])[i])
get('range').setAttribute('aria-label',T('재생 범위','Replay range','再生範囲'))
document.querySelector('.plotHead b').textContent=T('승객 평균 대기 증가','Added wait per passenger','乗客の平均待ち時間の増加')
set('outcomeTitle',T('선택한 시각의 운행 결과','With this departure','この時刻に出した場合'))
get('trips').setAttribute('aria-label',T('출발 대상','Trip to schedule','時刻を決める運行'))
get('policy').setAttribute('aria-label',T('배차 방식','Dispatch policy','配車方式'))
get('trips').append(...Object.keys(jobs).map(key=>{
 const b=el('button',{class:'lb-tab trip',type:'button','data-trip':key})
 b.innerHTML=mark(key)+'<b></b><span></span>'
 return b
}))
get('policy').append(...names.map((name,i)=>el('button',{class:'lb-tab '+tone[i],type:'button','data-policy':i},el('i',{class:'lb-dot'}),name)))
set('watch',T('▶ 이 운행 재생','▶ Replay this trip','▶ この運行を再生'))
set('take',T('추천 시각','Best time','おすすめ'))
set('csv',T('CSV로 저장','Save as CSV','CSVで保存'))
get('sheet').firstElementChild.textContent=T('모든 시각을 표로 보기','All departures as a table','すべての時刻を表で見る')
get('timeline').setAttribute('aria-label',T('재생 시각','Replay time','再生時刻'))
get('speed').setAttribute('aria-label',T('재생 속도','Playback speed','再生速度'))
get('rules').firstElementChild.textContent=T('계산 규칙','How it is calculated','計算ルール')
const paper=(text)=>el('a',{href:'https://liftescalatorlibrary.org/paper_indexing/papers/00000049.pdf',target:'_blank',rel:'noopener noreferrer'},text)
get('rules').lastElementChild.append(...T([
 ['승객은 08:00부터 5분 동안 1층에 고르게 오고, 2층부터 맨 위층까지 같은 확률로 갑니다. 난수 시드 42–62로 모의 운행한 21회의 평균이며, 재생에는 시드 42를 사용합니다. 실제 건물 기록이 아닙니다.'],
 ['도착순은 먼저 온 사람부터 정원까지 태웁니다. 구역 우선은 승강기를 둘씩 묶어 한 대는 아래 절반, 한 대는 위 절반 층의 승객을 먼저 태웁니다. 대수가 홀수면 마지막 승강기는 가장 오래 기다린 승객의 구역을 따릅니다. 75초 이상 기다린 승객은 먼저 탑니다.'],
 ['로봇은 B호기(한 대뿐이면 A호기), 화물은 마지막 호기로 갑니다. 예약 시각 이후 해당 승강기가 1층에서 비면 전용 운행을 시작합니다. 예약부터 운행 시작까지가 탑승 지연 시간입니다.'],
 ['5분 도착률 12%와 정차 시간은 ',paper('Peters의 승강기 설계 논문(2013)'),'을 따랐습니다. 5분에 설계 인원의 12%를 나르면 대부분의 건물에 충분할 수 있다는 내용입니다. 중층 예시가 논문의 예제 건물이며 초속 2.5m, 층고 3.8m, 문 열림 1.8초·유지 2초·닫힘 2.9초에서 한 층 1.5초, 정차 10.5초를 구했습니다. 저층·고층 예시의 규모와 이동 시간은 가정입니다.'],
 ['수송 능력은 줄이 끊기지 않을 때 5분 동안 태운 인원입니다. 승강기 설계의 왕복 시간 식으로 구한 값과 네 예시에서 3% 이내로 같습니다. 둘 다 정원까지 태운다고 봅니다. 논문의 예제는 정원의 80%만 태우므로 실제 여유는 더 작을 수 있습니다. 넘는 인원이 10% 이내면 조금 모자란다고 적습니다.'],
 ['과부하 예시는 이 실험의 처음 조건으로, 10인승 3대에 5분 동안 900명이 옵니다. 한 층 2초, 정차 4초, 1층 5초로 짧게 잡았습니다.'],
 ['모든 승강기가 모든 층에 서는 한 묶음을 40층, 8대까지 계산합니다. 내려가는 승객, 문 다시 열림, 로봇과 함께 타는 승객은 넣지 않았습니다.']
],[
 ['Passengers reach the lobby evenly between 08:00 and 08:05 and go to any floor from 2 to the top with equal chance. Results are averages of 21 simulated mornings, random seeds 42–62. The replay is seed 42. No building records are used.'],
 ['Arrival order fills a lift with the people who came first. Zone priority pairs the lifts: one prefers the lower half of the floors, the other the upper half. With an odd number, the last lift follows the zone of the longest waiter. Anyone waiting 75 s or more boards first.'],
 ['The robot takes lift B, or A if there is only one, and freight takes the last lift. Once that lift is back in the lobby after the send time, it runs without passengers. Lateness is the time until then.'],
 ['The 12% arrival rate and the stop time follow ',paper('a lift design paper by R. Peters (2013)'),': carrying 12% of the design population in five minutes may be enough in most buildings. The mid-rise example is the building worked out there. Its 2.5 m/s, 3.8 m floors and doors (1.8 s to open, 2 s open, 2.9 s to close) give 1.5 s per floor and 10.5 s per stop. The size and travel time of the low and high examples are assumptions.'],
 ['Capacity is the number of people carried in five minutes while the queue never empties. It is within 3% of the standard round trip time formula in all four examples. Both fill every lift to its limit. The paper loads lifts to 80%, so a real building may have less to spare. A shortfall of up to 10% is called slight.'],
 ['The overload example is the first version of this demo: three lifts for ten people, 900 arrivals in five minutes, and short times of 2 s per floor, 4 s per stop and 5 s in the lobby.'],
 ['One group in which every lift serves every floor is calculated, up to 40 floors and 8 lifts. People going down, doors reopening and people riding with a robot are left out.']
],[
 ['乗客は08:00から5分間に1階へ均等に来て、2階から最上階まで同じ確率で行きます。乱数シード42〜62で作った模擬の朝21回の平均で、再生はシード42です。実際の建物の記録ではありません。'],
 ['到着順は先に来た人から定員まで乗せます。ゾーン優先は2台ずつ組にし、1台は下半分、もう1台は上半分の階へ行く人を先に乗せます。奇数台なら最後の1台は最も長く待つ人のゾーンに従います。75秒以上待った人は先に乗ります。'],
 ['ロボットはB号機（1台だけならA号機）、貨物は最後の号機で行きます。出発時刻のあと、その号機が1階に戻ると乗客を乗せずに運行します。遅れはそれまで待った時間です。'],
 ['5分間の到着率12%と停車時間は',paper('Petersのエレベーター設計の論文（2013）'),'に合わせました。5分間に設計人数の12%を運べれば多くの建物で足りる可能性がある、という内容です。中層の例は論文の計算例の建物で、秒速2.5m、階高3.8m、戸開1.8秒・保持2秒・戸閉2.9秒から、1階分1.5秒と停車10.5秒を求めました。低層と高層の例の規模と移動時間は仮定です。'],
 ['輸送能力は、列が途切れないときに5分間で乗せた人数です。エレベーター設計の一周時間の式で求めた値と、4つの例で3%以内で一致します。どちらも定員まで乗せる前提です。論文の計算例は定員の80%なので、実際の余裕はより小さい可能性があります。超える人数が10%以内なら、少し足りないと表示します。'],
 ['過負荷の例はこの実験の最初の条件で、定員10人の3台に5分間で900人が来ます。1階分2秒、停車4秒、1階5秒と短く設定しています。'],
 ['すべてのエレベーターが全階に止まる1つの群を、40階、8台まで計算します。下りの利用者、戸の再開、ロボットと一緒に乗る人は含みません。']
]).map(x=>el('li',{},...x)))
const scenes=[['',T('장면','Scenes','場面')],['board',T('첫 탑승','First boarding','最初の乗車')],['exit',T('첫 하차','First exit','最初の降車')],['robot',T('로봇 하차','Robot unloads','ロボット荷降ろし')],['freight',T('화물 내리기','Freight unloads','貨物の荷降ろし')],['peak',T('가장 붐빌 때','Longest queue','待ち人数最多')],['ten',T('10분 시점','At 08:10','08:10時点')],['end',T('계산 끝','End','最後')]]
get('scene').append(...scenes.map(([value,text])=>el('option',{value},text)))
get('scene').setAttribute('aria-label',T('장면으로 이동','Jump to a scene','場面へ移動'))

/* Towers: one per policy, same height for every building */
get('towers').innerHTML='<div class="lb-seg choose"></div>'+tone.map(c=>`<div class="tower ${c}"><div class="grid roof"></div><div class="grid shafts"></div><div class="grid phases"></div>
<div class="lobby"><span class="crowd"></span><span></span>${mark('robot').replace('<svg','<svg class="ride"')}<span></span></div></div>`).join('')
get('towers').firstElementChild.append(...names.map((name,i)=>el('button',{class:'lb-tab '+tone[i],type:'button','data-policy':i},el('i',{class:'lb-dot'}),el('span',{},name),el('span',{},el('i',{class:'wide'},T('대기 ','','待ち ')),el('b'),el('i',{class:'wide'},T('',' waiting',''))))))
const towers=[...document.querySelectorAll('#towers .tower')]
let cars=[[],[]],built=''
function build(){
 const {top,lifts}=view.b
 if(built===top+'/'+lifts)return
 built=top+'/'+lifts
 // Too low for a line of text above 22 floors: floors are named in steps and exits become bars. Above four lifts a car shows only its count.
 const step=top<=16?1:top<=30?2:5,room=f=>Math.min(f-1,top-f)*288/top>=14,named=f=>f===1||f===top||f%step===0&&room(f)
 const list=Array.from({length:top},(_,i)=>top-i),box=get('towers')
 box.style.setProperty('--floors',top)
 box.style.setProperty('--lifts',lifts)
 box.classList.toggle('dense',top>22)
 box.classList.toggle('slim',lifts>4)
 towers.forEach(p=>{
  const [roof,shafts,phase]=p.querySelectorAll('.grid')
  roof.innerHTML='<div>'+T('층','F','階')+'</div>'+Array.from({length:lifts},(_,k)=>'<div>'+letter(k)+'</div>').join('')+'<div>'+T('도착','Out','到着')+'</div>'
  shafts.innerHTML='<div>'+list.map(f=>'<div class="level">'+(named(f)?'<span>'+f+'</span>':'')+'</div>').join('')+'</div>'+'<div class="track"><div class="car"></div></div>'.repeat(lifts)+'<div>'+list.map(()=>'<div class="exit"><span></span></div>').join('')+'</div>'
  phase.innerHTML='<div></div>'.repeat(lifts+2)
 })
 cars=towers.map(p=>[...p.querySelectorAll('.car')])
}

/* Waits so far */
const steps=[0,30,60,90].map((x,i)=>i<3?T(x+'–'+(x+29)+'초',x+'–'+(x+29)+' s',x+'〜'+(x+29)+'秒'):T('90초 이상','90 s or more','90秒以上'))
get('waits').lastElementChild.innerHTML='<div class="bins">'+steps.map(x=>'<div class="bin"><span>'+x+'</span><div class="bars">'+tone.map(c=>'<div class="bar '+c+'"><i></i><span></span></div>').join('')+'</div></div>').join('')+'</div><table class="lb-table"><thead><tr><td></td>'+names.map((x,i)=>'<th scope="col"><span><i class="lb-dot '+tone[i]+'"></i>'+x+'</span></th>').join('')+'</tr></thead><tbody></tbody></table><p class="lb-p fine"></p>'
const waitRows=[T('내린 승객','Out','降車'),T('승강기 안','Riding','乗車中'),T('1층에서 대기','Waiting in the lobby','1階で待機'),T('탑승한 승객의 95%가 이 시간 안에 탑승','95% of those boarded, within','乗車した人の95%がこの時間以内'),T('기다리는 승객까지 포함한 95% 대기','95% including people still waiting','待っている人も含めた95%')]
get('waits').querySelector('tbody').append(...waitRows.map(x=>el('tr',{},el('th',{scope:'row'},x),el('td'),el('td'))))
get('waits').open=matchMedia('(min-width:1001px)').matches
get('waits').querySelector('p').textContent=T('95% 기준(P95)은 100명 중 95명이 그 시간 안에 탑승했다는 뜻입니다. 아직 기다리는 승객은 지금까지 기다린 시간으로 세므로 최종 값은 이보다 길 수 있습니다.','The 95% figure (P95) means 95 of 100 passengers boarded within that time. People still waiting count with their wait so far, so the final value can be longer.','95%の基準（P95）は、100人中95人がその時間以内に乗車したという意味です。まだ待っている人はそれまでの待ち時間で数えるため、最終値はこれより長くなることがあります。')

/* Calculation. A generator does one short run per step, so typing and playback stay responsive. */
const memo=new Map()
function cached(key,make){
 if(!memo.has(key)){if(memo.size>60)memo.clear();memo.set(key,make())}
 return memo.get(key)
}
function* calculate(seeds=simulate.seeds){
 const b=fit(state.b),{low,trip,policy,range,send}=state,due={...state.due},n=simulate.arrivals(b),other=swap[trip],site=JSON.stringify([b,low,seeds.length])
 const plan={n,skew:low,building:b,robot:due.robot,freight:due.freight}
 const capacity=cached(site+'capacity',()=>simulate.saturated(b))
 const times=cached(site+'grid'+[other,due[other]],()=>simulate.departures({...plan,[trip]:null}))
 yield 0
 const sweeps=[]
 for(const p of [0,1]){
  const key=site+[p,trip,due[other]].join()
  if(!memo.has(key)){
   const steps=simulate.across({...plan,zoned:!!p},trip,times,seeds)
   let r
   while(!(r=steps.next()).done)yield (p+r.value)/2
   cached(key,()=>r.value)
  }
  sweeps.push(memo.get(key))
 }
 // With people still in the lobby at 08:10 the departure of one trip does not matter, so nothing is recommended.
 const best=sweeps.map(s=>simulate.best(s.rows,state.within)),over=n>capacity,stuck=over&&sweeps[policy].without.waiting>=.5
 const advised=stuck||best[policy].any?null:best[policy].row?.due??null
 if(send!=='none'&&!state.picked[trip])due[trip]=advised??usual[trip]
 plan[trip]=due[trip]
 const rows=[]
 for(const p of [0,1]){
  const found=due[trip]===null?null:sweeps[p].rows.find(r=>r.due===due[trip])
  if(found||due[trip]===null&&due[other]===null){rows.push(found??sweeps[p].without);continue}
  const key=site+[p,due.robot,due.freight,trip,'one'].join()
  if(!memo.has(key)){
   const runs=[]
   for(const seed of seeds){runs.push(simulate.outcome({...plan,zoned:!!p,seed}));yield 1}
   cached(key,()=>simulate.average(runs,due[trip]===null?null:sweeps[p].base,trip))
  }
  rows.push(memo.get(key))
 }
 const id=site+[due.robot,due.freight,range].join()
 if(replay.id!==id){
  const runs=[]
  for(const p of [0,1]){runs.push(simulate(n,42,!!p,true,low,range,false,due,b));yield 1}
  Object.assign(replay,{id,runs})
 }
 const {runs}=replay
 return {b,n,low,due,capacity,over,stuck,advised,times,sweeps,best,rows,runs,peak:Math.max(1,...runs.map(r=>r.reduce((a,s)=>Math.max(a,s.q),0)))}
}
let job=0
const replay={}
function work(done){
 const id=++job,steps=calculate(),began=performance.now(),frame=document.querySelector('.split')
 frame.setAttribute('aria-busy','true')
 const busy=share=>{
  const box=get('busy')
  box.hidden=share===null
  frame.classList.toggle('waiting',share!==null)
  if(share===null)return
  const percent=Math.round(100*share)
  box.setAttribute('aria-valuenow',percent)
  box.querySelector('i').style.width=percent+'%'
  box.firstElementChild.textContent=T('계산 중 '+percent+'%','Calculating '+percent+'%','計算中 '+percent+'%')
 }
 const run=()=>{
  if(id!==job)return
  const until=performance.now()+14
  let r
  do r=steps.next();while(!r.done&&performance.now()<until)
  if(r.done){busy(null);frame.removeAttribute('aria-busy');done(r.value);return}
  if(performance.now()-began>450)busy(r.value)
  setTimeout(run)
 }
 run()
}

/* Departure chart: columns share one time axis, upper is passengers, lower is the trip itself */
const nice=max=>{const step=[1,2,5,10,15,20,30,60,120,300].find(s=>max/s<=3)||600;return {step,max:Math.ceil(max/step)*step}}
const size={}
function drawPlot(){
 const box=get('when'),width=Math.max(230,box.clientWidth),height=Math.max(210,box.clientHeight),{trip,policy}=state,{sweeps,times}=view
 const rows=sweeps[policy].rows,narrow=width<460
 const left=narrow?40:46,top=8,gap=46,axis=32,lower=Math.round((height-top-gap-axis)*.34),upper=height-top-gap-axis-lower
 const top2=top+upper+gap,bottom=top2+lower
 const slot=(width-left-2)/rows.length,bar=Math.max(2,Math.min(16,slot-2)),step=times[1]
 const extras=sweeps.flatMap(s=>s.rows.map(r=>r.extra??0)),lates=sweeps.flatMap(s=>s.rows.map(r=>r.late??0))
 const up=nice(Math.max(4,state.within*1.15,...extras)),low=Math.min(0,...extras),down=nice(Math.max(4,...lates))
 const unit=upper/(up.max-low),zero=top+up.max*unit,unit2=lower/down.max
 const at=t=>left+(t/step+.5)*slot
 const unitText=v=>v%60||!v?v+T('초',' s','秒'):v/60+T('분',' min','分')
 const column=(x,y,h)=>{const r=Math.min(3,bar/2,h);return `M${x} ${y+h}v${-(h-r)}q0 ${-r} ${r} ${-r}h${bar-2*r}q${r} 0 ${r} ${r}v${h-r}z`}
 let out=''
 for(const s of view.best[policy].spans){
  const x=left+s.first*slot,w=(s.last-s.first+1)*slot
  out+=`<rect class="good" x="${x}" y="${top}" width="${w}" height="${bottom-top}" rx="4"/>`
 }
 for(let v=0;v<=up.max;v+=up.step)out+=`<path class="${v?'grid':'zero'}" d="M${left} ${zero-v*unit}H${width}"/><text x="${left-7}" y="${zero-v*unit+4.5}" text-anchor="end">${unitText(v)}</text>`
 for(let v=0;v<=down.max;v+=down.max>down.step?down.step:down.max)out+=`<path class="${v?'grid':'zero'}" d="M${left} ${bottom-v*unit2}H${width}"/>${v===0||v===down.max?`<text x="${left-7}" y="${bottom-v*unit2+4.5}" text-anchor="end">${unitText(v)}</text>`:''}`
 out+=`<g class="extra ${tone[policy]}">`+rows.map((r,i)=>{
  const h=Math.abs(r.extra??0)*unit,x=left+i*slot+(slot-bar)/2
  return h<.4?'':r.extra>0?`<path d="${column(x,zero-h,h)}"/>`:`<rect x="${x}" y="${zero}" width="${bar}" height="${h}" rx="2"/>`
 }).join('')+'</g><g class="late">'+rows.map((r,i)=>{
  const h=(r.late??0)*unit2,x=left+i*slot+(slot-bar)/2
  return h<.4?'':`<path d="${column(x,bottom-h,h)}"/>`
 }).join('')+'</g>'
 if(state.within)out+=`<path class="limit" d="M${left} ${zero-state.within*unit}H${width}"/>`
 out+=`<text class="name" x="0" y="${top2-17}">${T(jobs[trip].name+'이 늦는 시간',jobs[trip].name+' lateness',jobs[trip].name+'の遅れ')}</text>`
 const gridStep=[60,120,300,600].find(s=>times.at(-1)/s<=6.5)||600
 for(let t=0;t<=times.at(-1);t+=gridStep)if(at(t)<width-16)out+=`<path class="zero" d="M${at(t)} ${bottom}v5"/><text class="tick" x="${at(t)}" y="${bottom+21}" text-anchor="middle">${clock(t).slice(0,5)}</text>`
 out+=`<rect class="hover" y="${top}" height="${bottom-top}" width="${slot}" visibility="hidden"/><g class="cursor"><path d="M0 ${top-2}V${top+upper}M0 ${top2-4}V${bottom+5}"/><rect y="${bottom+5}" width="68" height="24" rx="7"/><text y="${bottom+21.5}"></text></g>`
 const svg=box.firstElementChild
 svg.setAttribute('viewBox','0 0 '+width+' '+height)
 svg.innerHTML=out
 Object.assign(size,{left,slot,step,width,at,top})
 drawCursor()
}
function drawCursor(){
 const g=get('when').querySelector('.cursor'),t=view.due[state.trip]
 g.setAttribute('visibility',t===null?'hidden':'visible')
 if(t===null)return
 const x=Math.min(size.width-1,size.at(t)),mid=Math.max(size.left+32,Math.min(size.width-34,x))
 g.children[0].setAttribute('transform','translate('+x+')')
 g.children[1].setAttribute('x',mid-34);g.children[2].setAttribute('x',mid)
 g.children[2].textContent=clock(t)
 get('when').querySelectorAll('.tick').forEach(x=>x.setAttribute('visibility',Math.abs(x.getAttribute('x')-mid)<58?'hidden':'visible'))
}
const lateText=late=>late===null?'–':Math.round(late)?T(span(late)+' 지연',span(late)+' late',span(late)+'遅れ'):T('바로 탑승','no delay','遅れなし')
const more=x=>x===null?'–':signed(x)
function describe(row){
 const job=jobs[state.trip]
 return view.due[state.trip]===null?T(job.name+' 보내지 않음',job.name+' not sent',job.name+'は出さない'):
  clock(view.due[state.trip])+' · '+T('승객 평균 '+more(row.extra),more(row.extra)+' per passenger','乗客平均 '+more(row.extra))+' · '+job.name+' '+lateText(row.late)
}

/* The answer: can the lifts cope, and when should the trip leave */
function drawAnswer(){
 const {trip,policy,within:limit}=state,{n,capacity,over,stuck,advised,sweeps,best,rows}=view,job=jobs[trip],{rows:all}=sweeps[policy],top=best[policy],now=rows[policy]
 const cap=Math.round(capacity),wait=Math.round(now.waiting),count=x=>x.toLocaleString('en-US')+T('명','','人')
 const known=all.filter(r=>r.extra!==null),worst=known.reduce((a,r)=>!a||r.extra>a.extra?r:a,null),row=top.row
 const near=x=>Math.round(x)<=0
 let head,body,brief
 if(stuck){
  const clear=now.boarded===null?T('1시간 안에 모두 타지 못합니다. ','The queue does not clear within an hour. ','1時間以内に全員は乗れません。'):T('마지막 승객은 '+clock(now.boarded)+'에 탑승합니다. ','The queue clears at '+clock(now.boarded)+'. ','列がなくなるのは'+clock(now.boarded)+'です。')
  head=T('승강기가 출근 승객을 다 태우지 못합니다','The lifts cannot keep up with the arrivals','エレベーターが通勤客を運びきれません')
  body=T('5분 동안 '+count(n)+'이 오는데 '+count(cap)+'까지만 태울 수 있습니다. ',count(n)+' people arrive in five minutes and only '+count(cap)+' can board. ','5分間に'+count(n)+'が来ますが、乗れるのは'+count(cap)+'までです。')+
   T('08:10에도 '+count(wait)+'이 1층에 있고, ','At 08:10, '+(wait===1?'1 person is':count(wait)+' people are')+' still waiting. ','08:10にも1階に'+count(wait)+'が残り、')+clear+
   T(job.name+' 시각을 바꿔도 해결되지 않습니다.','Moving the '+(trip==='robot'?'robot':'freight')+' does not fix this.',job.name+'の時刻を変えても解決しません。')
 }else if(top.any){
  head=T(job.name+'은 언제 보내도 됩니다',trip==='robot'?'Send the robot at any time':'Send freight at any time',job.name+'はいつ出しても構いません')
  brief=near(worst.extra)?T('승객 평균 대기는 거의 늘지 않습니다. ','The average passenger wait barely changes. ','乗客の平均待ち時間はほとんど増えません。'):T('승객 평균 대기는 최대 '+span(worst.extra)+' 늘어납니다. ','The average passenger wait grows by '+span(worst.extra)+' at most. ','乗客の平均待ち時間の増加は最大'+span(worst.extra)+'です。')
  body=brief+
   (now.due===null||now.arrive===null?'':T(clock(now.due)+'에 보내면 '+job.to+'에 '+clock(now.arrive)+'쯤 도착합니다.','Sent at '+clock(now.due)+', it reaches '+job.to+' at about '+clock(now.arrive)+'.',clock(now.due)+'に出すと'+job.to+'に'+clock(now.arrive)+'ごろ着きます。'))
 }else if(row){
  head=T(job.name+'은 '+clock(row.due)+'에 보내세요','Send '+(trip==='robot'?'the robot':'freight')+' at '+clock(row.due),job.name+'は'+clock(row.due)+'に出しましょう')
  brief=near(row.extra)?T('이때 보내면 승객 대기는 거의 늘지 않습니다.','At this time the trip adds almost no waiting.','この時刻なら乗客の待ちはほとんど増えません。'):T('이때 보내면 승객 대기가 '+span(row.extra)+' 늘어납니다.','At this time the trip adds '+span(row.extra)+' of waiting.','この時刻なら乗客の待ちは'+span(row.extra)+'増えます。')
  body=(near(row.extra)?T('승객 평균 대기는 거의 늘지 않고, ','The average passenger wait barely changes, and it ','乗客の平均待ち時間はほとんど増えず、'):T('승객 평균 대기가 '+span(row.extra)+' 늘고, ','The average passenger wait grows by '+span(row.extra)+', and it ','乗客の平均待ち時間は'+span(row.extra)+'増え、'))+
   T(job.to+'에는 '+clock(row.arrive)+'쯤 도착합니다. '+clock(worst.due)+'에 보내면 '+span(worst.extra)+' 늘어납니다.','reaches '+job.to+' at about '+clock(row.arrive)+'. At '+clock(worst.due)+' the wait would grow by '+span(worst.extra)+'.',job.to+'には'+clock(row.arrive)+'ごろ着きます。'+clock(worst.due)+'に出すと'+span(worst.extra)+'増えます。')
 }else{
  head=T('기준에 맞는 시각이 없습니다','No departure stays within the limit','基準に合う時刻がありません')
  body=!worst?'':limit?T('언제 보내도 승객 평균 대기가 '+span(limit)+' 넘게 늘어납니다. 허용 기준을 늘려 보세요.','Every departure adds more than '+span(limit)+'. Try a wider limit.','どの時刻でも平均待ち時間が'+span(limit)+'を超えて増えます。基準を広げてみてください。'):
   T('언제 보내도 승객 평균 대기가 늘어납니다. 허용 기준을 늘려 보세요.','Every departure makes passengers wait longer. Try a wider limit.','どの時刻でも平均待ち時間が増えます。基準を広げてみてください。')
 }
 if(over&&!stuck){
  const slight=n<=cap*1.1
  head=T(slight?'승강기가 조금 모자랍니다. ':'승강기가 모자랍니다. ',slight?'The lifts are slightly short. ':'There are too few lifts. ',slight?'エレベーターが少し足りません。':'エレベーターが足りません。')+head
  body=T('5분 동안 '+count(n)+'이 오는데 '+count(cap)+'까지만 태울 수 있어 줄이 '+clock(now.boarded)+'까지 이어집니다. ',count(n)+' people arrive in five minutes and '+count(cap)+' can board, so the queue lasts until '+clock(now.boarded)+'. ','5分間に'+count(n)+'が来ますが'+count(cap)+'までしか乗れず、列は'+clock(now.boarded)+'まで続きます。')+
   (brief||body)
 }
 get('verdict').classList.toggle('over',over)
 get('verdict').classList.toggle('stuck',stuck)
 set('answer',head)
 set('because',body)
 const [a,c,w,m]=[...get('figures').querySelectorAll('dd')]
 a.textContent=count(n)
 c.replaceChildren(count(cap),' ',el('small',{},over?T('부족','too few','不足'):T('충분','enough','十分')))
 w.textContent=count(wait)
 m.textContent=now.mean===null?T('1시간 넘음','over an hour','1時間超'):span(now.mean)
 const take=get('take')
 take.disabled=advised===null||view.due[trip]===advised
 take.setAttribute('aria-label',advised===null?T('추천 시각 없음','No recommended time','おすすめの時刻なし'):T('추천 시각 '+clock(advised),'Recommended time '+clock(advised),'おすすめの時刻 '+clock(advised)))
 take.onclick=()=>{state.picked[trip]=false;if(state.send==='none')state.send='one';refresh()}
}

/* Planner text and comparison table */
get('result').append(
 el('thead',{},el('tr',{},el('td'),names.map((x,i)=>el('th',{scope:'col'},el('span',{},el('i',{class:'lb-dot '+tone[i]}),x))))),
 el('tbody',{},Array.from({length:5},()=>el('tr',{},el('th',{scope:'row'}),el('td'),el('td')))))
function drawPlan(){
 const {trip,policy}=state,{due,n,rows,sweeps,times}=view,job=jobs[trip],on=due[trip]!==null
 set('setting',T('08:00부터 5분간 승객이 도착하는 상황을 21회 모의 운행해 평균을 냈습니다. 재생 화면은 그중 한 번의 기록입니다.','Averages of 21 simulated mornings with arrivals from 08:00 to 08:05. The replay shows one of them.','08:00から5分間に出勤する模擬の朝21回の平均です。再生はそのうちの1日です。'))
 set('planTitle',T('출발 시각별 영향','Each departure','出発時刻ごとの影響'))
 document.querySelectorAll('#trips .trip').forEach(b=>{
  const key=b.dataset.trip,[name,send]=b.querySelectorAll('b,span')
  b.setAttribute('aria-pressed',key===trip)
  name.textContent=jobs[key].name+' '+T('→ ','to ','→ ')+jobs[key].to
  send.textContent=due[key]===null?T('보내지 않음','not sent','出さない'):T(clock(due[key])+' 출발',clock(due[key])+' out',clock(due[key])+' 発')
 })
 document.querySelectorAll('[data-policy].lb-tab').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.policy===policy))
 get('towers').dataset.policy=policy
 document.querySelector('.plotHead span').textContent=state.within?T('+'+state.within+'초까지','up to +'+state.within+' s','+'+state.within+'秒まで'):T('늘지 않는 시각','no added wait','増えない時刻')
 const box=get('when'),row=rows[policy]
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
 ;[T(job.name+'만',job.name+' only',job.name+'のみ'),T('로봇·화물','Both trips','ロボット＋貨物'),T('보내지 않음','No trips','運行なし')].forEach((x,i)=>{get('send').options[i].text=x})
 get('send').value=state.send
 get('pickCost').replaceChildren(...on?[el('span',{},T('승객 평균 ','Passengers ','乗客平均 '),el('b',{},more(row.extra))),el('span',{},job.name+' ',el('b',{},lateText(row.late)))]:[el('span',{},T(job.name+'을 보내지 않습니다',job.name+' is not sent',job.name+'は出しません'))])

 const heads=[T('승객 평균 대기','Average passenger wait','乗客の平均待ち時間'),T('대기시간 95백분위(P95)','95% board within (P95)','95%が乗るまでの待ち (P95)'),
  T('로봇 '+jobs.robot.to+' 도착','Robot reaches '+jobs.robot.to,'ロボット '+jobs.robot.to+'着'),T('화물 '+jobs.freight.to+' 도착','Freight reaches '+jobs.freight.to,'貨物 '+jobs.freight.to+'着'),
  T('가장 많이 늘어난 아침','Largest increase in one morning','最も増えた朝')]
 const cells=[...get('result').tBodies[0].rows]
 cells.forEach((r,i)=>{r.cells[0].textContent=heads[i]})
 // The note keeps its line on phones even when it is empty, so rows do not change height.
 const value=(cell,main,note='')=>{cell.replaceChildren(el('b',{},main),el('i',{},note||'\u00a0'))}
 rows.forEach((r,p)=>{
  const base=sweeps[p].without,time=x=>x===null?T('1시간 넘음','over an hour','1時間超'):span(x)
  value(cells[0].cells[p+1],time(r.mean),on?more(r.extra):'')
  value(cells[1].cells[p+1],time(r.p95),on&&r.p95!==null&&base.p95!==null?signed(r.p95-base.p95):'')
  ;['robot','freight'].forEach((key,i)=>r[key]?value(cells[i+2].cells[p+1],r[key].arrive===null?'–':clock(r[key].arrive),lateText(r[key].late)):value(cells[i+2].cells[p+1],T('안 보냄','Not sent','なし')))
  value(cells[4].cells[p+1],on?more(r.most):'–')
 })
 set('resultNote',T('승객이 모두 내릴 때까지 모의 운행한 21회의 평균입니다. +는 '+job.name+' 운행으로 늘어난 시간입니다.','Averages of 21 simulated mornings, until everyone is out. + is the time added compared with no '+(trip==='robot'?'robot':'freight')+' trip.','模擬の朝21回の平均で、全員が降りるまで計算しました。＋は'+job.name+'がない場合より増えた時間です。'))
}
function drawSheet(){
 if(!get('sheet').open)return
 const {trip,policy}=state,job=jobs[trip],holder=get('sheet').lastElementChild
 const head=[T('보내는 시각','Send at','出発時刻'),T(job.to+' 도착','Reaches '+job.to,job.to+'着'),T('탑승 지연','Late','遅れ'),T('승객 평균 대기','Average wait','平均待ち'),T('증가','Added','増加'),T('가장 나쁜 아침','Worst morning','最悪の朝')]
 const time=x=>x===null?'–':span(x)
 holder.replaceChildren(el('table',{class:'lb-table'},el('thead',{},el('tr',{},head.map(x=>el('th',{scope:'col'},x)))),el('tbody',{},view.sweeps[policy].rows.map(r=>{
  const go=el('button',{class:'lb-btn',type:'button'},clock(r.due))
  go.onclick=()=>choose(r.due)
  return el('tr',{class:r.due===view.due[trip]?'now':undefined},el('th',{scope:'row'},go),el('td',{},r.arrive===null?'–':clock(r.arrive)),el('td',{},time(r.late)),el('td',{},time(r.mean)),el('td',{},more(r.extra)),el('td',{},more(r.most)))
 }))))
}
// One line per dispatch rule and departure, with the building on every line so that files can be combined.
function csv(){
 const {trip}=state,{b,n,sweeps,low}=view,job=jobs[trip],num=(x,d=1)=>x===null?'':+x.toFixed(d)
 const head=[T('배차 방식','Dispatch','配車方式'),T('운행','Trip','運行'),T('보내는 시각','Send at','出発時刻'),T('평균 도착 시각','Average arrival','平均到着時刻'),T('평균 탑승 지연(초)','Average lateness (s)','平均の遅れ(秒)'),T('승객 평균 대기(초)','Average wait (s)','平均待ち時間(秒)'),T('평균 대기 증가(초)','Added wait (s)','平均待ち時間の増加(秒)'),T('가장 많이 늘어난 아침(초)','Largest increase in one morning (s)','最も増えた朝(秒)'),T('95% 탑승 대기(초)','95% board within (s)','95%が乗るまでの待ち(秒)'),
  ...fields.map(f=>f.label),T('5분 도착 인원','Arrivals in 5 min','5分間の到着人数'),...handling.map(f=>f.label+T('(초)',' (s)','(秒)')),T('승객이 가는 층','Destinations','乗客の行き先')]
 const site=[...fields.map(f=>b[f.key]),n,...handling.map(f=>b[f.key]),low?T('아래 절반','Lower half','下半分'):T('모든 층','Every floor','すべての階')]
 const lines=sweeps.flatMap((s,p)=>s.rows.map(r=>[names[p],job.name,clock(r.due),r.arrive===null?'':clock(r.arrive),num(r.late),num(r.mean),num(r.extra),num(r.most),num(r.p95),...site]))
 return '\ufeff'+[head,...lines].map(row=>row.map(x=>/[",\n]/.test(x)?'"'+String(x).replaceAll('"','""')+'"':x).join(',')).join('\r\n')+'\r\n'
}
get('csv').onclick=()=>{
 const {b}=view,url=URL.createObjectURL(new Blob([csv()],{type:'text/csv'}))
 const a=el('a',{href:url,download:state.trip+'-departures-'+b.top+'f-'+b.lifts+'x'+b.capacity+'.csv'})
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}

/* Replay of the first morning */
const slider=get('timeline'),ride=rideView(false)
// Single-seed boarding order comparison. The departure planner keeps its original rules.
const replayPanel=get('replay')
const layoutToggle=el('button',{type:'button',id:'orderLayout',class:'lb-btn','aria-controls':'route ends scene range'})
replayPanel.querySelector('.transport').append(layoutToggle)
let compactOrder=true
function applyLayout(){
 const active=!layoutToggle.hidden&&compactOrder
 if(!active)gapFloor.value='0'
 replayPanel.classList.toggle('focusOrder',active)
 layoutToggle.setAttribute('aria-expanded',String(!active))
 layoutToggle.textContent=active?T('차트·장면','Chart & scenes','グラフ・場面'):T('집중 보기','Focus','集中表示')
}
function frameOrder(){
 if(!replayPanel.classList.contains('focusOrder'))return
 const top=get('play').getBoundingClientRect().top
 const bottom=get('cutaway').getBoundingClientRect().bottom
 if(top<100||bottom>innerHeight-8)replayPanel.scrollIntoView({block:'start',behavior:'instant'})
}
layoutToggle.onclick=()=>{
 compactOrder=!compactOrder
 applyLayout()
 plotGap();draw()
 replayPanel.scrollIntoView({block:'start',behavior:'instant'})
}
const priorityBox=el('div',{id:'boardingOrder'})
const fork=el('button',{type:'button',class:'lb-btn',id:'boardMoment'})
const orderButtons=[T('로봇 먼저','Robot first','ロボット優先'),T('승객 먼저 1회','One passenger trip first','乗客を1便優先')].map((text,i)=>{
 const b=el('button',{type:'button',class:'lb-btn',id:i?'yieldOnce':'robotFirst','aria-controls':'cutaway towers'},el('span',{},text),el('b'),el('small'))
 b.onclick=()=>{stop();order=i;drawReplay();seek(Math.min(+slider.value,+slider.max))}
 return b
})
const example=el('a',{id:'mixedExample',class:'lb-btn',href:lab.link('index.html',{passengers:180,t:144})+'#replay'},T('승객 180명 · 로봇 양보 비교 열기','Compare boarding order · 180 riders','乗客180人の例で乗車順を比較'))
const scope=el('small',{id:'orderScope'})
const firstStop=el('button',{type:'button',class:'lb-btn',id:'yieldStop'})
priorityBox.append(example,fork,firstStop,...orderButtons,scope)
get('towers').before(priorityBox)
priorityBox.addEventListener('click',frameOrder)
const difference=el('span',{id:'queueDelta'})

scope.after(difference)
// The compact time axis follows the selected destination. The two policy
// cards continue to show the entire lobby, even when one floor is selected.
const gapFloor=el('select',{id:'gapFloor',class:'lb-select','aria-label':T('1층 대기 승객의 목적층','Destination of lobby riders','1階で待つ人の行き先')})
const gapPeak=el('button',{id:'gapPeak',type:'button',class:'lb-btn','aria-controls':'timeline cutaway'})
const gapTools=el('div',{id:'gapTools'},gapFloor,gapPeak)
const gapChart=el('svg',{id:'gapChart',viewBox:'0 0 600 48',preserveAspectRatio:'none','aria-hidden':'true'})
const gapCursor=el('path',{svg:true,stroke:'var(--ink)','stroke-width':2,'vector-effect':'non-scaling-stroke'})
const gapArea=el('path',{svg:true,fill:'var(--zone)','fill-opacity':.26,stroke:'var(--zone)','stroke-width':1.8,'vector-effect':'non-scaling-stroke'})
gapChart.append(el('path',{svg:true,d:'M0 24H600',stroke:'var(--sub)','stroke-dasharray':'5 4'}),gapArea,gapCursor)
const gapThumb=el('path',{svg:true,d:'M-7 0H7L0 9Z',fill:'var(--ink)'})
gapChart.append(gapThumb)
slider.before(gapChart)
slider.parentElement.before(gapTools)
let gapRows=[],gapRow
const signedCount=n=>(n>0?'+':'')+n
function plotGap(){
 gapRow=gapRows.find(row=>row.floor===+gapFloor.value)||gapRows[0]
 const {values,peak}=gapRow,scale=Math.abs(values[peak])
 let path='M0 24V'+(24-values[0]*20/(scale||1))
 for(let i=1;i<values.length;i++)if(values[i]!==values[i-1])
  path+='H'+(600*i/+slider.max).toFixed(2)+'V'+(24-values[i]*20/scale).toFixed(2)
 gapArea.setAttribute('d',path+'H600V24Z')
 gapPeak.disabled=!scale
 gapPeak.textContent=scale?T('최대 차이','Max gap','最大差')+' '+signedCount(values[peak])+' · '+clock(peak):T('차이 없음','No difference','差なし')
}
function prepareGap(){
 gapTools.hidden=difference.hidden
 if(gapTools.hidden){gapRow=null;return}
 const f=+gapFloor.value
 gapRows=simulate.destinationGap(normal[state.policy],alternate[state.policy],+slider.max)
 gapFloor.replaceChildren(...gapRows.map(row=>el('option',{value:row.floor},
  row.floor?T(row.floor+'층행','To '+floor(row.floor),row.floor+'階行き')+T(' · 최대 ',' · peak ',' · 最大 ')+signedCount(row.values[row.peak]):T('모든 목적층','All destinations','全行き先'))))
 gapFloor.value=gapRows.some(row=>row.floor===f)?f:0
 plotGap()
}
gapFloor.onchange=()=>{plotGap();seek(+slider.value);frameOrder()}
gapPeak.onclick=()=>{seek(gapRow.peak);frameOrder()}
let normal,alternate,order=0
function prepareOrder(){
 if(normal===view.runs||alternate===view.runs)return
 normal=view.runs
 order=0
 const {n,low,b,due}=view
 alternate=due.robot==null?null:normal.map((run,k)=>{
  const t=run.trips.robot?.start
  if(t==null||run[t].q===0&&run[t].board===(run[t-1]?.board??0))return run
  return simulate(n,42,!!k,true,low,state.range,false,{...due,yieldOnce:true},b)
 })
}
function updateOrder(){
 const i=state.policy,robot=alternate?.[i].trips.robot
 const t=robot?.yieldAt
 example.hidden=t!=null
 layoutToggle.hidden=difference.hidden=t==null
 if(t!=null)slider.setAttribute('aria-describedby','queueDelta orderScope')
 else slider.removeAttribute('aria-describedby')
 applyLayout()
 fork.hidden=scope.hidden=t==null
 if(t==null)order=0
 firstStop.hidden=t==null
 if(t!=null){
  const k=Math.min(1,view.b.lifts-1)
  fork.textContent=T('탑승 순서 결정','Pickup','乗車判断')+' · '+clock(t)
  fork.onclick=()=>seek(t)
  const first=alternate[i].find(s=>s.t>t&&s.cabins[k].off>0)
  firstStop.disabled=!first
  firstStop.textContent=T('승객 첫 하차','Yield · exit','譲った後の降車')+' · '+(first?clock(first.t):'–')
  firstStop.onclick=()=>{order=1;drawReplay();seek(first.t)}
  const delay=robot.start==null?null:robot.start-t
  const rideDelay=delay==null?T('시간 내 미탑승','Not boarded in replay','再生時間内は未乗車'):
   T('로봇 지연 +'+delay+'초','Robot +'+delay+' s','ロボット +'+delay+'秒')
  scope.textContent=rideDelay+' · '+letter(k)+' · '+people(robot.yieldCount)+' · '+T(robot.yieldStops+'곳 정차 · 모의 재생 기준',robot.yieldStops+' stops · replay only',robot.yieldStops+'か所停車・再生のみ変更')
 }
 orderButtons.forEach((b,k)=>{
  b.hidden=t==null
  if(b.hidden)return
  b.setAttribute('aria-pressed',String(k===order))
  const start=(k?alternate:normal)[i].trips.robot.start
  b.lastElementChild.textContent=T('로봇 탑승 ','Robot boards ','ロボット乗車 ')+(start==null?T('시간 내 미탑승','pending','未乗車'):clock(start))
 })
 view.runs=order?alternate:normal
}
function drawReplay(){
 prepareOrder()
 updateOrder()

 const {trip,policy}=state,{runs}=view
 const peak=order?Math.max(1,...runs.map(r=>r.reduce((n,s)=>Math.max(n,s.q),0))):view.peak
 slider.max=Math.max(...runs.map(r=>r.length-1),...(!difference.hidden?[normal[state.policy].length-1,alternate[state.policy].length-1]:[]))
 prepareGap()
 const x=t=>600*t/slider.max,y=q=>47-43*q/peak
 document.querySelectorAll('.scrub polyline').forEach((line,k)=>line.setAttribute('points',runs[k].map(s=>x(s.t).toFixed(1)+','+y(s.q).toFixed(1)).join(' ')+' 600,'+y(runs[k].at(-1).q).toFixed(1)))
 get('ends').children[1].textContent=T('1층 대기 인원 · 최대 '+peak+'명','In the lobby · max '+peak,'1階の待ち人数・最大'+peak+'人')
 get('ends').children[2].textContent=clock(+slider.max)
 const own=runs[policy].trips[trip],job=jobs[trip]
 const mark=(cls,a,b)=>a===null||b===null?'':`<rect class="${cls}" x="${x(a)}" width="${Math.max(2,x(b)-x(a))}" y="46" height="5"/>`
 document.querySelector('.scrub .marks').innerHTML=own?mark('due',own.due,own.start??+slider.max)+mark('go',own.start,own.arrive??+slider.max):''
 const rows=own?[[T('보내는 시각','Sent','出発時刻'),own.due],[job.board,own.start],[T(job.to+' 도착','At '+job.to,job.to+'着'),own.arrive]]:[[T('보내는 시각','Sent','出発時刻'),null],[job.board,null],[T(job.to+' 도착','At '+job.to,job.to+'着'),null]]
 get('route').replaceChildren(...rows.map(([name,t])=>{
  const b=el('button',{class:'step',type:'button'},el('span',{},name),el('b',{},t===null?'–':clock(t)))
  b.disabled=t===null||t>+slider.max
  b.dataset.t=t??''
  b.onclick=()=>seek(t)
  return b
 }))
 const seen=(k,test)=>runs[k].findIndex(test)
 const first=test=>{const hits=[0,1].map(k=>seen(k,test)).filter(t=>t>=0);return hits.length?Math.min(...hits):null}
 const longest=runs[policy].reduce((a,s)=>Math.max(a,s.q),0)
 scenes.at=({
  board:first(s=>s.cabins.some(c=>c.phase==='탑승')),exit:first(s=>s.cabins.some(c=>c.phase==='하차')),
  robot:runs[policy].trips.robot?.arrive??null,freight:runs[policy].trips.freight?.arrive??null,
  peak:runs[policy].findIndex(s=>s.q===longest),ten:600,end:+slider.max
 })
 for(const o of get('scene').options)if(o.value)o.disabled=scenes.at[o.value]===null
}
function draw(){
 const t=+slider.value,{trip}=state,{runs,n,b}=view,{top}=b,slim=b.lifts>4
 move(t)
 if(alternate)orderButtons.forEach((button,k)=>{
  const r=(k?alternate:normal)[state.policy],s=r[t]||r.at(-1)
  button.querySelector('b').textContent=T('로비 '+s.q+'명',s.q+' waiting','ロビー '+s.q+'人')
 })
 if(!difference.hidden){
  const delta=gapRow.values[t]
  const n=(delta>0?'+':'')+delta
  const dest=gapRow.floor
  const prefix=dest?T(dest+'층행 · ','To '+floor(dest)+' · ',dest+'階行き・'):''
  difference.textContent=prefix+T('양보 시 대기 인원 차이 '+n+'명','Lobby change if yielding: '+n,'譲った場合の待ち人数 '+n+'人')
 }
 set('clock',clock(t))
 slider.setAttribute('aria-valuetext',clock(t))
 const route=[...get('route').children],passed=route.filter(x=>x.dataset.t!==''&&+x.dataset.t<=t)
 route.forEach(x=>x.classList.toggle('now',x===passed.at(-1)))
 const heads=get('towers').firstElementChild.children
 runs.forEach((run,k)=>{
  const s=run[t]||run.at(-1),p=towers[k],trips=run.trips
  heads[k].querySelector('b').textContent=T(s.q+'명',s.q,s.q+'人')
  const phase=p.querySelector('.phases').children
  cars[k].forEach((car,i)=>{
   const c=s.cabins[i],key=c.job==='로봇'?'robot':c.job?'freight':'',empty=!!key&&c.phase==='복귀'
   const look='car'+(key?' is-service':'')+(empty?' empty':'')
   if(car.className!==look)car.className=look
   const inside=slim?key?mark(key):String(c.count):empty?T('빈 차','Empty','空車'):key?mark(key)+jobs[key].name:mark('person')+c.count
   if(car.dataset.view!==inside){car.dataset.view=inside;car.innerHTML=inside}
   phase[i+1].textContent=slim?arrows[c.phase]??'–':phases[c.phase]
  })
  const most=Math.max(1,...s.exits)
  p.querySelectorAll('.exit').forEach((cell,i)=>{
   const f=top-i,leaving=s.cabins.reduce((sum,c)=>sum+(c.position===f?c.off:0),0)
   const guest=f===b.robotFloor&&trips.robot?'robot':f===b.freightFloor&&trips.freight?'freight':''
   if((cell.dataset.guest||'')!==guest){cell.dataset.guest=guest;cell.querySelector('svg')?.remove();if(guest)cell.insertAdjacentHTML('beforeend',mark(guest))}
   cell.classList.toggle('has',!!guest&&trips[guest].arrive!==null&&trips[guest].arrive<=t)
   cell.classList.toggle('active',leaving>0)
   cell.style.setProperty('--fill',100*s.exits[f]/most+'%')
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
  cells[4].textContent=s.arr?T(time(s.lower95)+(s.q?' 이상':''),time(s.lower95)+(s.q?'+':''),time(s.lower95)+(s.q?'以上':'')):'–'
 })
 get('waits').querySelector('h2').textContent=T(clock(t)+'까지 승객이 기다린 시간','Passenger waits up to '+clock(t),clock(t)+'までの乗客の待ち時間')
}
function move(t){
 const line=document.querySelector('.scrub line'),{runs}=view
 if(gapRow){
  const x=600*t/+slider.max
  gapCursor.setAttribute('d','M'+x+' 0v48')
  gapThumb.setAttribute('transform','translate('+x+' 0)')
 }
 ride(runs[state.policy],t,!!state.policy,false,gapRow?.floor||0)
 line.setAttribute('x1',600*t/slider.max);line.setAttribute('x2',600*t/slider.max)
 runs.forEach((run,k)=>{
  const i=Math.min(Math.floor(t),run.length-1),a=run[i],b=run[i+1]||a
  cars[k].forEach((car,n)=>{
   const f=a.cabins[n].position
   car.style.setProperty('--at',(f-1+(b.cabins[n].position-f)*(t-i)).toFixed(3))
  })
 })
}

/* Wiring */
const {start,stop,seek}=lab.player({slider,button:get('play'),speed:get('speed'),draw,move})
function show(next,at){
 const moved=!view||view.due[state.trip]!==next.due[state.trip]
 stop()
 view=next
 state.due={...next.due}
 for(const key of Object.keys(last))last[key]=next.due[key]??last[key]
 build()
 drawAnswer()
 drawPlan()
 drawPlot()
 drawSheet()
 drawReplay()
 slider.value=Math.min(at??(moved?next.due[state.trip]:null)??+slider.value,+slider.max)
 draw()
 remember()
}
const refresh=at=>{work(next=>show(next,at))}
function choose(t){
 const {trip}=state
 state.picked[trip]=true
 state.due[trip]=last[trip]=view.due[trip]=t
 if(state.send==='none')state.send='one'
 drawCursor()
 refresh(t)
}

/* Building inputs */
const explain=()=>{
 const b=state.b,n=simulate.arrivals(b)
 get('note').classList.remove('wrong')
 get('note').replaceChildren(...T(
  ['5분 동안 '+people(n)+'이 옵니다. 12%는 ',paper('승강기 설계 참고값'),'이며, 승강기는 정원까지 태웁니다.'],
  [people(n)+' arrive in five minutes. 12% is a ',paper('lift design reference'),'. Lifts fill to their limit.'],
  ['5分間に'+people(n)+'が来ます。12%は',paper('エレベーター設計の目安'),'で、定員まで乗せます。']))
}
const warn=text=>{get('note').classList.add('wrong');set('note',text)}
function fill(){
 for(const f of every){f.input.value=state.b[f.key];f.input.removeAttribute('aria-invalid')}
 for(const key of ['robotFloor','freightFloor'])fields.find(f=>f.key===key).input.max=state.b.top
 markPreset()
}
function markPreset(){
 const key=presetOf(state.b)
 for(const b of get('presets').children)b.setAttribute('aria-pressed',b.dataset.preset===key)
}
let timer
const later=(wait=0)=>{clearTimeout(timer);timer=setTimeout(()=>refresh(),wait)}
const reach=f=>f.key==='robotFloor'||f.key==='freightFloor'?state.b.top:f.max
for(const f of every){
 f.input.oninput=()=>{
  const v=f.input.value===''?NaN:Number(f.input.value)
  if(!valid(f,v)){f.input.setAttribute('aria-invalid','true');return}
  f.input.removeAttribute('aria-invalid')
  state.b={...state.b,[f.key]:v}
  explain();markPreset();later(260)
 }
 // On leaving the field, bring the value inside the limits and say so.
 f.input.onchange=()=>{
  const typed=f.input.value===''?NaN:Number(f.input.value),top=reach(f),floors=[state.b.robotFloor,state.b.freightFloor]
  const v=Number.isFinite(typed)?Math.min(top,Math.max(f.min,f.step%1?typed:Math.round(typed))):state.b[f.key]
  state.b=fit({...state.b,[f.key]:v})
  explain()
  const beyond=typed>f.max&&(f.key==='top'||f.key==='lifts')
  if(!Number.isFinite(typed)||v!==typed)warn(f.label+' '+f.min+'–'+top+'. '+(beyond?T('더 큰 건물은 함께 움직이는 승강기 묶음 하나씩 넣어 주세요.','For a larger building, enter one group of lifts at a time.','より大きな建物は、1つの群ずつ入力してください。'):T('적용값 '+v,'Using '+v,'適用値 '+v)))
  else if(floors[0]!==state.b.robotFloor||floors[1]!==state.b.freightFloor)warn(T('맨 위층에 맞춰 로봇·화물 목적층을 '+state.b.top+'층 이하로 바꿨습니다.','Robot and freight floors now stop at '+state.b.top+'F.','最上階に合わせてロボットと貨物の階を'+state.b.top+'階以下にしました。'))
  fill();later()
 }
}
get('presets').onclick=e=>{
 const key=e.target.closest('[data-preset]')?.dataset.preset
 if(!key)return
 const pair=key==='overload'
 state.b={...buildings[key]}
 state.picked={robot:false,freight:false}
 state.send=pair?'both':'one'
 state.due={robot:null,freight:null}
 if(pair)state.due={...usual}
 Object.assign(last,usual)
 fill();explain();clearTimeout(timer);refresh()
}
get('more').onclick=()=>{
 const open=get('handling').hidden
 get('handling').hidden=!open
 get('more').setAttribute('aria-expanded',open)
}
get('floors').value=state.low?'low':'all'
get('floors').onchange=e=>{state.low=e.target.value==='low';refresh()}
get('range').value=state.range
get('range').onchange=e=>{state.range=+e.target.value;refresh()}
get('trips').querySelectorAll('.trip').forEach(b=>b.onclick=()=>{
 const from=state.trip,to=b.dataset.trip
 if(from===to)return
 state.trip=to
 if(state.send==='one'){state.due[from]=null;state.due[to]=state.picked[to]?last[to]:null}
 refresh()
})
document.querySelectorAll('.lb-tab[data-policy]').forEach(b=>b.onclick=()=>{state.policy=+b.dataset.policy;refresh(state.picked[state.trip]?+slider.value:undefined)})
get('send').onchange=e=>{
 const {trip}=state,other=swap[trip]
 state.send=e.target.value
 if(state.send==='none')state.due={robot:null,freight:null}
 else{
  state.due[trip]??=state.picked[trip]?last[trip]:null
  state.due[other]=state.send==='both'?last[other]:null
  if(state.send==='both')state.picked[other]=true
 }
 refresh()
}
const nudge=by=>{
 const step=view.times[1],now=state.due[state.trip]??last[state.trip]
 const next=by>0?Math.floor(now/step)*step+step*by:Math.ceil(now/step)*step+step*by
 choose(Math.max(0,Math.min(view.times.at(-1),next)))
}
get('earlier').onclick=()=>nudge(-1)
get('later').onclick=()=>nudge(1)
const plot=get('when'),tip=plot.querySelector('.tip')
const nearest=e=>Math.max(0,Math.min(view.times.length-1,Math.floor((e.clientX-plot.getBoundingClientRect().left-size.left)/size.slot)))
function showTip(i){
 const band=plot.querySelector('.hover')
 if(i===null){tip.hidden=true;band?.setAttribute('visibility','hidden');return}
 const row=view.sweeps[state.policy].rows[i],job=jobs[state.trip]
 band.setAttribute('visibility','visible')
 band.setAttribute('x',size.left+i*size.slot)
 tip.replaceChildren(el('b',{},T(clock(row.due)+'에 보내면','Sent at '+clock(row.due),clock(row.due)+'に出すと')),el('span',{},T('승객 평균 ','Per passenger ','乗客平均 '),el('b',{},more(row.extra))),el('span',{},T('가장 나쁜 아침 ','Worst morning ','最悪の朝 '),el('b',{},more(row.most))),el('span',{},T(job.to+' 도착 ','Reaches '+job.to+' ',job.to+'着 '),el('b',{},row.arrive===null?'–':clock(row.arrive))),el('span',{},lateText(row.late)))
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
 choose(view.times[nearest(e)])
}
plot.onpointermove=e=>{
 const i=nearest(e)
 if(dragging){if(view.times[i]!==state.due[state.trip])choose(view.times[i])}
 else if(e.pointerType==='mouse')showTip(i)
}
plot.onpointerup=plot.onpointercancel=()=>{dragging=false}
plot.onpointerleave=()=>showTip(null)
plot.onkeydown=e=>{
 const by={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-4,PageUp:4}[e.key]
 if(by)nudge(by)
 else if(e.key==='Home')choose(0)
 else if(e.key==='End')choose(view.times.at(-1))
 else return
 e.preventDefault()
}
get('within').onchange=e=>{state.within=+e.target.value;refresh(state.picked[state.trip]?+slider.value:undefined)}
get('sheet').ontoggle=drawSheet
get('watch').onclick=()=>{
 get('replay').scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})
 seek(state.due[state.trip]??0)
 start()
}
get('scene').onchange=e=>{const t=scenes.at[e.target.value];e.target.value='';if(t!=null)seek(t)}
let drawn=''
new ResizeObserver(()=>{const now=plot.clientWidth+'x'+plot.clientHeight;if(view&&now!==drawn){drawn=now;drawPlot()}}).observe(plot)

/* First paint: the full result if it is quick, otherwise the replayed morning until the average is ready. */
fill();explain()
{
 const at=seconds(params.get('t'),null)??undefined,until=performance.now()+260,steps=calculate()
 let r
 do r=steps.next();while(!r.done&&performance.now()<until)
 if(r.done)show(r.value,at)
 else{
  const quick=calculate([42])
  do r=quick.next();while(!r.done)
  show(r.value,at)
  refresh(at)
 }
}
})()

// Replay the supplied interval without starting a second passenger simulation.
function showRobotTrip(trip){
 const {T,el,span,floor,reduced}=lab
 const {from,to,wait,ride,total,marks,sample}=trip
 const job={delivery:T('배송','Delivery','配送'),cleaning:T('청소','Cleaning','清掃'),patrol:T('순찰','Patrol','巡回')}[trip.job]
 const phases=T(['대기','탑승','층간 이동','하차','완료'],['Wait','Board','Travel','Exit','Done'],['待機','乗車','階間移動','降車','完了'])
 const main=document.getElementById('lab')
 main.classList.add('singleRide')
 main.querySelector('.split').remove()
 lab.title(T('로봇 승강기 탑승 과정','Robot lift trip','ロボットの昇降'))
 lab.themeButton()
 const nav=document.getElementById('pages')
 nav.append(el('a',{id:'robotBack',class:'lb-page',href:'/demo/wayfinding/robots.html?lang='+lab.lang},T('← 로봇 경로로','← Robot routes','← ロボット経路')),
  el('a',{id:'dispatchBack',class:'lb-page',href:lab.link('index.html')},T('배차 데모','Dispatch demo','配車デモ')))
 document.getElementById('setting').textContent=T('길찾기에서 선택한 로봇 이동 한 건을 모의 재생합니다. 승객 배차 계산과는 별개입니다.','One simulated wayfinding trip, independent of passenger dispatch.','経路案内の模擬運行を1件再生します。乗客の配車計算とは別です。')
 const route=job+' · '+floor(from)+' → '+floor(to)
 const summary=T('대기 ','Wait ','待機 ')+span(wait)+' · '+T('운행 ','Ride ','運行 ')+span(ride)
 const stage=el('section',{id:'robotTrip',class:'lb-card','aria-label':route})
 main.append(stage)
 stage.innerHTML=`<div class="tripTop"><h2 class="lb-h">${route}</h2><span>${summary}</span></div>
 <svg id="tripSection" viewBox="0 0 540 320" role="img" aria-label="${route}">
 <rect width="540" height="320" rx="14" fill="var(--soft)"/>
 <path fill="#19364c" d="M204 0h132v320H204z"/>
 <path stroke="#7592a7" stroke-width="4" d="M220 0v320M320 0v320"/>
 <g id="tripDecks"></g>
 <g id="tripCar">
 <path stroke="#98afc2" stroke-width="4" d="M257 -340v270M283 -340v270"/>
 <rect x="-55" y="-76" width="110" height="76" fill="#08786d" rx="6"/>
 <rect x="-45" y="-67" width="90" height="63" fill="#caeee9"/>
 <path stroke="white" stroke-width="3" d="M-14 -71h28"/>
 </g>
 <g id="tripBot"><ellipse rx="32" ry="4" fill="#142d45" opacity=".16"/>
 <g fill="#142d45"><circle cx="-15" cy="-6" r="6"/><circle cx="15" cy="-6" r="6"/></g>
 <rect x="-25" y="-47" width="50" height="39" rx="10" fill="#ffb34d" stroke="#55391a" stroke-width="2"/>
 <rect x="-19" y="-41" width="38" height="15" rx="7" fill="#19364c"/>
 <path stroke="#b6fff3" stroke-width="5" d="M-8 -36v5M8 -36v5"/>
 </g></svg>
 <div class="tripTop"><b id="tripStatus"></b><time id="tripTime"></time></div>`
 const find=id=>stage.querySelector('#'+id)
 const y=v=>from<to?288-v*184:104+v*184
 const distance=Math.abs(to-from)
 for(let i=0;i<=distance;i++){
  if(i&&i<distance&&i%Math.ceil(distance/6))continue
  const row=el('g',{svg:true,transform:'translate(0 '+y(i/distance)+')'})
  const endpoint=!i||i===distance
  row.append(el('path',{svg:true,d:'M16 0H204M336 0H524',stroke:endpoint?'var(--zone)':'var(--line)','stroke-width':endpoint?6:2}),
   el('text',{svg:true,x:i?348:24,y:-9,fill:'var(--ink)','font-size':endpoint?23:16,'font-weight':650},floor(from+Math.sign(to-from)*i)))
  find('tripDecks').append(row)
 }
 const slider=el('input',{type:'range',class:'lb-range',id:'tripSeek',min:0,max:total,step:0.1,value:0,'aria-label':T('경과 시간','Elapsed time','経過時間')})
 const play=el('button',{type:'button',id:'tripPlay',class:'lb-btn main'})
 const speed=el('select',{id:'tripSpeed',class:'lb-select','aria-label':T('재생 속도','Playback speed','再生速度')},...[1,5,30,120].map(n=>el('option',{value:n},n+'×')))
 const phaseNotice=el('span',{role:'status',style:'position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden'})
 stage.append(phaseNotice)
 const buttons=phases.map((text,i)=>el('button',{type:'button',class:'lb-btn',disabled:i===0&&!wait},text))
 stage.append(el('div',{class:'tripControls'},play,slider,speed),el('div',{id:'tripSteps'},buttons),
  el('p',{class:'lb-lead'},T('탑승과 하차는 운행 시간에 포함해 표현합니다. 층 간격은 도식입니다.','Boarding and exit are illustrated within the ride time. Floor spacing is schematic.','乗降は運行時間内に含めて描画します。階の間隔は模式的です。')))
 let t=0,frame=0,last=0
 function draw(){
  const s=sample(t)
  const progress=reduced.matches?Math.abs(Math.round(s.level)-from)/distance:s.travel
  const offset=reduced.matches?Math.round(s.horizontal):s.horizontal
  find('tripBot').setAttribute('transform','translate('+(270+offset*134)+' '+y(progress)+')')
  find('tripCar').setAttribute('transform','translate(270 '+y(progress)+')')
  if(phaseNotice.textContent!==phases[s.phase])phaseNotice.textContent=phases[s.phase]
  const status=phases[s.phase]+' · '+floor(Math.round(s.level))
  if(find('tripStatus').textContent!==status)find('tripStatus').textContent=status
  const stamp=(Math.floor(t*10)/10).toFixed(1)+' / '+total+T('초',' s','秒')
  find('tripTime').textContent=stamp
  slider.value=Math.floor(t*10)/10
  slider.setAttribute('aria-valuetext',status+' · '+stamp)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.phase)))
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0
  play.textContent=t===total?T('다시 재생','Replay','再生し直す'):T('재생','Play','再生')
 }
 function seek(value){t=value;pause();draw()}
 function tick(now){
  t=Math.min(total,t+Math.max(0,now-last)*speed.value/1000)
  last=now;draw()
  if(t===total)pause()
  else frame=requestAnimationFrame(tick)
 }
 play.onclick=()=>{
  if(frame)return pause()
  if(t===total)seek(0)
  last=performance.now()
  play.textContent=T('일시정지','Pause','一時停止')
  frame=requestAnimationFrame(tick)
 }
 slider.oninput=()=>seek(+slider.value)
 buttons.forEach((b,i)=>b.onclick=()=>seek(marks[i]))
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 seek(0)
}
