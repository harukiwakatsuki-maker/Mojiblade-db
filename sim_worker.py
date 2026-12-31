import asyncio, json, os, sys, time, random, subprocess, pandas as pd
from playwright.async_api import async_playwright

GAME_URL = 'https://' + 'tsukuruum.pages.dev' + '/games/moji-blade/'
F_MAP = {'gothic':'ゴシック','mincho':'明朝体','pop':'POP体','gyosho':'行書体'}

def combos(deg, lv, zero, spin):
    cnt = max(1, round(360 / deg))
    angs = sorted(list({int((round(-180 + k * (360 / cnt)) + 359) % 360 - 179) for k in range(cnt)}))
    pows = ([0.0] if lv==1 else [0.0]+[round(0.2+0.8*(i/(lv-2)),2) if lv>2 else 1.0 for i in range(lv-1)]) if zero else ([1.0] if lv==1 else [round(0.2+0.8*(i/(lv-1)),2) for i in range(lv)])
    spins = [1,-1] if spin=='both' else ([1] if spin=='left' else [-1])
    return [{'a':0,'p':0.0,'s':s} if p==0.0 else {'a':a,'p':p,'s':s} for s in spins for p in pows for a in ([0] if p==0.0 else angs)]

def norm_my(s):
    return str(s).replace(' ', '').replace('(', '（').replace(')', '）')

