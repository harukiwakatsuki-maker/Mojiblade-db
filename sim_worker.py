import asyncio, json, os, sys, time, random, subprocess, urllib.request, pandas as pd
from playwright.async_api import async_playwright

GAME_URL = "".join(["https://", "tsukuruum", ".", "pages", ".", "dev", "/games/moji-blade/"])
ISSUES_API = "".join(["https://", "api", ".", "github", ".", "com", "/repos/harukiwakatsuki-maker/Mojiblade-db/issues"])
F_MAP = {'gothic':'ゴシック','mincho':'明朝体','pop':'POP体','brush':'行書体','gyosho':'行書体'}

def combos(deg, lv, zero, spin):
    cnt = max(1, round(360 / deg))
    angs = sorted(list({int((round(-180 + k * (360 / cnt)) + 359) % 360 - 179) for k in range(cnt)}))
    pows = ([0.0] if lv==1 else [0.0]+[round(0.2+0.8*(i/(lv-2)),2) if lv>2 else 1.0 for i in range(lv-1)]) if zero else ([1.0] if lv==1 else [round(0.2+0.8*(i/(lv-1)),2) for i in range(lv)])
    spins = [1,-1] if spin=='both' else ([1] if spin=='left' else [-1])
    return [{'a':0,'p':0.0,'s':s} if p==0.0 else {'a':a,'p':p,'s':s} for s in spins for p in pows for a in ([0] if p==0.0 else angs)]

def norm_my(s): return str(s).replace(' ', '').replace('(', '（').replace(')', '）')

def check_stop_issue(jid, gh_tok):
    if not jid or not gh_tok: return None
    try:
        req = urllib.request.Request(ISSUES_API + f"?state=open&per_page=30&t={int(time.time())}", headers={'Authorization':'token '+gh_tok,'Accept':'application/vnd.github.v3+json'})
        hit = next((x for x in json.loads(urllib.request.urlopen(req, timeout=5).read().decode()) if x.get('title') == f'STOP:{jid}'), None)
        return hit['number'] if hit else None
    except Exception: return None

def close_issue(num, gh_tok):
    if not num or not gh_tok: return
    try:
        urllib.request.urlopen(urllib.request.Request(ISSUES_API + f"/{num}", data=json.dumps({'state':'closed'}).encode(), headers={'Authorization':'token '+gh_tok,'Accept':'application/vnd.github.v3+json'}, method='PATCH'), timeout=5)
    except Exception: pass

async def init_page(br, my_f, opp_f, my_c, opp_c):
    pg = await (await br.new_context()).new_page()
    await pg.goto(GAME_URL, wait_until='domcontentloaded'); await asyncio.sleep(1.2)
    await pg.evaluate(f"async()=>{{window.requestAnimationFrame=()=>0;const{{GlyphLibrary}}=await import('/games/moji-blade/glyph.js?v=1.1.9');const{{Battle,initPhysics,canonicalRankedActions}}=await import('/games/moji-blade/physics.js');await initPhysics();const m=await GlyphLibrary.load('{my_f}'),o=await GlyphLibrary.load('{opp_f}');window._sim={{Battle,canonicalRankedActions,p1:m.get({json.dumps(my_c)},'mixed'),p2:o.get({json.dumps(opp_c)},'mixed')}};}}")
    return pg

