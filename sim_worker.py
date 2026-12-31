import asyncio, json, os, sys, time, random, base64, subprocess, urllib.request, pandas as pd
from playwright.async_api import async_playwright

GAME_URL = "".join(["https://", "tsukuruum", ".", "pages", ".", "dev", "/games/moji-blade/"])
API_BASE = "".join(["https://", "api", ".", "github", ".", "com", "/repos/harukiwakatsuki-maker/Mojiblade-db/contents/"])
F_MAP = {'gothic':'ゴシック','mincho':'明朝体','pop':'POP体','gyosho':'行書体'}

def combos(deg, lv, zero, spin):
    cnt = max(1, round(360 / deg))
    angs = sorted(list({int((round(-180 + k * (360 / cnt)) + 359) % 360 - 179) for k in range(cnt)}))
    pows = ([0.0] if lv==1 else [0.0]+[round(0.2+0.8*(i/(lv-2)),2) if lv>2 else 1.0 for i in range(lv-1)]) if zero else ([1.0] if lv==1 else [round(0.2+0.8*(i/(lv-1)),2) for i in range(lv)])
    spins = [1,-1] if spin=='both' else ([1] if spin=='left' else [-1])
    return [{'a':0,'p':0.0,'s':s} if p==0.0 else {'a':a,'p':p,'s':s} for s in spins for p in pows for a in ([0] if p==0.0 else angs)]

def norm_my(s):
    return str(s).replace(' ', '').replace('(', '（').replace(')', '）')

def check_stop(jid, tok):
    if not jid or not tok: return False
    try:
        urllib.request.urlopen(urllib.request.Request(API_BASE + f'stop/{jid}.flag?t={int(time.time())}', headers={'Authorization':'token '+tok,'Accept':'application/vnd.github.v3+json'}), timeout=5)
        return True
    except Exception: return False

def push_stat(jid, tok, d):
    if not jid or not tok: return
    try:
        u = API_BASE + f'status/{jid}.json'
        hd = {'Authorization':'token '+tok,'Accept':'application/vnd.github.v3+json'}
        sha = None
        try: sha = json.loads(urllib.request.urlopen(urllib.request.Request(u+f'?t={int(time.time())}', headers=hd), timeout=5).read()).get('sha')
        except Exception: pass
        bd = {'message':f'prog {jid}','content':base64.b64encode(json.dumps(d).encode()).decode()}
        if sha: bd['sha'] = sha
        urllib.request.urlopen(urllib.request.Request(u, data=json.dumps(bd).encode(), headers=hd, method='PUT'), timeout=8)
    except Exception: pass

