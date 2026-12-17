"use strict";
(()=>{
 const {add,grid,constants:C,solve,table,map}=GeoLab,{arr,check,sum}=Eng;
 // Cell-centred TPFA. Using MPa and m³/day keeps the linear residual in flow units.
 function flow(v,n,cellK){
   const {L,H,h,k,mu,ratio,p0,p1,q}=v;
   const g=grid(n,n,L,H),{dx,dy,cells}=g,N=n*n;
   const perm=cellK||cells.map(([x,y])=>k*((x/L-.5)**2/.2**2+(y/H-.5)**2/.29**2<1?ratio:1));
   const scale=C.mD*1e6*C.day*h/(mu*.001);
   const locate=(x,y)=>Math.floor(n*x)+n*Math.floor(n*y);
   const inj=locate(v.xi,v.yi),prod=locate(v.xp,v.yp);
   check(!q||prod!==inj,"I ≠ P · "+n+" × "+n);
   const b=Array(N).fill(0),A=[],edges=[];
   b[inj]+=q;b[prod]-=q;
   for(let i=0;i<N;i++){
     const x=i%n,y=Math.floor(i/n);
     for(const [j,axis] of [[x<n-1?i+1:-1,0],[y<n-1?i+n:-1,1]]){
       if(j<0)continue;
       const T=scale*(axis?dx/dy:dy/dx)*2/(1/perm[i]+1/perm[j]);
       A.push([i,i,T],[i,j,-T],[j,j,T],[j,i,-T]);edges.push([i,j,T,axis]);
     }
     if(!x||x===n-1){
       const T=2*scale*dy/dx*perm[i];
       A.push([i,i,T]);b[i]+=T*(x?p1:p0);
     }
   }
   const {x,iterations}=solve.csr(N,A).spd(b),p=Array.from(x);
   const flux=arr(N,()=>[0,0,0,0]);
   for(const [i,j,T,a] of edges)flux[i][2*a+1]=flux[j][2*a]=T*(p[i]-p[j]);
   for(let j=0;j<n;j++){
     const i=j*n,e=i+n-1,t=2*scale*dy/dx;
     flux[i][0]=t*perm[i]*(p0-p[i]);flux[e][1]=t*perm[e]*(p[e]-p1);
   }
   const Qin=sum(arr(n,j=>flux[j*n][0])),Qout=sum(arr(n,j=>flux[j*n+n-1][1]));
   const u=flux.map(([l,r,b,t])=>[(l+r)/(2*dy*h),(b+t)/(2*dx*h)]);
   const residual=Math.max(...flux.map(([l,r,b,t],i)=>Math.abs(l-r+b-t+(i===inj?q:0)-(i===prod?q:0))));
   return {g,inj,prod,p,perm,u,flux,iterations,residual,Qin,Qout};
 }
 GeoLab.flow=flow;
 add("darcy","二维达西渗流|Darcy flow|二次元ダルシー流れ|Écoulement de Darcy",[
   ["n",20,8,32,"int","每边网格数|Cells per side|一辺のセル数|Mailles par côté"],
   ["L",500,50,2000,"m","长度|Length|長さ|Longueur"],["H",360,50,2000,"m","宽度|Width|幅|Largeur"],
   ["h",15,1,100,"m","厚度|Thickness|層厚|Épaisseur"],["k",120,1,2000,"mD","基质渗透率|Permeability|浸透率|Perméabilité"],
   ["ratio",.12,.02,20,"–","椭圆体渗透率比|Lens contrast|浸透率比|Contraste de lentille"],
   ["mu",1,.1,100,"mPa·s","黏度|Viscosity|粘度|Viscosité"],["p0",26,1,90,"MPa","西侧压力|West pressure|西側圧力|Pression ouest"],
   ["p1",22,1,90,"MPa","东侧压力|East pressure|東側圧力|Pression est"],
   ["q",80,0,800,"m³/d","等量注采|Balanced rate|圧入・生産量|Débit équilibré"],
   ...["xi","yi","xp","yp"].map((k,i)=>[k,[.22,.32,.78,.68][i],.01,.99,"–",["注井 x/L|Injector x/L|圧入井 x/L|Injection x/L","注井 y/H|Injector y/H|圧入井 y/H|Injection y/H","采井 x/L|Producer x/L|生産井 x/L|Production x/L","采井 y/H|Producer y/H|生産井 y/H|Production y/H"][i]])
 ],"u = −k∇p/μ  →  ∮ u·n dA = Q  →  Σ Tᵢⱼ(pᵢ−pⱼ) = Qᵢ",
 "单相稳态，不设初值。东西定压，南北封闭，椭圆半轴 0.2L、0.29H。面调和平均，半格边界，稀疏共轭梯度求解。网格加密会改变井中心及椭圆离散位置。线为单元中心速度插值轨迹，非质点到达时间。|Steady single phase. Fixed west and east pressure, sealed north and south. Lens radii 0.2L and 0.29H. Harmonic face mobility, half-cell boundaries, sparse CG. Refinement moves well centres and discretized edges. Streamlines interpolate cell velocities, not arrival times.|単相定常。東西は定圧、南北は閉境界。楕円半径 0.2L、0.29H。面の調和平均と共役勾配法。細分化で井戸位置が変化。流線は速度補間。|Monophasique stationnaire. Pressions est et ouest imposées, bords nord et sud fermés. Demi-axes 0.2L et 0.29H. Moyenne harmonique et gradient conjugué. Maillage sensible aux puits. Lignes interpolées.",
 ["MRST · finite volumes","https://www.sintef.no/projectweb/mrst/"],v=>{
   const {n,L,H}=v,a=flow(v,n),fine=flow(v,2*n);
   check(Math.min(...a.p,...fine.p)>0,"P ≤ 0 · Q / k");
   const uniform=flow({...v,q:0,ratio:1},n);
   const error=Math.max(...uniform.p.map((p,i)=>Math.abs(p-v.p0-(v.p1-v.p0)*uniform.g.cells[i][0]/L)));
   const speed=a.u.map(([x,y])=>Math.hypot(x,y));
   const opt={vectors:a.u,marks:v.q?[[a.inj,"I"],[a.prod,"P"]]:[]};
   return {metrics:[["东侧净流量|East flux",a.Qout,"m³/d"],["西侧净流量|West flux",a.Qin,"m³/d"],["最大单元残差|Max cell residual",a.residual,"m³/d"],["CG",a.iterations]],
    checks:[["均质无井线性解最大误差|Uniform linear max error",error,"MPa"],["ΔQ east · 2N − N",fine.Qout-a.Qout,"m³/d"]],
    maps:[map("压力|Pressure|圧力|Pression","MPa",n,n,a.p,[L,H,"m","m"],opt),map("速度|Speed|流速|Vitesse","m/d",n,n,speed,[L,H,"m","m"],opt),map("渗透率|Permeability|浸透率|Perméabilité","mD",n,n,a.perm,[L,H,"m","m"])],
    tables:[table("中排压力|Mid-row pressure",["x@m","P@MPa"],arr(n,i=>[a.g.cells[i][0],a.p[Math.floor(n/2)*n+i]]),[[0,1]]),
      table("网格|Grid",["x@m","y@m","k@mD","P@MPa","ux@m/d","uy@m/d"],a.g.cells.map((c,i)=>[...c,a.perm[i],a.p[i],...a.u[i]]))]};
 },["labs/reservoir-engineering","rd-reservoir","rd-nano","labs/pvt","tools/buckley-leverett","tools/gas-material-balance","labs/engineering-testing","tools/arps-rate","rd-inverse","labs/matching","labs/eor","labs/engineering-geology"]);
})();
