
export class MojiBladeCPU {
  constructor() {
    this.db = [];
    this.loaded = false;
    this.fontMap = {
      gothic: 'ゴシック',
      mincho: '明朝体',
      pop: 'POP体',
      brush: '行書体',
      'ゴシック': 'ゴシック',
      '明朝体': '明朝体',
      'POP': 'POP体',
      'POP体': 'POP体',
      '行書体': '行書体'
    };
    this.oppSpinHistory = { left: 1, right: 1 };
    this.lastAction = null;
    this._initBadge();
    this.init();
  }

  _initBadge() {
    if (typeof document === 'undefined') return;
    const old = document.getElementById('mb-cpu-badge');
    if (old) old.remove();
    const b = document.createElement('div');
    b.id = 'mb-cpu-badge';
    b.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;background:rgba(15,23,42,0.92);color:#38bdf8;padding:6px 12px;border-radius:20px;font:bold 11px sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.45);pointer-events:none;max-width:85vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    b.textContent = '🤖 DB読込中...';
    document.body.appendChild(b);
    this.badge = b;
  }

  _setBadge(text, color = '#38bdf8') {
    if (this.badge) {
      this.badge.textContent = text;
      this.badge.style.color = color;
    }
  }

  async init() {
    try {
      const res = await fetch('../db.json?t=' + Date.now());
      this.db = await res.json();
      this.loaded = true;
      this._setBadge(`🤖 最強CPU待機中 (${this.db.length}件)`, '#4ade80');
    } catch (e) {
      this._setBadge('⚠️ DB読込エラー(汎用モード)', '#f87171');
      console.error('[MojiBladeCPU]', e);
    }
  }

  _extractInfo(glyphObj, isCom) {
    let charStr = '';
    let rawFont = '';

    if (glyphObj) {
      charStr = glyphObj.char || glyphObj.character || glyphObj.text || '';
      rawFont = glyphObj.font || glyphObj.fontId || glyphObj.fontKey || glyphObj.style || glyphObj.type || '';
      if (!rawFont && typeof glyphObj === 'object') {
        for (const v of Object.values(glyphObj)) {
          if (typeof v === 'string' && this.fontMap[v]) {
            rawFont = v;
            break;
          }
        }
      }
    }

    if (!charStr && typeof document !== 'undefined') {
      const el = document.getElementById(isCom ? 'com-char' : 'player-char');
      if (el) charStr = el.textContent.trim();
    }
    if (!rawFont && typeof document !== 'undefined') {
      const btns = Array.from(document.querySelectorAll('button')).filter(b =>
        ['ゴシック', '明朝体', 'POP', 'POP体', '行書体'].includes(b.textContent.trim())
      );
      const half = Math.floor(btns.length / 2);
      const targetGroup = isCom ? btns.slice(half) : btns.slice(0, half);
      const activeBtn = targetGroup.find(b =>
        b.getAttribute('aria-pressed') === 'true' ||
        b.classList.contains('is-active') ||
        b.classList.contains('active') ||
        b.classList.contains('selected')
      );
      if (activeBtn) rawFont = activeBtn.textContent.trim();
    }

    const fontLabel = this.fontMap[rawFont] || 'ゴシック';
    return { char: charStr || (isCom ? '字' : '文'), font: fontLabel };
  }

  recordPlayerSpin(spinDirection) {
    if (spinDirection === 1) this.oppSpinHistory.left++;
    if (spinDirection === -1) this.oppSpinHistory.right++;
  }

  decideAction(cpuGlyph, oppGlyph) {
    const cpu = this._extractInfo(cpuGlyph, true);
    const opp = this._extractInfo(oppGlyph, false);
    const myKey = `${cpu.char}（${cpu.font}）`;

    const entry = this.db.find(
      i => i.my === myKey && i.opp_char === opp.char && i.opp_font === opp.font
    );

    if (!entry || !entry.hands || !entry.hands.length) {
      this._setBadge(`🤖 ${myKey} vs ${opp.char}（${opp.font}）: データなし`, '#fbbf24');
      const fallback = {
        angle: ((Math.random() * 40 - 20) * Math.PI) / 180,
        power: 1.0,
        spinDirection: Math.random() < 0.5 ? 1 : -1
      };
      this.lastAction = fallback;
      return fallback;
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
    const spinDir = ch.sp === '左回転' ? 1 : -1;

    this._setBadge(`🤖 ${myKey} 勝率${ch.w}% (${ch.sp} / pw:${ch.pw} / ${ch.ang}°)`, '#38bdf8');

    const action = {
      angle: ((ch.ang + jitter) * Math.PI) / 180,
      power: ch.pw,
      spinDirection: spinDir
    };
    this.lastAction = action;
    return action;
  }
}
export const cpuAI = new MojiBladeCPU();
