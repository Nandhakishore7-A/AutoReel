'use strict'
const $=id=>document.getElementById(id)
const samples=[
'Validate an idea|Would anyone pay for your app?|Ask five people about the last time they had this problem.|Offer to solve it once by hand.|A paid pilot tells you more than a compliment.',
'First customer|Where does your first customer spend time?|Find a community where people already discuss the problem.|Answer one question with a useful example.|Ask permission to show your solution.',
'Find a co-founder|Before you split equity, ship something together.|Choose one small problem and set a seven-day deadline.|Agree on who owns each task.|Compare how you handled disagreements.',
'Student MVP|What can you remove from your first version?|Pick one user and one important task.|Build only the shortest path to finish it.|Watch someone try it without your help.',
'Customer interviews|Stop asking people if they like your idea.|Ask them to show you their current process.|Where did they get stuck last time?|Write down their exact words.',
'Price a pilot|How expensive is the problem today?|Ask how much time the last incident cost.|Define one measurable outcome for a small pilot.|Agree on scope and price before starting.',
'Demo day|Your audience has never seen this product.|Show the problem with one concrete example.|Perform the same task using your product.|End with a specific invitation to try it.',
'Founder outreach|Want a founder to answer your email?|Mention one specific thing they built.|Explain what you tried in two sentences.|Ask one question they can answer quickly.',
'Measure a launch|A thousand views. Did your launch work?|Choose the action you wanted people to take.|Count signups from a unique campaign link.|Compare signups per thousand views.',
'Automate a Reel|How does a script become a vertical video?|Each line becomes one animated scene.|Audio and captions follow the same timeline.|Watch the export before you approve it.'
].map(s=>s.split('|'))
const canvas=$('screen'),ctx=canvas.getContext('2d')
let photo,blob,account,scenes=[],durations=[],url
const say=s=>$('status').textContent=s
async function api(path,data={},headers={}){
  if(location.protocol==='file:'){
    if(path==='status')return {account:null,dmStatus:'Offline',jobs:[]}
    throw Error('Start the Node server for this feature.')
  }
  const r=await fetch('/'+path,{method:'POST',headers:{'X-Studio':'1',...headers},body:data instanceof Blob?data:JSON.stringify(data)})
  const result=await r.json()
  if(!r.ok)throw Error(result)
  return result
}
function action(id,fn){$(id).onclick=async()=>{try{await fn()}catch(e){say(e.message)}}}
function wrap(text){
  for(let size=104;size>=42;size-=2){
    ctx.font='bold '+size+'px Arial'
    const lines=['']
    for(const w of text.split(/\s+/)){
      const next=(lines.at(-1)+' '+w).trim()
      if(ctx.measureText(next).width>820)lines.push(w)
      else lines[lines.length-1]=next
    }
    if(lines.length*size<850&&lines.every(s=>ctx.measureText(s).width<=820))return {lines,size}
  }
  throw Error('Shorten long words before rendering.')
}
function paint(i,p){
  const c=ctx,accent=$('theme').value
  c.fillStyle='#102b24';c.fillRect(0,0,1080,1920)
  if(photo){
    const z=Math.max(1080/photo.width,1920/photo.height)*(1+p*.08)
    c.drawImage(photo,(1080-photo.width*z)/2,(1920-photo.height*z)/2,photo.width*z,photo.height*z)
    c.fillStyle='#061e19c9';c.fillRect(0,0,1080,1920)
  }
  c.strokeStyle=accent+'55';c.lineWidth=2
  for(let n=0;n<22;n++){
    c.beginPath();c.arc(940+90*Math.cos(i+p*2),120,140+n*17+40*p,0,Math.PI*2);c.stroke()
  }
  c.fillStyle=accent;c.font='bold 42px Arial';c.fillText($('brand').value,100,270,700)
  c.font='bold 56px monospace';c.fillText(String(i+1).padStart(2,'0')+' / '+String(scenes.length).padStart(2,'0'),100,540)
  const {lines,size}=wrap(scenes[i]||'Your first scene')
  lines.forEach((s,k)=>{
    c.fillStyle=k===lines.length-1?accent:'#ffffff'
    c.fillText(s,100,980+(k-(lines.length-1)/2)*size*1.12+35*Math.exp(-10*p))
  })
  c.fillStyle='#ffffff44';c.fillRect(100,1510,820,9)
  c.fillStyle=accent;c.fillRect(100,1510,820*(i+p)/scenes.length,9)
}
function reset(){
  if(url)URL.revokeObjectURL(url)
  blob=null;$('player').hidden=$('save').hidden=$('cover').hidden=$('queue').disabled=true
  $('player').pause();canvas.hidden=false
  scenes=$('script').value.split('\n').map(s=>s.trim()).filter(Boolean)
  try{paint(0,0)}catch(e){say(e.message)}
}
function load(){
  const [topic,...lines]=samples[$('sample').selectedIndex]
  $('topic').value=topic;$('script').value=lines.join('\n')
  $('caption').value=lines[0]+' '+lines.at(-1)+'\n\n#StudentFounder #StartupIndia #'+topic.replace(/[^a-z0-9]/gi,'')
  reset()
}
samples.forEach(([name],i)=>$('sample').add(new Option((i+1)+' · '+name)))
$('sample').onchange=load
$('controls').oninput=e=>{if(e.target.id!=='caption')reset()}
$('photo').onchange=async()=>{
  photo?.close();photo=null
  const f=$('photo').files[0]
  if(f&&f.size<=8000000)photo=await createImageBitmap(f)
  else if(f)say('Use a photo smaller than 8 MB.')
  reset()
}
action('draft',async()=>{
  $('controls').disabled=true;say('Writing locally…')
  try{
    const d=await api('draft',{topic:$('topic').value})
    $('script').value=d.scenes.join('\n');$('caption').value=d.caption
    reset();say('Review all AI claims before rendering.')
  }finally{$('controls').disabled=false}
})
action('copy',async()=>{await navigator.clipboard.writeText($('caption').value);say('Caption copied.')})
action('render',async()=>{
  reset()
  if(scenes.length<2||scenes.length>10||scenes.some(s=>s.length>120))throw Error('Use 2–10 lines with up to 120 characters each.')
  scenes.forEach(wrap)
  const mimeType=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4;codecs=avc1.640028,mp4a.40.2','video/webm;codecs=vp9,opus'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!mimeType)throw Error('Try current desktop Chrome or Edge.')
  const audio=new AudioContext({sampleRate:48000})
  $('controls').disabled=true
  let stream,frame
  try{
    await audio.resume()
    const out=audio.createMediaStreamDestination(),voices=[]
    durations=[]
    for(const line of scenes){
      let buf
      if($('voice').checked){
        say('Preparing narration '+(voices.length+1))
        const wav=atob(await api('voice',{text:line}))
        buf=await audio.decodeAudioData(Uint8Array.from(wav,c=>c.charCodeAt(0)).buffer)
      }
      voices.push(buf);durations.push(Math.max(3,line.split(/\s+/).length/2.7,(buf?.duration||0)+.5))
    }
    const total=durations.reduce((a,b)=>a+b,0)
    if(total>85)throw Error('Shorten the script to under 85 seconds.')
    paint(0,.35);$('cover').href=canvas.toDataURL()
    stream=canvas.captureStream(30);stream.addTrack(out.stream.getAudioTracks()[0])
    const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3000000}),chunks=[]
    let timer
    const done=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Export timed out. Keep this tab in front and try again.')),total*1000+30000)
      rec.ondataavailable=e=>chunks.push(e.data)
      rec.onerror=()=>reject(Error('Encoding failed. Try a shorter clip.'))
      rec.onstop=resolve
    })
    rec.start()
    const start=audio.currentTime+.1
    let at=start
    voices.forEach((b,i)=>{
      if(b){const src=audio.createBufferSource();src.buffer=b;src.connect(out);src.start(at+.15)}
      at+=durations[i]
    })
    if($('beat').checked)for(let k=0;k*.5<total;k++){
      const osc=audio.createOscillator(),g=audio.createGain(),t=start+k*.5
      osc.frequency.value=[220,330,440,494,294,370,440,330][k%8]
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.04,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.45)
      osc.connect(g).connect(out);osc.start(t);osc.stop(t+.46)
    }
    function draw(){
      let elapsed=Math.max(0,audio.currentTime-start),i=0
      say('Rendering '+Math.min(100,Math.floor(100*elapsed/total))+'% · Stay on this tab')
      while(i<durations.length-1&&elapsed>=durations[i])elapsed-=durations[i++]
      paint(i,Math.min(1,elapsed/durations[i]))
      if(rec.state==='inactive')return
      if(audio.currentTime>=start+total)rec.stop()
      else frame=requestAnimationFrame(draw)
    }
    try{draw();await done}finally{clearTimeout(timer)}
    const mp4=mimeType.startsWith('video/mp4')
    blob=new Blob(chunks,{type:mimeType.split(';')[0]})
    if(blob.size<1000)throw Error('Video empty. Check browser encoder.')
    url=URL.createObjectURL(blob);$('player').src=$('save').href=url
    $('save').download='AutoReel.'+(mp4?'mp4':'webm')
    canvas.hidden=true;$('player').hidden=$('save').hidden=$('cover').hidden=false
    $('queue').disabled=!account||!mp4||blob.size>41943040
    say((mp4?'MP4':'WebM · convert to MP4 before manual posting')+' · '+(blob.size/1e6).toFixed(1)+' MB · Preview before sharing.')
  }finally{
    cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());await audio.close();$('controls').disabled=false
  }
})
action('simulate',()=>{
  const key=$('keyword').value.trim().toLowerCase()
  $('result').textContent=key&&key===$('comment').value.trim().toLowerCase()&&$('reply').value.trim()?'Preview only · '+$('reply').value:'No reply. Use an exact keyword and non-empty message.'
})
if(location.protocol==='file:'){
  $('auth').hidden=true
  $('draft').disabled=$('voice').disabled=true
  $('connection').title='Run the local server for Instagram'
}
action('connect',async()=>{
  $('connect').disabled=true
  $('verified').textContent='Verifying with Meta…'
  try{
    const credentials={id:$('igid').value.trim(),token:$('token').value.trim()}
    $('token').value=''
    const result=await api('connect',credentials)
    $('verified').textContent='Connected to @'+result.name+'. Stop the local server to disconnect.'
    await refresh()
  }catch(e){$('verified').textContent=e.message;$('connect').disabled=false}
})
async function replies(enable){
  const media=$('media').value,keyword=$('keyword').value.trim(),text=$('reply').value.trim()
  if(enable&&(!media||!keyword||!text))return $('feedback').textContent='Choose a published Reel and enter both fields.'
  if(enable&&!confirm('Send private replies to new exact '+keyword+' comments on Reel '+media+'? Message: '+text))return
  try{
    await api('replies',{enable,media,keyword,text})
    $('feedback').textContent=enable?'Listening for new comments. Changes require enabling again.':'Stopped.'
    await refresh()
  }catch(e){$('feedback').textContent=e.message}
}
action('enable',()=>replies(true))
action('disable',()=>replies(false))
async function refresh(){
  const s=await api('status')
  account=s.account;$('connection').textContent=account?'Live · '+account:'Local only'
  $('dm').textContent='Keyword replies · '+s.dmStatus
  $('live').hidden=!account
  $('connect').disabled=!!account
  $('queue').disabled=!account||blob?.type!=='video/mp4'||blob.size>41943040
  const selected=$('media').value
  $('media').replaceChildren(new Option('Choose a published Reel',''))
  for(const j of s.jobs)if(j.media)$('media').add(new Option(j.media+' · '+j.caption.slice(0,40),j.media))
  $('media').value=selected
  $('jobs').replaceChildren()
  for(const j of s.jobs){
    const row=document.createElement('article')
    row.textContent=[j.state,new Date(j.due).toLocaleString(),j.account,j.caption.slice(0,55),j.media,j.error].filter(Boolean).join(' · ')
    if(j.state==='verify'){
      const archive=document.createElement('button');archive.textContent='Archive after checking Instagram'
      archive.onclick=async()=>{if(confirm('Have you checked Instagram? This releases the queued file and allows another attempt.')){await api('archive',{id:j.id});await refresh()}}
      row.append(' ',archive)
    }
    if(j.state==='paused'){
      const resume=document.createElement('button');resume.textContent='Resume'
      resume.onclick=async()=>{if(confirm('Resume this post? Overdue posts can publish immediately.')){await api('resume',{id:j.id});await refresh()}}
      row.append(' ',resume)
    }
    if(['queued','paused'].includes(j.state)||j.media){
      const b=document.createElement('button');b.textContent=j.media?'Insights':'Cancel'
      b.onclick=async()=>{try{
        if(j.media)b.textContent=(await api('metrics',{media:j.media})).map(m=>m.name+' '+m.values[0].value).join(' · ')
        else{await api('cancel',{id:j.id});await refresh()}
      }catch(e){b.textContent=e.message}}
      row.append(' ',b)
    }
    $('jobs').append(row)
  }
}
action('refresh',refresh)
action('queue',async()=>{
  const due=$('due').value?$('due').valueAsNumber===0?0:new Date($('due').value).getTime():Date.now()
  if(!confirm('Publish this video to Instagram account '+account+' at '+new Date(due).toLocaleString()+'?'))return
  await api('queue',blob,{'X-Approved':account,'X-Caption':encodeURIComponent($('caption').value),'X-Due':String(due)})
  $('queue').disabled=true;say('Approved. Refresh history for status.');await refresh()
})
load();refresh().catch(e=>say(e.message))


