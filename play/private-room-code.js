export function privateRoomCode(kind,input='',random=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
 if(kind==='create')return String(100000+(random()>>>0)%900000);
 const code=String(input).trim();
 if(kind!=='join'||!/^\d{6}$/.test(code))throw new Error('6桁のルーム番号を入力してください。');
 return code;
}
