(() => {
  'use strict';
  const themes={"Communities":{color:'#28796b',symbol:'●',key:'community'},"Missions":{color:'#245eaa',symbol:'◆',key:'mission'},"Power and conflict":{color:'#b6444e',symbol:'■',key:'power'},"Ideas and institutions":{color:'#7651a1',symbol:'⬟',key:'ideas'}};
  const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let map,landLayer,satellite,markers,routes,selected=null,previous=null,animation=null,frame=null,finishTimer=null,arrowSvg,reduced=false,onSelect,mode='physical',autoFocus=true;
  const $=s=>document.querySelector(s);
  function init(topology,select,isReduced){
    onSelect=select;reduced=isReduced;$('#mapCanvas').classList.add('leaflet-canvas');
    $('#worldMap').remove();$('#mapTooltip').remove();$('#mapCanvas').insertAdjacentHTML('afterbegin',"<div id=\"leafletMap\" role=\"region\" aria-label=\"Interactive landmark map; drag to move and use plus or minus to zoom\"></div><svg id=\"transitionArrow\" aria-hidden=\"true\"></svg><div id=\"transitionCaption\" class=\"transition-caption\" hidden></div>");
    map=L.map('leafletMap',{zoomControl:false,attributionControl:true,minZoom:1,maxZoom:16,worldCopyJump:true,zoomSnap:.25,wheelDebounceTime:60,scrollWheelZoom:false,keyboard:true,dragging:true}).setView([23,12],2);
    map.attributionControl.setPrefix(false);map.createPane('land');map.getPane('land').style.zIndex=210;map.createPane('route');map.getPane('route').style.zIndex=410;
    landLayer=L.geoJSON(window.AtlasGeo.feature(topology,topology.objects.land),{pane:'land',style:{color:'#dbe7eb',weight:.6,fillColor:'#bdcfd7',fillOpacity:1},interactive:false,attribution:"Physical map: Natural Earth"}).addTo(map);
    satellite=L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:16,attribution:"Image © Esri, Vantor, Earthstar Geographics, GIS User Community",crossOrigin:true,keepBuffer:2});
    let tileErrors=0;
    satellite.on('tileload',()=>{$('#satelliteStatus').textContent="Contemporary satellite and aerial imagery · external connection";});
    satellite.on('tileerror',()=>{tileErrors++;if(tileErrors>=3&&mode==='satellite'){$('#satelliteStatus').textContent="Imagery could not be loaded. You can switch to the physical map.";}});
    markers=L.layerGroup().addTo(map);routes=L.layerGroup().addTo(map);arrowSvg=$('#transitionArrow');
    map.on("Move zoom resize",()=>{if(animation)drawArrow(animation.progress);});
    map.on('dragstart',cancelArrow);map.on('movestart',()=>{$('#zoomIn').disabled=false;$('#zoomOut').disabled=false;});
    map.on('zoomend',()=>{$('#zoomIn').disabled=map.getZoom()>=16;$('#zoomOut').disabled=map.getZoom()<=1;});
    $('#zoomIn').addEventListener('click',()=>map.zoomIn());$('#zoomOut').addEventListener('click',()=>map.zoomOut());$('#zoomReset').addEventListener('click',()=>{cancelArrow();map.setView([23,12],2,{animate:!reduced});});
    $('#baseLayer').addEventListener('change',()=>setLayer($('#baseLayer').value));$('#autoFocus').addEventListener('change',()=>autoFocus=$('#autoFocus').checked);
    $('#mapCanvas').querySelector('.map-scale').innerHTML="N ↑<span>Web Mercator · moving through drag</span>";
    new ResizeObserver(()=>map.invalidateSize({animate:false,pan:false})).observe($('#mapCanvas'));
    window.AtlasMap.map=map;
    setLayer('satellite');
  }
  function setLayer(value){mode=value;$('#mapCanvas').classList.toggle('satellite-mode',value==='satellite');if(value==='satellite'){map.removeLayer(landLayer);satellite.addTo(map);$('#satelliteStatus').hidden=false;$('#satelliteStatus').textContent="Loading contemporary satellite imagery…";}else{map.removeLayer(satellite);landLayer.addTo(map);$('#satelliteStatus').hidden=true;}map.invalidateSize();}
  function render(list,event,showRoutes,isReduced){
    if(!map)return;reduced=isReduced;markers.clearLayers();routes.clearLayers();
    list.filter(e=>e.region!=='Global').forEach(e=>{const t=themes[e.theme]||themes["Communities"],active=e.id===event.id;
      const m=L.marker([e.lat,e.lon],{icon:L.divIcon({className:`atlas-point ${t.key} ${active?'selected':''}`,html:`<span style="--theme:${t.color}">${t.symbol}</span>`,iconSize:[32,32],iconAnchor:[16,16]}),title:`${e.dateLabel} · ${e.title}`,keyboard:false,zIndexOffset:active?1000:0}).addTo(markers);
      m.bindTooltip(`${safe(e.dateLabel)} · ${safe(e.title)}`,{direction:'top',className:'atlas-tooltip'});m.on('click',()=>onSelect(e.id));
      if(active)m.bindTooltip(safe(e.place),{permanent:true,direction:'top',offset:[0,-15],className:'place-label'}).openTooltip();
    });
    if(showRoutes&&event.route){const from=event.route.from;L.polyline([[from[1],from[0]],[event.lat,event.lon]],{pane:'route',color:themes[event.theme].color,weight:2,dashArray:'6 6',opacity:.7,interactive:false}).addTo(routes);}
    selected=event;
    if(!previous){if(event.region!=='Global')map.setView([event.lat,event.lon],3,{animate:false});}
    else if(previous.id!==event.id){
      if(event.region==='Global'){cancelArrow();map.setView([23,12],2,{animate:!reduced});}
      else if(autoFocus){const from=previous.region==='Global'?event:previous;const b=L.latLngBounds([[from.lat,from.lon],[event.lat,event.lon]]);map.fitBounds(b,{padding:[70,60],maxZoom:4,animate:!reduced,duration:1});}
      if(previous.region!=='Global'&&event.region!=='Global')startArrow(previous,event);
    }
    previous=event;map.invalidateSize({pan:false});
  }
  function focus(){if(!selected)return;if(selected.region==='Global')map.setView([23,12],2,{animate:!reduced});else map.flyTo([selected.lat,selected.lon],Math.max(5,map.getZoom()),{animate:!reduced,duration:1.1});}
  function cancelArrow(){cancelAnimationFrame(frame);clearTimeout(finishTimer);animation=null;if(arrowSvg)arrowSvg.replaceChildren();if($('#transitionCaption'))$('#transitionCaption').hidden=true;}
  function startArrow(from,to){
    cancelArrow();if(reduced)return;
    if(Math.abs(from.lat-to.lat)+Math.abs(from.lon-to.lon)<.15)return;
    animation={from,to,progress:0};$('#transitionCaption').hidden=false;$('#transitionCaption').textContent=`${from.dateLabel} → ${to.dateLabel} · visual transition, not historical route`;
    let start;const run=time=>{if(!animation)return;if(!start)start=time;animation.progress=Math.min(1,(time-start)/1900);drawArrow(animation.progress);if(animation.progress<1)frame=requestAnimationFrame(run);else finishTimer=setTimeout(cancelArrow,3500);};frame=requestAnimationFrame(run);
  }
  function drawArrow(progress){
    if(!animation||!map)return;const size=map.getSize();arrowSvg.setAttribute('viewBox',`0 0 ${size.x} ${size.y}`);
    const a=map.latLngToContainerPoint([animation.from.lat,animation.from.lon]),b=map.latLngToContainerPoint([animation.to.lat,animation.to.lon]);
    const height=Math.min(120,Math.max(45,Math.hypot(b.x-a.x,b.y-a.y)*.22)),c={x:(a.x+b.x)/2,y:(a.y+b.y)/2-height};
    const d=`M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`,t=progress,ease=t*t*(3-2*t),x=(1-ease)**2*a.x+2*(1-ease)*ease*c.x+ease**2*b.x,y=(1-ease)**2*a.y+2*(1-ease)*ease*c.y+ease**2*b.y,angle=Math.atan2(2*(1-ease)*(c.y-a.y)+2*ease*(b.y-c.y),2*(1-ease)*(c.x-a.x)+2*ease*(b.x-c.x))*180/Math.PI;
    const color=(themes[animation.to.theme]||themes["Communities"]).color;
    arrowSvg.innerHTML=`<defs><linearGradient id="arrowBevel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#effaff"/><stop offset=".35" stop-color="${color}"/><stop offset="1" stop-color="#16344f"/></linearGradient><filter id="arrowShadow"><feGaussianBlur stdDeviation="3"/></filter></defs><path d="${d}" fill="none" stroke="#0a2138" stroke-width="9" opacity=".22" transform="translate(0 12)" filter="url(#arrowShadow)"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="4 7" opacity=".35"/><path d="${d}" fill="none" stroke="url(#arrowBevel)" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(0,progress*100)} 100"/><g transform="translate(${x},${y}) rotate(${angle})"><polygon points="18,0 -8,-12 -3,0 -8,12" fill="${color}" stroke="#fff" stroke-width="1"/><polygon points="18,0 -8,-12 -3,0" fill="#bdddf5"/><polygon points="18,0 -8,12 -3,0" fill="#193e64" opacity=".75"/><path d="M-3 0H18" stroke="#fff" opacity=".8"/></g>`;
  }
  window.AtlasMap={init,render,focus,setLayer,cancelArrow,get mode(){return mode;},get themes(){return themes;}};
})();
