// Store metadata and ownership originate in the native receipt verifier.
export function storePresentation(value={},supported=false){
 const owned=value.owned===true,state=String(value.state||'unavailable');
 const price=typeof value.price==='string'&&value.price.length<=32?value.price:'';
 const busy=['loading','purchasing','confirming'].includes(state);
 const messages={loading:'Google Playに確認しています…',purchasing:'購入手続きを進めています…',confirming:'購入を確認しています…',pending:'お支払いは保留中です。完了後に反映されます。',purchased:'購入済みです。全画面広告は表示されません。',restored:'購入を復元しました。全画面広告は表示されません。',cancelled:'購入をキャンセルしました。',error:'Google Playに接続できませんでした。もう一度お試しください。',verification_failed:'購入を確認できませんでした。「購入を復元」をお試しください。',unavailable:'現在購入できません。「購入を復元」で再確認できます。'};
 let message=messages[state]||'';
 if(!supported)message='購入・復元はAndroidアプリでご利用ください。';
 else if(owned&&!['confirming','restored','verification_failed','error'].includes(state))message=messages.purchased;
 else if(state==='ready')message=value.currency==='JPY'&&price==='400円'?'':'日本のGoogle Playで販売しています。';
 return {label:owned?'購入済み':price||'400円',canBuy:supported&&!busy&&!owned&&value.canBuy===true&&value.currency==='JPY'&&price==='400円',canRestore:supported&&!busy&&value.canRestore===true,message};
}
export function initStoreNotice({dialog,bridge,document:doc=document,events=window}){
 if(!dialog)return;
 const buy=doc.getElementById('noads-purchase'),restore=doc.getElementById('noads-restore'),status=doc.getElementById('noads-status');
 const supported=bridge?.storeSupported===true;
 let value={},locked=false,timer;
 const render=()=>{const p=storePresentation(value,supported);buy.textContent=p.label;buy.disabled=locked||!p.canBuy;restore.hidden=!supported;restore.disabled=locked||!p.canRestore;status.textContent=p.message;};
 const send=op=>{if(locked)return;locked=true;render();bridge.storeCommand(op);clearTimeout(timer);timer=setTimeout(()=>{locked=false;value={...value,state:'error',canBuy:false,canRestore:true};render();},30000);};
 events.addEventListener('moji-store-state',event=>{value=event.detail||{};locked=false;clearTimeout(timer);render();});
 buy.addEventListener('click',()=>{if(!buy.disabled)send('purchase');});
 restore.addEventListener('click',()=>{if(!restore.disabled)send('restore');});
 render();
 return {open(){if(supported){value={...value,state:'loading'};render();send('refresh');}}};
}
