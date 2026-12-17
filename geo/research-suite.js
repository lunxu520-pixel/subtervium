"use strict";
// Adapters share a record schema, never a cross-domain score.
globalThis.ResearchSuite=(()=>{
 const base=new URL(".",document.currentScript.src);
 const drivers={ResearchDiscovery,ResearchInference,ResearchEnergy};
 const models=Object.assign({},...Object.values(drivers).map(d=>d.models));
 const examples={
   discovery:"相同预算下，三维联合盲勘能同时改善渗透率和留井压降预测吗？|Can a joint 3D survey improve permeability and unseen pressure at equal cost?",
   bayes:"贝叶斯反演能否改善抽水试验留井预测？|Does Bayesian inversion improve held-out pumping test predictions?",
   pinn:"二维 PINN 与有限差分的压力误差有何不同？|How does 2D PINN pressure error compare with finite differences?",
   geothermal:"地热储层的热流固反馈如何影响产出温度？|How does THM feedback affect geothermal outlet temperature?",
   ccus:"注入浓度加倍会使溶解 CO₂ 库存加倍吗？|Does doubling injection concentration double dissolved CO₂ inventory?"
 };
 const rules=[
   ["ccus",/ccus|ccs\b|co[₂2]|二氧化碳|碳封存|溶解碳/i],
   ["pinn",/pinn|physics[- ]informed|物理信息|物理神经|神经网络/i],
   ["discovery",/盲勘|勘探预算|联合观测|联合盲|三维联合|blind survey|joint (3d )?survey|exploration budget/i],
   ["bayes",/贝叶斯|抽水试验|抽水实验|后验分布|bayes|theis|pumping test/i],
   ["geothermal",/地热|热流固|热突破|热储|geothermal|thermal breakthrough|\bthm\b/i]
 ];
 const classify=q=>{
   const matched=rules.filter(([,r])=>r.test(q)).map(([k])=>k);
   return matched.length?{domain:matched.length===1?matched[0]:null,matches:matched,focus:0}:ResearchNotes.classify(q);
 };
 const local=(s,en)=>{const a=String(s??"").split("|");return a[+en]??a[0]};
 const defaults=domain=>({domain,...Object.fromEntries(models[domain].fields.map(([k,,,v])=>[k,v]))});
 const outcome=(v,en)=>local(v===true?"本组未证伪|Not falsified here":v===false?"发现反例|Counterexample":"证据不足|Inconclusive",en);
 function protocol(r,en){
   const l=s=>local(s,en),d=r.spec||models[r.p.domain];
   return {
     hypotheses:d.claims.map((h,i)=>({
       ...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,l(v)])),id:"H"+(i+1),
       verdict:r.rows?outcome(r.verdicts[i],en):""
     })),
     methods:[l(d.scope),l(d.law)],
     reviews:(r.reviews||[]).map(l),refs:d.refs
   };
 }
 function normalize(rec,data){
   if(!Array.isArray(data.rows)||!Array.isArray(data.columns)||!data.rows.length||
      !Array.isArray(data.verdicts)||data.verdicts.length!==rec.spec.claims.length||
      !Array.isArray(data.reviews)||data.reviews.length!==5||!Array.isArray(data.checks))throw Error("Incomplete experiment protocol");
   const {rows,columns,plot,checks,verdicts,reviews}=data;
   const ids=new Set();
   for(const row of rows){
     if(ids.has(row.id))throw Error("Duplicate trial: "+row.id);
     ids.add(row.id);
     if(!row.error&&(!row.values||columns.some(([k])=>row.values[k]!==null&&!Number.isFinite(row.values[k])))){
       row.error="Nonfinite or missing output · "+row.id;
       row.values={};
       verdicts.fill(null);
     }
   }
   return {columns,rows,plot,checks,verdicts,reviews,stats:{failed:rows.filter(r=>r.error).length}};
 }
 const lazy=new Map();
 function load(name){
   if(!lazy.has(name))lazy.set(name,new Promise((resolve,reject)=>{
     const script=document.createElement("script");script.src=new URL(name,base);
     script.onload=resolve;script.onerror=()=>{lazy.delete(name);reject(Error("Unable to load "+name))};
     document.head.append(script);
   }));
   return lazy.get(name);
 }
 async function prepare(p){
   if(!models[p.domain])return {source:ResearchBuild.task,payload:p};
   const key=Object.keys(drivers).find(k=>Object.hasOwn(drivers[k].models,p.domain));
   const discovery=p.domain==="discovery";
   await load(discovery?"discovery-prior.js":"worker.js");
   const driver=ResearchBuild.drivers[key];
   const runner=`\n;onmessage=({data:{p,prior}})=>{try{
     if(prior)globalThis.discoveryPrior=prior;
     if(globalThis.GeoLab)GeoLab.progress=()=>{};
     const result=${key}.run(p,(done,total)=>postMessage({done,total}));
     postMessage({result});
   }catch(e){postMessage({error:String(e.message||e)})}};`;
   return {source:[discovery?ResearchBuild.discoveryBase:globalThis.geoWorker,driver,runner].join("\n;\n"),
     payload:{p,prior:discovery?globalThis.discoveryPrior:null}};
 }
 const roleNames=["理论物理|Physics","数值计算|Numerics","石油工程|Petroleum","地球物理|Geophysics","统计学|Statistics"];
 function csv(r){
   const q=x=>'"'+String(x??"").replaceAll('"','""')+'"';
   const head=["revision","run_id","domain","trial","configuration","trial_settings",...(r.columns||[]).map(([k,,u])=>k+(u?" ["+u+"]":"")),"failure"];
   const rows=(r.rows||[{id:"batch",error:r.error}]).map(row=>[r.revision,r.id,r.p.domain,row.id,JSON.stringify(r.p),JSON.stringify(row.params||{}),
     ...(r.columns||[]).map(([k])=>row.error?null:row.values[k]),row.error]);
   return [head,...rows].map(a=>a.map(q).join(",")).join("\r\n");
 }
 const safe=s=>String(s??"").replace(/[<>[\]!*`_\\|#$]/g,c=>"\\"+c).replace(/[\n\r]+/g," ");
 function markdown(r,en){
   const l=s=>local(s,en),d=r.spec,u=r.protocol[en?"en":"zh"];
   const parts=["# Subtervium · "+l(d.name),l("合成实验 · 非现场资料|Synthetic experiment · no field measurements"),
     "> "+safe(r.question),r.date+" · "+r.id,"SHA-256 "+r.revision,...u.methods,
     ...d.fields.map(([k,n,unit])=>l(n)+" ("+k+") = "+r.p[k]+" "+unit),
     ...u.hypotheses.flatMap(h=>["## "+h.id+" · "+h.claim,"**"+h.verdict+"** "+h.basis,h.x+" → "+h.y,h.condition,h.design,l("反例|Challenge")+" · "+h.counter])];
   if(r.error)parts.push("## ERROR",safe(r.error));
   else{
     const cell=a=>"| "+a.map(safe).join(" | ")+" |";
     const head=["Trial",...r.columns.map(([k,n,u])=>l(n)+" ["+k+"] "+u),"Log"];
     parts.push("## "+l("实验结果|Trials"),[cell(head),cell(head.map(()=>"---")),...r.rows.map(row=>cell([row.id,...r.columns.map(([k])=>row.error?"—":ResearchNotes.fmt(row.values[k])),row.error]))].join("\n"));
     const lines=[];
     for(const k of r.plot.ys){
       const vals=r.rows.map(v=>v.error?null:v.values[k]).filter(Number.isFinite);
       if(!vals.length)continue;
       const lo=Math.min(...vals),hi=Math.max(...vals);
       lines.push(k+"  "+vals.map(x=>"▁▂▃▄▅▆▇█"[Math.round(7*(x-lo)/(hi-lo||1))]).join("")+"  ["+ResearchNotes.fmt(lo)+", "+ResearchNotes.fmt(hi)+"]");
     }
     if(lines.length)parts.push(l("按行序，各列独立缩放|In row order, scaled per series"),"~~~text\n"+lines.join("\n")+"\n~~~");
     parts.push("## "+l("检验|Checks"),...r.checks.map(c=>l(c.label)+" · "+outcome(c.pass,en)+" · "+l(c.detail)),
       ...u.reviews.flatMap((v,i)=>["### "+l(roleNames[i]),v]));
   }
   parts.push("## "+l("参考资料|References"),...d.refs.map(([n,url])=>"["+l(n)+"]("+url+")"));
   return parts.join("\n\n");
 }
 function notebook(r,en){
   // User and experiment text stay in data literals. Never construct code from question text.
   const data={p:r.p,revision:r.revision,rows:r.rows||[],error:r.error,plot:r.plot,verdicts:r.verdicts};
   const code=`import math, json, statistics
run = json.loads(${JSON.stringify(JSON.stringify(data))})
print(run['p'], run['revision'])
if 'error' in run:
    print(run['error'])
for row in run['rows']:
    if row.get('error'):
        print(row['id'], row['error'])
    else:
        assert all(v is None or math.isfinite(v) for v in row['values'].values())
for key in run.get('plot', {}).get('ys', []):
    column = [row['values'][key] for row in run['rows'] if not row.get('error') and row['values'].get(key) is not None]
    if column:
        print(key, 'n, min, median, max', len(column), min(column), statistics.median(column), max(column))

# Independent verdict audit from the recorded numerical outputs, without refitting.
if run['rows'] and all(not row.get('error') for row in run['rows']):
    v = [row['values'] for row in run['rows']]
    p = run['p']
    if p['domain'] == 'bayes':
        b = v[-1]
        assert all(abs(a['mass'] - 1) < 1e-8 for a in v)
        checks = [all(a['bayes'] < a['ls'] for a in v),
                  b['tLo'] <= p['T'] <= b['tHi'] and b['sLo'] <= p['S'] <= b['sHi']]
    elif p['domain'] == 'pinn':
        ratios = [a['fd']/a['fine'] for a in v if a['fine'] > 1e-12]
        checks = [all(a['pinn'] < a['fd'] for a in v),
                  all(3.8 <= x <= 4.2 for x in ratios) if len(ratios)==len(v) else None]
    elif p['domain'] == 'discovery':
        assert all(a['sites']==139 and a['costP']==a['costJ']==90 for a in v)
        delta = lambda name: sum(a[name+'J'] - a[name+'P'] for a in v)/len(v)
        subset = [a for a in v if a['uJ'] < a['uP']]
        checks = [delta('p') < 0, all(a['kJ'] < a['kP'] for a in subset) if subset else None, delta('t') < 0]
        print('Paired changes (J-P):', {k:delta(k) for k in ('p','k','t')})
    else:
        groups = [[a for a in v if a[key] is not None] for key in ('base','grid','time')]
        assert all(len(g)==5 for g in groups)
        if p['domain'] == 'geothermal':
            effect = abs(groups[0][-1]['T']-groups[0][0]['T'])
            shift = max(abs(g[-1]['T']-groups[0][-1]['T']) for g in groups[1:])
            checks = [min(b['T']-a['T'] for g in groups for a,b in zip(g,g[1:])) > 1e-6, effect>shift]
            print('Feedback and discretization shifts (K):', effect, shift)
        else:
            ratio = lambda a:a['M']/a['cin']
            changes = lambda f:[abs(f(a)/f(g[0])-1) for g in groups if f(g[0])>0 for a in g[1:]]
            def invariant(f):
                diffs = changes(f)
                return False if any(d>1e-8 for d in diffs) else True if len(diffs)==12 else None
            checks = [invariant(ratio), invariant(lambda a:a['E']), max(a['Mout']/a['Min'] for a in v)<=1e-6]
            print('Peak relative tracer closure:',max(abs(a['Min']-a['Mout']-a['M'])/a['Min'] for a in v))
    assert checks == run['verdicts'], (checks,run['verdicts'])
    print('Verified hypothesis verdicts:', checks)
else:
    print('Incomplete batch. No aggregate verdict audit.')
`;
   return JSON.stringify({nbformat:4,nbformat_minor:5,metadata:{kernelspec:{name:"python3",display_name:"Python 3",language:"python"}},
     cells:[{id:"report",cell_type:"markdown",metadata:{},source:markdown(r,en)},
       {id:"summary",cell_type:"code",metadata:{},outputs:[],execution_count:null,source:code}]},null,2);
 }
 return {models,examples,classify,local,defaults,protocol,normalize,prepare,outcome,roleNames,csv,markdown,notebook};
})();
