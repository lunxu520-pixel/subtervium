"use strict";
(()=>{
 const {add,constants:C,table,map,solve}=GeoLab,{arr,check,sum}=Eng;
 // Constant-strain triangles. Eliminate both displacement components on the rim.
 // Plane strain with tensile stress positive, MPa, m, unit out-of-plane thickness.
 function elastic(n,dx,dy,E,nu){
   const mu=E/(2*(1+nu)),lambda=E*nu/((1+nu)*(1-2*nu)),K=lambda+2*mu/3;
   const dim=2*(n-1)**2,entries=[],triangles=[],area=dx*dy/2;
   function element(cell,verts){
     const B=[];
     for(const [x,y,gx,gy] of verts){
       const k=x*y===0||x===n||y===n?-2:2*((y-1)*(n-1)+x-1);
       B.push([k,gx,0,gy],[k+1,0,gy,gx]);
     }
     for(const [i,a,b,c] of B)if(i>=0)for(const [j,d,e,f] of B)if(j>=0)
       entries.push([i,j,area*(lambda*(a+b)*(d+e)+2*mu*(a*d+b*e)+mu*c*f)]);
     triangles.push({cell,B});
   }
   const a=1/dx,b=1/dy;
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     element(j*n+i,[[i,j,-a,0],[i+1,j,a,-b],[i+1,j+1,0,b]]);
     element(j*n+i,[[i,j,0,-b],[i+1,j+1,a,0],[i,j+1,-a,b]]);
   }
   const A=solve.csr(dim,entries);
   function displace(load){
     const rhs=new Float64Array(dim);
     for(const {cell,B} of triangles)for(const [k,x,y] of B)if(k>=0)rhs[k]+=area*load[cell]*(x+y);
     const {x:u,residual}=A.spd(rhs);
     const eps=Array(n*n).fill(0),sx=eps.slice(),sy=eps.slice(),tau=eps.slice();
     for(const {cell,B} of triangles){
       let ex=0,ey=0,shear=0;
       for(const [k,x,y,g] of B)if(k>=0){ex+=x*u[k];ey+=y*u[k];shear+=g*u[k]}
       const iso=lambda*(ex+ey)-load[cell];
       eps[cell]+=(ex+ey)/2;sx[cell]+=(2*mu*ex+iso)/2;
       sy[cell]+=(2*mu*ey+iso)/2;tau[cell]+=mu*shear/2;
     }
     const norm=Math.sqrt(rhs.reduce((s,x)=>s+x*x,0));
     return {u,eps,sx,sy,tau,residual:residual/Math.max(1,norm)};
   }
   return {displace,K};
 }
 // Temperature measured relative to the inlet. Flux is outward on each face.
 // C, Cw in J/m³/K, liquid volumes in m³/d, step in days.
 function transport(v,f,old,dt){
   const {dx,dy,nx:n}=f.g,cap=(1-v.phi)*v.cr*1e6+v.phi*C.water;
   const storage=cap*dx*dy*v.h/dt,conduct=v.lambda*C.day*v.h;
   const gx=conduct*dy/dx,gy=conduct*dx/dy;
   const stencils=f.flux.map(([w,e,s,north],i)=>{
     const neighbours=[];let diag=storage;
     const face=(q,k,g)=>{
       diag+=g+Math.max(q,0)*C.water;
       neighbours.push([k,g+Math.max(-q,0)*C.water]);
     };
     if(i%n)face(-w,i-1,gx);else diag+=2*gx;
     if(i%n<n-1)face(e,i+1,gx);else diag+=C.water*e;
     if(i>=n)face(-s,i-n,gy);
     if(i<n*(n-1))face(north,i+n,gy);
     return {diag,neighbours};
   });
   const temp=old.slice();
   let change=Infinity,it=0;
   while(change>1e-9&&it<800){
     change=0;it++;
     for(let i=0;i<temp.length;i++){
       const {diag,neighbours}=stencils[i];let rhs=storage*old[i];
       for(const [j,w] of neighbours)rhs+=w*temp[j];
       const x=rhs/diag;change=Math.max(change,Math.abs(x-temp[i]));temp[i]=x;
     }
   }
   check(change<=1e-9,"TH · Gauss–Seidel > 800");
   let adv=0,cond=0;
   for(let j=0;j<n;j++){
     adv+=f.flux[(j+1)*n-1][1]*temp[(j+1)*n-1];cond+=2*gx*temp[j*n];
   }
   const out=C.water*adv;
   return {temp,Tout:v.Tin+adv/f.Qout,MW:out/C.day/1e6,
     closure:Math.abs(storage*(sum(temp)-sum(old))+out+cond)/(storage*n*n*(v.Ti-v.Tin)),it};
 }
 function simulate(v,n=v.n,m=v.m,save=true,progress,observe){
   check(v.Ti>v.Tin&&v.p0>v.p1,"T₀ > Tin · Pw > Pe");
   const dt=v.years*365.25/m,dx=v.L/n,dy=v.H/n;
   const mech=elastic(n,dx,dy,v.E*1000,v.nu);
   const config={...v,q:0,xi:0,yi:0,xp:0,yp:0};
   let flow=GeoLab.flow(config,n),temp=Array(n*n).fill(v.Ti-v.Tin);
   const base=flow.perm,initialQ=flow.Qout;
   let energy=0,cumulative=0,worstF=0,worstM=0,peak=0;
   const frames=[],rows=[];
   for(let j=0;j<=m;j++){
     const out=j?transport(v,flow,temp,dt):{temp,Tout:v.Ti,MW:C.water*flow.Qout*(v.Ti-v.Tin)/C.day/1e6,closure:0,it:0};
     temp=out.temp;energy+=out.closure;if(j)cumulative+=out.MW*dt*.024;
     const load=temp.map((z,i)=>v.alpha*(flow.p[i]-v.p1)+3*mech.K*v.beta*1e-6*(z+v.Tin-v.Ti));
     const rock=mech.displace(load);
     worstF=Math.max(worstF,flow.residual);worstM=Math.max(worstM,rock.residual);
     const disp=rock.u.reduce((max,u,k)=>k%2?Math.max(max,Math.hypot(u,rock.u[k-1])):max,0);
     peak=Math.max(peak,disp);
     const strain=rock.eps.map(z=>z*1e6);
     rows.push([j*dt/365.25,out.Tout,flow.Qout,out.MW,cumulative,disp*1000,Math.min(...strain),Math.max(...strain),out.it]);
     if(save)frames.push([temp.map(x=>x+v.Tin),flow.p,strain,rock.sx,flow.perm,flow.u.map(p=>Math.hypot(...p))]);
     observe?.(j,flow,out,dt);
     if(j<m&&v.gamma>0){
       // Explicit staggered split: the next interval sees the last strain.
       const next=base.map((x,i)=>x*Math.exp(v.gamma*rock.eps[i]));
       check(next.every((x,i)=>x/base[i]>.1&&x/base[i]<10),"k/k₀ ∉ (0.1,10)");
       flow=GeoLab.flow(config,n,next);
     }
     if(progress)progress(j+1,m+1);
   }
   return {rows,frames,energy,worstF,worstM,peak,initialQ,last:rows.at(-1)};
 }
 Object.assign(GeoLab,{elastic,transport,thm:simulate});
 add("thm","二维热流固|2D THM|二次元熱水力学連成|THM 2D",[
   ["n",10,6,16,"int","每边网格数|Cells per side|一辺のセル数|Mailles par côté"],["m",24,8,72,"int","时间步|Time steps|時間ステップ|Pas de temps"],
   ["years",12,.1,35,"yr","时长|Duration|期間|Durée"],
   ["L",400,100,800,"m","长度|Length|長さ|Longueur"],["H",280,100,800,"m","宽度|Width|幅|Largeur"],["h",15,2,60,"m","厚度|Thickness|層厚|Épaisseur"],
   ["p0",24,2,60,"MPa","西侧压力|West pressure|西側圧力|Pression ouest"],["p1",21,1,50,"MPa","东侧及参考压力|East and reference pressure|東側・基準圧力|Pression est et référence"],
   ["k",100,5,600,"mD","基质渗透率|Permeability|浸透率|Perméabilité"],["ratio",.18,.05,5,"–","透镜体渗透率比|Lens contrast|浸透率比|Contraste de lentille"],
   ["mu",.6,.2,5,"mPa·s","黏度|Viscosity|粘度|Viscosité"],["phi",.18,.02,.5,"–","孔隙度|Porosity|孔隙率|Porosité"],
   ["Ti",150,40,250,"°C","初温|Initial temperature|初期温度|Température initiale"],["Tin",50,5,180,"°C","西侧入口温度|West inlet|流入温度|Température ouest"],
   ["lambda",2.8,.2,7,"W/(m·K)","导热率|Conductivity|熱伝導率|Conductivité"],["cr",2.3,1,4,"MJ/(m³·K)","岩石体积热容|Rock heat capacity|岩石体積熱容量|Capacité de la roche"],
   ["E",20,5,80,"GPa","杨氏模量|Young modulus|ヤング率|Module de Young"],["nu",.24,.05,.4,"–","Poisson ν"],["alpha",.8,0,1,"–","Biot α"],
   ["beta",9,0,20,"µ/K","线膨胀系数|Thermal expansion|線膨張係数|Dilatation"],
   ["gamma",120,0,350,"–","应变反馈系数|Strain feedback|ひずみ感度|Sensibilité à la déformation"]
 ],"∇·v = 0, v = −k∇p/μ, C∂T/∂t + ∇·(Cw vT − λ∇T) = 0\n∇·σ = 0, σ = 2Gε + [λₗ tr ε − α(p−Pe) − 3Kβ(T−T₀)] I\nkⁿ⁺¹ = k₀ exp(γ tr εⁿ)",
 "二维平面应变，拉为正。东西定压、西侧定温，东侧零导热，南北封闭绝热，四边位移为零。初温均匀。稳态单相达西、隐式迎风有限体积、线弹性三角形有限元逐步传递。渗透率依据上一步应变更新，γ=0 关闭反馈。无流体储集、裂缝、相变或化学作用。|Plane strain, tension positive. Fixed west/east pressures, fixed west temperature, no east conduction, sealed insulated sides and fixed rim displacement. Uniform initial T. Steady Darcy, implicit upwind FV and linear triangles. Lagged permeability update, γ=0 disables feedback. No fluid storage, fractures, phase change or chemistry.|平面ひずみ、引張正。東西定圧、西定温、東は伝導なし、南北は密閉断熱。全周変位固定、初温一様。定常流・陰的風上有限体積・三角形有限要素を逐次連成。γ=0 で浸透率更新なし。貯留・亀裂・相変化なし。|Déformation plane, traction positive. Pressions est et ouest imposées, entrée isotherme, sortie sans conduction, côtés étanches et isolés, contour bloqué. Température initiale uniforme. Darcy stationnaire, volumes finis implicites, triangles linéaires. Perméabilité retardée, γ=0 sans rétroaction. Sans stockage hydraulique, fractures ni chimie.",
 ["MOOSE · Thermo-hydro-mechanics","https://mooseframework.inl.gov/falcon/modules/porous_flow/tutorial_04.html"],v=>{
   const run=(n,m,i)=>simulate(v,n,m,i===0,(j,total)=>GeoLab.progress?.(i,j,total));
   const a=run(v.n,v.m,0),b=run(2*v.n,v.m,1),c=run(v.n,2*v.m,2);
   // Always compare feedback and control on the same mesh and timestep.
   const controls=[a,b,c].map((sol,i)=>v.gamma===0?sol:
     simulate({...v,gamma:0},i===1?2*v.n:v.n,i===2?2*v.m:v.m,false,(j,total)=>GeoLab.progress?.(6+i,j,total)));
   const baseline=controls[0];
   const labels=[["温度|Temperature|温度|Température","°C"],["压力|Pressure|圧力|Pression","MPa"],["体积应变|Volumetric strain|体積ひずみ|Déformation volumique","µε"],["Δσxx","MPa"],["渗透率|Permeability|浸透率|Perméabilité","mD"],["速度|Speed|流速|Vitesse","m/d"]];
   const maps=labels.map(([name,u],i)=>{
     const frames=a.frames.map(row=>row[i]);
     const range=frames.reduce(([lo,hi],f)=>[Math.min(lo,...f),Math.max(hi,...f)],[Infinity,-Infinity]);
     return map(name,u,v.n,v.n,frames.at(-1),[v.L,v.H,"m","m"],{frames,range,symmetric:i===2||i===3});
   });
   return {maps,metrics:[["末期出口温度|Final outlet|最終出口温度|Température finale",a.last[1],"°C"],["Q",a.last[2],"m³/d"],["ΔQ",a.last[2]-a.initialQ,"m³/d"],["累计取热|Heat extracted|累積採熱|Chaleur extraite",a.last[4],"GWh"],["峰值位移|Peak displacement|最大変位|Déplacement maximal",a.peak*1000,"mm"]],
    checks:[["Σ |ΔE| / E₀",a.energy],["max |ΔQcell|",a.worstF,"m³/d"],["max ‖Ku−f‖ / max(1,‖f‖)",a.worstM],["ΔTout · 2N",b.last[1]-a.last[1],"Δ°C"],["ΔTout · 2M",c.last[1]-a.last[1],"Δ°C"],["ΔTout · γ − 0",a.last[1]-baseline.last[1],"Δ°C"],["ΔE · γ − 0",a.last[4]-baseline.last[4],"GWh"]],
    tables:[table("全过程|History|時系列|Historique",["t@yr","Tout@°C","Q@m³/d","Pth@MW","E@GWh","max ‖u‖@mm","min εv@µε","max εv@µε","GS"],a.rows,[[0,1],[0,2],[0,3],[0,5],[0,6,7]]),
      table("渗透率反馈对照|Feedback comparison|フィードバック比較|Comparaison du couplage",
       ["t@yr","T γ@°C","T γ=0@°C","Q γ@m³/d","Q γ=0@m³/d","ΔT@Δ°C","ΔQ@m³/d"],
       a.rows.map(([t,T,Q],i)=>{const [,T0,Q0]=baseline.rows[i];return [t,T,T0,Q,Q0,T-T0,Q-Q0]}),[[0,1,2],[0,3,4],[0,5],[0,6]]),
      table("网格与时间步|Refinement|細分化|Raffinement",["N","M","Tout@°C","Q@m³/d","E@GWh","max ‖u‖@mm","εE"],[a,b,c].map((z,j)=>[v.n*(j===1?2:1),v.m*(j===2?2:1),z.last[1],z.last[2],z.last[4],z.peak*1000,z.energy])),
      table("同网格反馈效应|Matched controls|同一格子の比較|Témoins à maillage égal",
       ["N","M","T γ@°C","T γ=0@°C","ΔT@Δ°C","ΔQ@m³/d","ΔE@GWh"],
       [a,b,c].map((z,j)=>{
         const ref=controls[j].last;
         return [v.n*(j===1?2:1),v.m*(j===2?2:1),z.last[1],ref[1],z.last[1]-ref[1],z.last[2]-ref[2],z.last[4]-ref[4]];
       }))]};
 },["rd-thm","labs/engineering-geomechanics","labs/reservoir-engineering"]);
})();
