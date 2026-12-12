import {setTimeout as delay} from 'node:timers/promises'
export function check(ok,msg='Invalid input'){if(!ok) throw Error(msg)}
export const validId=x=>typeof x==='string' && /^\d{1,32}$/.test(x)
export function instagram(env,request=fetch,sleep=delay){
  const {IG_ID:id,IG_TOKEN:token}=env
  const enabled=validId(id)&&!!token&&env.LIVE==='true'
  async function call(url,options={}){
    check(enabled,'Live access is disabled')
    const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(90000),...options})
    check(res.ok,'Meta HTTP '+res.status+' — check permissions, limits and media')
    const data=await res.json()
    check(!data.error,'Meta rejected request')
    return data
  }
  function graph(path,body){
    return call('https://graph.instagram.com/v27.0/'+path,{
      headers:{Authorization:'Bearer '+token},
      ...(body?{method:'POST',body:new URLSearchParams(body)}:{})
    })
  }
  async function verify(){
    const me=await graph('me?fields=user_id,username')
    check(String(me.user_id)===id,'Token and Instagram account ID do not match')
    return me.username
  }
  async function publish(bytes,caption){
    const c=await graph(id+'/media',{media_type:'REELS',upload_type:'resumable',caption})
    check(validId(c.id)&&new URL(c.uri).origin==='https://rupload.facebook.com','Unexpected upload endpoint')
    await call(c.uri,{method:'POST',headers:{Authorization:'OAuth '+token,offset:'0',file_size:String(bytes.length),'Content-Type':'application/octet-stream'},body:bytes})
    for(let i=0;i<20;i++){
      await sleep(15000)
      const {status_code:s}=await graph(c.id+'?fields=status_code')
      if(s==='FINISHED'){
        const result=await graph(id+'/media_publish',{creation_id:c.id})
        check(validId(result.id),'Check Instagram for publication')
        return result.id
      }
      check(s==='IN_PROGRESS','Container stopped. Check Instagram before retrying.')
    }
    throw Error('Processing timed out')
  }
  const dm=enabled&&env.DM_LIVE==='true'&&validId(env.DM_MEDIA)&&!!env.DM_KEYWORD?.trim()&&!!env.DM_TEXT?.trim()
  async function comments(claim,now=Date.now()){
    if(!dm)return
    const {data}=await graph(env.DM_MEDIA+'/comments?fields=id,text,timestamp,from&limit=50')
    let count=0
    for(const c of data){
      const age=now-Date.parse(c.timestamp)
      if(!(age>=0&&age<86400000&&Date.parse(c.timestamp)>=(env.DM_START||0))||!validId(c.id)||!validId(c.from?.id)||c.from.id===id)continue
      if(c.text?.trim().toLowerCase()!==env.DM_KEYWORD.trim().toLowerCase())continue
      if(!claim(env.DM_MEDIA,c.from.id))continue
      await call('https://graph.instagram.com/v27.0/'+id+'/messages',{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({recipient:{comment_id:c.id},message:{text:env.DM_TEXT.slice(0,900)}})
      })
      if(++count===3)break
    }
  }
  return {enabled,verify,dm:!!dm,publish,comments,insights:media=>{
    check(validId(media))
    return graph(media+'/insights?metric=views,reach,saved,shares')
  }}
}