async def worker_loop(sub_tasks, br, my_f, opp_f, my_c, opp_c, is_mirror, st_obj):
    if not sub_tasks: return []
    pg = await init_page(br, my_f, opp_f, my_c, opp_c)
    local_logs = []
    for i in range(0, len(sub_tasks), 32):
        if st_obj['stop_num']: break
        if i > 0 and i % 1024 == 0:
            await pg.context.close()
            pg = await init_page(br, my_f, opp_f, my_c, opp_c)
        jp = json.dumps([{'a1':a['a'],'p1':a['p'],'s1':a['s'],'a2':b['a'],'p2':b['p'],'s2':b['s']} for a,b in sub_tasks[i:i+32]])
        res = await pg.evaluate(f"()=>{{const{{Battle,canonicalRankedActions,p1,p2}}=window._sim;return {jp}.map(m=>{{const b=new Battle([p1,p2],undefined,{{stageId:'standard',timeLimit:45,topSize:1,faceOpponent:true}});b.faceOpponent();b.launchPair(canonicalRankedActions([{{angle:m.a1*Math.PI/180,power:m.p1,spinDirection:m.s1}},{{angle:m.a2*Math.PI/180,power:m.p2,spinDirection:m.s2}}]));let st=0;while(!b.result&&st<2700){{b.advance(1/60);st++;b.events.splice(0);}}const r=b.result||{{winner:null}};b.dispose();return{{s1:m.s1,p1:m.p1,a1:m.a1,s2:m.s2,p2:m.p2,a2:m.a2,w:r.winner}};}});}}")
        for x in res:
            local_logs.append(x)
            if is_mirror and (x['s1'], x['p1'], x['a1']) != (x['s2'], x['p2'], x['a2']):
                local_logs.append({'s1':x['s2'],'p1':x['p2'],'a1':x['a2'],'s2':x['s1'],'p2':x['p1'],'a2':x['a1'],'w':(1 if x['w']==0 else (0 if x['w']==1 else None))})
    await pg.context.close()
    return local_logs

async def stop_watcher(jid, gh_tok, st_obj):
    while not st_obj['done'] and not st_obj['stop_num']:
        await asyncio.sleep(10.0)
        if st_obj['done']: break
        num = await asyncio.to_thread(check_stop_issue, jid, gh_tok)
        if num: st_obj['stop_num'] = num; break

