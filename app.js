// Lógica de Stock y ventas (Supabase). Las credenciales están en js/config.js
(function(){
var S={products:[],sales:[],expenses:[]};
var role="viewer";
var sb=supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_ANON_KEY);
var fBrand="",fVeh="",fLow=false,fKind="";
var pmode="pct",pval="",cpct="20",cartOpen=false,hFrom="",hTo="",hPay="",hVoid=false,eCat="";
var pay="efectivo",PAYS=[["efectivo","Efectivo"],["transferencia","Transferencia"],["tarjeta","Tarjeta de crédito"]],PL={};
PAYS.forEach(function(m){PL[m[0]]=m[1]});
var tab="inv",q="",cart={},editId=null,restockId=null;
var $=function(s){return document.querySelector(s)};
var money=function(n){return "$"+Number(n).toLocaleString("es",{minimumFractionDigits:2,maximumFractionDigits:2})};
var uid=function(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var find=function(id){return S.products.find(function(p){return p.id===id})};
function toast(t){var d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(function(){d.remove()},2200)}
function qcls(p){return p.stock<=0?"zero":(p.stock<=p.min?"low":"")}
function cur(){
  if(tab==="inv")return S.products.filter(function(p){return p.kind==="equipamiento"});
  if(tab==="acc")return S.products.filter(function(p){return p.kind==="accesorios"});
  return fKind?S.products.filter(function(p){return p.kind===fKind}):S.products;
}
function vehs(p){return (p.veh||"").split(",").map(function(x){return x.trim()}).filter(Boolean)}
function uniq(a){var m={};a.forEach(function(x){x=(x||"").trim();if(x&&!m[x.toLowerCase()])m[x.toLowerCase()]=x});return Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return a.localeCompare(b,"es")})}
function opts(a,sel){return a.map(function(x){return '<option'+(x.toLowerCase()===(sel||"").toLowerCase()?' selected':'')+'>'+esc(x)+'</option>'}).join("")}
function tags(p){return [p.brand,p.veh].filter(Boolean).map(esc).join(" · ")}
function norm(x){return (x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function filtered(){var words=norm(q).split(/\s+/).filter(Boolean);return cur().filter(function(p){
  var hay=norm(p.name+" "+(p.brand||"")+" "+(p.veh||""));
  if(!words.every(function(w){return hay.indexOf(w)>-1}))return false;
  if(fBrand&&(p.brand||"").toLowerCase()!==fBrand.toLowerCase())return false;
  if(fVeh&&vehs(p).map(function(x){return x.toLowerCase()}).indexOf(fVeh.toLowerCase())<0)return false;
  if(fLow&&p.stock>p.min)return false;
  return true}).sort(function(a,b){return a.name.localeCompare(b.name,"es")})}

function render(){
  document.querySelectorAll("[data-tab]").forEach(function(b){b.setAttribute("aria-selected",b.dataset.tab===tab)});
  var cr=$("#crumb");if(cr){var inMain=MAIN[role].indexOf(tab)>-1;cr.textContent=inMain?"":tabLabel(tab);cr.style.display=inMain?"none":""}
  var v=$("#view");var cl0=$("#cartlines"),cst=cl0?cl0.scrollTop:0;
  if(tab==="inv"||tab==="acc")v.innerHTML=inv();else if(tab==="sell")v.innerHTML=sell();else if(tab==="exp")v.innerHTML=exp();else if(tab==="price")v.innerHTML=prices();else if(tab==="bkp")v.innerHTML=bkp();else if(tab==="plist")v.innerHTML=plist();else if(tab==="lowlist")v.innerHTML=lowlist();else v.innerHTML=hist();
  var cl1=$("#cartlines");if(cl1)cl1.scrollTop=cst;
  if(tab==="price")pvFill();var s=$("#search");if(s){s.value=q;s.oninput=function(){q=s.value;var pos=s.selectionStart;render();var n=$("#search");n.focus();n.setSelectionRange(pos,pos)}}
}
function fbar(list,low){
  var lowN=cur().filter(function(p){return p.stock<=p.min}).length;
  var allV=[];cur().forEach(function(p){allV=allV.concat(vehs(p))});
  var h='<div class="row" style="flex-wrap:wrap">'+(low?'':'<select id="fkind" aria-label="Filtrar por tipo" style="flex:1;min-width:130px"><option value="">Equipamiento y accesorios</option><option value="equipamiento"'+(fKind==="equipamiento"?" selected":"")+'>Equipamiento</option><option value="accesorios"'+(fKind==="accesorios"?" selected":"")+'>Accesorios</option></select>')+'<select id="fbrand" aria-label="Filtrar por marca" style="flex:1;min-width:130px"><option value="">Todas las marcas</option>'+opts(uniq(cur().map(function(p){return p.brand})),fBrand)+'</select><select id="fveh" aria-label="Filtrar por vehículo" style="flex:1;min-width:130px"><option value="">Todos los vehículos</option>'+opts(uniq(allV),fVeh)+'</select></div>';
  h+='<div class="row" style="align-items:center">'+(low?'<button class="chip" data-a="low" aria-pressed="'+fLow+'">Stock bajo'+(role==="admin"?' ('+lowN+')':'')+'</button>':'')+((fBrand||fVeh||fLow||fKind||q)?'<button class="btn sm" data-a="reset">Limpiar filtros</button>':'')+''+(role==="admin"?'<span class="meta" style="margin-left:auto">'+list.length+' de '+cur().length+'</span><button class="btn sm" data-a="refresh">':'<button class="btn sm" data-a="refresh" style="margin-left:auto">')+'Actualizar</button></div>';
  return h;
}
function inv(){
  var units=0,val=0,low=0;cur().forEach(function(p){units+=p.stock;val+=p.stock*p.price;if(p.stock<=p.min)low++});
  var list=filtered();
  var h=role!=="admin"?'':'<div class="stats"><div class="stat"><b>'+cur().length+'</b><span>Productos</span></div><div class="stat"><b>'+units+'</b><span>Unidades</span></div><div class="stat"><b>'+money(val)+'</b><span>Valor al precio de venta</span></div><div class="stat"><b>'+low+'</b><span>Con stock bajo</span></div></div>';
  if(role==="admin"&&(fBrand||fVeh||fLow||q)){var fu=0,fv=0;list.forEach(function(p){fu+=p.stock;fv+=p.stock*p.price});h+='<div class="meta" style="margin:-4px 0 10px;color:var(--muted)">Según los filtros: '+list.length+' productos · '+fu+' unidades · '+money(fv)+'</div>';}
  h+='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar producto"><button class="btn primary" data-a="new">Nuevo producto</button></div>';
  h+=fbar(list,true);
  if(!list.length)h+='<div class="empty">'+(cur().length?"Ningún producto coincide con la búsqueda.":"Todavía no cargaste productos. Toca «Nuevo producto» para empezar.")+'</div>';
  list.forEach(function(p){
    h+='<div class="card"><div class="item"><div><div class="name">'+esc(p.name)+'</div>'+(tags(p)?'<div class="meta">'+tags(p)+'</div>':'')+'<div class="meta">'+money(p.price)+' c/u'+(p.stock<=p.min&&p.stock>0?" · stock bajo":"")+(p.stock<=0?" · agotado":"")+'</div></div><div class="qty '+qcls(p)+'">'+p.stock+'</div></div>'+
    '<div class="actions"><button class="btn sm primary" data-a="restock" data-id="'+p.id+'">Agregar stock</button><button class="btn sm" data-a="edit" data-id="'+p.id+'">Editar</button><button class="btn sm danger" data-a="del" data-id="'+p.id+'">Eliminar</button></div></div>';
  });
  return h;
}
function newPrice(p){
  var v=parseFloat(pval);if(isNaN(v))return null;
  var n=pmode==="pct"?p.price*(1+v/100):(pmode==="add"?p.price+v:v);
  n=Math.round(n*100)/100;
  return n<0?null:n;
}
function prices(){
  var list=filtered();
  var h='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar producto"></div>';
  h+=fbar(list,false);
  h+='<div class="card"><h2>Cambiar precios de los productos filtrados</h2><div class="row" role="group" aria-label="Tipo de cambio">'+
    [["pct","Subir %"],["add","Sumar monto"],["set","Fijar precio"]].map(function(m){return '<button class="chip pay" style="flex:1" data-a="pmode" data-v="'+m[0]+'" aria-pressed="'+(pmode===m[0])+'">'+m[1]+'</button>'}).join("")+'</div>';
  h+='<label for="pval">'+(pmode==="pct"?"Porcentaje (con número negativo baja el precio)":(pmode==="add"?"Monto a sumar a cada precio ($)":"Nuevo precio para todos ($)"))+'</label><input id="pval" type="number" step="0.01" inputmode="decimal" value="'+esc(pval)+'">';
  h+='<div id="pvbox"></div></div><div id="pvlist" style="margin-top:12px"></div>';
  return h;
}
function pvFill(){
  var b=$("#pvbox"),L=$("#pvlist");if(!b||!L)return;
  var list=filtered(),hasVal=!isNaN(parseFloat(pval));
  var rows=list.map(function(p){return {p:p,n:newPrice(p)}});
  var ok=rows.filter(function(r){return r.n!==null&&r.n!==r.p.price});
  var bad=hasVal?rows.filter(function(r){return r.n===null}).length:0;
  var h='<div class="meta" style="margin:12px 0 6px;color:var(--muted)">'+(hasVal?(ok.length?ok.length+" de "+list.length+" productos cambian de precio.":"Con ese valor ningún precio cambia."):"Escribe un valor para ver cómo quedarían los precios.")+'</div>';
  if(bad)h+='<div class="meta" style="margin-bottom:6px;color:var(--bad)">'+bad+' productos quedarían con precio negativo y no se modifican.</div>';
  if(ok.length)h+='<div class="actions"><button class="btn primary" data-a="applyprices" style="flex:1">Aplicar a '+ok.length+' productos</button></div>';
  b.innerHTML=h;
  if(!list.length){L.innerHTML='<div class="empty">Ningún producto coincide con la búsqueda.</div>';return}
  L.innerHTML='<h2>Productos filtrados ('+list.length+')</h2>'+rows.slice(0,300).map(function(r){
    var ch=r.n!==null&&r.n!==r.p.price;
    return '<div class="card item"><div><div class="name">'+esc(r.p.name)+'</div>'+(tags(r.p)?'<div class="meta">'+tags(r.p)+'</div>':'')+'<div class="meta">Stock: '+r.p.stock+'</div></div><div style="text-align:right;white-space:nowrap">'+(ch?'<span class="meta" style="text-decoration:line-through">'+money(r.p.price)+'</span><br><b>'+money(r.n)+'</b>':'<b>'+money(r.p.price)+'</b>')+'</div></div>';
  }).join("")+(rows.length>300?'<div class="meta" style="text-align:center">…y '+(rows.length-300)+' más. Usa los filtros para acotar la lista.</div>':'');
}
function pct(){var v=parseFloat(String(cpct).replace(",","."));return isNaN(v)||v<0?0:v}
function card(x){return Math.round(x*(1+pct()/100)*100)/100}
function cartCard(){var t=0;Object.keys(cart).forEach(function(id){var p=find(id);if(p)t+=card(p.price)*cart[id]});return t}
function cardNote(x){return pay==="tarjeta"?' <b style="color:var(--accent)">→ '+money(card(x))+' con tarjeta</b>':''}
function payBar(){
  var on=pay==="tarjeta";
  return '<div class="row" style="flex-wrap:wrap" role="group" aria-label="Forma de pago">'+
    PAYS.filter(function(m){return m[0]!=="tarjeta"}).map(function(m){return '<button class="chip pay" style="flex:1 1 40%" data-a="pay" data-v="'+m[0]+'" aria-pressed="'+(pay===m[0])+'">'+m[1]+'</button>'}).join("")+
    '<div class="chip pay cardchip" style="flex:1 1 100%" data-a="pay" data-v="tarjeta" data-on="'+on+'"><button type="button" aria-pressed="'+on+'">Tarjeta de crédito  +</button><input id="cpct" type="text" inputmode="decimal" value="'+esc(cpct)+'" aria-label="Porcentaje de recargo con tarjeta"'+(on?'':' readonly')+'><span>%</span></div></div>';
}
function cartTotal(){var t=0;Object.keys(cart).forEach(function(id){var p=find(id);if(p)t+=p.price*cart[id]});return t}
function sell(){
  var list=filtered();
  var h='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar producto"></div>';
  h=payBar()+h;
  h+=fbar(list,false);
  if(!list.length)h+='<div class="empty">'+(S.products.length?"Ningún producto coincide.":"Primero carga productos en Equipamiento o Accesorios.")+'</div>';
  list.forEach(function(p){
    var inCart=cart[p.id]||0;
    h+='<div class="card item"><div><div class="name">'+esc(p.name)+'</div>'+(tags(p)?'<div class="meta">'+tags(p)+'</div>':'')+'<div class="meta">'+money(p.price)+cardNote(p.price)+' · disponibles: '+(p.stock-inCart)+'</div></div><button class="btn sm primary" data-a="add" data-id="'+p.id+'"'+(p.stock-inCart<=0?" disabled":"")+'>Agregar</button></div>';
  });
  var ids=Object.keys(cart).filter(function(id){return find(id)});
  if(ids.length){
    var cnt=0;ids.forEach(function(id){cnt+=cart[id]});
    h+='<div class="cart"><button class="carthead" type="button" data-a="cartToggle" aria-expanded="'+cartOpen+'" aria-controls="cartlines"><span>Venta actual · '+(cnt===1?"1 artículo":cnt+" artículos")+'<small>'+(cartOpen?"Toca para ocultar la lista":"Toca para ver la lista")+'</small></span><span class="cartsum">'+money(cartTotal())+'<span class="chev" aria-hidden="true">'+(cartOpen?"▼":"▲")+'</span></span></button>';
    if(cartOpen){
      h+='<div id="cartlines" class="cartlines">';
      ids.forEach(function(id){var p=find(id);
        h+='<div class="line"><div><div class="name">'+esc(p.name)+'</div>'+(tags(p)?'<div class="meta">'+tags(p)+'</div>':'')+'<div class="meta">'+money(p.price*cart[id])+(pay==="tarjeta"?' <b style="color:var(--accent)">→ '+money(card(p.price)*cart[id])+'</b>':'')+'</div></div><div class="step"><button data-a="dec" data-id="'+id+'" aria-label="Quitar uno">−</button><b>'+cart[id]+'</b><button data-a="inc" data-id="'+id+'" aria-label="Agregar uno"'+(cart[id]>=p.stock?" disabled":"")+'>+</button></div></div>'});
      h+='</div><div class="meta" style="margin-top:8px">Forma de pago: <b>'+PL[pay]+(pay==="tarjeta"?' (+'+pct()+'%)':'')+'</b></div>';
    }
    if(pay==="tarjeta")h+='<div class="total" style="margin:8px 0 0;font-size:16px;color:var(--accent)"><span>Total con tarjeta (+'+pct()+'%)</span><span>'+money(cartCard())+'</span></div>'+(cartOpen?'<div class="meta">El recargo solo se muestra: la venta se registra al precio normal.</div>':'');
    h+='<div class="actions" style="margin-top:10px"><button class="btn primary" data-a="checkout" style="flex:1">Registrar venta</button><button class="btn" data-a="clear">Vaciar</button></div></div>';
  }
  return h;
}
function ymd(d){var x=new Date(d);return new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function histList(){
  var words=norm(q).split(/\s+/).filter(Boolean);
  return S.sales.filter(function(s){
    var day=ymd(s.date);
    if(hFrom&&day<hFrom)return false;
    if(hTo&&day>hTo)return false;
    if(hPay&&s.pay!==hPay)return false;
    if(!hVoid&&s.void)return false;
    if(words.length){
      var hay=norm(s.items.map(function(i){return i.name+" "+(i.brand||"")+" "+(i.veh||"")}).join(" "));
      if(!words.every(function(w){return hay.indexOf(w)>-1}))return false;
    }
    return true;
  });
}
function hist(){
  var list=histList(),filt=!!(q||hFrom||hTo||hPay||hVoid);
  var tot=0,n=0,by={};list.forEach(function(s){if(!s.void){tot+=s.total;n++;by[s.pay]=(by[s.pay]||0)+s.total}});
  var h='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar en ventas"></div>';
  h+='<div class="row" style="flex-wrap:wrap"><div style="flex:1 1 130px"><label for="hfrom" style="margin-top:0">Desde</label><input id="hfrom" type="date" value="'+hFrom+'"></div><div style="flex:1 1 130px"><label for="hto" style="margin-top:0">Hasta</label><input id="hto" type="date" value="'+hTo+'"></div></div>';
  h+='<div class="row" style="flex-wrap:wrap" role="group" aria-label="Filtrar por forma de pago">'+[["","Todas las formas"]].concat(PAYS).map(function(m){return '<button class="chip pay" data-a="hpay" data-v="'+m[0]+'" aria-pressed="'+(hPay===m[0])+'">'+m[1]+'</button>'}).join("")+'</div>';
  h+='<div class="row" style="align-items:center;flex-wrap:wrap"><button class="chip" data-a="hrange" data-v="today">Hoy</button><button class="chip" data-a="hrange" data-v="month">Este mes</button><button class="chip" data-a="hvoid" aria-pressed="'+hVoid+'">Mostrar anuladas</button>'+(filt?'<button class="btn sm" data-a="hclear">Limpiar filtros</button>':'')+'<span class="meta" style="margin-left:auto;color:var(--muted)">'+list.length+' de '+S.sales.length+' ventas</span></div>';
  h+='<div class="stats"><div class="stat"><b>'+n+'</b><span>Ventas</span></div><div class="stat"><b>'+money(tot)+'</b><span>Total vendido</span></div></div>';
  h+='<div class="stats" style="grid-template-columns:repeat(3,1fr)">'+PAYS.map(function(m){return '<div class="stat"><b style="font-size:16px">'+money(by[m[0]]||0)+'</b><span>'+m[1]+'</span></div>'}).join("")+'</div>';
  if(!S.sales.length)return h+'<div class="empty">Todavía no registraste ventas.</div>';
  if(!list.length)return h+'<div class="empty">Ninguna venta coincide con los filtros.</div>';
  list.slice().reverse().forEach(function(s){
    var d=new Date(s.date).toLocaleString("es",{dateStyle:"medium",timeStyle:"short"});
    h+='<div class="card sale"><div class="top"><span class="'+(s.void?"void":"")+'">'+money(s.total)+'</span><span class="meta">'+d+' · '+(PL[s.pay]||"")+'</span></div><div class="meta '+(s.void?"void":"")+'">'+s.items.map(function(i){return i.qty+" × "+esc(i.name)+(tags(i)?" ("+tags(i)+")":"")}).join("<br>")+'</div>'+
    (s.void?'<div class="meta">Anulada · el stock se devolvió</div>':'<div class="actions"><button class="btn sm" data-a="editprices" data-id="'+s.id+'">Editar precios</button><button class="btn sm danger" data-a="void" data-id="'+s.id+'">Anular y devolver stock</button></div>')+'</div>';
  });
  return h;
}

function inRange(day){return !(hFrom&&day<hFrom)&&!(hTo&&day>hTo)}
function expList(){
  var words=norm(q).split(/\s+/).filter(Boolean);
  return S.expenses.filter(function(x){
    if(!inRange(x.date))return false;
    if(eCat&&x.cat.toLowerCase()!==eCat.toLowerCase())return false;
    if(words.length){
      var hay=norm(x.desc+" "+x.cat);
      if(!words.every(function(w){return hay.indexOf(w)>-1}))return false;
    }
    return true;
  });
}
function exp(){
  var list=expList(),filtText=!!(q||eCat),filt=!!(q||eCat||hFrom||hTo);
  var v=0,g=0;
  S.sales.forEach(function(s){if(!s.void&&inRange(ymd(s.date)))v+=s.total});
  S.expenses.forEach(function(x){if(inRange(x.date))g+=x.amount});
  var r=v-g;
  var h='<div class="stats"><div class="stat"><b>'+money(v)+'</b><span>Ventas</span></div><div class="stat"><b>'+money(g)+'</b><span>Gastos</span></div><div class="stat"><b'+(r<0?' style="color:var(--bad)"':'')+'>'+money(r)+'</b><span>Ventas menos gastos</span></div></div>';
  h+='<div class="row"><button class="btn primary" data-a="newexp" style="flex:1">Nuevo gasto</button></div>';
  h+='<div class="row"><input id="search" type="search" placeholder="Buscar por descripción o categoría" aria-label="Buscar gasto"></div>';
  h+='<div class="row"><select id="ecatf" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>'+opts(uniq(S.expenses.map(function(x){return x.cat})),eCat)+'</select></div>';
  h+='<div class="row" style="flex-wrap:wrap"><div style="flex:1 1 130px"><label for="hfrom" style="margin-top:0">Desde</label><input id="hfrom" type="date" value="'+hFrom+'"></div><div style="flex:1 1 130px"><label for="hto" style="margin-top:0">Hasta</label><input id="hto" type="date" value="'+hTo+'"></div></div>';
  h+='<div class="row" style="align-items:center;flex-wrap:wrap"><button class="chip" data-a="hrange" data-v="today">Hoy</button><button class="chip" data-a="hrange" data-v="month">Este mes</button>'+(filt?'<button class="btn sm" data-a="hclear">Limpiar filtros</button>':'')+'<span class="meta" style="margin-left:auto;color:var(--muted)">'+list.length+' de '+S.expenses.length+' gastos</span></div>';
  if(filtText){var ft=0;list.forEach(function(x){ft+=x.amount});h+='<div class="meta" style="margin:-4px 0 10px;color:var(--muted)">Gastos filtrados: '+list.length+' · '+money(ft)+'</div>'}
  if(!S.expenses.length)return h+'<div class="empty">Todavía no registraste gastos. Toca «Nuevo gasto» para cargar el primero.</div>';
  if(!list.length)return h+'<div class="empty">Ningún gasto coincide con los filtros.</div>';
  list.slice().sort(function(a,b){return b.date.localeCompare(a.date)}).forEach(function(x){
    var d=new Date(x.date+"T00:00").toLocaleDateString("es",{dateStyle:"medium"});
    h+='<div class="card item"><div><div class="name">'+esc(x.desc)+'</div><div class="meta">'+esc(x.cat)+' · '+d+'</div></div><div style="text-align:right"><div class="name">'+money(x.amount)+'</div><button class="btn sm danger" data-a="delexp" data-id="'+x.id+'" style="margin-top:4px">Eliminar</button></div></div>';
  });
  return h;
}

async function fetchAll(table,order){
  var out=[],from=0,step=1000;
  for(;;){
    var qy=sb.from(table).select("*");
    if(order!=="id")qy=qy.order(order,{ascending:true});
    var r=await qy.order("id",{ascending:true}).range(from,from+step-1);
    if(r.error)throw r.error;
    out=out.concat(r.data);
    if(r.data.length<step)break;
    from+=step;
  }
  return out;
}
async function getBackup(){
  var r=await Promise.all([fetchAll("products","created_at"),fetchAll("sales","created_at"),fetchAll("sale_items","id"),fetchAll("expenses","created_at")]);
  return {products:r[0],sales:r[1],sale_items:r[2],expenses:r[3]};
}
function saveFile(name,text,mime){
  var b=new Blob([text],{type:mime}),a=document.createElement("a");
  a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
}
function cs(v){v=v==null?"":String(v);return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function cn(n){return String(Number(n)).replace(".",",")}
function csv(rows){return "\ufeff"+rows.map(function(r){return r.map(cs).join(";")}).join("\r\n")}
function dt(x){var d=new Date(x);return ymd(d)+" "+("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2)}
function csvFor(kind,d){
  if(kind==="productos")return csv([["Tipo","Descripción","Marca","Vehículo","Precio","Stock","Stock mínimo"]].concat(d.products.map(function(p){return [p.category,p.name,p.brand,p.vehicle,cn(p.price),p.stock,p.min_stock]})));
  if(kind==="gastos")return csv([["Fecha","Categoría","Descripción","Monto"]].concat(d.expenses.map(function(x){return [x.date,x.category,x.description,cn(x.amount)]})));
  var sm={};d.sales.forEach(function(s){sm[s.id]=s});
  return csv([["Fecha","Forma de pago","Anulada","Producto","Marca","Vehículo","Cantidad","Precio","Subtotal","Total de la venta","Usuario"]].concat(d.sale_items.filter(function(i){return sm[i.sale_id]}).map(function(i){
    var s=sm[i.sale_id];return [dt(s.created_at),PL[s.payment_method]||s.payment_method,s.void?"Sí":"No",i.name,i.brand,i.vehicle,i.qty,cn(i.price),cn(i.qty*i.price),cn(s.total),s.user_email];
  })));
}
function bkp(){
  var last="";try{last=localStorage.getItem("lastBackup")||""}catch(e){}
  return '<div class="card"><h2>Copia de seguridad</h2><div class="meta" style="color:var(--muted)">Descarga todos tus datos: productos (equipamiento y accesorios), ventas con su detalle y gastos.</div>'+
    '<div class="actions" style="margin-top:12px"><button class="btn primary" data-a="bkpjson" style="flex:1">Descargar copia completa (JSON)</button></div>'+
    '<h2 style="margin-top:18px">Para abrir en Excel (CSV)</h2><div class="actions"><button class="btn" data-a="bkpcsv" data-v="productos">Productos</button><button class="btn" data-a="bkpcsv" data-v="ventas">Ventas</button><button class="btn" data-a="bkpcsv" data-v="gastos">Gastos</button></div>'+
    '<div class="meta" style="margin-top:14px;color:var(--muted)">'+(last?'Última copia completa descargada en este dispositivo: '+esc(last):'Todavía no descargaste ninguna copia completa en este dispositivo.')+'</div></div>';
}

var plSel={},plOver={},plDisc="",plTitle="";
function tp(p){return [p.brand,p.veh].filter(Boolean).join(" · ")}
function plPrice(p){
  var o=plOver[p.id];if(o!==undefined&&!isNaN(o))return o;
  var d=parseFloat(String(plDisc).replace(",","."));if(isNaN(d)||d<0)d=0;if(d>100)d=100;
  return Math.round(p.price*(1-d/100)*100)/100;
}
function plItems(){return S.products.filter(function(p){return plSel[p.id]}).sort(function(a,b){return a.kind===b.kind?a.name.localeCompare(b.name,"es"):(a.kind==="equipamiento"?-1:1)})}
function plName(){return (plTitle||"").trim()||"Lista de precios"}
function kindName(k){return k==="accesorios"?"Accesorios":"Equipamiento"}
function plText(){
  var out=["*"+plName()+"*",new Date().toLocaleDateString("es",{dateStyle:"long"})],cur="";
  plItems().forEach(function(p){
    if(p.kind!==cur){cur=p.kind;out.push("","*"+kindName(cur)+"*")}
    out.push("• "+p.name+(tp(p)?" ("+tp(p)+")":"")+": "+money(plPrice(p)));
  });
  return out.join("\n");
}
function plCsv(){return csv([["Tipo","Descripción","Marca","Vehículo","Precio"]].concat(plItems().map(function(p){return [kindName(p.kind),p.name,p.brand,p.veh,cn(plPrice(p))]})))}
function plPrint(){
  var w=window.open("","_blank");if(!w){toast("Permite las ventanas emergentes para imprimir");return}
  var h='<!doctype html><html lang="es"><head><meta charset="utf-8"><title>'+esc(plName())+'</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{font-size:22px;margin:0 0 4px}p{margin:0 0 12px;color:#555}h2{font-size:16px;margin:18px 0 6px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ccc;padding:8px;text-align:left;font-size:14px}th:last-child,td:last-child{text-align:right}</style></head><body><h1>'+esc(plName())+'</h1><p>'+esc(new Date().toLocaleDateString("es",{dateStyle:"long"}))+'</p>',cur="";
  plItems().forEach(function(p){
    if(p.kind!==cur){if(cur)h+='</table>';cur=p.kind;h+='<h2>'+kindName(cur)+'</h2><table><tr><th>Descripción</th><th>Marca</th><th>Vehículo</th><th>Precio</th></tr>'}
    h+='<tr><td>'+esc(p.name)+'</td><td>'+esc(p.brand||"")+'</td><td>'+esc(p.veh||"")+'</td><td>'+money(plPrice(p))+'</td></tr>';
  });
  h+='</table></body></html>';
  w.document.write(h);w.document.close();w.focus();w.print();
}
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t);
  return new Promise(function(res,rej){var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");res()}catch(e){rej(e)}a.remove()});
}
function plist(){
  var list=filtered(),sel=S.products.filter(function(p){return plSel[p.id]}),n=sel.length;
  var hasOv=sel.some(function(p){return plOver[p.id]!==undefined});
  var h='<div class="card"><h2>Lista de precios para mayoristas</h2><label for="pltitle" style="margin-top:0">Título de la lista</label><input id="pltitle" placeholder="Ej.: Mayoristas noviembre" value="'+esc(plTitle)+'"><label for="pldisc">Descuento sobre el precio actual (%)</label><input id="pldisc" type="text" inputmode="decimal" placeholder="0" value="'+esc(plDisc)+'"><div class="meta" style="margin-top:8px;color:var(--muted)">Para fijar un precio distinto en un producto, escríbelo en su fila una vez seleccionado. Los precios de tus productos no se modifican.</div></div>';
  h+='<div class="card"><div class="name">'+n+(n===1?" producto seleccionado":" productos seleccionados")+'</div>';
  if(n){
    h+='<div class="actions" style="margin-top:10px"><button class="btn primary" data-a="plcopy">Copiar texto</button>'+(navigator.share?'<button class="btn primary" data-a="plshare">Compartir</button>':'')+'<button class="btn" data-a="plcsv">Descargar CSV</button><button class="btn" data-a="plprint">Imprimir / PDF</button></div>';
    h+='<div class="actions" style="margin-top:8px"><button class="btn sm" data-a="plnone">Quitar selección</button>'+(hasOv?'<button class="btn sm" data-a="plclearov">Quitar precios fijados</button>':'')+'</div>';
  }else h+='<div class="meta" style="margin-top:6px;color:var(--muted)">Marca los productos de abajo, o filtra por tipo o marca y toca «Seleccionar los filtrados».</div>';
  h+='</div>';
  h+='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar producto"></div>';
  h+=fbar(list,false);
  if(list.length)h+='<div class="row"><button class="btn" data-a="plall" style="flex:1">Seleccionar los '+list.length+' filtrados</button></div>';
  if(!list.length)h+='<div class="empty">Ningún producto coincide con la búsqueda.</div>';
  list.slice(0,300).forEach(function(p){
    var on=!!plSel[p.id];
    h+='<div class="card"><label class="item" style="gap:12px;cursor:pointer"><input type="checkbox" data-a="plsel" data-id="'+p.id+'"'+(on?' checked':'')+' aria-label="Seleccionar '+esc(p.name)+'"><div style="flex:1"><div class="name">'+esc(p.name)+'</div>'+(tags(p)?'<div class="meta">'+tags(p)+'</div>':'')+'<div class="meta">Precio actual: '+money(p.price)+'</div></div></label>'+
      (on?'<div class="plrow"><span class="meta">Precio en la lista ($)'+(plOver[p.id]!==undefined?' · fijado':'')+'</span><input class="plprice" type="text" inputmode="decimal" data-plid="'+p.id+'" value="'+plPrice(p)+'" aria-label="Precio en la lista de '+esc(p.name)+'"></div>':'')+'</div>';
  });
  if(list.length>300)h+='<div class="meta" style="text-align:center">…y '+(list.length-300)+' más. Usa los filtros para acotar la lista.</div>';
  return h;
}

var lkKind="";
function lowBase(){return S.products.filter(function(p){return p.stock<=p.min})}
function lowItems(){
  var words=norm(q).split(/\s+/).filter(Boolean);
  return lowBase().filter(function(p){
    if(lkKind&&p.kind!==lkKind)return false;
    if(words.length){
      var hay=norm(p.name+" "+(p.brand||"")+" "+(p.veh||""));
      if(!words.every(function(w){return hay.indexOf(w)>-1}))return false;
    }
    return true;
  }).sort(function(a,b){return (a.stock-b.stock)||a.name.localeCompare(b.name,"es")});
}
function lkExport(){return lowItems().sort(function(a,b){return a.kind===b.kind?((a.stock-b.stock)||a.name.localeCompare(b.name,"es")):(a.kind==="equipamiento"?-1:1)})}
function lkStock(p){return p.stock<=0?"agotado":"quedan "+p.stock}
function lkText(){
  var out=["*Productos con stock bajo*",new Date().toLocaleDateString("es",{dateStyle:"long"})],cur="";
  lkExport().forEach(function(p){
    if(p.kind!==cur){cur=p.kind;out.push("","*"+kindName(cur)+"*")}
    out.push("• "+p.name+(tp(p)?" ("+tp(p)+")":"")+": "+lkStock(p)+" (mínimo "+p.min+")");
  });
  return out.join("\n");
}
function lkCsv(){return csv([["Tipo","Descripción","Marca","Vehículo","Stock","Stock mínimo","Faltan"]].concat(lkExport().map(function(p){return [kindName(p.kind),p.name,p.brand,p.veh,p.stock,p.min,Math.max(0,p.min-p.stock)]})))}
/*PDF-START*/
var HW=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
function pw(s,size,bold){
  var w=0;
  for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);w+=(c>=32&&c<=126)?HW[c-32]:(c>=192&&c<=223?700:556)}
  return w*size/1000*(bold?1.06:1);
}
function penc(s){
  var o="";
  for(var i=0;i<s.length;i++){
    var c=s.charCodeAt(i);
    if(c===0x2022)c=0x95;else if(c===0x2013)c=0x96;else if(c===0x2014)c=0x97;else if(c>255)c=63;
    if(c===40||c===41||c===92)o+="\\"+String.fromCharCode(c);
    else if(c<32||c>126)o+="\\"+("00"+c.toString(8)).slice(-3);
    else o+=String.fromCharCode(c);
  }
  return o;
}
function pwrap(s,w,size,bold){
  var words=String(s==null?"":s).split(/\s+/).filter(Boolean),lines=[],cur="";
  words.forEach(function(wd){
    while(pw(wd,size,bold)>w){
      var i=1;while(i<wd.length&&pw(wd.slice(0,i+1),size,bold)<=w)i++;
      if(cur){lines.push(cur);cur=""}
      lines.push(wd.slice(0,i));wd=wd.slice(i);
    }
    var t=cur?cur+" "+wd:wd;
    if(pw(t,size,bold)<=w)cur=t;else{lines.push(cur);cur=wd}
  });
  if(cur)lines.push(cur);
  return lines.length?lines:[""];
}
function makePdf(o){
  var PW=595,PH=842,M=40,pages=[],ops,y,cols=o.cols;
  function newPage(){ops=[];pages.push(ops);y=PH-M}
  function txt(x,yy,s,size,bold){ops.push("BT /"+(bold?"F2":"F1")+" "+size+" Tf "+x.toFixed(2)+" "+yy.toFixed(2)+" Td ("+penc(s)+") Tj ET")}
  function rect(x,yy,w,h,g){ops.push(g+" g "+x.toFixed(2)+" "+yy.toFixed(2)+" "+w.toFixed(2)+" "+h.toFixed(2)+" re f 0 g")}
  function hline(yy,g){ops.push(g+" G 0.5 w "+M+" "+yy.toFixed(2)+" m "+(PW-M)+" "+yy.toFixed(2)+" l S")}
  function header(){
    var x=M;rect(M,y-18,PW-2*M,18,"0.9");
    cols.forEach(function(c){var tw=pw(c.h,9,true);txt(c.r?x+c.w-tw-4:x+4,y-12.5,c.h,9,true);x+=c.w});
    y-=18;
  }
  newPage();
  txt(M,y-16,o.title,18,true);y-=26;
  txt(M,y-10,o.sub,10,false);y-=24;
  o.groups.forEach(function(g){
    if(y<M+90)newPage();
    txt(M,y-12,g.name,13,true);y-=22;
    header();
    g.rows.forEach(function(r){
      var cells=r.map(function(v,i){return pwrap(v,cols[i].w-8,9.5,false)});
      var n=Math.max.apply(null,cells.map(function(c){return c.length}));
      var h=n*12+8;
      if(y-h<M+20){newPage();header()}
      var x=M;
      cells.forEach(function(lines,i){
        lines.forEach(function(ln,k){var tw=pw(ln,9.5,false);txt(cols[i].r?x+cols[i].w-tw-4:x+4,y-12-k*12,ln,9.5,false)});
        x+=cols[i].w;
      });
      y-=h;hline(y,"0.8");
    });
    y-=16;
  });
  var N=pages.length;
  pages.forEach(function(p,i){var s="Página "+(i+1)+" de "+N;ops=p;txt(PW-M-pw(s,8,false),22,s,8,false)});
  var objs=[];
  objs[1]="<< /Type /Catalog /Pages 2 0 R >>";
  objs[2]="<< /Type /Pages /Kids ["+pages.map(function(_,i){return (5+2*i)+" 0 R"}).join(" ")+"] /Count "+N+" >>";
  objs[3]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach(function(p,i){
    var st=p.join("\n");
    objs[5+2*i]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+PW+" "+PH+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(6+2*i)+" 0 R >>";
    objs[6+2*i]="<< /Length "+st.length+" >>\nstream\n"+st+"\nendstream";
  });
  var out="%PDF-1.4\n",off=[],k;
  for(k=1;k<objs.length;k++){off[k]=out.length;out+=k+" 0 obj\n"+objs[k]+"\nendobj\n"}
  var xr=out.length;
  out+="xref\n0 "+objs.length+"\n0000000000 65535 f \n";
  for(k=1;k<objs.length;k++)out+=("0000000000"+off[k]).slice(-10)+" 00000 n \n";
  return out+"trailer\n<< /Size "+objs.length+" /Root 1 0 R >>\nstartxref\n"+xr+"\n%%EOF\n";
}
function lkPdf(){
  var items=lkExport();if(!items.length){toast("No hay productos para exportar");return}
  var groups=[],cur=null;
  items.forEach(function(p){
    if(!cur||cur.k!==p.kind){cur={k:p.kind,name:kindName(p.kind),rows:[]};groups.push(cur)}
    cur.rows.push([p.name,p.brand||"",p.veh||"",String(p.stock),String(p.min)]);
  });
  var f=lkKind?kindName(lkKind):"Equipamiento y accesorios";
  var pdf=makePdf({title:"Productos con stock bajo",sub:f+" · "+new Date().toLocaleDateString("es",{dateStyle:"long"})+" · "+items.length+(items.length===1?" producto":" productos"),cols:[{h:"Descripción",w:190},{h:"Marca",w:95},{h:"Vehículo",w:140},{h:"Stock",w:45,r:true},{h:"Mínimo",w:45,r:true}],groups:groups});
  saveFile("stock-bajo-"+ymd(Date.now())+".pdf",pdf,"application/pdf");
  toast("PDF descargado");
}
/*PDF-END*/

function lowlist(){
  var base=lowBase(),items=lowItems();
  var cE=base.filter(function(p){return p.kind==="equipamiento"}).length,cA=base.filter(function(p){return p.kind==="accesorios"}).length;
  var zero=base.filter(function(p){return p.stock<=0}).length;
  var h='<div class="stats"><div class="stat"><b>'+base.length+'</b><span>Con stock bajo</span></div><div class="stat"><b>'+zero+'</b><span>Agotados</span></div></div>';
  h+='<div class="row" style="flex-wrap:wrap" role="group" aria-label="Filtrar por tipo">'+[["","Todos ("+base.length+")"],["equipamiento","Equipamiento ("+cE+")"],["accesorios","Accesorios ("+cA+")"]].map(function(m){return '<button class="chip pay" style="flex:1 1 30%" data-a="lkkind" data-v="'+m[0]+'" aria-pressed="'+(lkKind===m[0])+'">'+m[1]+'</button>'}).join("")+'</div>';
  h+='<div class="row"><input id="search" type="search" placeholder="Buscar por nombre, marca o vehículo" aria-label="Buscar producto"></div>';
  h+='<div class="actions" style="margin-bottom:12px">'+(items.length?'<button class="btn primary" data-a="lkcopy">Copiar texto</button>'+(navigator.share?'<button class="btn primary" data-a="lkshare">Compartir</button>':'')+'<button class="btn" data-a="lkcsv">Descargar CSV</button><button class="btn primary" data-a="lkpdf">Descargar PDF</button>':'')+'<button class="btn" data-a="refresh">Actualizar</button></div>';
  if(!base.length)return h+'<div class="empty">No hay productos con stock bajo. 🎉</div>';
  if(!items.length)return h+'<div class="empty">Ningún producto con stock bajo coincide con los filtros.</div>';
  h+='<div class="meta" style="margin-bottom:8px;color:var(--muted)">'+items.length+(items.length===1?" producto":" productos")+' · los más urgentes primero</div>';
  items.forEach(function(p){
    h+='<div class="card item"><div><div class="name">'+esc(p.name)+'</div>'+(tags(p)?'<div class="meta">'+tags(p)+'</div>':'')+'<div class="meta">'+kindName(p.kind)+' · mínimo '+p.min+(p.stock<=0?' · agotado':' · faltan '+Math.max(0,p.min-p.stock)+' para el mínimo')+'</div></div><div class="qty '+qcls(p)+'">'+p.stock+'</div></div>';
  });
  return h;
}

function msg(e){return (e&&e.message)||"Error inesperado"}
function ck(r){if(r.error)throw r.error;return r}
async function load(){
  var r=await Promise.all([
    sb.from("products").select("*").order("name"),
    sb.from("sales").select("*, sale_items(*)").order("created_at",{ascending:false}).limit(1000),
    sb.from("expenses").select("*").order("date",{ascending:false}).limit(1000)]);
  r.forEach(ck);
  S.products=r[0].data.map(function(p){return {id:p.id,name:p.name,price:Number(p.price),stock:p.stock,min:p.min_stock,brand:p.brand||"",veh:p.vehicle||"",kind:p.category||"equipamiento"}});
  var bl=document.querySelector("#brands");if(bl)bl.innerHTML=uniq(S.products.map(function(p){return p.brand})).map(function(b){return '<option value="'+esc(b)+'">'}).join("");
  S.sales=r[1].data.map(function(x){return {id:x.id,date:x.created_at,total:Number(x.total),void:x.void,pay:x.payment_method||"efectivo",items:x.sale_items.map(function(i){return {rid:i.id,id:i.product_id,name:i.name,qty:i.qty,price:Number(i.price),brand:i.brand||"",veh:i.vehicle||""}})}}).reverse();
  S.expenses=r[2].data.map(function(x){return {id:x.id,desc:x.description,cat:x.category,amount:Number(x.amount),date:x.date}});
  render();
}
var sub=null,tm=null;
function soon(){clearTimeout(tm);tm=setTimeout(function(){load().catch(function(e){toast(msg(e))})},300)}
function listen(){if(sub)return;sub=sb.channel("cambios");(role==="admin"?["products","sales","expenses"]:["products"]).forEach(function(t){sub.on("postgres_changes",{event:"*",schema:"public",table:t},soon)});sub.subscribe()}
var TABS=[["inv","Equipamiento"],["acc","Accesorios"],["sell","Vender"],["hist","Historial"],["exp","Gastos"],["price","Precios"],["plist","Lista de precios"],["lowlist","Stock bajo"],["bkp","Copia de seguridad"]];
var MAIN={admin:["sell","hist","exp"],viewer:["inv","acc"]};
var ALL={admin:["inv","acc","sell","hist","exp","price","plist","lowlist","bkp"],viewer:["inv","acc"]};
var started=false;
function tabLabel(k){var t=TABS.filter(function(x){return x[0]===k})[0];return t?t[1]:""}
function buildMenus(){
  $("#mainnav").innerHTML=MAIN[role].map(function(k){return '<button role="tab" data-tab="'+k+'" aria-selected="'+(tab===k)+'">'+tabLabel(k)+'</button>'}).join("");
  $("#menulist").innerHTML=ALL[role].map(function(k){return '<button class="menuitem" data-tab="'+k+'" aria-selected="'+(tab===k)+'">'+tabLabel(k)+'</button>'}).join("");
}
function openMenu(){$("#drawer").classList.add("open");$("#scrim").classList.add("open");$("#menubtn").setAttribute("aria-expanded","true");$("#menuclose").focus()}
function closeMenu(){
  var d=$("#drawer");if(!d.classList.contains("open"))return;
  d.classList.remove("open");$("#scrim").classList.remove("open");
  var b=$("#menubtn");b.setAttribute("aria-expanded","false");b.focus();
}
$("#menubtn").onclick=openMenu;$("#menuclose").onclick=closeMenu;$("#scrim").onclick=closeMenu;
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeMenu()});
async function start(session){
  if(!session){sb.removeAllChannels();sub=null;S={products:[],sales:[],expenses:[]};$("#app").hidden=true;$("#auth").hidden=false;document.body.removeAttribute("data-role");started=false;closeMenu();return}
  $("#auth").hidden=true;$("#app").hidden=false;
  var pr=await sb.from("profiles").select("role").eq("user_id",session.user.id).maybeSingle();
  role=(pr.data&&pr.data.role)||"viewer";
  document.body.dataset.role=role;
  if(!started){tab=role==="admin"?"sell":"inv";started=true}
  buildMenus();
  $("#sync").textContent=session.user.email+(role==="admin"?" · Administración":" · Consulta");
  listen();
  try{await load()}catch(e){toast(msg(e))}
}
sb.auth.onAuthStateChange(function(ev,session){setTimeout(function(){start(session)},0)});
$("#aform").addEventListener("submit",async function(e){
  e.preventDefault();$("#aerr").textContent="";
  var r=await sb.auth.signInWithPassword({email:$("#aemail").value.trim(),password:$("#apass").value});
  if(r.error)$("#aerr").textContent="Correo o contraseña incorrectos";
});
$("#backup").onclick=function(){closeMenu();sb.auth.signOut()};

document.addEventListener("input",function(e){
  if(e.target.id==="pval"){pval=e.target.value;pvFill()}
  else if(e.target.id==="pltitle"){plTitle=e.target.value}
  else if(e.target.dataset&&e.target.dataset.plid){
    var pv=parseFloat(String(e.target.value).replace(",","."));
    if(isNaN(pv)||pv<0)delete plOver[e.target.dataset.plid];else plOver[e.target.dataset.plid]=pv;
  }
  else if(e.target.id==="pldisc"){
    var dp=e.target.selectionStart;plDisc=e.target.value.replace(/[^0-9.,]/g,"");render();
    var dn=$("#pldisc");if(dn){dn.focus();try{dn.setSelectionRange(dp,dp)}catch(_){}}
  }
  else if(e.target.id==="cpct"){
    var pos=e.target.selectionStart;cpct=e.target.value.replace(/[^0-9.,]/g,"");render();
    var n=$("#cpct");if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(_){}}
  }
});
document.addEventListener("change",function(e){
  if(e.target.id==="fbrand"){fBrand=e.target.value;render()}
  else if(e.target.id==="fveh"){fVeh=e.target.value;render()}
  else if(e.target.id==="fkind"){fKind=e.target.value;render()}
  else if(e.target.id==="hfrom"){hFrom=e.target.value;render()}
  else if(e.target.id==="hto"){hTo=e.target.value;render()}
  else if(e.target.id==="ecatf"){eCat=e.target.value;render()}
});
document.addEventListener("click",async function(e){
  if(e.target.id==="cpct"&&pay==="tarjeta")return;
  var t=e.target.closest("[data-tab],[data-a]");if(!t)return;
  if(t.dataset.tab){closeMenu();tab=t.dataset.tab;q="";fBrand="";fVeh="";fLow=false;fKind="";pval="";hFrom="";hTo="";hPay="";hVoid=false;eCat="";lkKind="";render();return}
  var a=t.dataset.a,id=t.dataset.id,p=id&&find(id);
  try{
    if(a==="new"){editId=null;$("#ptitle").textContent=tab==="acc"?"Nuevo accesorio":"Nuevo equipamiento";$("#pform").reset();$("#pmin").value=3;$("#pdlg").showModal()}
    else if(a==="edit"&&p){editId=id;$("#ptitle").textContent="Editar producto";$("#pname").value=p.name;$("#pbrand").value=p.brand;$("#pveh").value=p.veh;$("#pprice").value=p.price;$("#pstock").value=p.stock;$("#pmin").value=p.min;$("#pdlg").showModal()}
    else if(a==="restock"&&p){restockId=id;$("#rtitle").textContent="Agregar stock: "+p.name;$("#rform").reset();$("#rdlg").showModal()}
    else if(a==="del"&&p){if(confirm("¿Eliminar «"+p.name+"»? Las ventas pasadas se conservan.")){ck(await sb.from("products").delete().eq("id",id));delete cart[id];await load()}}
    else if(a==="add"&&p){if((cart[id]||0)<p.stock){cart[id]=(cart[id]||0)+1;render()}}
    else if(a==="inc"&&p){if(cart[id]<p.stock){cart[id]++;render()}}
    else if(a==="dec"){cart[id]--;if(cart[id]<=0)delete cart[id];render()}
    else if(a==="clear"){cart={};render()}
    else if(a==="low"){fLow=!fLow;render()}
    else if(a==="pay"){pay=t.dataset.v;render()}
    else if(a==="cartToggle"){cartOpen=!cartOpen;render()}
    else if(a==="plsel"){if(plSel[id])delete plSel[id];else plSel[id]=true;render()}
    else if(a==="plall"){filtered().forEach(function(p){plSel[p.id]=true});render()}
    else if(a==="plnone"){plSel={};plOver={};render()}
    else if(a==="plclearov"){plOver={};render()}
    else if(a==="plcopy"){await copyText(plText());toast("Lista copiada. Pégala en WhatsApp o donde quieras")}
    else if(a==="plshare"){navigator.share({title:plName(),text:plText()}).catch(function(){})}
    else if(a==="plcsv"){saveFile("lista-de-precios-"+ymd(Date.now())+".csv",plCsv(),"text/csv;charset=utf-8");toast("Archivo descargado")}
    else if(a==="plprint"){plPrint()}
    else if(a==="lkkind"){lkKind=t.dataset.v;render()}
    else if(a==="lkcopy"){await copyText(lkText());toast("Lista copiada. Pégala en WhatsApp o donde quieras")}
    else if(a==="lkshare"){navigator.share({title:"Productos con stock bajo",text:lkText()}).catch(function(){})}
    else if(a==="lkcsv"){saveFile("stock-bajo-"+ymd(Date.now())+".csv",lkCsv(),"text/csv;charset=utf-8");toast("Archivo descargado")}
    else if(a==="lkpdf"){lkPdf()}
    else if(a==="bkpjson"||a==="bkpcsv"){
      t.disabled=true;toast("Preparando la descarga…");
      var bd=await getBackup(),stamp=ymd(Date.now());
      if(a==="bkpjson"){
        saveFile("backup-stock-ventas-"+stamp+".json",JSON.stringify({version:1,fecha:new Date().toISOString(),tablas:bd},null,2),"application/json");
        try{localStorage.setItem("lastBackup",new Date().toLocaleString("es"))}catch(e){}
        toast("Copia lista: "+bd.products.length+" productos, "+bd.sales.length+" ventas, "+bd.expenses.length+" gastos");
      }else{
        saveFile(t.dataset.v+"-"+stamp+".csv",csvFor(t.dataset.v,bd),"text/csv;charset=utf-8");
        toast("Archivo "+t.dataset.v+" descargado");
      }
      render();
    }
    else if(a==="hrange"){var td=ymd(Date.now());hTo=td;hFrom=t.dataset.v==="month"?td.slice(0,8)+"01":td;render()}
    else if(a==="hclear"){hFrom="";hTo="";hPay="";hVoid=false;eCat="";q="";render()}
    else if(a==="hpay"){hPay=t.dataset.v;render()}
    else if(a==="hvoid"){hVoid=!hVoid;render()}
    else if(a==="refresh"){await load();toast("Datos actualizados")}
    else if(a==="pmode"){pmode=t.dataset.v;render()}
    else if(a==="applyprices"){
      var rows=filtered().map(function(p){return {id:p.id,price:newPrice(p)}}).filter(function(r){return r.price!==null&&r.price!==find(r.id).price});
      if(!rows.length)return;
      if(confirm("¿Cambiar el precio de "+rows.length+" productos? Las ventas ya registradas no cambian.")){
        t.disabled=true;
        ck(await sb.rpc("update_prices",{p_updates:rows}));
        pval="";await load();toast("Precios actualizados en "+rows.length+" productos");
      }
    }
    else if(a==="reset"){fBrand="";fVeh="";fLow=false;fKind="";q="";render()}
    else if(a==="checkout"){
      var items=Object.keys(cart).map(function(k){return {product_id:k,qty:cart[k]}});
      if(!items.length)return;
      var tot=cartTotal();
      t.disabled=true;
      ck(await sb.rpc("create_sale",{p_items:items,p_payment:pay}));
      cart={};pay="efectivo";await load();toast("Venta registrada: "+money(tot));
    }
    else if(a==="editprices"){
      var sl=S.sales.find(function(x){return x.id===id});
      if(sl&&!sl.void){editSale=id;
        $("#slist").innerHTML=sl.items.map(function(i){return '<label for="pr'+i.rid+'">'+i.qty+' × '+esc(i.name)+(tags(i)?' ('+tags(i)+')':'')+'</label><input id="pr'+i.rid+'" data-rid="'+i.rid+'" type="number" min="0" step="0.01" inputmode="decimal" value="'+i.price+'" required>'}).join("");
        $("#sdlg").showModal()}
    }
    else if(a==="void"){if(confirm("¿Anular esta venta y devolver las unidades al stock?")){ck(await sb.rpc("void_sale",{p_sale_id:id}));await load();toast("Venta anulada")}}
    else if(a==="newexp"){$("#eform").reset();$("#edate").value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);$("#edlg").showModal()}
    else if(a==="delexp"){if(confirm("¿Eliminar este gasto?")){ck(await sb.from("expenses").delete().eq("id",id));await load()}}
  }catch(err){toast(msg(err));load().catch(function(){})}
});
$("#pform").addEventListener("submit",async function(e){
  if(e.submitter&&e.submitter.value!=="ok")return;
  var d={name:$("#pname").value.trim(),brand:$("#pbrand").value.trim(),vehicle:$("#pveh").value.trim(),price:parseFloat($("#pprice").value)||0,stock:parseInt($("#pstock").value,10)||0,min_stock:parseInt($("#pmin").value,10)||0};
  if(!d.name)return;
  try{
    if(editId)ck(await sb.from("products").update(d).eq("id",editId));else ck(await sb.from("products").insert(Object.assign({category:tab==="acc"?"accesorios":"equipamiento"},d)));
    await load();
  }catch(err){toast(msg(err))}
});
$("#rform").addEventListener("submit",async function(e){
  if(e.submitter&&e.submitter.value!=="ok")return;
  var n=parseInt($("#rqty").value,10);
  if(!(n>0))return;
  try{ck(await sb.rpc("add_stock",{p_id:restockId,p_qty:n}));await load();toast("+"+n+" unidades")}catch(err){toast(msg(err))}
});
var editSale=null;
$("#sform").addEventListener("submit",async function(e){
  if(e.submitter&&e.submitter.value!=="ok")return;
  var prices=[].map.call(document.querySelectorAll("#slist input"),function(x){return {item_id:x.dataset.rid,price:parseFloat(x.value)}});
  if(!prices.length||prices.some(function(x){return !(x.price>=0)}))return;
  try{ck(await sb.rpc("update_sale_prices",{p_sale_id:editSale,p_prices:prices}));await load();toast("Precios actualizados")}catch(err){toast(msg(err))}
});
$("#eform").addEventListener("submit",async function(e){
  if(e.submitter&&e.submitter.value!=="ok")return;
  var am=parseFloat($("#eamt").value),d=$("#edesc").value.trim();
  if(!d||!(am>0))return;
  try{ck(await sb.from("expenses").insert({description:d,category:$("#ecat").value,amount:am,date:$("#edate").value}));await load();toast("Gasto registrado: "+money(am))}catch(err){toast(msg(err))}
});
})();
