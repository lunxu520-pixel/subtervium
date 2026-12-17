"use strict";
Eng.atlas=[
 [
  "Whale",
  "墨西哥湾|Gulf of Mexico",
  -91,
  26,
  2600,
  ">",
  "半潜式|Semi-sub",
  "深水回接|Deepwater tieback",
  "油|Oil",
  "?",
  "15 口井回接方案|15-well tieback scheme",
  "水下井与回接管线|Subsea wells and flowlines",
  "?",
  "超深水设施复用 Vito 方案|Ultra-deep host based on Vito design",
  "Shell",
  "https://www.shell.com/news-and-insights/newsroom/news-and-media-releases/2025/shell-starts-production-at-whale-in-the-us-gulf-of-mexico.html"
 ],
 [
  "Búzios",
  "巴西桑托斯盆地|Santos Basin, Brazil",
  -42,
  -25,
  2100,
  "≤",
  "FPSO",
  "分期开发|Phased",
  "油|Oil",
  "盐下|Pre-salt",
  "?",
  "?",
  "?",
  "深水盐下分期部署多艘 FPSO|Multiple phased FPSOs for deep pre-salt development",
  "Petrobras",
  "https://agencia.petrobras.com.br/en/w/negocio/campo-de-b%C3%BAzios-atinge-produ%C3%A7%C3%A3o-recorde-de-1-milh%C3%A3o-de-barris-de-petr%C3%B3leo-por-dia"
 ],
 [
  "Johan Sverdrup",
  "挪威北海|Norwegian North Sea",
  2,
  59,
  115,
  "≈",
  "固定平台群|Fixed complex",
  "平台群|Field center",
  "油|Oil",
  "Draupne 砂岩|Draupne sandstone",
  "钻井平台|Drilling platform",
  "水下注水设施|Subsea injection facilities",
  "?",
  "以岸电支持海上生产|Power from shore supports offshore production",
  "Field development record",
  "https://www.norskpetroleum.no/en/facts/field/johan-sverdrup/"
 ],
 [
  "Hibernia Southern Extension",
  "加拿大纽芬兰|Newfoundland, Canada",
  -49,
  46,
  82,
  "≈",
  "重力式平台|Gravity base",
  "水下回接|Subsea tieback",
  "油|Oil",
  "?",
  "开挖式钻井中心|Excavated drill center",
  "水下设施回接现有平台|Tieback to existing GBS",
  "?",
  "浅海冰区采用海床下开挖式井区|Excavated drill centre in an ice-exposed shelf environment",
  "HMDC",
  "https://www.hibernia.ca/about-hibernia/hibernia-southern-extension/"
 ],
 [
  "Whiptail-1",
  "圭亚那 Stabroek|Stabroek, Guyana",
  -57,
  8,
  1795,
  "≈",
  "?",
  "勘探井|Exploration well",
  "油|Oil",
  "含油砂岩|Oil-bearing sandstone",
  "净油层 75 m|75 m net pay",
  "?",
  "?",
  "深水探井证实砂岩含油性，参数限于该井|Deepwater appraisal of oil-bearing sands. Well data only",
  "ExxonMobil",
  "https://corporate.exxonmobil.com/locations/guyana/operations/guyana-project-overview"
 ],
 [
  "Kaombo",
  "安哥拉西非深水|Angola, West Africa",
  11,
  -8,
  1950,
  "≤",
  "FPSO",
  "水下回接|Subsea tieback",
  "油|Oil",
  "?",
  "59 口井|59 wells",
  "多油藏水下网络|Multi-reservoir subsea network",
  "?",
  "分散储层采用双 FPSO 和大范围水下连接|Distributed reservoirs linked to twin FPSOs",
  "TotalEnergies",
  "https://totalenergies.com/company/projects/oil/kaombo-offshore-angola"
 ],
 [
  "深海一号二期|Shenhai-1 Phase II",
  "中国南海|South China Sea",
  111,
  17,
  900,
  "≈",
  "固定平台|Fixed",
  "水下回接|Subsea tieback",
  "气|Gas",
  "琼东南盆地|Qiongdongnan Basin",
  "?",
  "集群式水下井口|Clustered subsea wellheads",
  "?",
  "深水井群接入新建固定生产平台，水深为区域平均值|Clustered wells linked to a fixed host. Area mean depth",
  "CNOOC",
  "https://www.cnoocltd.com/english/presscenter/pressreleases/2024/202410/t20241023_98696.html"
 ],
 [
  "Ichthys",
  "澳大利亚西北海域|NW Australia",
  123,
  -14,
  275,
  "235–",
  "CPF + FPSO",
  "海陆联合|Offshore/onshore",
  "凝析气|Gas condensate",
  "Brewster / Plover",
  "分组井区|Grouped drill centers",
  "多井区水下系统|Subsea drill centers",
  "?",
  "海上预处理与陆上 LNG 工厂协同|Offshore processing linked to an onshore LNG plant",
  "INPEX",
  "https://www.inpex.com.au/media/z3ebifhv/offshore-terminal-handbook-rev-9-march-2026.pdf#page=9"
 ],
 [
  "Snøhvit",
  "巴伦支海|Barents Sea",
  21,
  71,
  340,
  "310–",
  "无海上平台|Subsea only",
  "回接陆地|Subsea to shore",
  "凝析气|Gas condensate",
  "侏罗系砂岩|Jurassic sandstone",
  "?",
  "多组水下基盘|Subsea templates",
  "?",
  "寒冷海域依托水下设施回接陆地处理|Cold-region subsea templates tied to shore processing",
  "Field development record",
  "https://www.norskpetroleum.no/en/facts/field/snohvit/"
 ]
];
(function(){
 const {register,choice,file,section:S}=Eng;
 Eng.atlas[5][12]="套管式生产管线|Pipe-in-pipe production lines";
 Eng.atlas[7][12]="富乙二醇输送系统|Rich MEG transfer system";
 Eng.atlas[8][12]="年报记录 MEG 注入|MEG injection reported";
 Eng.sources.kaombo=["Oil & Gas Journal",2014,"Kaombo subsea contract","https://www.ogj.com/drilling-production/production-operations/article/17272111/total-lets-35-billion-subsea-contract-for-kaombo-off-angola"];
 Eng.sources.snohvit=["Offshore Norge",2021,"Årsrapport Snøhvit","https://www.offshorenorge.no/contentassets/6e0039e7cdfa4d48a4a719f8db8973a7/snohvit-2021.pdf#page=10"];
 const filters=[["platform","平台|Host",6],["development","开发方式|Development",7],["fluid","流体|Fluid",8],["rock","储层|Reservoir",9]];
 register("atlas","全球海上工程图集|Global Offshore Engineering Atlas",[
 choice("depth","水深代表值|Depth reference",[["all","全部|All"],["s","< 500 m"],["d","500–1500 m"],["u","> 1500 m"]]),...filters.map(([k,n,j])=>choice(k,n,[["all","全部|All"],...[...new Set(Eng.atlas.map(r=>r[j]))].map((a,i)=>[String(i),a])])),file("query","技术特征关键词|Technology keyword")],
 "9 offshore case records · 2026-12-07",
 "按运营商与政府机构公开资料建档。地图标记代表海域而非井口坐标。深度筛选使用所列数值，区间按上限，井点、区块与平台水深不可混用。? 表示未核实。|Operator and public agency records. Markers indicate regions, not exact positions. Filter by cited depth or upper bound, keeping field, well and host definitions distinct. ? means unverified.","kaombo snohvit",c=>{
   const cases=Eng.atlas.filter(a=>(c.depth==="all"||c.depth===(a[4]<500?"s":a[4]<=1500?"d":"u"))&&filters.every(([k,,j])=>c[k]==="all"||a[j]===[...new Set(Eng.atlas.map(r=>r[j]))][+c[k]])&&a.join(" ").toLowerCase().includes(c.query.trim().toLowerCase()));
   return {cases,metrics:[["项目|Records",cases.length]],tables:[S("资料索引|Records",["项目|Project","区域|Region","水深 m|Depth m","平台|Host","开发|Concept","流体|Fluid","地质|Geology","钻完井|Wells","水下|Subsea","流动保障|Flow assurance","挑战与技术|Challenge and response","机构|Source","URL"],cases.map(a=>[a[0],a[1],a[5]+a[4],...a.slice(6)]))]};
 });
})();
