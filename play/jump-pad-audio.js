// Recorded spring cues only for fresh physical activations, once per top/event.
const consumed=new WeakMap();
export function playJumpPadAudio(battle,time,sound,localIndex=0,arenaRadius=6.5){
 if(!battle?.jumpEvents)return;const events=battle.jumpEvents,start=consumed.get(battle)||0;
 for(let i=start;i<events.length;i++){const e=events[i],age=time-e.time;if(age<0||age>.12||!sound.ready)continue;sound.jumpPad((localIndex?-1:1)*e.position.x/arenaRadius);}
 consumed.set(battle,events.length);
}
