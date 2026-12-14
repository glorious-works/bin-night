import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const read = name => fs.readFileSync('static/bin-night/'+name,'utf8')
const infer = vm.runInNewContext(read('app.js').split('function icons')[0]+read('lookup.js')+`
install(data);
(rows,now='2026-12-14') => inferRound(rows, Date.parse(now), collectionDate)
`, {data:JSON.parse(read('dates.json'))})

const service=(kind,next,last='')=>({
  name:'Domestic '+kind+' Collection',
  schedule:'Every Tuesday'+(kind==='Food'?'':' fortnightly'), next,last
})
const round=()=>[
  service('Refuse','2026-12-22','2026-12-08'),
  service('Recycling','2026-12-15','2026-12-01'),
  service('Food','2026-12-15','2026-12-08')
]

test('standard household produces only the existing local settings',()=>{
  assert.deepEqual({...infer(round())},{weekday:1,anchor:Date.parse('2026-12-15'),garden:'none'})
})
test('garden waste follows either fortnight, including across the winter pause',()=>{
  for(const [date,kind] of [['2026-12-15','recycling'],['2026-12-22','rubbish'],['2027-01-13','recycling']]){
    assert.equal(infer([...round(),service('Garden Waste',date)]).garden,kind)
  }
})
test('Christmas shift is undone before saving the normal round',()=>{
  const rows=[service('Recycling','2026-12-31','2026-12-15'),service('Refuse','2026-12-22'),service('Food','2026-12-22')]
  assert.equal(infer(rows,'2026-12-21').anchor,Date.parse('2026-12-29'))
})
test('Easter does not change the saved weekday',()=>{
  const rows=[service('Recycling','2027-03-31'),service('Refuse','2027-04-06'),service('Food','2027-03-31')]
  assert.equal(infer(rows,'2027-03-29').anchor,Date.parse('2027-03-30'))
})
test('ambiguous, communal, incomplete, stale and conflicting services require manual review',()=>{
  for(const rows of [[],round().slice(0,2),[...round(),round()[0]],[...round(),service('Communal','2026-12-15')]]){
    assert.equal(infer(rows),null)
  }
  for(const change of [{schedule:'Every Friday fortnightly'},{next:'2026-12-22'},{next:'2026-12-16'},{last:'2026-12-08'},{next:'invalid'}]){
    const rows=round()
    Object.assign(rows[1],change)
    assert.equal(infer(rows),null)
  }
  assert.equal(infer(round(),'2027-02-01'),null)
})
