
export class MojiBladeCPU {
  constructor() {
    this.db = [];
    this.loaded = false;
    this.fontMap = {
      gothic: 'ゴシック',
      mincho: '明朝体',
      pop: 'POP体',
      brush: '行書体'
    };
    this.oppSpinHistory = { left: 1, right: 1 };
    this._initBadge();
    this.init();
  }

  _initBadge() {
    if (typeof document === 'undefined') return;
    const b = document.createElement('div');
    b.id = 'mb-cpu-badge';
    b.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;background:rgba(15,23,42,0.9);color:#38bdf8;padding:6px 12px;border-radius:20px;font:bold 11px sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.4);pointer-events:none;';
    b.textContent = '🤖 DB読込中...';
    document.body.appendChild(b);
    this.badge = b;
  }

  _setBadge(text) {
    if (this.badge) this.badge.textContent = text;
  }

  async init() {
    try {
      const res = await fetch('../db.json?t=' + Date.now());
      this.db = await res.json();
      this.loaded = true;
      this._setBadge(`🤖 最強CPU待機中 (${this.db.length}件)`);
    } catch (e) {
      this._setBadge('⚠️ DB読込エラー(汎用モード)');
      console.error('[MojiBladeCPU]', e);
    }
  }

  recordPlayerSpin(spinDirection) {
    if (spinDirection === 1) this.oppSpinHistory.left++;
    if (spinDirection === -1) this.oppSpinHistory.right++;
  }

  decideAction(cpuGlyph, oppGlyph) {
    const myFont = this.fontMap[cpuGlyph.font] || cpuGlyph.font;
    const oppFont = this.fontMap[oppGlyph.font] || oppGlyph.font;
    const myKey = `${cpuGlyph.char}（${myFont}）`;

    const entry = this.db.find(
      i => i.my === myKey && i.opp_char === oppGlyph.char && i.opp_font === oppFont
    );

    if (!entry || !entry.hands || !entry.hands.length) {
      this._setBadge(`🤖 ${myKey}: データなし(汎用)`);
      return {
        angle: ((Math.random() * 40 - 20) * Math.PI) / 180,
        power: 1.0,
        spinDirection: Math.random() < 0.5 ? 1 : -1
      };
    }

    let cs = entry.hands.filter(h => h.n >= 10);
    if (!cs.length) cs = entry.hands;

    const total = this.oppSpinHistory.left + this.oppSpinHistory.right;
    const lRate = this.oppSpinHistory.left / total;
    const rRate = this.oppSpinHistory.right / total;

    const scored = cs.map(h => {
      const oneSided = (h.vl === 0 && h.vr > 0) || (h.vr === 0 && h.vl > 0);
      const score = oneSided ? h.w : (h.vl * lRate + h.vr * rRate);
      return { ...h, score };
    });
    scored.sort((a, b) => b.score - a.score);

    const topN = Math.min(3, scored.length);
    const ch = scored[Math.floor(Math.random() * topN)];
    const jitter = (Math.random() - 0.5) * 1.5;

    this._setBadge(`🤖 ${myKey} 勝率${ch.w}% (${ch.sp} / pw:${ch.pw} / ${ch.ang}°)`);

    return {
      angle: ((ch.ang + jitter) * Math.PI) / 180,
      power: ch.pw,
      spinDirection: ch.sp === '左回転' ? 1 : -1
    };
  }
}
export const cpuAI = new MojiBladeCPU();
