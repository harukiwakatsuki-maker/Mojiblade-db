// Consume once even while muted/suspended: old shots never burst-play on resume.
const consumed=new WeakMap();
export function playRouletteAudio(state,time,sound,localIndex=0,arenaRadius=6.5){
 if(!state)return;let last=consumed.get(state)||0;
 for(const e of state.events){if(e.serial<=last)continue;last=e.serial;if(!['launch','explode'].includes(e.kind)||time-e.time<0||time-e.time>.12||!sound.ready)continue;sound.rouletteCue(e.kind,(localIndex?-1:1)*(e.position?.x||0)/arenaRadius);}
 consumed.set(state,last);
}
