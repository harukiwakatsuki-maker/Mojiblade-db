const disconnects=new Set(['connection_closed','peer_left','result_timeout']);
const placements=new Set(['win','lose','draw']);

export function allowsWebMatchReporting(host,endpoint,optOut){
 if(!endpoint)return false;
 try{
  const url=new URL(endpoint);
  return host.location.origin===url.origin&&host.location.pathname==='/games/moji-blade/'&&
   !host.location.search&&host.navigator?.globalPrivacyControl!==true&&host.localStorage.getItem(optOut)!=='1';
 }catch{return false;}
}

export function startWebMatchAnalytics(host,{endpoint,optOut,observe}){
 const eligible=()=>allowsWebMatchReporting(host,endpoint,optOut);
 if(!eligible())return;
 const url=new URL(endpoint);
 const pending=new Map();
 let leaving=false;
 const start=(searchId,mode,started)=>{
  if(pending.size>=16)pending.delete(pending.keys().next().value);
  const entry={mode,started,connectMs:null,fallback:false};
  pending.set(searchId,entry);
  return entry;
 };
 const send=packet=>{
  const deliver=async(retry=true)=>{
   if(!eligible())return;
   try{
    const response=await host.fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet),
     credentials:'same-origin',keepalive:true,cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});
    if(retry&&(response.status===429||response.status>=500))host.setTimeout(()=>void deliver(false),1500);
   }catch{if(retry)host.setTimeout(()=>void deliver(false),1500);}
  };
  void deliver();
 };
 const finish=(data,outcome)=>{
  const entry=pending.get(data.search_id);
  const settled=outcome==='confirmed'||outcome==='mismatch';
  if(!entry&&!settled&&outcome!=='disconnected')return;
  if(settled&&!data.match_correlation_id)return;
  pending.delete(data.search_id);
  const play=entry?.play;
  const placement=data.placement;
  const usage=play&&(outcome!=='confirmed'||placements.has(placement))
   ?{...play,result:outcome==='confirmed'?placement:null}:null;
  const seat=usage&&outcome==='confirmed'&&['p1','p2'].includes(data.local_side)?data.local_side:null;
  const peer=data.peerPlay;
  const peerPlacement=placement==='draw'?'draw':placement==='win'?'lose':'win';
  send({eventId:host.crypto.randomUUID(),mode:data.mode,started:Boolean(entry?.started),connected:entry?.connectMs!=null,
   fallback:Boolean(entry?.fallback),outcome,connectMs:entry?.connectMs??null,
   roundKey:settled?data.match_correlation_id:null,...(usage?{play:usage}:{}),
   ...(seat?{seat}:{}),
   ...(seat&&peer?{peerPlay:{glyph:peer.glyph,font:peer.font,stage:play.stage,result:peerPlacement}}:{})});
 };
 const onEvent=(name,data)=>{
  if(leaving||!eligible()||!['free','room'].includes(data.mode))return;
  if(name==='matchmaking'){
   if(data.action==='start'&&data.search_id&&!pending.has(data.search_id))start(data.search_id,data.mode,true);
   const attempt=pending.get(data.search_id);
   if(!attempt)return;
   if(data.action==='connected')attempt.connectMs=Math.min(120000,Math.max(0,Math.round(data.wait_ms)));
   else if(data.action==='failed'||data.action==='cancelled')finish(data,data.action);
  }else if(name==='web_casual_launch'&&data.search_id&&data.glyph&&data.font&&data.stage){
   const entry=pending.get(data.search_id)||start(data.search_id,data.mode,false);
   entry.play??={glyph:data.glyph,font:data.font,stage:data.stage};
  }else if(name==='web_casual_fallback'){
   const attempt=pending.get(data.search_id);
   if(attempt?.started)attempt.fallback=true;
  }else if(name==='web_casual_end'){
   finish(data,data.result|| (disconnects.has(data.reason)?'disconnected':data.reason==='preparation_failed'?'failed':'cancelled'));
  }
 };
 host.addEventListener('pagehide',()=>{
  leaving=true;
  for(const [search_id,entry] of pending)finish({search_id,mode:entry.mode},'cancelled');
 });
 host.addEventListener('pageshow',()=>{leaving=false;});
 return observe(onEvent);
}
