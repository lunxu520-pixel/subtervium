"use strict";
(() => {
  const search=document.querySelector("#filter");
  if(search){
    const favorite=document.querySelector("#only-fav");
    function filter(){
      let saved=[];try{saved=JSON.parse(localStorage.getItem("pst:favs"))||[];}catch{}
      const term=search.value.trim().toLocaleLowerCase();
      let matched=false;
      for(const section of document.querySelectorAll("section.group")){
        let visible=false;
        for(const card of section.querySelectorAll("[data-entry]")){
          const group=section.querySelector("h2").textContent;
          card.hidden=!(group+" "+card.textContent+" "+card.dataset.entry).toLocaleLowerCase().includes(term)||(favorite.checked&&!saved.includes(card.dataset.entry));
          visible||=!card.hidden;
        }
        section.hidden=!visible;matched||=visible;
      }
      document.getElementById("empty").hidden=matched;
    }
    search.oninput=filter;favorite.onchange=filter;window.addEventListener("pageshow",filter);
  }
  const nodes=[...document.querySelectorAll("[data-node]")];
  function select(node){
    nodes.forEach(n=>{const on=n===node;n.setAttribute("aria-pressed",on);document.getElementById(n.getAttribute("aria-controls")).hidden=!on;});
  }
  nodes.forEach(n=>{n.onclick=()=>select(n);n.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(n);}};});
  if(nodes.length)select(nodes[0]);
})();
