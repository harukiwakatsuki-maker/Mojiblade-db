import {trackFeature} from './feature-telemetry.js';
import {isQuickMatchGlyphRestricted,QUICK_MATCH_OPPONENT_GLYPH_MESSAGE} from './match-glyph-restriction.js';
// KAYAC room API, checked against main d211685 on 2026-10-27.
// Upstream: room/client/room-client.js. The latest early-message/close buffering
// is retained; local 1v1 changes add abortable requests, size bounds and cleanup.
// This API uses body hashes, not the legacy UDP/HMAC secret.
export class RoomUnavailableError extends Error {
 constructor(){super('マッチングはメンテナンス中です。');this.name='RoomUnavailableError';}
}
export {privateRoomCode} from './private-room-code.js';
const MAX_MESSAGE_BYTES=4096,MAX_QUEUED_EVENTS=64;
const messageBytes=value=>new TextEncoder().encode(value).length;
// Delivery is deferred until the game has installed its handlers, including
// events received before match.connected resolves (upstream's 2026-10-19 fix).
export class RoomConnection{
 constructor({you,host,members,peers}){
  Object.assign(this,{you,host,isHost:you===host,members,peers,closed:false});
  this.events=[];this.messageHandler=null;this.closeHandler=null;this.scheduled=false;
  for(const [pid,{inbox}]of peers){
   inbox.deliver=event=>this.enqueue(pid,event);
   for(const event of inbox.events)this.enqueue(pid,event);
   inbox.events=[];
  }
 }
 enqueue(pid,event){
  if(this.closed)return;
  if(event.type==='close')this.peers.delete(pid);
  if(this.events.length>=MAX_QUEUED_EVENTS){this.close();queueMicrotask(()=>this.closeHandler?.(pid,'受信データが多すぎます。'));return;}
  this.events.push({pid,...event});this.schedule();
 }
 get onmessage(){return this.messageHandler;}
 set onmessage(fn){this.messageHandler=typeof fn==='function'?fn:null;this.schedule();}
 get onclose(){return this.closeHandler;}
 set onclose(fn){this.closeHandler=typeof fn==='function'?fn:null;this.schedule();}
 schedule(){
  if(this.scheduled||this.closed||!this.events.length)return;
  const first=this.events[0];if(!(first.type==='message'?this.messageHandler:this.closeHandler))return;
  this.scheduled=true;queueMicrotask(()=>{
   this.scheduled=false;
   while(!this.closed&&this.events.length){
    const event=this.events[0],fn=event.type==='message'?this.messageHandler:this.closeHandler;if(!fn)break;
    this.events.shift();try{fn(event.pid,event.data);}catch(error){if(globalThis.reportError)globalThis.reportError(error);else setTimeout(()=>{throw error;});}
   }
  });
 }
 send(pid,data){
  if(this.closed)throw new Error('接続が終了しています。');
  const channel=this.peers.get(pid)?.channel;
  if(typeof data!=='string'||messageBytes(data)>MAX_MESSAGE_BYTES)throw new Error('対戦データが大きすぎます。');
  if(!channel||channel.readyState!=='open')throw new Error('相手との接続が切れました。');
  if(channel.bufferedAmount>65536)throw new Error('通信が混み合っています。');
  channel.send(data);
 }
 broadcast(data){for(const pid of this.peers.keys())this.send(pid,data);}
 close(){if(this.closed)return;this.closed=true;this.events=[];for(const {pc}of this.peers.values())pc.close();this.peers.clear();}
}
export function matchRoom(opts){
 const searchId=(()=>{try{return 's_'+globalThis.crypto.randomUUID().replaceAll('-','');}catch{return '';}})(),startedAt=Date.now();let telemetryStage='search',telemetryDone=false;const seenStages=new Set();
 const report=(action,stage=telemetryStage,error)=>{
  if(telemetryDone||action==='progress'&&seenStages.has(stage))return;
  telemetryStage=stage;seenStages.add(stage);if(['connected','cancelled','failed'].includes(action))telemetryDone=true;
  trackFeature('matchmaking',{search_id:searchId,mode:opts.roomCode?'room':'free',action,search_stage:stage,wait_ms:Math.max(0,Date.now()-startedAt),...(error?{error_code:error}:{})});
 };
 report('start');
 const abort=new AbortController(),pcs=new Set();let token=null,connection=null,left=false,enteredResolve,enteredReject;
 const entered=new Promise((resolve,reject)=>{enteredResolve=resolve;enteredReject=reject;});entered.catch(()=>{});
 const base=opts.baseUrl.replace(/\/$/,'');
 const casualPath='/api/moji-blade/casual/'+(opts.roomCode||'free')+'/';
 const post=async(path,payload,cleanup=false)=>{
  const body=JSON.stringify(payload),headers={'Content-Type':'application/json'};
  return request(casualPath+path+(path==='entry'?'?signal=1':''),{method:'POST',headers,body,keepalive:cleanup},cleanup);
 };
 async function request(path,init={},cleanup=false){
  if(!cleanup)abort.signal.throwIfAborted();
  const signal=cleanup?AbortSignal.timeout(3000):AbortSignal.any([abort.signal,AbortSignal.timeout(8000)]);
  const res=await fetch(base+path,{...init,signal,credentials:'same-origin',cache:'no-store'});
  const data=await res.json().catch(()=>({}));
  if(!res.ok){const e=new Error(data?.error?.message||'マッチングに接続できませんでした。');e.status=res.status;throw e;}
  return data;
 }
 const get=(path,params={})=>request(casualPath+path+'?'+new URLSearchParams(path==='poll'?{...params,signal:'1'}:params));
 const pause=ms=>new Promise((resolve,reject)=>{
  abort.signal.throwIfAborted();
  const done=()=>{clearTimeout(timer);abort.signal.removeEventListener('abort',stop);resolve();};
  const stop=()=>{clearTimeout(timer);abort.signal.removeEventListener('abort',stop);reject(new DOMException('Cancelled','AbortError'));};
  const timer=setTimeout(done,Math.max(100,Math.min(8000,Number(ms)||1000)));abort.signal.addEventListener('abort',stop,{once:true});
 });
 const createPeer=servers=>{const pc=new RTCPeerConnection({iceServers:servers});pcs.add(pc);return pc;};
 const gather=pc=>new Promise((resolve,reject)=>{
  if(pc.iceGatheringState==='complete'){resolve();return;}
  const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);abort.signal.removeEventListener('abort',stop);resolve();};
  const check=()=>{if(pc.iceGatheringState==='complete')finish();};
  const stop=()=>{finish();reject(new DOMException('Cancelled','AbortError'));};
  const timer=setTimeout(finish,3000);pc.addEventListener('icegatheringstatechange',check);abort.signal.addEventListener('abort',stop,{once:true});
 });
 const leaveServer=async()=>{if(token&&!left){left=true;await post('leave',{token},true).catch(()=>{});}};
 const closePeers=()=>{for(const pc of pcs)pc.close();pcs.clear();};
 const reportFallback=()=>trackFeature('web_casual_fallback',{mode:opts.roomCode?'room':'free',search_id:searchId});
 async function run(){
  let signalingWatch;
  try{
   // A failed availability read must not bypass this game's stop/cancel state.
   report('progress','availability');
   const res=await fetch(base+casualPath+'available',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(5000)])});
   if(res.status===404)throw new RoomUnavailableError();
   if(!res.ok)throw new Error('マッチングの稼働状況を確認できませんでした。');
   report('progress','entry');
   let state=await post('entry',{game_id:opts.gameId,version:opts.version,capacity:2,min_players:2,relax_after_sec:0,room_code:opts.roomCode||'',attrs:opts.attrs});
   token=state.token;enteredResolve();
   let startSent=false,missedNotices=0;
   while(state.status==='waiting'){
    report('progress','waiting');
    opts.onWaiting?.({you:state.pid,...state.waiting});
    if(opts.roomCode&&opts.startWhenFull&&!startSent&&state.waiting?.leader===state.pid&&Number(state.waiting.count)>=2){
     startSent=true;await post('start',{token});
    }
    const readDelay=Math.min(8000,2000*2**missedNotices);
    signalingWatch ??= openCasualWatch(base+casualPath+'watch',token,'waiting',abort.signal);
    const notice=await signalingWatch?.read(66000);
    abort.signal.throwIfAborted();
    if(notice?.status==='formed'){
     state=notice;
     if(!state.signalWatch){signalingWatch?.close();signalingWatch=null;}
     continue;
    }
    signalingWatch?.close();signalingWatch=null;
    if(!notice)await pause(readDelay);
    reportFallback();
    missedNotices=notice?0:missedNotices+1;
    state=await get('poll',{token});
   }
   abort.signal.throwIfAborted();
   if(state.status!=='formed'||state.room?.members?.length!==2)throw new Error('対戦相手を確認できませんでした。');
   const {room,pid:you}=state,other=room.members.find(m=>m.pid!==you)?.pid;
   if(!other||!room.members.some(m=>m.pid===you)||!room.members.some(m=>m.pid===room.host))throw new Error('対戦メンバーが正しくありません。');
   if(!opts.roomCode&&room.members.some(member=>isQuickMatchGlyphRestricted(member.attrs?.glyph)))throw new Error(QUICK_MATCH_OPPONENT_GLYPH_MESSAGE);
   report('progress','formed');opts.onFormed?.({you,...room});report('progress','signaling');
   const pendingSignals=state.messages||[];
   if(state.signalWatch&&!signalingWatch&&!pendingSignals.length)
    signalingWatch=openCasualWatch(base+casualPath+'watch',token,'formed',abort.signal);
   const servers=state.ice_servers??(await get('ice-servers',{token})).ice_servers,peers=new Map(),host=you===room.host,deadline=Date.now()+(opts.connectTimeoutMs||15000);
   let guestPC,hostPC,after=0;
   const sendSignal=async(to,signal)=>{
    const body=JSON.stringify(signal);
    if(state.signalSend){
     if(await signalingWatch?.send({to,body}))return;
     reportFallback();
    }
    await post('message',{token,to,body});
   };
   const open=(pc,channel)=>{
    const inbox={events:[],deliver:null,closed:false};
    const enqueue=event=>{if(inbox.deliver)inbox.deliver(event);else inbox.events.push(event);};
    const closed=reason=>{if(inbox.closed)return;inbox.closed=true;enqueue({type:'close',data:reason});};
    channel.addEventListener('message',event=>{
     if(inbox.closed)return;
     if(typeof event.data!=='string'||messageBytes(event.data)>MAX_MESSAGE_BYTES||!inbox.deliver&&inbox.events.length>=MAX_QUEUED_EVENTS){closed('対戦データを確認できませんでした。');pc.close();return;}
     enqueue({type:'message',data:event.data});
    });
    channel.addEventListener('close',()=>closed('相手との接続が切れました。'));
    pc.addEventListener('connectionstatechange',()=>{if(pc.connectionState==='failed'){closed('相手との接続が切れました。');pc.close();}});
    const mark=()=>{if(!inbox.closed)peers.set(other,{pc,channel,inbox});};
    channel.addEventListener('open',mark,{once:true});if(channel.readyState==='open')mark();
   };
   if(!host){
    guestPC=createPeer(servers);open(guestPC,guestPC.createDataChannel('game',{ordered:true}));
    await guestPC.setLocalDescription(await guestPC.createOffer());await gather(guestPC);
    await sendSignal(room.host,{t:'offer',sdp:guestPC.localDescription.sdp});
   }
   while(!peers.size&&Date.now()<deadline){
    abort.signal.throwIfAborted();
    if(host?hostPC:guestPC?.remoteDescription){
     await pause(Math.min(150,Math.max(1,deadline-Date.now())));
     continue;
    }
    const notice=pendingSignals.length?{messages:pendingSignals.splice(0)}:
     await signalingWatch?.read(Math.max(0,deadline-Date.now()-4500));
    abort.signal.throwIfAborted();
    if(!notice?.messages){if(signalingWatch)reportFallback();signalingWatch?.close();signalingWatch=null;}
    const res=notice?.messages?notice:await get('poll',{token,after:String(after)});
    for(const msg of res.messages||[]){
     after=Math.max(after,Number(msg.seq)||0);if(msg.from!==other)continue;
     const data=JSON.parse(msg.body);
     if(host&&data.t==='offer'&&!hostPC){
      hostPC=createPeer(servers);hostPC.addEventListener('datachannel',e=>open(hostPC,e.channel));
      await hostPC.setRemoteDescription({type:'offer',sdp:data.sdp});
      await hostPC.setLocalDescription(await hostPC.createAnswer());await gather(hostPC);
      await sendSignal(other,{t:'answer',sdp:hostPC.localDescription.sdp});
     }else if(!host&&data.t==='answer')await guestPC.setRemoteDescription({type:'answer',sdp:data.sdp});
    }
    if(!peers.size&&!signalingWatch)await pause(Math.min(500,Math.max(1,deadline-Date.now())));
   }
   abort.signal.throwIfAborted();
   if(!peers.size)throw new Error('P2P接続ができませんでした。回線を変えて再試行してください。');
   connection=new RoomConnection({you,host:room.host,members:room.members,peers});connection.searchId=searchId;report('connected','connected');
   return connection;
  }catch(error){report(error?.name==='AbortError'?'cancelled':'failed',telemetryStage,error?.name==='AbortError'?'cancelled':error?.name==='TimeoutError'?'request_timeout':error instanceof RoomUnavailableError?'server_unavailable':error?.status>=500?'http_5xx':error?.status>=400?'http_4xx':telemetryStage==='signaling'?'p2p_failed':'connection_failed');enteredReject(error);closePeers();await leaveServer();throw error;}
  finally{signalingWatch?.close();}
 }
 return {searchId,connected:run(),start:async()=>{await entered;return post('start',{token});},
  ready:async(flag=true)=>{await entered;return post('ready',{token,ready:flag});},
  leave:async(options={})=>{const timeout=options?.reason==='timeout';report(timeout?'failed':'cancelled',telemetryStage,timeout?'request_timeout':'cancelled');abort.abort();connection?.close();closePeers();await leaveServer();}
 };
}

