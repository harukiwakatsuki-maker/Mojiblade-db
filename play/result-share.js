import {translate as t} from './i18n.js?v=1.2.5';
import {FONTS} from './fonts.js';
export const shareGlyph=(glyph,font)=>Object.hasOwn(FONTS,font)?`${glyph} (${t(FONTS[font].label)})`:glyph;
export const RESULT_URL='https://tsukuruum.pages.dev/games/moji-blade/';
const format=(text,values)=>t(text).replace(/\{(\w+)\}/g,(_,key)=>String(values[key]??''));
export function resultShareText({mode,player,opponent,playerFont,opponentFont,winner,stage,streak=0,scoutText='',bossIndex=0,bossStatus=''}){
 // Scout already identifies its historical star; never substitute the last fighter.
 if(mode==='scout')return scoutText;
 player=shareGlyph(player,playerFont);opponent=shareGlyph(opponent,opponentFont);
 if(mode==='challenge')return t(`文字ブレード「${player}」で${streak}連勝！（${stage}ステージ）`)+' #文字ブレード #つくるぅむ';
 const values={player,opponent,stage:t(stage),n:bossIndex+1};let text;
 if(mode==='boss'){
  text=format(bossStatus==='clear'?'トリック オア トリート！🎃\n「{player}」で最終ステージ「{stage}」を突破！\nハロウィンボスバトル、全5戦クリア！':bossStatus==='won'?'「{player}」でハロウィンボスバトル、{n}戦目「{stage}」を突破！🎃':'「{player}」でハロウィンボスバトルに挑戦！\n{n}戦目「{stage}」でチャレンジ失敗…！',values);
 }else{
  const key=mode==='local'?(winner===null?'「{player}」VS「{opponent}」！ローカル対戦で引き分け！（{stage}ステージ）':'「{player}」VS「{opponent}」！ローカル対戦で「{winner}」の勝利！（{stage}ステージ）'):['ranked','room'].includes(mode)?(winner===null?'「{player}」で「{opponent}」とオンライン対戦！結果は引き分け！（{stage}ステージ）':winner===0?'「{player}」で「{opponent}」とオンライン対戦！「{player}」の勝利！（{stage}ステージ）':'「{player}」で「{opponent}」とオンライン対戦！惜しくも敗北…！（{stage}ステージ）'):(winner===null?'「{player}」で「{opponent}」と引き分け！（{stage}ステージ）':winner===0?'「{player}」で「{opponent}」に勝利！（{stage}ステージ）':'「{player}」で「{opponent}」に挑戦するも敗北…！（{stage}ステージ）');
  text=format(key,{...values,winner:winner===1?opponent:player});
 }
 return text+'\n#文字ブレード #つくるぅむ';
}
export function resultIntent(details,url=RESULT_URL){return 'https://x.com/intent/post?'+new URLSearchParams({text:resultShareText(details),url});}
