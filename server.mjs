import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {check,instagram} from './instagram.mjs'
process.chdir(import.meta.dirname)
const env={OLLAMA_MODEL:process.env.OLLAMA_MODEL}
let ig=instagram(env)
const port=process.argv.includes('--smoke')?4877:4783,host='127.0.0.1:'+port,origin='http://'+host
mkdirSync('data',{recursive:true})
const db=new DatabaseSync('data/studio.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,digest TEXT UNIQUE,account TEXT,caption TEXT,video BLOB,due INTEGER,state TEXT,media TEXT,error TEXT);
CREATE TABLE IF NOT EXISTS replies(key TEXT PRIMARY KEY,at INTEGER);
UPDATE jobs SET state='verify' WHERE state='sending';
UPDATE jobs SET state='paused' WHERE state='queued';`)
const sql=q=>db.prepare(q)
const hash=x=>createHash('sha256').update(x).digest('hex')
let active=false,nextDM=0,nextPost=0,dmStatus=ig.dm?'Waiting':'Off'
async function tick(){
  if(active||!ig.enabled)return
  active=true
  try{
    const now=Date.now()
    const job=now<nextPost?null:sql("SELECT id,caption,video FROM jobs WHERE account=? AND state='queued' AND due<=? ORDER BY due LIMIT 1").get(env.IG_ID,now)
    if(job&&now>=nextPost){
      nextPost=now+60000
      sql("UPDATE jobs SET state='sending' WHERE id=?").run(job.id)
      try{
        const media=await ig.publish(Buffer.from(job.video),job.caption)
        sql("UPDATE jobs SET state='posted',video=NULL,media=? WHERE id=?").run(media,job.id)
      }catch(e){
        nextPost=Date.now()+300000
        sql("UPDATE jobs SET state='verify',error=? WHERE id=?").run(e.message.startsWith('Meta HTTP')?e.message:'Check Instagram before resubmitting',job.id)
      }
    }
    if(ig.dm&&now>=nextDM){
      nextDM=now+120000
      try{
        await ig.comments((m,u)=>sql('INSERT OR IGNORE INTO replies VALUES(?,?)').run(hash(m+':'+u),now).changes)
        dmStatus='Reel '+env.DM_MEDIA+' checked '+new Date().toLocaleTimeString()
      }catch{dmStatus='Check permissions or quota';nextDM=now+900000}
    }
  }finally{active=false}
}
let busy=false,requests=0
setInterval(()=>requests=0,60000).unref()
const server=http.createServer(async(req,res)=>{
  const path=req.url
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; media-src 'self' blob:; img-src 'self' blob: data:")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  function send(code,value,type='application/json'){
    res.writeHead(code,{'Content-Type':type})
    res.end(type==='application/json'?JSON.stringify(value):value)
  }
  if(req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site')return send(403,'Forbidden')
  if(++requests>120)return send(429,'Wait one minute')
  const files={'/':'text/html; charset=utf-8','/app.js':'text/javascript','/style.css':'text/css'}
  if(req.method==='GET'&&Object.hasOwn(files,path))return send(200,readFileSync(path==='/'?'index.html':path.slice(1)),files[path])
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-studio']!=='1')return send(403,'Forbidden')
  if(busy)return send(409,'Studio busy. Try again shortly.')
  busy=true
  try{
    const limit=path==='/queue'?40*1024*1024:16384
    check(Number(req.headers['content-length'])<=limit,'File too large or missing length')
    const chunks=[]
    for await(const chunk of req)chunks.push(chunk)
    const raw=Buffer.concat(chunks)
    const b=path==='/queue'?{}:JSON.parse(raw)
    if(path==='/connect'){
      check(!ig.enabled,'Restart to switch accounts')
      check(/^\d{1,32}$/.test(b.id)&&typeof b.token==='string'&&/^[\x21-\x7e]{10,4096}$/.test(b.token),'Check ID and access token')
      const candidate={IG_ID:b.id,IG_TOKEN:b.token,LIVE:'true'}
      let name
      try{name=await instagram(candidate).verify()}catch{throw Error('Could not verify this ID and token with Instagram. Check access and connectivity.')}
      Object.assign(env,candidate)
      ig=instagram(env)
      return send(200,{name})
    }
    if(path==='/replies'){
      check(ig.enabled&&!active,'Check connection or wait for the current job')
      if(b.enable){
        check(sql("SELECT id FROM jobs WHERE state='posted' AND media=? AND account=?").get(b.media,env.IG_ID),'Select your published Reel')
        check(typeof b.keyword==='string'&&b.keyword.trim().length>0&&b.keyword.length<=50&&typeof b.text==='string'&&b.text.trim().length>0&&b.text.length<=900)
        Object.assign(env,{DM_MEDIA:b.media,DM_LIVE:'true',DM_KEYWORD:b.keyword,DM_TEXT:b.text,DM_START:Date.now()})
        dmStatus='Enabled for '+b.media
        nextDM=0
      }else{env.DM_LIVE='false';dmStatus='Off'}
      ig=instagram(env)
      return send(200,true)
    }
    if(path==='/status')return send(200,{account:ig.enabled?env.IG_ID:null,dmStatus,jobs:ig.enabled?sql('SELECT id,caption,due,state,media,error,account FROM jobs WHERE account=? ORDER BY id DESC LIMIT 50').all(env.IG_ID):[]})
    if(path==='/voice'){
      check(typeof b.text==='string'&&b.text.length<=160)
      const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',readFileSync('voice.ps1','utf8')],{env:{SystemRoot:process.env.SystemRoot,Path:process.env.Path,AR_TEXT:Buffer.from(b.text).toString('base64')},timeout:25000,maxBuffer:3000000,windowsHide:true})
      return send(200,stdout)
    }
    if(path==='/draft'){
      check(typeof b.topic==='string'&&b.topic.length<=250)
      const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),body:JSON.stringify({model:env.OLLAMA_MODEL||'llama3.2:3b',stream:false,format:'json',options:{num_predict:500},prompt:'Write an educational reel. Return JSON {"scenes":["hook","example","action","closing"],"caption":"summary with three hashtags"}. Each scene under 85 characters. No invented claims. Topic: '+b.topic})})
      const d=JSON.parse((await r.json()).response)
      check(Array.isArray(d.scenes)&&d.scenes.length===4&&d.scenes.every(x=>typeof x==='string'&&x.length<=120)&&typeof d.caption==='string')
      return send(200,d)
    }
    if(path==='/archive'){
      sql("UPDATE jobs SET state='archived',video=NULL,digest=NULL WHERE id=? AND state='verify' AND account=?").run(b.id,env.IG_ID)
      return send(200,true)
    }
    if(path==='/resume'){
      sql("UPDATE jobs SET state='queued' WHERE id=? AND state='paused' AND account=?").run(b.id,env.IG_ID)
      return send(200,true)
    }
    if(path==='/cancel'){
      sql("UPDATE jobs SET state='cancelled',video=NULL,digest=NULL WHERE id=? AND state IN ('queued','paused') AND account=?").run(b.id,env.IG_ID)
      return send(200,true)
    }
    check(ig.enabled,'Connect Instagram first')
    if(path==='/metrics')return send(200,(await ig.insights(b.media)).data)
    check(path==='/queue'&&req.headers['x-approved']===env.IG_ID&&raw.toString('ascii',4,8)==='ftyp','Approved MP4 required')
    const caption=decodeURIComponent(req.headers['x-caption']||''),due=Number(req.headers['x-due'])
    check(caption.trim()&&caption.length<=1800&&Number.isSafeInteger(due)&&due>0,'Check caption and date')
    check(sql('SELECT count(*) n FROM jobs WHERE video IS NOT NULL').get().n<12,'Queue full')
    const row=sql("INSERT OR IGNORE INTO jobs(digest,account,caption,video,due,state) VALUES(?,?,?,?,?,'queued')").run(hash(raw),env.IG_ID,caption,raw,due)
    check(row.changes,'Already submitted. Check history.')
    send(200,true)
  }catch(e){
    send(400,path==='/voice'?'Windows speech unavailable. Disable narration or check Windows speech and script settings.':path==='/draft'?'Start Ollama and install the configured model, or use a sample.':path==='/metrics'?'Insights unavailable. Check permissions.':e.message.slice(0,100))
  }finally{busy=false}
})
server.maxConnections=16
server.requestTimeout=30000
server.listen(port,'127.0.0.1',()=>{
  console.log('AutoReel '+origin)
  if(process.argv.includes('--open'))execFile('rundll32.exe',['url.dll,FileProtocolHandler',origin],()=>{})
  setInterval(()=>tick().catch(()=>console.error('Check local database')),5000)
})



