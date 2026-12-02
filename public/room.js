// Isometric room with a door ajar. renderRoom(svgEl); setRoomOpen(svgEl, 0..100)
// Pure SVG + tiny JS (no libraries). Light spills onto the floor as the door opens.
const NS = "http://www.w3.org/2000/svg";
const R = { top:[200,130], right:[340,210], bottom:[200,290], left:[60,210], H:112 };
const wallDir = [0.8682, 0.4962];          // along the right wall (normalized 140,80)
const inward = [-0.8682, 0.4962];          // into the room from the right wall
const t0 = 0.36, t1 = 0.62, DOOR_H = 74;
const lerp = (a,b,t)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
const up = (p,h)=>[p[0], p[1]-h];
const pts = (...ps)=>ps.map(p=>p.map(n=>n.toFixed(1)).join(",")).join(" ");
function el(tag, attrs, parent){ const n=document.createElementNS(NS,tag); for(const k in attrs) n.setAttribute(k,attrs[k]); parent&&parent.appendChild(n); return n; }

export function renderRoom(svg){
  svg.setAttribute("viewBox","0 0 400 330");
  svg.innerHTML = "";
  const defs = el("defs",{},svg);
  const g1 = el("radialGradient",{id:"rm-glow",cx:"50%",cy:"50%",r:"50%"},defs);
  el("stop",{offset:"0%","stop-color":"#F2B45A","stop-opacity":"0.9"},g1);
  el("stop",{offset:"100%","stop-color":"#F2B45A","stop-opacity":"0"},g1);
  const g2 = el("linearGradient",{id:"rm-spill",gradientUnits:"userSpaceOnUse"},defs);
  el("stop",{offset:"0%","stop-color":"#F7C57A","stop-opacity":"0.85"},g2);
  el("stop",{offset:"100%","stop-color":"#F2B45A","stop-opacity":"0"},g2);
  const blur = el("filter",{id:"rm-blur",x:"-50%",y:"-50%",width:"200%",height:"200%"},defs);
  el("feGaussianBlur",{stdDeviation:"10"},blur);

  const {top,right,bottom,left,H} = R;
  // floor + walls
  el("polygon",{points:pts(top,right,bottom,left),fill:"#1B2128"},svg);
  el("polygon",{points:pts(left,top,up(top,H),up(left,H)),fill:"#252D35"},svg);
  el("polygon",{points:pts(top,right,up(right,H),up(top,H)),fill:"#2C353E"},svg);
  // skirting + edges
  el("polyline",{points:pts(up(left,H),up(top,H),up(right,H)),fill:"none",stroke:"rgba(255,255,255,.10)","stroke-width":"1"},svg);
  el("polyline",{points:pts(left,top,right),fill:"none",stroke:"rgba(255,255,255,.08)","stroke-width":"1"},svg);
  el("line",{x1:top[0],y1:top[1],x2:top[0],y2:top[1]-H,stroke:"rgba(255,255,255,.08)"},svg);
  // rug
  const rc=[170,232]; el("polygon",{points:pts([rc[0]-50,rc[1]],[rc[0],rc[1]-28],[rc[0]+50,rc[1]],[rc[0],rc[1]+28]),fill:"#232B33",stroke:"rgba(255,255,255,.05)"},svg);
  // two chairs facing each other (the conversation): simple iso blocks
  chair(svg,[132,224],"#3E4A57"); chair(svg,[206,250],"#3E4A57");
  // spill (under door light), opening, glow, panel
  const d0 = lerp(top,right,t0), d1 = lerp(top,right,t1);
  const sb = el("filter",{id:"rm-soft",x:"-30%",y:"-30%",width:"160%",height:"160%"},defs); el("feGaussianBlur",{stdDeviation:"2.5"},sb);
  el("polygon",{id:"rm-spillpoly",points:pts(d0,d1,d1,d0),fill:"#F2B45A",filter:"url(#rm-soft)"},svg);
  el("polygon",{points:pts(d0,d1,up(d1,DOOR_H),up(d0,DOOR_H)),fill:"#F2B45A",id:"rm-gap"},svg);
  el("ellipse",{id:"rm-halo",cx:((d0[0]+d1[0])/2).toFixed(1),cy:((d0[1]+d1[1])/2-DOOR_H/2).toFixed(1),rx:"46",ry:"52",fill:"url(#rm-glow)",filter:"url(#rm-blur)",opacity:"0.3"},svg);
  el("polygon",{points:pts(d0,d1,up(d1,DOOR_H),up(d0,DOOR_H)),fill:"none",stroke:"#11161B","stroke-width":"3"},svg);
  el("polygon",{id:"rm-panel",fill:"#1E6B66",stroke:"#15504C","stroke-width":"1.5"},svg);
  el("circle",{id:"rm-knob",r:"2.2",fill:"#FAF7F2"},svg);
  svg._door = {d0,d1,w:Math.hypot(d1[0]-d0[0],d1[1]-d0[1])};
  setRoomOpen(svg, 0);
}
function chair(svg,[x,y],c){
  el("polygon",{points:pts([x-15,y],[x,y-9],[x+15,y],[x,y+9]),fill:c},svg);
  el("polygon",{points:pts([x-15,y],[x,y+9],[x,y+16],[x-15,y+7]),fill:"#2A333C"},svg);
  el("polygon",{points:pts([x,y+9],[x+15,y],[x+15,y+7],[x,y+16]),fill:"#222A32"},svg);
}
export function setRoomOpen(svg, open){
  const s = svg._door; if(!s) return;
  const a = Math.max(0,Math.min(100,open))/100 * (Math.PI*0.47);  // up to ~85 degrees
  const dir = [wallDir[0]*Math.cos(a)+inward[0]*Math.sin(a), wallDir[1]*Math.cos(a)+inward[1]*Math.sin(a)];
  const e = [s.d0[0]+dir[0]*s.w, s.d0[1]+dir[1]*s.w];
  svg.querySelector("#rm-panel").setAttribute("points", pts(s.d0, e, up(e,DOOR_H), up(s.d0,DOOR_H)));
  const k = lerp(s.d0, e, 0.82); const kn = svg.querySelector("#rm-knob"); kn.setAttribute("cx",k[0].toFixed(1)); kn.setAttribute("cy",(k[1]-DOOR_H*0.48).toFixed(1));
  const reach = 10 + open*0.95;   // light spill length on floor, widening slightly
  const widen = [wallDir[0]*open*0.12, wallDir[1]*open*0.12];
  const f0 = [s.d0[0]+inward[0]*reach*0.6, s.d0[1]+inward[1]*reach*0.6];
  const f1 = [s.d1[0]+inward[0]*reach+widen[0], s.d1[1]+inward[1]*reach+widen[1]];
  const sp = svg.querySelector("#rm-spillpoly");
  sp.setAttribute("points", pts(s.d0, s.d1, f1, f0)); sp.setAttribute("opacity", (open/100*0.55).toFixed(2));
  const mid = lerp(s.d0, s.d1, 0.6), g = svg.querySelector("#rm-spill");
  g.setAttribute("x1", mid[0].toFixed(1)); g.setAttribute("y1", mid[1].toFixed(1));
  g.setAttribute("x2", (mid[0]+inward[0]*reach).toFixed(1)); g.setAttribute("y2", (mid[1]+inward[1]*reach).toFixed(1));
  svg.querySelector("#rm-halo").setAttribute("opacity", (0.2+open/110).toFixed(2));
}
