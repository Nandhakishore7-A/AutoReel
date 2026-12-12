import test from 'node:test'
import assert from 'node:assert/strict'
import {instagram} from './instagram.mjs'
const env={IG_ID:'1',IG_TOKEN:'test-only',LIVE:'true'}
test('disabled by default',async()=>{
  await assert.rejects(instagram({},assert.fail).publish(Buffer.alloc(0),'x'),/disabled/)
})
test('only publish after processing, once',async()=>{
  const results=[{id:'2',uri:'https://rupload.facebook.com/ig-api-upload/2'},{success:true},{status_code:'IN_PROGRESS'},{status_code:'FINISHED'},{id:'3'}]
  const calls=[]
  const ig=instagram(env,async(url,o)=>{calls.push([url,o]);return Response.json(results.shift())},async()=>{})
  assert.equal(await ig.publish(Buffer.from('sample'),'caption'),'3')
  assert.equal(calls[1][1].headers.file_size,'6')
  assert.equal(calls.length,5)
  assert.ok(calls[4][0].endsWith('/1/media_publish'))
})
test('refuse off-domain uploads',async()=>{
  const ig=instagram(env,async()=>Response.json({id:'2',uri:'https://example.org'}))
  await assert.rejects(ig.publish(Buffer.alloc(0),'x'),/endpoint/)
})
test('never retry an ambiguous write',async()=>{
  let n=0
  const ig=instagram(env,async()=>{n++;return new Response('',{status:429})})
  await assert.rejects(ig.publish(Buffer.alloc(0),'x'),/429/)
  assert.equal(n,1)
})
test('one exact keyword reply per person, ignore old and own comments',async()=>{
  const c={id:'3',from:{id:'4'},timestamp:new Date().toISOString(),text:' start '}
  let sent=0
  const ig=instagram({...env,DM_LIVE:'true',DM_MEDIA:'2',DM_KEYWORD:'START',DM_TEXT:'Hello'},async(url,o)=>{
    if(o.method==='POST'){sent++;return Response.json({})}
    return Response.json({data:[c,c,{...c,from:{id:'1'}},{...c,from:{id:'6'},text:'start over'},{...c,from:{id:'7'},timestamp:'2020-01-01'}]})
  })
  const seen=new Set()
  await ig.comments((m,u)=>!seen.has(u)&&seen.add(u))
  assert.equal(sent,1)
})

test('identity check fails closed on mismatch',async()=>{
  const ig=instagram(env,async()=>Response.json({user_id:'2',username:'demo'}))
  await assert.rejects(ig.verify(),/match/)
})
test('identity check uses the authorized Instagram account',async()=>{
  const ig=instagram(env,async(url,options)=>{
    assert.equal(options.redirect,'error')
    assert.ok(!url.includes(env.IG_TOKEN))
    return Response.json({user_id:'1',username:'demo'})
  })
  assert.equal(await ig.verify(),'demo')
})
test('ignore comments before activation and cap each polling pass',async()=>{
  const now=Date.now()
  const events=Array.from({length:7},(_,i)=>({from:{id:String(i+40)},id:String(i+10),text:'START',timestamp:new Date(i?now:now-5000).toISOString()}))
  const sent=[]
  const ig=instagram({...env,DM_LIVE:'true',DM_START:now-3000,DM_MEDIA:'3',DM_KEYWORD:'start',DM_TEXT:'Example'},async(url,options)=>{
    if(!options.method)return Response.json({data:events})
    assert.equal(options.headers['Content-Type'],'application/json')
    const payload=JSON.parse(options.body)
    assert.equal(payload.message.text,'Example')
    sent.push(payload.recipient.comment_id)
    return Response.json({message_id:'34'})
  })
  await ig.comments(()=>true,now)
  assert.deepEqual(sent,['11','12','13'])
})
test('reply switch is off without explicit activation',async()=>{
  await instagram({...env,DM_MEDIA:'5',DM_TEXT:'Demo',DM_KEYWORD:'hello'},assert.fail).comments(()=>true)
})
