import {spawn} from 'node:child_process'
import {mkdtempSync,copyFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const dir=mkdtempSync(join(tmpdir(),'autoreel-'))
for(const f of ['index.html','app.js','style.css','server.mjs','instagram.mjs'])copyFileSync(f,join(dir,f))
const p=spawn(process.execPath,['server.mjs','--smoke'],{cwd:dir,stdio:['ignore','pipe','inherit']})
const origin='http://127.0.0.1:4877'
try{
  await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('Stop the studio before testing')})])
  const post=(path,headers={})=>fetch(origin+path,{method:'POST',headers:{origin,'x-studio':'1',...headers},body:'{}'})
  assert.equal((await fetch(origin)).status,200)
  assert.equal((await fetch(origin+'/.env')).status,403)
  assert.equal((await post('/status',{origin:'https://example.org'})).status,403)
  assert.equal((await (await post('/status')).json()).account,null)
  assert.equal((await post('/queue')).status,400)
  assert.equal((await post('/replies')).status,400)
  assert.equal((await post('/connect')).status,400)
  const results=[]; for(let i=0;i<13;i++)results.push(...await Promise.all(Array.from({length:10},()=>fetch(origin+'/style.css').then(r=>r.status).catch(()=>0))))
  assert.ok(results.includes(429))
  console.log('HTTP checks passed, throttled:',results.filter(n=>n===429).length)
}finally{
  if(p.exitCode===null){const end=once(p,'exit');p.kill();await end}
  rmSync(dir,{recursive:true,force:true})
}