async def main():
    t0 = time.time()
    cfg = json.loads(sys.argv[1])
    gh_tok, jid = os.environ.get('GITHUB_TOKEN', ''), cfg.get('job_id', '')
    my_c, my_f = cfg['my_c'][0], ('brush' if cfg['my_f']=='gyosho' else cfg['my_f'])
    opp_c, opp_f = cfg['opp_c'][0], ('brush' if cfg['opp_f']=='gyosho' else cfg['opp_f'])
    force = bool(cfg.get('force', False))
    ml, ol = F_MAP.get(my_f, my_f), F_MAP.get(opp_f, opp_f)
    p1_c, p2_c = combos(int(cfg['my_deg']), int(cfg['my_lv']), bool(cfg['my_zero']), cfg['my_spin']), combos(int(cfg['opp_deg']), int(cfg['opp_lv']), bool(cfg['opp_zero']), cfg['opp_spin'])
    db = json.load(open('db.json', encoding='utf-8')) if os.path.exists('db.json') else []
    ex = next((d for d in db if norm_my(d.get('my'))==norm_my(f'{my_c}（{ml}）') and d.get('opp_char')==opp_c and d.get('opp_font')==ol), None)
    done_h = {(h['sp'], round(float(h['pw']),2), int(h['ang'])): int(h.get('n',0)) for h in (ex.get('hands',[]) if (ex and not force) else [])}
    is_mirror = (my_c == opp_c and my_f == opp_f and p1_c == p2_c)
    tasks, seen_sym = [], set()
    for a in p1_c:
        sp1 = '左回転' if a['s']==1 else '右回転'
        if not force and done_h.get((sp1, round(float(a['p']),2), int(a['a'])), -1) >= len(p2_c): continue
        for b in p2_c:
            if is_mirror:
                k1, k2 = (a['s'], a['p'], a['a'], b['s'], b['p'], b['a']), (b['s'], b['p'], b['a'], a['s'], a['p'], a['a'])
                if k2 in seen_sym: continue
                seen_sym.add(k1)
            tasks.append((a, b))
    if not tasks: return
    W_CNT = 3 if len(tasks) >= 48 else (2 if len(tasks) >= 16 else 1)
    chunks = [tasks[k::W_CNT] for k in range(W_CNT)]
    st_obj = {'stop_num': None, 'done': False}
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl'])
        wt = asyncio.create_task(stop_watcher(jid, gh_tok, st_obj))
        res_all = await asyncio.gather(*[worker_loop(chunks[w], br, my_f, opp_f, my_c, opp_c, is_mirror, st_obj) for w in range(W_CNT)])
        st_obj['done'] = True; wt.cancel(); await br.close()
    logs = [x for sub in res_all for x in sub]
    stop_num = st_obj['stop_num']
    print(f"Turbo Finished: {len(logs)} battles in {time.time()-t0:.1f}s")
    if stop_num: close_issue(stop_num, gh_tok)
    if not logs: return
    def build_rows(raw, req_n, flip=False):
        rows = [{'sp':'左回転' if (x['s2'] if flip else x['s1'])==1 else '右回転','pw':round(float(x['p2'] if flip else x['p1']),2),'ang':int(x['a2'] if flip else x['a1']),'sp2':'左回転' if (x['s1'] if flip else x['s2'])==1 else '右回転','w':int((x['w']==1) if flip else (x['w']==0)),'l':int((x['w']==0) if flip else (x['w']==1)),'d':int(x['w'] is None)} for x in raw]
        nh = {}
        for (sp, pw, ang), g in pd.DataFrame(rows).groupby(['sp','pw','ang']):
            if len(g) < req_n and not stop_num: continue
            vl = round(g[g['sp2']=='左回転']['w'].mean()*100,1) if len(g[g['sp2']=='左回転']) else 0
            vr = round(g[g['sp2']=='右回転']['w'].mean()*100,1) if len(g[g['sp2']=='右回転']) else 0
            nh[(sp, round(float(pw),2), int(ang))] = {'sp':sp,'pw':round(float(pw),2),'ang':int(ang),'n':int(len(g)),'w':round(g['w'].mean()*100,1),'l':round(g['l'].mean()*100,1),'d':round(g['d'].mean()*100,1),'vl':vl,'vr':vr}
        return nh
    fwd_nh, rev_nh = build_rows(logs, len(p2_c), False), (build_rows(logs, len(p1_c), True) if not (my_c==opp_c and my_f==opp_f) else None)
    subprocess.run(['git', 'config', 'user.name', 'github-actions'], check=True)
    subprocess.run(['git', 'config', 'user.email', 'actions@github.com'], check=True)
    for attempt in range(40):
        subprocess.run(['git', 'reset', '--hard', 'HEAD'], check=False)
        subprocess.run(['git', 'pull', '--rebase', 'origin', 'main'], check=False)
        cur = json.load(open('db.json', encoding='utf-8')) if os.path.exists('db.json') else []
        def merge_one(dbl, nh, mc, ml, oc, ol):
            if not nh: return dbl
            mk = f'{mc}（{ml}）'
            pr = next((d for d in dbl if norm_my(d.get('my'))==norm_my(mk) and d.get('opp_char')==oc and d.get('opp_font')==ol), None)
            mg = {} if (not pr or force) else {(h['sp'], round(float(h['pw']),2), int(h['ang'])): h for h in pr.get('hands', [])}
            mg.update(nh)
            hl = sorted(mg.values(), key=lambda x:(x['w'], -x['l']), reverse=True)
            return [d for d in dbl if not (norm_my(d.get('my'))==norm_my(mk) and d.get('opp_char')==oc and d.get('opp_font')==ol)] + [{'my':mk,'opp_char':oc,'opp_font':ol,'total':sum(h['n'] for h in hl),'hands':hl}]
        cur = merge_one(cur, fwd_nh, my_c, my_lbl, opp_c, opp_lbl)
        if rev_nh: cur = merge_one(cur, rev_nh, opp_c, opp_lbl, my_c, my_lbl)
        json.dump(cur, open('db.json','w',encoding='utf-8'), ensure_ascii=False)
        subprocess.run(['git', 'add', 'db.json'], check=True)
        subprocess.run(['git', 'commit', '-m', f'Turbo Save ({len(logs)} battles, stopped={bool(stop_num)})'], check=False)
        if subprocess.run(['git', 'push', 'origin', 'main']).returncode == 0: return
        time.sleep(random.uniform(1.5, 6.0))
asyncio.run(main())
