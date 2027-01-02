import { predictWinRates } from './ai_model.js';
export class MojiBladeCPU {
  constructor() {
    this.db = [];
    this.fontMap = {gothic:'ゴシック',mincho:'明朝体',pop:'POP体',brush:'行書体','ゴシック':'ゴシック','明朝体':'明朝体','POP':'POP体','POP体':'POP体','行書体':'行書体'};
    this.oppSpinHistory = [];
    this.tacticPenalty = { frontLeft:0, frontRight:0, angleLeft:0, angleRight:0, techMid:0 };
    this.lastTactic = null;
    this.lastMatchKey = '';
    this._initBadge();
    this.init();
  }
  _initBadge() {
    if (typeof document === 'undefined') return;
    const old = document.getElementById('mb-cpu-badge');
    if (old) old.remove();
    const b = document.createElement('div');
    b.id = 'mb-cpu-badge';
    b.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;background:rgba(15,23,42,0.92);color:#c084fc;padding:6px 12px;border-radius:20px;font:bold 11px sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.45);pointer-events:none;max-width:88vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    b.textContent = '🧠 AIモデル起動中...';
    document.body.appendChild(b);
    this.badge = b;
  }
  _setBadge(t, c = '#c084fc') {
    if (this.badge) { this.badge.textContent = t; this.badge.style.color = c; }
  }
  async init() {
    try {
      const res = await fetch('../db.json?t=' + Date.now());
      this.db = await res.json();
      this._setBadge('🧠 学習AI待機中 (DB:' + this.db.length + '件+NN)', '#c084fc');
    } catch (e) {
      this._setBadge('🧠 NN単体AIモードで動作中', '#38bdf8');
    }
  }
  _extractInfo(g, isCom) {
    let ch = '', rf = '';
    if (g) {
      ch = g.char || g.character || g.text || '';
      rf = g.font || g.fontId || g.fontKey || g.style || '';
      if (!rf && typeof g === 'object') {
        for (const v of Object.values(g)) { if (typeof v === 'string' && this.fontMap[v]) { rf = v; break; } }
      }
    }
    if (!ch && typeof document !== 'undefined') {
      const el = document.getElementById(isCom ? 'com-char' : 'player-char');
      if (el) ch = el.textContent.trim();
    }
    if (!rf && typeof document !== 'undefined') {
      const btns = Array.from(document.querySelectorAll('button')).filter(b => ['ゴシック','明朝体','POP','POP体','行書体'].includes(b.textContent.trim()));
      const half = Math.floor(btns.length / 2);
      const grp = isCom ? btns.slice(half) : btns.slice(0, half);
      const act = grp.find(b => b.getAttribute('aria-pressed')==='true' || b.classList.contains('is-active') || b.classList.contains('active') || b.classList.contains('selected'));
      if (act) rf = act.textContent.trim();
    }
    return { char: ch || (isCom ? '字' : '文'), font: this.fontMap[rf] || 'ゴシック' };
  }
  recordPlayerSpin(d) {
    if (d !== 1 && d !== -1) return;
    this.oppSpinHistory.push(d);
    if (this.oppSpinHistory.length > 10) this.oppSpinHistory.shift();
  }
  recordMatchOutcome(aiWon) {
    if (!this.lastTactic) return;
    if (aiWon) this.tacticPenalty[this.lastTactic] = Math.max(2, this.tacticPenalty[this.lastTactic] - 3);
    else this.tacticPenalty[this.lastTactic] += 15;
  }
  decideAction(cpuG, oppG) {
    const cpu = this._extractInfo(cpuG, true), opp = this._extractInfo(oppG, false);
    const myKey = cpu.char + '（' + cpu.font + '）';
    const mKey = myKey + '_vs_' + opp.char + '（' + opp.font + '）';
    if (this.lastMatchKey !== mKey) {
      this.lastMatchKey = mKey;
      this.tacticPenalty = { frontLeft:0, frontRight:0, angleLeft:0, angleRight:0, techMid:0 };
    }
    let lRate = 0.5, rRate = 0.5;
    if (this.oppSpinHistory.length > 0) {
      const lc = this.oppSpinHistory.filter(s => s === 1).length;
      lRate = (lc + 1) / (this.oppSpinHistory.length + 2);
      rRate = 1 - lRate;
    }
    const entry = this.db.find(i => i.my === myKey && i.opp_char === opp.char && i.opp_font === opp.font);
    const pool = [];
    if (entry && entry.hands) {
      for (const h of entry.hands) {
        if (h.n < 6) continue;
        const spDir = h.sp === '左回転' ? 1 : -1;
        const ai = predictWinRates(cpu.char, cpu.font, opp.char, opp.font, h.ang, h.pw, spDir);
        const one = (h.vl === 0 && h.vr > 0) || (h.vr === 0 && h.vl > 0);
        const emp = one ? h.w : (h.vl * lRate + h.vr * rRate);
        pool.push({ ang: h.ang, pw: h.pw, spDir, score: emp * 0.75 + (ai.vl * lRate + ai.vr * rRate) * 0.25, source: '実測+AI' });
      }
    }
    for (const ang of [-140,-110,-80,-60,-45,-30,-15,0,15,30,45,60,80,110,140]) {
      for (const pw of [0.55,0.72,0.88,1.0]) {
        for (const spDir of [1,-1]) {
          const p = predictWinRates(cpu.char, cpu.font, opp.char, opp.font, ang, pw, spDir);
          pool.push({ ang, pw, spDir, score: p.vl * lRate + p.vr * rRate, source: 'AI予測' });
        }
      }
    }
    const bkts = { frontLeft:[], frontRight:[], angleLeft:[], angleRight:[], techMid:[] };
    pool.sort((a, b) => b.score - a.score);
    for (const it of pool) {
      const fr = Math.abs(it.ang) <= 22;
      if (it.pw <= 0.78 && bkts.techMid.length < 3) bkts.techMid.push(it);
      if (it.spDir === 1 && fr && bkts.frontLeft.length < 3) bkts.frontLeft.push(it);
      if (it.spDir === -1 && fr && bkts.frontRight.length < 3) bkts.frontRight.push(it);
      if (it.spDir === 1 && !fr && bkts.angleLeft.length < 3) bkts.angleLeft.push(it);
      if (it.spDir === -1 && !fr && bkts.angleRight.length < 3) bkts.angleRight.push(it);
    }
    const div = [];
    for (const [tn, list] of Object.entries(bkts)) {
      if (!list.length) continue;
      const pk = list[Math.floor(Math.random() * list.length)];
      div.push({ ...pk, tactic: tn, adj: pk.score - (this.tacticPenalty[tn] || 0) });
    }
    div.sort((a, b) => b.adj - a.adj);
    const maxS = div[0].adj, wts = div.map(c => Math.exp((c.adj - maxS) / 12.0));
    let r = Math.random() * wts.reduce((a, b) => a + b, 0), ch = div[0];
    for (let i = 0; i < div.length; i++) { r -= wts[i]; if (r <= 0) { ch = div[i]; break; } }
    this.lastTactic = ch.tactic;
    this.tacticPenalty[ch.tactic] = (this.tacticPenalty[ch.tactic] || 0) + 6;
    const jit = (Math.random() - 0.5) * 4.0, spL = ch.spDir === 1 ? '左回転' : '右回転';
    const note = this.oppSpinHistory.length > 0 ? ' [読み:左' + Math.round(lRate*100) + '%]' : '';
    this._setBadge('🧠 [' + ch.source + '] ' + myKey + ' ' + spL + ' pw:' + ch.pw + ' ' + Math.round(ch.ang) + '°' + note, ch.source === '実測+AI' ? '#38bdf8' : '#c084fc');
    return { angle: ((ch.ang + jitter) * Math.PI) / 180, power: chosen.pw, spinDirection: chosen.spDir };
  }
}
export const cpuAI = new MojiBladeCPU();