async def main():
    cfg = json.loads(sys.argv[1])
    tok, jid = os.environ.get('GITHUB_TOKEN',''), cfg.get('job_id','')
    my_c, my_f, opp_c, opp_f, force = cfg['my_c'][0], cfg['my_f'], cfg['opp_c'][0], cfg['opp_f'], bool(cfg.get('force',False))
    ml, ol = F_MAP.get(my_f,my_f), F_MAP.get(opp_f,opp_f)
    p1_c, p2_c = combos(int(cfg['my_deg']),int(cfg['my_lv']),bool(cfg['my_zero']),cfg['my_spin']), combos(int(cfg['opp_deg']),int(cfg['opp_lv']),bool(cfg['opp_zero']),cfg['opp_spin'])
    db = json.load(open('db.json',encoding='utf-8')) if os.path.exists('db.json') else []
    ex = next((d for d in db if norm_my(d.get('my'))==norm_my(f'{my_c}（{ml}）') and d.get('opp_char')==opp_c and d.get('opp_font')==ol), None)
    done_h = {(h['sp'],round(float(h['pw']),2),int(h['ang'])):int(h.get('n',0)) for h in (ex.get('hands',[]) if (ex and not force) else [])}
    tasks = [(a,b) for a in p1_c if (force or done_h.get(('左回転' if a['s']==1 else '右回転',round(float(a['p']),2),int(a['a'])),-1)<len(p2_c)) for b in p2_c]
    tot = len(tasks)
    if not tot: push_stat(jid,tok,{'status':'done','done':0,'total':0}); return
    push_stat(jid,tok,{'status':'running','done':0,'total':tot,'ts':time.time()})
    logs, stopped, last_t = [], False, time.time()
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl'])
        pg = await (await br.new_context()).new_page()
        await pg.goto(GAME_URL, wait_until='domcontentloaded'); await asyncio.sleep(1.5)
        await pg.evaluate(f"async()=>{{window.requestAnimationFrame=()=>0;const{{GlyphLibrary}}=await import('/games/moji-blade/glyph.js?v=1.1.9');const{{Battle,initPhysics,canonicalRankedActions}}=await import('/games/moji-blade/physics.js');await initPhysics();const m=await GlyphLibrary.load('{my_f}'),o=await GlyphLibrary.load('{opp_f}');window._sim={{Battle,canonicalRankedActions,p1:m.get({json.dumps(my_c)},'mixed'),p2:o.get({json.dumps(opp_c)},'mixed')}};}}")
        for i in range(0, tot, 8):
            if check_stop(jid, tok): stopped = True; break
            jp = json.dumps([{'a1':a['a'],'p1':a['p'],'s1':a['s'],'a2':b['a'],'p2':b['p'],'s2':b['s']} for a,b in tasks[i:i+8]])
            logs.extend(await pg.evaluate(f"()=>{{const{{Battle,canonicalRankedActions,p1,p2}}=window._sim;return {jp}.map(m=>{{const b=new Battle([p1,p2],undefined,{{stageId:'standard',timeLimit:45,topSize:1,faceOpponent:true}});b.faceOpponent();b.launchPair(canonicalRankedActions([{{angle:m.a1*Math.PI/180,power:m.p1,spinDirection:m.s1}},{{angle:m.a2*Math.PI/180,power:m.p2,spinDirection:m.s2}}]));let st=0;while(!b.result&&st<2700){{b.advance(1/60);st++;b.events.splice(0);}}const r=b.result||{{winner:null}};b.dispose();return{{s1:m.s1,p1:m.p1,a1:m.a1,s2:m.s2,p2:m.p2,a2:m.a2,w:r.winner}};}});}}"))
            if time.time()-last_t>=6.0 or len(logs)>=tot: push_stat(jid,tok,{'status':'running','done':len(logs),'total':tot,'ts':time.time()}); last_t=time.time()
        await br.close()

    def build_rows(raw, flip=False):
        if not raw: return {}
        rows = [{'sp':'左回転' if (x['s2'] if flip else x['s1'])==1 else '右回転','pw':round(float(x['p2'] if flip else x['p1']),2),'ang':int(x['a2'] if flip else x['a1']),'sp2':'左回転' if (x['s1'] if flip else x['s2'])==1 else '右回転','w':int((x['w']==1) if flip else (x['w']==0)),'l':int((x['w']==0) if flip else (x['w']==1)),'d':int(x['w'] is None)} for x in raw]
        nh = {}
        for (sp, pw, ang), g in pd.DataFrame(rows).groupby(['sp','pw','ang']):
            if len(g) < len(p2_c) and not stopped: continue
            vl = round(g[g['sp2']=='左回転']['w'].mean()*100,1) if len(g[g['sp2']=='左回転']) else 0
            vr = round(g[g['sp2']=='右回転']['w'].mean()*100,1) if len(g[g['sp2']=='右回転']) else 0
            nh[(sp, round(float(pw),2), int(ang))] = {'sp':sp,'pw':round(float(pw),2),'ang':int(ang),'n':int(len(g)),'w':round(g['w'].mean()*100,1),'l':round(g['l'].mean()*100,1),'d':round(g['d'].mean()*100,1),'vl':vl,'vr':vr}
        return nh

    fwd_nh, rev_nh = build_rows(logs, False), (build_rows(logs, True) if not (my_c==opp_c and my_f==opp_f) else None)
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
        if jid:
            for fp in [f'status/{jid}.json', f'stop/{jid}.flag']:
                if os.path.exists(fp): os.remove(fp)
        subprocess.run(['git', 'add', '-A'], check=True)
        subprocess.run(['git', 'commit', '-m', f'Save {jid} ({len(logs)}/{tot})'], check=False)
        if subprocess.run(['git', 'push', 'origin', 'main']).returncode == 0: return
        time.sleep(random.uniform(1.5, 6.5))
    raise RuntimeError('Push failed')

asyncio.run(main())
