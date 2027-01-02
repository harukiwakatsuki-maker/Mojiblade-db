import {videoFrameRect,videoSize} from './match-video.js';
const textSelector='.scoreboard .score>span,.scoreboard .score strong:not(:has(span)),.scoreboard .score strong>span,.scoreboard .clock>span,.scoreboard .clock time,.scoreboard .clock h2,.boss-route-icon,.result-heading h2,.result-opponent,.result-stage,.result-best,.boss-message .result-heading p';
// Export coordinates are shared by still images and every result video frame.
export function recordedResultLayout({height,hudBottom=0,blockHeight=0}){
 const padding=Math.max(12,Math.min(24,height*.03)),gap=Math.max(26,Math.min(40,height*.05));
 const minimum=hudBottom+gap,available=Math.max(1,height-padding-minimum);
 const scale=Math.min(1,available/Math.max(1,blockHeight)),bottom=height-padding-blockHeight*scale;
 return {top:Math.max(minimum,Math.min(Math.max(minimum,height*.24),bottom)),scale};
}
function roundedRect(c,x,y,width,height,radius){
 c.beginPath();if(c.roundRect)c.roundRect(x,y,width,height,Math.min(radius,width/2,height/2));
 else if(c.arcTo){const r=Math.min(radius,width/2,height/2);c.moveTo(x+r,y);c.arcTo(x+width,y,x+width,y+height,r);c.arcTo(x+width,y+height,x,y+height,r);c.arcTo(x,y+height,x,y,r);c.arcTo(x,y,x+width,y,r);c.closePath();}
 else c.rect(x,y,width,height);
}
export function drawRecordedMeter(c,rect,ratio,color){
 const {x,y,width,height}=rect,radius=height/2,filled=width*Math.max(0,Math.min(1,ratio));
 c.save();roundedRect(c,x,y,width,height,radius);c.clip();c.fillStyle='#d5dde5';c.fillRect(x,y,width,height);
 if(filled>0){roundedRect(c,x,y,filled,height,radius);c.fillStyle=color;c.fill();}c.restore();
}
function isTimeLabel(element){return element.matches?.('.clock time')||element.matches?.('.clock>span')&&element.dataset?.countdown==='true';}
function visible(element,root,forceHud){
 if(!element||element.closest('[hidden]'))return false;
 for(let node=element;node&&node!==root.parentElement;node=node.parentElement){const style=getComputedStyle(node);if(style.display==='none'||Number(style.opacity)===0)return false;if(style.visibility==='hidden'&&!(forceHud&&element.closest('.scoreboard')))return false;}
 return true;
}
function textItem(element,root,forceHud=false){
 if(!visible(element,root,forceHud))return null;
 const style=getComputedStyle(element),rect=element.getBoundingClientRect();if(!rect.width||!rect.height)return null;
 let opacity=1;const filters=[];for(let node=element;node&&node!==root.parentElement;node=node.parentElement){const computed=getComputedStyle(node);opacity*=Number(computed.opacity);if(computed.filter&&computed.filter!=='none')filters.push(computed.filter);}
 return {element,rect,result:Boolean(element.closest?.('.result-heading')),text:element.textContent.trim(),style,font:`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,opacity,filter:filters.join(' ')||'none'};
}
function drawText(c,item){
 if(!item?.text)return;
 const {rect:r,style,text}=item;c.save();c.globalAlpha*=item.opacity;c.font=item.font;c.textAlign=style.textAlign==='left'||style.textAlign==='start'?'left':style.textAlign==='right'||style.textAlign==='end'?'right':'center';c.textBaseline='middle';
 const x=c.textAlign==='left'?r.x:c.textAlign==='right'?r.right:r.x+r.width/2,y=r.y+r.height/2;
 c.fillStyle=style.color;if('filter' in c)c.filter=item.filter||style.filter||'none';if('letterSpacing' in c)c.letterSpacing=style.letterSpacing||'0px';
 // Preserve selected-skin gradients without tinting fixed blue/red gauges.
 const gradient=style.backgroundImage?.match(/#[\da-f]{3,8}|rgba?\([^)]*\)/gi);
 if(style.color==='rgba(0, 0, 0, 0)'&&gradient?.length){const g=c.createLinearGradient(r.x,0,r.right,0);gradient.forEach((color,index)=>g.addColorStop(index/(gradient.length-1||1),color));c.fillStyle=g;}
 const shadows=(style.textShadow||'').split(/,(?![^()]*\))/).filter(s=>s!=='none');
 for(const shadow of shadows){const color=shadow.match(/rgba?\([^)]*\)|#[\da-f]{3,8}/i)?.[0],numbers=shadow.replace(/rgba?\([^)]*\)|#[\da-f]{3,8}/gi,'').match(/-?[\d.]+px/g)?.map(parseFloat);if(!color||!numbers)continue;c.save();c.shadowColor=color;c.shadowOffsetX=numbers[0]||0;c.shadowOffsetY=numbers[1]||0;c.shadowBlur=numbers[2]||0;c.fillText(text,x,y,r.width);c.restore();}
 const stroke=parseFloat(style.webkitTextStrokeWidth);if(stroke>0){c.lineWidth=stroke*2;c.strokeStyle=style.webkitTextStrokeColor;c.strokeText(text,x,y,r.width);}
 c.fillText(text,x,y,r.width);c.restore();
}
export function createRecordedUI(source,root=source.closest('#halloween-battle')||source.closest('.arena-section'),fallback={}){
 let cache=null,key='';
 return (c,target,{forceHud=false}={})=>{
  if(!root)return;
  const bounds=source.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
  const resultText=fallback.title?.(),phase=document.body.dataset.phase,kind=root.querySelector('.boss-message')?.dataset.kind;
  const finished=Boolean(resultText)||['finishing','result'].includes(phase)||['won','lost','clear'].includes(kind);
  const showHud=forceHud||finished,hideTime=forceHud||finished;
  const signature=[bounds.x,bounds.y,bounds.width,bounds.height,showHud,hideTime,resultText,document.documentElement.lang,phase,root.querySelector('.boss-message')?.hidden,root.querySelector('.boss-message')?.dataset.kind,...Array.from(root.querySelectorAll(textSelector),e=>e.textContent+':'+e.dataset?.countdown)].join('|');
  if(key!==signature){key=signature;const panel=root.querySelector('.scoreboard');cache={texts:Array.from(root.querySelectorAll(textSelector)).filter(e=>!hideTime||!isTimeLabel(e)).map(e=>textItem(e,root,showHud)).filter(Boolean),panel:visible(panel,root,showHud)?{rect:panel.getBoundingClientRect(),style:getComputedStyle(panel)}:null,meters:Array.from(root.querySelectorAll('.scoreboard meter')).filter(e=>visible(e,root,showHud)).map(e=>({element:e,rect:e.getBoundingClientRect(),color:getComputedStyle(e.closest('.score')).color}))};}
  const frame=videoFrameRect(source,target);c.save();c.translate(frame.x,frame.y);c.scale(frame.width/bounds.width,frame.height/bounds.height);c.translate(-bounds.x,-bounds.y);
  const panel=cache.panel;if(panel){const r=panel.rect;c.fillStyle=panel.style.backgroundColor;c.beginPath();if(c.roundRect)c.roundRect(r.x,r.y,r.width,r.height,parseFloat(panel.style.borderRadius)||0);else c.rect(r.x,r.y,r.width,r.height);c.fill();c.strokeStyle=panel.style.borderColor;c.lineWidth=parseFloat(panel.style.borderWidth)||0;if(c.lineWidth)c.stroke();}
  // Route separators are CSS pseudo-elements, not DOM text nodes.
  for(const step of Array.from(root.querySelectorAll('.boss-route-step')).slice(1)){
   const item=textItem(step,root);if(!item)continue;const style=getComputedStyle(step,'::before'),width=parseFloat(style.width)||6,height=parseFloat(style.fontSize)||12;
   drawText(c,{...item,text:style.content.replace(/^['"]|['"]$/g,''),style,font:`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,rect:{x:item.rect.x-width,y:item.rect.y+item.rect.height/2-height/2,width,height,right:item.rect.x}});
  }
  for(const glyph of root.querySelectorAll('.score strong[data-rare="true"]')){
   const item=textItem(glyph,root,showHud);if(!item)continue;const style=getComputedStyle(glyph,'::after');if(!style.content||style.content==='none')continue;
   const font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;c.save();c.font=font;const width=c.measureText('★').width,height=parseFloat(style.lineHeight)||parseFloat(style.fontSize)||16;c.restore();
   const right=item.rect.right-(parseFloat(style.right)||0),x=right-width,y=item.rect.y+(parseFloat(style.top)||0);
   drawText(c,{...item,text:style.content.replace(/^['"]|['"]$/g,''),style,font,rect:{x,y,width,height,right}});
  }
  const texts=cache.texts.slice();
  // Scout can advance directly to member selection. Keep its completed result
  // legible at the normal result heading's CSS anchor, before changing boards.
  if(resultText&&!cache.texts.some(item=>item.element.matches?.('.result-heading h2'))){
   const heading=root.querySelector('.result-heading h2'),panel=heading?.closest('.result');
   if(heading&&panel){const raw=getComputedStyle(heading),padding=getComputedStyle(panel),size=parseFloat(raw.fontSize)||38,line=parseFloat(raw.lineHeight)||size*1.05;
    const style={...Object.fromEntries(['fontWeight','fontSize','fontFamily','textShadow','webkitTextStrokeWidth','webkitTextStrokeColor','letterSpacing','filter'].map(k=>[k,raw[k]])),textAlign:'center',color:fallback.color?.()||raw.color};
    const family=(typeof fallback.font==='function'?fallback.font():fallback.font)||raw.fontFamily,rect={x:bounds.x+16,y:bounds.y+(parseFloat(padding.paddingTop)||60),width:bounds.width-32,height:line,right:bounds.right-16};
    texts.push({result:true,text:resultText,style,font:`${raw.fontWeight} ${raw.fontSize} ${family}`,rect,opacity:1});
   }
  }

  // Keep the whole outcome block below the restored HUD, at the same export
  // anchor for PNG and video. Compact landscape layouts scale the block to fit.
  const results=texts.filter(item=>item.result);
  let resultTop=0,layout=null;
  if(results.length){
   resultTop=Math.min(...results.map(item=>item.rect.y));
   const blockHeight=Math.max(...results.map(item=>item.rect.y+item.rect.height))-resultTop;
   layout=recordedResultLayout({height:bounds.height,hudBottom:panel?panel.rect.y+panel.rect.height-bounds.y:0,blockHeight});
  }
  for(const item of texts){
   if(item.result&&layout){const center=bounds.x+bounds.width/2;c.save();c.translate(center,bounds.y+layout.top);c.scale(layout.scale,layout.scale);c.translate(-center,-resultTop);drawText(c,item);c.restore();}
   else drawText(c,item);
  }
  for(const {element,rect,color} of cache.meters){
   const ratio=element.max>element.min?(element.value-element.min)/(element.max-element.min):0;
   drawRecordedMeter(c,rect,ratio,color);
  }
  // Intro movement/opacity is read on each captured frame, rather than cached.
  const intro=root.querySelector('.round-intro.is-visible');if(intro)drawText(c,textItem(intro,root));
  for(const check of root.querySelectorAll('.boss-route-check')){if(!visible(check,root,false))continue;const r=check.getBoundingClientRect();c.save();c.translate(r.x,r.y);c.scale(r.width/20,r.height/20);c.lineCap='round';c.lineJoin='round';for(const [color,width] of [['#201327',6],['#60dc69',3]]){c.beginPath();c.moveTo(3,10);c.lineTo(7,14);c.lineTo(17,4);c.strokeStyle=color;c.lineWidth=width;c.stroke();}c.restore();}
  c.restore();
 };
}
export function captureRecordedImage(view,battle,overlay){
 view.draw(battle,1,0);const canvas=document.createElement('canvas');Object.assign(canvas,videoSize(view.canvas.width,view.canvas.height));const c=canvas.getContext('2d');c.drawImage(view.canvas,0,0,canvas.width,canvas.height);overlay(c,canvas,{forceHud:true});return canvas.toDataURL('image/png');
}
export function resultFilename({player='',opponent='',mode='',streak=0,bossIndex=0},extension='png'){
 const safe=value=>Array.from(String(value).replace(/[\\/:*?"<>|\p{Cc}]/gu,'_')).slice(0,20).join('');
 const label=({standard:'VS COM',local:'VS 2P',challenge:'連勝チャレンジ',scout:'スカウトチャレンジ',boss:'ボスバトル',ranked:'ランクマッチ',room:'ルームマッチ'})[mode]||'対戦';
 const pair=safe(player)+(opponent?'vs'+safe(opponent):''),suffix=mode==='challenge'?`_${streak}連勝`:mode==='boss'?`_ボス${bossIndex+1}`:'';
 return `文字ブレード_${label}_${pair}${suffix}.${extension}`;
}
