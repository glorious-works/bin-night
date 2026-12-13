import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const root='static/bin-night/'
const code=fs.readFileSync(root+'app.js','utf8').split('function icons')[0]
const dates=JSON.parse(fs.readFileSync(root+'dates.json'))
const get=vm.runInNewContext(code+`
install(data)
pattern={anchor:Date.parse('2026-12-01'),garden:'both'}
d=>collection(Date.parse(d))`,{data:dates})
test('Christmas overrides bank holidays and preserves the fortnight',()=>{
 const seed=JSON.parse(fs.readFileSync('scripts/bin-night/seasons.json'))[0]
 for(const [a,b] of seed.changes){
  const c=get(a)
  assert.equal(c.date,Date.parse(b))
  assert.equal(c.garden,b>=seed.gardenRestart)
 }
 assert.equal(get('2026-12-29').recycle,true)
 assert.equal(get('2027-01-05').recycle,false)
 assert.equal(get('2027-01-18').flag,'')
})
test('Easter Monday moves a Tuesday to Wednesday',()=>{
 assert.equal(get('2027-03-30').date,Date.parse('2027-03-31'))
})
