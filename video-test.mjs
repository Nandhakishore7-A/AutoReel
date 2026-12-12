import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const script=`
window.onerror=(msg)=>fetch('/result',{method:'POST',body:String(msg)})
document.querySelector('#script').value='First scene\\nSecond scene'
document.querySelector('#render').click()
let tries=0
const timer=setInterval(async()=>{
 const p=document.querySelector('video')
 if(p.readyState>=2||++tries>150){
   clearInterval(timer)
   if(!p.videoWidth)return fetch('/result',{method:'POST',body:document.querySelector('#status').textContent})
   const b=await (await fetch(p.src)).blob()
   const signature=await b.slice(4,8).text()
   const ok=p.videoWidth===1080&&p.videoHeight===1920&&b.size>10000&&signature==='ftyp'
   fetch('/result',{method:'POST',body:JSON.stringify({ok,width:p.videoWidth,height:p.videoHeight,size:b.size,type:b.type,signature})})
 }
},250)`
const server=createServer(async(req,res)=>{
  if(req.url==='/result'){
    let msg=''
    for await(const chunk of req)msg+=chunk
    res.end('ok');console.log(msg)
    finish(msg.startsWith('{"ok":true,')?0:1);return
  }
  if(req.url==='/')res.end(readFileSync('index.html','utf8').replace('</html>','<script>'+script+'</script></html>'))
  else if(['/app.js','/style.css'].includes(req.url)){
    res.setHeader('Content-Type',req.url.endsWith('js')?'text/javascript':'text/css')
    res.end(readFileSync(req.url.slice(1)))
  }else{res.writeHead(404);res.end()}
})
let child
const timeout=setTimeout(()=>finish(1),65000)
function finish(code){clearTimeout(timeout);child?.kill();server.close();server.closeAllConnections();process.exit(code)}
server.listen(0,'127.0.0.1',()=>{
  child=spawn(process.argv[2]||'google-chrome',['--headless','--no-first-run','--autoplay-policy=no-user-gesture-required','--user-data-dir='+mkdtempSync(join(tmpdir(),'ar-video-')),'http://127.0.0.1:'+server.address().port],{stdio:'ignore'})
})