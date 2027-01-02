const pages=new WeakMap();
const qaKeys=new Set(['qa','debug','ga_debug','small','unity','scouttest','encyclopediatest','roomtest','replaytest','test']);
// One document = one random receipt. Retries reuse it; no visitor ID is stored.
export function trackPageView(host,config){
 if(pages.has(host))return pages.get(host);
 const result={state:'disabled'};pages.set(host,result);
 let eventId,attempts=0,timer,controller,cycle=0;
 const eligible=()=>{
  const current=new URL(host.location.href),expected=new URL(config.page);
  return current.origin===expected.origin&&current.pathname===expected.pathname
   &&![...current.searchParams.keys()].some(key=>qaKeys.has(key.toLowerCase()))
   &&host.navigator?.globalPrivacyControl!==true
   &&host.localStorage.getItem(config.optOut)!=='1';
 };
 const stop=()=>{if(timer!==undefined)host.clearTimeout(timer);controller?.abort();result.state='disabled';};
 const send=async(generation=cycle)=>{
  try{
   if(generation!==cycle)return;
   if(!eligible()){stop();return;}
   if(host.document.visibilityState==='hidden'){result.state='waiting';return;}
   const endpoint=new URL(config.endpoint);
   if(endpoint.protocol!=='https:'||endpoint.pathname!=='/'||endpoint.search||endpoint.hash)throw Error('Invalid endpoint');
   if(!/^[a-z0-9-]+$/.test(config.game))throw Error('Invalid game');
   eventId ||= host.crypto.randomUUID();attempts++;result.state='sending';
   controller=new host.AbortController();
   const currentController=controller;
   const timeout=host.setTimeout(()=>currentController.abort(),5000);
   let response;
   try{response=await host.fetch(new URL('/v1/views/'+config.game,endpoint).href,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId}),
    mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true,signal:controller.signal
   });}finally{host.clearTimeout(timeout);}
   if(generation!==cycle||result.state==='disabled')return;
   if(response.status===204){result.state='counted';return;}
   if(response.status<500&&response.status!==429){result.state='failed';return;}
   throw Error('Retry');
  }catch{
   if(generation!==cycle||result.state==='disabled')return;
   if(attempts>0&&attempts<3){result.state='retrying';timer=host.setTimeout(()=>send(generation),attempts*1500);}
   else result.state='failed';
  }
 };
 try{
  if(!eligible())return result;
  result.state='waiting';
  host.addEventListener('storage',event=>{if(event.key===null||event.key===config.optOut){try{if(!eligible())stop();}catch{stop();}}});
  host.addEventListener('pageshow',event=>{
   if(!event.persisted)return;
   if(timer!==undefined)host.clearTimeout(timer);controller?.abort();
   cycle++;eventId=undefined;attempts=0;result.state='waiting';void send();
  });
  host.document.addEventListener('visibilitychange',()=>{if(result.state==='waiting')void send();});
  void send();
 }catch{result.state='failed';}
 return result;
}