function openCasualWatch(path, token, phase, signal) {
  signal.throwIfAborted();
  const url = new URL(path);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.search = new URLSearchParams({token, state:phase, after:'0', snapshot:'1', signal:'1', send:'1'});
  let socket;
  try { socket = new WebSocket(url); }
  catch { return null; }

  const notices = [];
  let received, timer, submission, submissionTimer, closed = false;
  const connectTimer = setTimeout(close, 3000);
  function deliver(notice) {
    if (received) {
      clearTimeout(timer);
      const next = received;
      received = null;
      next(notice);
    } else if (notices.length < 2) {
      // A host can receive both the pairing and offer before the UI resumes.
      notices.push(notice);
    }
  }
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(connectTimer);
    signal.removeEventListener('abort', close);
    if (received) deliver(null);
    finishSubmission(false);
    if (socket.readyState < 2) socket.close();
  }
  function finishSubmission(accepted) {
    if (!submission) return;
    clearTimeout(submissionTimer);
    const {resolve} = submission;
    submission = null;
    resolve(accepted);
  }
  function flushSubmission() {
    if (!submission || socket.readyState !== 1) return;
    try { socket.send(submission.frame); }
    catch { finishSubmission(false); }
  }
  signal.addEventListener('abort', close, {once:true});
  socket.addEventListener('open', () => {
    clearTimeout(connectTimer);
    flushSubmission();
  }, {once:true});
  socket.addEventListener('message', event => {
    if (closed) return;
    if (event.data === 'update') { deliver(true); close(); return; }
    let data;
    try { data = JSON.parse(event.data); } catch { return; }
    if (typeof data?.signalAccepted === 'boolean') finishSubmission(data.signalAccepted);
    else if (data?.status === 'formed' && data.token === token && data.room?.members?.length === 2) deliver(data);
    else if (data?.signal) deliver({messages:[data.signal]});
  });
  socket.addEventListener('close', close);
  return {
    close,
    send(payload) {
      if (closed || submission || socket.readyState >= 2) return Promise.resolve(false);
      return new Promise(resolve => {
        submission = {resolve,frame:JSON.stringify(payload)};
        submissionTimer = setTimeout(() => finishSubmission(false), 1500);
        flushSubmission();
      });
    },
    read(timeout) {
      if (notices.length) return Promise.resolve(notices.shift());
      if (closed) return Promise.resolve(null);
      return new Promise(resolve => {
        received = resolve;
        timer = setTimeout(close, timeout);
      });
    },
  };
}
