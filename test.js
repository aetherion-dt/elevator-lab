const simulate=require('./model'),assert=require('node:assert/strict')
for(let n of [0,180,450,900])for(let z of [false,true]){
 let run=simulate(n,42,z)
 assert.deepEqual(run,simulate(n,42,z))
 for(let s of run){
  assert.equal(s.arr,s.q+s.board)
  assert.equal(s.board,s.bins.reduce((a,b)=>a+b))
  assert.equal(s.board,s.done+s.cars.reduce((a,c)=>a+(parseInt(c[1])||0),0))
  for(let [f,l] of s.cars)assert(f>=1&&f<=16&&!(parseInt(l)>10))
 }
 for(let job of ['로봇','화물'])assert(run.some(s=>s.cars.some(c=>c[1]===job)))
 let {q,p95,bins}=run.at(-1)
 if(n===900)assert(q>0)
 console.log(n,z,q,p95,bins)
}
assert(!simulate(180,42,true,false).some(s=>s.cars.some(c=>!c[1].endsWith('명'))))
