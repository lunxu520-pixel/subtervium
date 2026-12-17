"use strict";
(function(){
 const {register,check,section:S,file,bound,avg,sum}=Eng;
 const names=[["DEPT","DEPTH","MD"],["GR","GAM","GRC"],["RT","ILD","LLD","RDEP"],["RHOB","DEN","RHOZ"],["NPHI","TNPH","NEUT"],["DT","DTC","AC"]];
 function logs(text){
   const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith("#"));
   const las=lines.some(s=>/^~[vVcC]/.test(s));let missing=-999.25,section="",columns=[],raw=[],version=false;
   if(las){
     for(const line of lines){
       if(line[0]==="~"){section=line[1]?.toUpperCase();continue;}
       if(section==="V"&&/^VERS\s*\.\s*2(\.0*)?\s*(:|$)/i.test(line))version=true;
       if(section==="V"&&/^WRAP\s*\.\s*YES/i.test(line))throw Error("WRAP.NO only / 仅支持非折行 LAS");
       if(section==="W"&&/^NULL\s*\./i.test(line))missing=Number(line.split(":")[0].replace(/^NULL\s*\./i,"").trim());
       if(section==="C"){const m=line.match(/^([^\s.]+)\s*\.\s*([^\s:]*)/);check(m,"LAS curve");columns.push([m[1].toUpperCase(),m[2].toUpperCase()]);}
       if(section==="A")raw.push(line.split(/\s+/));
     }
     check(version,"LAS 2.0 required / 仅支持 LAS 2.0");
   }else{
     columns=(lines.shift()||"").split(/[,;\t]/).map(s=>[s.trim().toUpperCase(),""]);raw=lines.map(s=>s.split(/[,;\t]/));
   }
   const idx=names.map(a=>columns.findIndex(c=>a.includes(c[0])));check(idx.every(i=>i>=0)&&raw.length>=2&&raw.length<=10000,"DEPT,GR,RT,RHOB,NPHI,DT · 2–10000");
   const units=idx.map(i=>columns[i][1]);
   const allowed=[["M","FT","F"],["GAPI","API"],["OHMM","OHM.M","OHM-M","OHM_M"],["G/C3","G/CC","G/CM3","KG/M3"],["V/V","V/VOL","DEC","PU","%","PCT"],["US/FT","US/F","US/M","USEC/FT"]];
   units.forEach((u,i)=>check(!u||allowed[i].includes(u),"Unit / 单位 "+names[i][0]+" "+u));
   const mult=[/^F/.test(units[0])?.3048:1,1,1,units[3]==="KG/M3"?.001:1,["PU","%","PCT"].includes(units[4])?.01:1,units[5]==="US/M"?.3048:1];
   const out=raw.map((a,i)=>{
     check(a.length===columns.length,"Data columns / 列数 "+(i+1));
     const v=idx.map((j,k)=>a[j].trim()&&Number.isFinite(+a[j])&&+a[j]!==missing?+a[j]*mult[k]:null);
     check(v[0]!==null&&v[0]>=0,"Invalid depth / 深度无效");return v;
   });
   if(out[0][0]>out.at(-1)[0])out.reverse();
   check(out.every((a,i)=>!i||a[0]>out[i-1][0]),"Depth must be monotone / 深度须严格单调");return out;
 }
 Eng.logs=logs;
 const demo="DEPT,GR,RT,RHOB,NPHI,DT\n2400,118,3,2.52,0.29,91\n2401,105,3,2.5,0.32,93\n2402,55,7,2.32,0.22,83\n2403,40,25,2.26,0.21,85\n2404,36,44,2.21,0.2,88\n2405,28,67,2.18,0.12,89\n2406,29,70,2.15,0.1,90\n2407,37,30,2.22,0.22,87\n2408,50,12,2.26,0.24,86\n2409,40,1.5,2.25,0.23,86\n2410,46,2,2.29,0.24,85\n2411,95,4,2.5,0.31,94\n2412,130,2,2.57,0.34,95";
 register("logs","测井联合解释|Well Logging Interpretation Lab",[
 ["clean",25,0,200,"API","洁净端 GR|Clean GR"],["shale",120,5,350,"API","泥岩端 GR|Shale GR"],["rw",.08,.001,10,"Ω·m","地层水电阻率|Rw at formation T"],["a",1,.1,3,"–","曲折系数 a|Tortuosity a"],["m",2,1,4,"–","胶结指数|Cementation m"],["n",2,1,4,"–","饱和度指数|Saturation n"],["matrix",2.65,2.3,3.1,"g/cm³","骨架密度|Matrix density"],["fluid",1,.6,1.3,"g/cm³","流体密度|Fluid density"],["cut",.12,.01,.5,"–","有效孔隙下限|Minimum φe"],["water",.55,.05,1,"–","含水上限|Maximum Sw"],["gap",2,.05,100,"m","最大采样间隔|Max spacing"],file("data","LAS 2.0 或 CSV · DEPT, GR, RT, RHOB, NPHI, DT|LAS 2.0 or CSV · DEPT, GR, RT, RHOB, NPHI, DT",demo)],
 "Vsh=clip[(GR−GRmin)/(GRmax−GRmin)] · φD=(ρma−ρb)/(ρma−ρf) · φS=(DT−55.5)/(189−55.5) · φe=(φD+φN)(1−Vsh)/2 · Sw=(aRw/Rtφeᵐ)^(1/n)",
 "CSV 固定 m、API、Ω·m、g/cm³、体积分数、μs/ft。LAS 2.0 非折行，空单位按 CSV。声波采用砂岩与水示例端点。泥质体积分数超过 0.35 不算净层；密度孔隙度高于中子 0.08 为气层提示。Archie 仅适于洁净粒间孔隙，油气水和岩性为候选。按相邻点半间距累计测深厚度，缺口不跨接。|CSV uses m, API, Ω·m, g/cm³, fraction, μs/ft. Unwrapped LAS 2.0, blank units assume CSV units. Sandstone and water sonic endpoints. Vsh above 0.35 excluded. Density minus neutron porosity above 0.08 flags possible gas. Archie assumes clean intergranular rock. Half-interval MD thickness excludes gaps. Lithology and fluids are hypotheses.","logs las sonic",c=>{
   check(c.shale>c.clean,"GRsh > GRclean");const data=logs(c.data);let net=0,gross=0,bad=0,coverage=0;
   const rows=data.map(([d,gr,rt,rho,n,dt],i)=>{
     const adjacent=[data[i-1],data[i+1]].filter(Boolean).map(a=>Math.abs(a[0]-d)),h=sum(adjacent.filter(x=>x<=c.gap))/2;
     const flags=[];if(adjacent.some(x=>x>c.gap))flags.push("GAP");
     if([gr,rt,rho,n,dt].includes(null)||gr<0||!(rt>0&&rho>=1.4&&rho<=3.2&&n>=-.15&&n<=.65&&dt>=35&&dt<=250)){
       bad++;return [d,gr,rt,rho,n,dt,null,null,null,null,null,0,"?","?","QC / NULL"];
     }
     const sh=bound((gr-c.clean)/(c.shale-c.clean)),pd=(c.matrix-rho)/(c.matrix-c.fluid),ps=(dt-55.5)/133.5,phi=bound((pd+n)*(1-sh)/2),sat=phi>0?(c.a*c.rw/(rt*phi**c.m))**(1/c.n):null,sw=sat===null?null:bound(sat);
     if(sat>1)flags.push("Sw>1");if(Math.abs(pd-ps)>.12)flags.push("Δφ");if(pd<0||pd>.55)flags.push("ρ");
     const reservoir=sh<=.35&&phi>=c.cut&&pd>=0&&pd<=.55,oil=reservoir&&sw<=c.water;
     const rock=sh>.5?"泥岩候选|Shale?":sh>.2?"泥质砂岩|Shaly sand":"砂岩候选|Sand?",fluid=!reservoir?"非储层|Non-pay":!oil?"水?|Water?":pd-n>.08?"气?|Gas?":"油?|Oil?";
     gross+=reservoir?h:0;net+=oil?h:0;coverage+=h;if(flags.length)bad++;
     return [d,gr,rt,rho,n,dt,sh,pd,ps,phi,sw,oil?h:0,rock,fluid,flags.join(" ")||"OK"];
   });
   return {metrics:[["有效覆盖|Coverage",coverage,"m"],["净储层|Net reservoir",gross,"m"],["净油气层|Net pay",net,"m"],["需核查点|Review",bad]],tables:[S("多轨解释|Log tracks",["MD@m","GR@API","Rt@Ω·m","RHOB@g/cm³","NPHI","DT@μs/ft","Vsh","φD","φS","φe","Sw","Pay@m","岩性|Rock","流体|Fluid","QC"],rows)]};
 });
})();