async def main():
    cfg = json.loads(sys.argv[1])
    my_c, my_f = cfg['my_c'][0], cfg['my_f']
    opp_c, opp_f = cfg['opp_c'][0], cfg['opp_f']
    force = bool(cfg.get('force', False))
    my_lbl, opp_lbl = F_MAP.get(my_f, my_f), F_MAP.get(opp_f, opp_f)
    p1_c = combos(int(cfg['my_deg']), int(cfg['my_lv']), bool(cfg['my_zero']), cfg['my_spin'])
    p2_c = combos(int(cfg['opp_deg']), int(cfg['opp_lv']), bool(cfg['opp_zero']), cfg['opp_spin'])

    db = json.load(open('db.json', encoding='utf-8')) if os.path.exists('db.json') else []
    my_key = f'{my_c}（{my_lbl}）'
    ex = next((d for d in db if norm_my(d.get('my'))==norm_my(my_key) and d.get('opp_char')==opp_c and d.get('opp_font')==opp_lbl), None)

    done_hands = {}
    if ex and not force:
        for h in ex.get('hands', []):
            done_hands[(h['sp'], round(float(h['pw']), 2), int(h['ang']))] = int(h.get('n', 0))

    p1_todo = [a for a in p1_c if force or done_hands.get(('左回転' if a['s']==1 else '右回転', round(float(a['p']), 2), int(a['a'])), -1) < len(p2_c)]
    tasks = [(a, b) for a in p1_todo for b in p2_c]
    print(f'Requested: {len(p1_c)*len(p2_c)} | Skipped: {len(p1_c)*len(p2_c)-len(tasks)} | Running: {len(tasks)}')
    if not tasks:
        return

    logs = []
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl'])
        pg = await (await br.new_context()).new_page()
        await pg.goto(GAME_URL, wait_until='domcontentloaded')
        await asyncio.sleep(1.5)
        await pg.evaluate(f"async()=>{{window.requestAnimationFrame=()=>0;const{{GlyphLibrary}}=await import('/games/moji-blade/glyph.js?v=1.1.9');const{{Battle,initPhysics,canonicalRankedActions}}=await import('/games/moji-blade/physics.js');await initPhysics();const m=await GlyphLibrary.load('{my_f}'),o=await GlyphLibrary.load('{opp_f}');window._sim={{Battle,canonicalRankedActions,p1:m.get({json.dumps(my_c)},'mixed'),p2:o.get({json.dumps(opp_c)},'mixed')}};}}")
        for i in range(0, len(tasks), 8):
            jp = json.dumps([{'a1':a['a'],'p1':a['p'],'s1':a['s'],'a2':b['a'],'p2':b['p'],'s2':b['s']} for a,b in tasks[i:i+8]])
            res = await pg.evaluate(f"()=>{{const{{Battle,canonicalRankedActions,p1,p2}}=window._sim;return {jp}.map(m=>{{const b=new Battle([p1,p2],undefined,{{stageId:'standard',timeLimit:45,topSize:1,faceOpponent:true}});b.faceOpponent();b.launchPair(canonicalRankedActions([{{angle:m.a1*Math.PI/180,power:m.p1,spinDirection:m.s1}},{{angle:m.a2*Math.PI/180,power:m.p2,spinDirection:m.s2}}]));let st=0;while(!b.result&&st<2700){{b.advance(1/60);st++;b.events.splice(0);}}const r=b.result||{{winner:null}};b.dispose();return{{s1:m.s1,p1:m.p1,a1:m.a1,s2:m.s2,p2:m.p2,a2:m.a2,w:r.winner}};}});}}")
            logs.extend(res)
        await br.close()

    def build_rows(raw_logs, flip=False):
        rows = []
        for x in raw_logs:
            s1, p1, a1 = (x['s2'], x['p2'], x['a2']) if flip else (x['s1'], x['p1'], x['a1'])
            s2 = x['s1'] if flip else x['s2']
            win = (x['w']==1) if flip else (x['w']==0)
            lose = (x['w']==0) if flip else (x['w']==1)
            rows.append({'sp':'左回転' if s1==1 else '右回転','pw':round(float(p1),2),'ang':int(a1),'sp2':'左回転' if s2==1 else '右回転','w':int(win),'l':int(lose),'d':int(x['w'] is None)})
        df = pd.DataFrame(rows)
        nh = {}
        for (sp, pw, ang), g in df.groupby(['sp','pw','ang']):
            vl = round(g[g['sp2']=='左回転']['w'].mean()*100,1) if len(g[g['sp2']=='左回転']) else 0
            vr = round(g[g['sp2']=='右回転']['w'].mean()*100,1) if len(g[g['sp2']=='右回転']) else 0
            nh[(sp, round(float(pw),2), int(ang))] = {'sp':sp,'pw':round(float(pw),2),'ang':int(ang),'n':int(len(g)),'w':round(g['w'].mean()*100,1),'l':round(g['l'].mean()*100,1),'d':round(g['d'].mean()*100,1),'vl':vl,'vr':vr}
        return nh

    fwd_nh = build_rows(logs, False)
    rev_nh = build_rows(logs, True) if not (my_c==opp_c and my_f==opp_f) else None

    subprocess.run(['git', 'config', 'user.name', 'github-actions'], check=True)
    subprocess.run(['git', 'config', 'user.email', 'actions@github.com'], check=True)

    for attempt in range(40):
        subprocess.run(['git', 'reset', '--hard', 'HEAD'], check=False)
        subprocess.run(['git', 'pull', '--rebase', 'origin', 'main'], check=False)
        cur_db = json.load(open('db.json', encoding='utf-8')) if os.path.exists('db.json') else []

        def apply_merge(db_list, nh, mc, ml, oc, ol):
            mk = f'{mc}（{ml}）'
            prev = next((d for d in db_list if norm_my(d.get('my'))==norm_my(mk) and d.get('opp_char')==oc and d.get('opp_font')==ol), None)
            merged = {} if (not prev or force) else {(h['sp'], round(float(h['pw']),2), int(h['ang'])): h for h in prev.get('hands', [])}
            merged.update(nh)
            hl = sorted(merged.values(), key=lambda x:(x['w'], -x['l']), reverse=True)
            entry = {'my':mk,'opp_char':oc,'opp_font':ol,'total':sum(h['n'] for h in hl),'hands':hl}
            return [d for d in db_list if not (norm_my(d.get('my'))==norm_my(mk) and d.get('opp_char')==oc and d.get('opp_font')==ol)] + [entry]

        cur_db = apply_merge(cur_db, fwd_nh, my_c, my_lbl, opp_c, opp_lbl)
        if rev_nh is not None:
            cur_db = apply_merge(cur_db, rev_nh, opp_c, opp_lbl, my_c, my_lbl)
        json.dump(cur_db, open('db.json','w',encoding='utf-8'), ensure_ascii=False)
        subprocess.run(['git', 'add', 'db.json'], check=True)
        subprocess.run(['git', 'commit', '-m', 'Merge db.json'], check=False)
        res = subprocess.run(['git', 'push', 'origin', 'main'])
        if res.returncode == 0:
            print(f'Successfully pushed on attempt {attempt+1}!')
            return
        time.sleep(random.uniform(1.5, 6.5))
    raise RuntimeError('Failed to push after 40 jitter retries')

asyncio.run(main())
