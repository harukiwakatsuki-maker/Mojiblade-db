import { predictWinRates } from './ai_model.js';
export class MojiBladeCPU {
  constructor() {
    this.db = []; this.loaded = false;
    this.fontMap = {gothic:'ゴシック',mincho:'明朝体',pop:'POP体',brush:'行書体','ゴシック':'ゴシック','明朝体':'明朝体','POP':'POP体','POP体':'POP体','行書体':'行書体'};
    this.oppSpinHistory = { left: 1, right: 1 };
    this._initBadge(); this.init();
  }
  _initBadge() {
    if (typeof document === 'undefined') return;
    const old = document.getElementById('mb-cpu-badge'); if (old) old.remove();
    const b = document.createElement('div'); b.id = 'mb-cpu-badge';
    b.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;background:rgba(15,23,42,0.92);color:#c084fc;padding:6px 12px;border-radius:20px;font:bold 11px sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.45);pointer-events:none;max-width:88vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    b.textContent = '🧠 AIモデル起動中...'; document.body.appendChild(b); this.badge = b;
  }
  _setBadge(t, c = '#c084fc') { if (this.badge) { this.badge.textContent = t; this.badge.style.color = c; } }
  async init() {
    try {
      const res = await fetch('../db.json?t=' + Date.now());
      this.db = await res.json(); this.loaded = true;
      this._setBadge('🧠 読み合いAI待機中 (DB:' + this.db.length + '件+NN)', '#c084fc');
    } catch (e) { this._setBadge('🧠 NN単体AIモードで動作中', '#38bdf8'); }
  }
  _extractInfo(glyphObj, isCom) {
    let charStr = '', rawFont = '';
    if (glyphObj) {
      charStr = glyphObj.char || glyphObj.character || glyphObj.text || '';
      rawFont = glyphObj.font || glyphObj.fontId || glyphObj.fontKey || glyphObj.style || '';
      if (!rawFont && typeof glyphObj === 'object') {
        for (const v of Object.values(glyphObj)) { if (typeof v === 'string' && this.fontMap[v]) { rawFont = v; break; } }
      }
    }
    if (!charStr && typeof document !== 'undefined') {
      const el = document.getElementById(isCom ? 'com-char' : 'player-char'); if (el) charStr = el.textContent.trim();
    }
    if (!rawFont && typeof document !== 'undefined') {
      const btns = Array.from(document.querySelectorAll('button')).filter(b => ['ゴシック','明朝体','POP','POP体','行書体'].includes(b.textContent.trim()));
      const half = Math.floor(btns.length / 2), group = isCom ? btns.slice(half) : btns.slice(0, half);
      const active = group.find(b => b.getAttribute('aria-pressed')==='true' || b.classList.contains('is-active') || b.classList.contains('active') || b.classList.contains('selected'));
      if (active) rawFont = active.textContent.trim();
    }
    return { char: charStr || (isCom ? '字' : '文'), font: this.fontMap[rawFont] || 'ゴシック' };
  }
  recordPlayerSpin(d) { if (d === 1) this.oppSpinHistory.left++; if (d === -1) this.oppSpinHistory.right++; }
  decideAction(cpuGlyph, oppGlyph) {
    const cpu = this._extractInfo(cpuGlyph, true), opp = this._extractInfo(oppGlyph, false);
    const myKey = cpu.char + '（' + cpu.font + '）';
    const total = this.oppSpinHistory.left + this.oppSpinHistory.right;
    const lRate = this.oppSpinHistory.left / total, rRate = this.oppSpinHistory.right / total;
    const entry = this.db.find(i => i.my === myKey && i.opp_char === opp.char && i.opp_font === opp.font);
    const pool = [];
    if (entry && entry.hands) {
      for (const h of entry.hands) {
        if (h.n < 8) continue;
        const spDir = h.sp === '左回転' ? 1 : -1;
        const aiPred = predictWinRates(cpu.char, cpu.font, opp.char, opp.font, h.ang, h.pw, spDir);
        const oneSided = (h.vl === 0 && h.vr > 0) || (h.vr === 0 && h.vl > 0);
        const empScore = oneSided ? h.w : (h.vl * lRate + h.vr * rRate);
        const aiScore = aiPred.vl * lRate + aiPred.vr * rRate;
        pool.push({ ang: h.ang, pw: h.pw, spDir, score: empScore * 0.8 + aiScore * 0.2, source: '実測+AI' });
      }
    }
    const angles = [-135,-90,-60,-45,-30,-15,0,15,30,45,60,90,135], powers = [0.55,0.75,0.9,1.0], spins = [1,-1];
    for (const ang of angles) for (const pw of powers) for (const spDir of spins) {
      const pred = predictWinRates(cpu.char, cpu.font, opp.char, opp.font, ang, pw, spDir);
      pool.push({ ang, pw, spDir, score: pred.vl * lRate + pred.vr * rRate, source: 'AI予測' });
    }
    const buckets = { frontLeft:null, frontRight:null, angleLeft:null, angleRight:null, techMid:null };
    pool.sort((a, b) => b.score - a.score);
    for (const item of pool) {
      const isFront = Math.abs(item.ang) <= 25;
      if (item.pw <= 0.8 && !buckets.techMid) buckets.techMid = item;
      if (item.spDir === 1 && isFront && !buckets.frontLeft) buckets.frontLeft = item;
      if (item.spDir === -1 && isFront && !buckets.frontRight) buckets.frontRight = item;
      if (item.spDir === 1 && !isFront && !buckets.angleLeft) buckets.angleLeft = item;
      if (item.spDir === -1 && !isFront && !buckets.angleRight) buckets.angleRight = item;
    }
    const diverse = Object.values(buckets).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 4);
    const maxS = diverse[0].score, weights = diverse.map(c => Math.exp((c.score - maxS) / 4.0));
    const sumW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sumW, chosen = diverse[0];
    for (let i = 0; i < diverse.length; i++) { r -= weights[i]; if (r <= 0) { chosen = diverse[i]; break; } }
    const jitter = (Math.random() - 0.5) * 3.0, spLabel = chosen.spDir === 1 ? '左回転' : '右回転';
    this._setBadge('🧠 [' + chosen.source + '] ' + myKey + ' 勝率' + chosen.score.toFixed(1) + '% (' + spLabel + '/pw:' + chosen.pw + '/' + Math.round(chosen.ang) + '°)', chosen.source === '実測+AI' ? '#38bdf8' : '#c084fc');
    return { angle: ((chosen.ang + jitter) * Math.PI) / 180, power: chosen.pw, spinDirection: chosen.spDir };
  }
}
export const cpuAI = new MojiBladeCPU();