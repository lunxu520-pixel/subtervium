"use strict";
globalThis.Phase3Display=(()=>{
 const codes={"Δ°C":["Δ°C","Δ°F",1.8],"fraction":"one","m":"m","km":"km","mm":"mm","m²":"m2","m³":"m3","m³/d":"m3d","MPa":"MPa","kPa":"kPa","Pa":"Pa","kg/m³":"kgm3","mPa·s":"mPaS","°C":"C","m/s":"mps","kg/s":"kgps","t":"t","Mt":"Mt","kN":"kN","kN·m":"kNm","kW":"kW","MW":"MW","USD/m³":"USDm3","USD/t":"USDt","USD/kWh":"USDkWh","m/h":["m/h","ft/h",1/.3048],"kPa/m":["kPa/m","psi/ft",.3048/6.894757293],"L/s":["L/s","US gal/min",60/3.785411784],"mm/yr":["mm/yr","mil/yr",1000/25.4],"N/m":["N/m","lbf/ft",.3048/4.448221615],"kN/m":["kN/m","klbf/ft",.3048/4.448221615],"t/d":["t/d","US ton/d",1.10231131],"USD/m":["USD/m","USD/ft",.3048],"M USD/km":["M USD/km","M USD/mi",1.609344],"Sm³/m³":["Sm³/m³","scf/bbl",35.3146667/6.28981077],"USD/Sm³":["USD/Sm³","USD/Mscf",1000/35.3146667],"Pa·s":["Pa·s","cP",1000],"1/MPa":["1/MPa","1/psi",1/145.0377377]};
 function code(u){return Object.hasOwn(codes,u)?codes[u]:[u||"",u||"",1];}
 const value=(x,u,field)=>studyUnits.display(x,code(u),field),raw=(x,u,field)=>studyUnits.canonical(x,code(u),field);
 const label=(u,field)=>u==="fraction"?"fraction":studyUnits.label(code(u),field);
 return {value,raw,label};
})();
