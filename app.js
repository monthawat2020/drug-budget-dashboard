/* ============================================================
   Budget Drug Dashboard — Application Logic
   ============================================================ */
(function(){
"use strict";

const DATA = window.BUDGET_DATA;
const PALETTE = ['#2563eb','#7c3aed','#0d9488','#d97706','#e11d48','#0891b2','#65a30d','#db2777','#4f46e5','#ca8a04','#0ea5e9','#9333ea'];
const STRAT_COLOR = {
  'ป้องกัน/สร้างภูมิคุ้มกัน':'#16a34a',
  'ปราบปราม':'#e11d48',
  'บำบัดรักษา/ฟื้นฟู':'#2563eb',
  'บริหารจัดการ/อื่นๆ':'#d97706'
};

// ---------- State ----------
const state = {
  year: '2570',
  ministry: '',
  strategy: '',
  cap: '',
  search: ''
};
const charts = {};

// ---------- Helpers ----------
const $ = (s,el=document)=>el.querySelector(s);
const $$ = (s,el=document)=>Array.from(el.querySelectorAll(s));
const rowsForYear = y => (y==='2570'? DATA.rows2570 : DATA.rows2569);

function fmtBaht(n){
  if(n==null) return '-';
  return new Intl.NumberFormat('th-TH').format(Math.round(n));
}
function fmtShort(n){
  const a = Math.abs(n);
  if(a>=1e9) return (n/1e9).toFixed(2)+' พันล้าน';
  if(a>=1e6) return (n/1e6).toFixed(1)+' ล้าน';
  if(a>=1e3) return (n/1e3).toFixed(0)+'k';
  return fmtBaht(n);
}
function fmtPct(n){ return (n*100).toFixed(1)+'%'; }
function sum(arr,f){ return arr.reduce((s,x)=>s+(f?f(x):x),0); }
function groupSum(rows,key){
  const m = new Map();
  rows.forEach(r=>{ m.set(r[key], (m.get(r[key])||0)+r.amount); });
  return Array.from(m,([k,v])=>({key:k,value:v})).sort((a,b)=>b.value-a.value);
}
function isDark(){ return document.documentElement.getAttribute('data-theme')==='dark'; }
function safeStorageGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function safeStorageSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
function gridColor(){ return isDark()? 'rgba(255,255,255,.08)':'rgba(0,0,0,.06)'; }
function tickColor(){ return isDark()? '#a8b3c7':'#5a6577'; }

// ---------- Filtering ----------
function applyFilters(rows){
  return rows.filter(r=>{
    if(state.ministry && r.min_name!==state.ministry) return false;
    if(state.strategy && r.strategy!==state.strategy) return false;
    if(state.cap && r.cap_ncap!==state.cap) return false;
    if(state.search){
      const q = state.search.toLowerCase();
      const hay = (r.min_name+r.agc_name+r.output_name+r.act_name+r.item_name+r.strategy).toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}
function currentRows(){ return applyFilters(rowsForYear(state.year)); }

// ============================================================
//  CHART FACTORY
// ============================================================
function destroyChart(id){ if(charts[id]){ charts[id].destroy(); delete charts[id]; } }

const baseOpts = ()=>({
  responsive:true, maintainAspectRatio:false,
  plugins:{
    legend:{labels:{color:tickColor(),font:{family:'Sarabun',size:12},boxWidth:14,padding:12}},
    datalabels:{display:false},
    tooltip:{
      backgroundColor: isDark()?'#1b2333':'#1a2233', titleColor:'#fff', bodyColor:'#e8edf6',
      padding:11, cornerRadius:9, titleFont:{family:'Sarabun',size:13,weight:'700'},
      bodyFont:{family:'Sarabun',size:13}, displayColors:true, boxPadding:4
    }
  }
});

function hbar(id,labels,values,colors,opts={}){
  destroyChart(id); const ctx = document.getElementById(id); if(!ctx) return;
  const o = baseOpts();
  charts[id] = new Chart(ctx,{
    type:'bar',
    data:{labels,datasets:[{data:values,backgroundColor:colors||PALETTE[0],borderRadius:6,maxBarThickness:34}]},
    options:{...o, indexAxis:'y',
      onClick:opts.onClick,
      plugins:{...o.plugins,legend:{display:false},
        tooltip:{...o.plugins.tooltip,callbacks:{label:c=>'  '+fmtBaht(c.parsed.x)+' บาท'+(opts.pctOf?'  ('+fmtPct(c.parsed.x/opts.pctOf)+')':'')}},
        datalabels:{display:opts.showLabels!==false,anchor:'end',align:'end',color:tickColor(),
          font:{family:'Sarabun',size:11,weight:'600'},formatter:v=>fmtShort(v),clamp:true}},
      scales:{
        x:{grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{family:'Sarabun',size:11}}},
        y:{grid:{display:false},ticks:{color:tickColor(),font:{family:'Sarabun',size:11.5},crossAlign:'far',
           callback:function(v){const l=this.getLabelForValue(v);return l.length>32?l.slice(0,31)+'…':l;}}}
      },
      layout:{padding:{right:opts.showLabels!==false?54:8}}
    }
  });
}

function donut(id,labels,values,colors,opts={}){
  destroyChart(id); const ctx = document.getElementById(id); if(!ctx) return;
  const o = baseOpts(); const total = sum(values);
  charts[id] = new Chart(ctx,{
    type:'doughnut',
    data:{labels,datasets:[{data:values,backgroundColor:colors||PALETTE,borderWidth:2,borderColor:isDark()?'#151b29':'#fff'}]},
    options:{...o, cutout:opts.cutout||'62%', onClick:opts.onClick,
      plugins:{...o.plugins,
        legend:{position:opts.legendPos||'bottom',labels:{color:tickColor(),font:{family:'Sarabun',size:11.5},boxWidth:12,padding:9}},
        tooltip:{...o.plugins.tooltip,callbacks:{label:c=>'  '+fmtBaht(c.parsed)+' ('+fmtPct(c.parsed/total)+')'}},
        datalabels:{display:opts.showLabels!==false,color:'#fff',font:{family:'Sarabun',size:11,weight:'700'},
          formatter:(v)=> (v/total>=0.05)? fmtPct(v/total):'',textShadowBlur:4,textShadowColor:'rgba(0,0,0,.5)'}}
    }
  });
}

// ============================================================
//  SECTION RENDERERS
// ============================================================
function renderOverview(){
  const rows = currentRows();
  const total = sum(rows,r=>r.amount);
  const otherYear = state.year==='2570'?'2569':'2570';
  const otherRows = applyFilters(rowsForYear(otherYear));
  const otherTotal = sum(otherRows,r=>r.amount);
  const nMin = new Set(rows.map(r=>r.min_name)).size;
  const nAgc = new Set(rows.map(r=>r.agc_name)).size;
  const avg = rows.length? total/rows.length : 0;
  const delta = total-otherTotal;
  const deltaPct = otherTotal? delta/otherTotal : 0;

  // KPI cards
  const kpis = [
    {label:'งบประมาณรวม',icon:'💰',value:fmtShort(total),unit:'บาท',sub:fmtBaht(total)+' บาท',bar:'#2563eb',
     delta:{v:deltaPct,txt:(delta>=0?'+':'')+fmtShort(delta)+' vs ปี '+otherYear}},
    {label:'จำนวนรายการ',icon:'📋',value:fmtBaht(rows.length),unit:'รายการ',sub:'งบเฉลี่ย '+fmtShort(avg)+'/รายการ',bar:'#7c3aed'},
    {label:'กระทรวงที่เกี่ยวข้อง',icon:'🏛️',value:nMin,unit:'กระทรวง',sub:nAgc+' หน่วยรับงบประมาณ',bar:'#0d9488'},
    {label:'งบสูงสุดรายโครงการ',icon:'🔝',value:fmtShort(Math.max(...rows.map(r=>r.amount),0)),unit:'บาท',
     sub:topProjectName(rows),bar:'#d97706'},
  ];
  $('#kpiGrid').innerHTML = kpis.map(k=>`
    <div class="kpi" style="--accent-bar:${k.bar}">
      <div class="k-label">${k.icon} ${k.label}</div>
      <div class="k-value">${k.value} <span class="k-unit">${k.unit}</span></div>
      ${k.delta? `<span class="k-delta ${k.delta.v>0?'up':k.delta.v<0?'down':'flat'}">${k.delta.v>0?'▲':k.delta.v<0?'▼':'—'} ${fmtPct(Math.abs(k.delta.v))} · ${k.delta.txt}</span>`:''}
      <div class="k-sub">${k.sub}</div>
    </div>`).join('');

  // Ministry chart (clickable)
  const byMin = groupSum(rows,'min_name');
  hbar('chMinistry', byMin.map(d=>d.key), byMin.map(d=>d.value),
    byMin.map((_,i)=>PALETTE[i%PALETTE.length]),
    {pctOf:total, onClick:(e,els)=>{ if(els.length){ toggleFilter('ministry', byMin[els[0].index].key); } }});

  // Strategy donut
  const byStr = groupSum(rows,'strategy');
  donut('chStrategyDonut', byStr.map(d=>d.key), byStr.map(d=>d.value),
    byStr.map(d=>STRAT_COLOR[d.key]||'#888'),
    {onClick:(e,els)=>{ if(els.length){ toggleFilter('strategy', byStr[els[0].index].key); } }});

  // Cap/ncap
  const byCap = groupSum(rows,'cap_ncap');
  donut('chCap', byCap.map(d=>d.key), byCap.map(d=>d.value), ['#2563eb','#d97706','#0d9488'],
    {onClick:(e,els)=>{ if(els.length){ toggleFilter('cap', byCap[els[0].index].key); } }});

  // Objc (budget category)
  const byObjc = groupSum(rows,'objc');
  donut('chObjc', byObjc.map(d=>d.key), byObjc.map(d=>d.value), PALETTE);

  // Top projects (aggregate by output_name)
  const byProj = groupSum(rows,'output_name').slice(0,10);
  hbar('chTopProjects', byProj.map(d=>d.key), byProj.map(d=>d.value),
    byProj.map((_,i)=>PALETTE[i%PALETTE.length]), {pctOf:total});
}
function topProjectName(rows){
  if(!rows.length) return '-';
  const top = rows.reduce((a,b)=>a.amount>b.amount?a:b);
  return (top.agc_name||top.min_name);
}

function renderMinistry(){
  const rows = currentRows();
  const total = sum(rows,r=>r.amount);
  const byMin = groupSum(rows,'min_name');
  hbar('chMinistryBar', byMin.map(d=>d.key), byMin.map(d=>d.value),
    byMin.map((_,i)=>PALETTE[i%PALETTE.length]),
    {pctOf:total, onClick:(e,els)=>{ if(els.length) toggleFilter('ministry',byMin[els[0].index].key); }});

  const byAgc = groupSum(rows,'agc_name').slice(0,15);
  hbar('chAgency', byAgc.map(d=>d.key), byAgc.map(d=>d.value),
    byAgc.map((_,i)=>PALETTE[i%PALETTE.length]), {pctOf:total});

  // Ministry x strategy stacked
  stackedStrategyByMinistry('chMinStrategy', rows, 8);

  // table
  const tbl = $('#tblMinistry');
  const max = byMin[0]?byMin[0].value:1;
  tbl.innerHTML = `<thead><tr><th class="rank">#</th><th>กระทรวง</th><th class="num">งบประมาณ (บาท)</th><th class="num">สัดส่วน</th><th>รายการ</th></tr></thead><tbody>`+
    byMin.map((d,i)=>{
      const cnt = rows.filter(r=>r.min_name===d.key).length;
      return `<tr style="cursor:pointer" data-min="${escAttr(d.key)}">
        <td class="rank">${i+1}</td>
        <td>${esc(d.key)}</td>
        <td class="num bar-cell"><span class="mini-bar" style="width:${(d.value/max*100).toFixed(1)}%"></span><span>${fmtBaht(d.value)}</span></td>
        <td class="num">${fmtPct(d.value/total)}</td>
        <td class="num">${cnt}</td></tr>`;
    }).join('')+`</tbody>`;
  $$('#tblMinistry tbody tr').forEach(tr=>tr.onclick=()=>toggleFilter('ministry',tr.dataset.min));
}

function stackedStrategyByMinistry(id, rows, topN){
  const byMin = groupSum(rows,'min_name').slice(0,topN);
  const mins = byMin.map(d=>d.key);
  const strategies = Object.keys(STRAT_COLOR);
  const datasets = strategies.map(s=>({
    label:s, backgroundColor:STRAT_COLOR[s], borderRadius:3, maxBarThickness:38,
    data: mins.map(m=> sum(rows.filter(r=>r.min_name===m && r.strategy===s), r=>r.amount))
  }));
  destroyChart(id); const ctx = document.getElementById(id); if(!ctx) return;
  const o = baseOpts();
  charts[id] = new Chart(ctx,{type:'bar',
    data:{labels:mins.map(m=>m.length>24?m.slice(0,23)+'…':m),datasets},
    options:{...o, indexAxis:'y',
      plugins:{...o.plugins,
        tooltip:{...o.plugins.tooltip,callbacks:{label:c=>c.dataset.label+': '+fmtBaht(c.parsed.x)}},
        datalabels:{display:false}},
      scales:{x:{stacked:true,grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{size:10.5}}},
              y:{stacked:true,grid:{display:false},ticks:{color:tickColor(),font:{size:11}}}}}
  });
}

function renderStrategy(){
  const rows = currentRows();
  const total = sum(rows,r=>r.amount);
  const byStr = groupSum(rows,'strategy');
  // strategy cards
  $('#strategyCards').innerHTML = byStr.map(d=>{
    const cnt = rows.filter(r=>r.strategy===d.key).length;
    const pct = total? d.value/total:0;
    return `<div class="scard" style="--sc:${STRAT_COLOR[d.key]||'#888'}">
      <div class="s-name">${esc(d.key)}</div>
      <div class="s-val">${fmtShort(d.value)} <span style="font-size:13px;color:var(--muted)">บาท</span></div>
      <div class="s-pct">${fmtPct(pct)} · ${cnt} รายการ</div>
      <div class="s-bar"><i style="width:${(pct*100).toFixed(1)}%"></i></div>
    </div>`;
  }).join('');

  hbar('chStrategyBar', byStr.map(d=>d.key), byStr.map(d=>d.value),
    byStr.map(d=>STRAT_COLOR[d.key]), {pctOf:total,
    onClick:(e,els)=>{ if(els.length) toggleFilter('strategy',byStr[els[0].index].key); }});

  // strategy x cap grouped
  const caps = groupSum(rows,'cap_ncap').map(d=>d.key);
  const strategies = byStr.map(d=>d.key);
  const dsCap = caps.map((cp,i)=>({label:cp,backgroundColor:PALETTE[i],borderRadius:5,
    data:strategies.map(s=>sum(rows.filter(r=>r.strategy===s&&r.cap_ncap===cp),r=>r.amount))}));
  destroyChart('chStrategyCap'); const ctx=document.getElementById('chStrategyCap');
  const o=baseOpts();
  charts['chStrategyCap']=new Chart(ctx,{type:'bar',data:{labels:strategies,datasets:dsCap},
    options:{...o,plugins:{...o.plugins,tooltip:{...o.plugins.tooltip,callbacks:{label:c=>c.dataset.label+': '+fmtBaht(c.parsed.y)}},datalabels:{display:false}},
    scales:{x:{grid:{display:false},ticks:{color:tickColor(),font:{size:11},callback:function(v){const l=this.getLabelForValue(v);return l.length>14?l.slice(0,13)+'…':l;}}},
            y:{grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{size:10.5}}}}}});

  stackedStrategyByMinistry('chStrategyStack', rows, 8);
}

function renderCompare(){
  const r70=applyFilters(DATA.rows2570), r69=applyFilters(DATA.rows2569);
  const t70=sum(r70,r=>r.amount), t69=sum(r69,r=>r.amount);
  const delta=t70-t69;
  $('#compareKpi').innerHTML = [
    {l:'งบรวมปี 2569',v:fmtShort(t69),u:'บาท',s:fmtBaht(t69),b:'#7c3aed'},
    {l:'งบรวมปี 2570',v:fmtShort(t70),u:'บาท',s:fmtBaht(t70),b:'#2563eb'},
    {l:'เปลี่ยนแปลงสุทธิ',v:(delta>=0?'+':'')+fmtShort(delta),u:'บาท',s:'จากปี 2569',b:delta>=0?'#e11d48':'#16a34a',
     d:{v:t69?delta/t69:0}},
  ].map(k=>`<div class="kpi" style="--accent-bar:${k.b}">
      <div class="k-label">${k.l}</div>
      <div class="k-value">${k.v} <span class="k-unit">${k.u}</span></div>
      ${k.d?`<span class="k-delta ${k.d.v>0?'up':'down'}">${k.d.v>0?'▲':'▼'} ${fmtPct(Math.abs(k.d.v))}</span>`:''}
      <div class="k-sub">${k.s}</div></div>`).join('');

  // Ministry compare grouped
  const mins = Array.from(new Set([...r69,...r70].map(r=>r.min_name)));
  const m70 = mins.map(m=>sum(r70.filter(r=>r.min_name===m),r=>r.amount));
  const m69 = mins.map(m=>sum(r69.filter(r=>r.min_name===m),r=>r.amount));
  // sort by 2570 value
  const order = mins.map((m,i)=>i).sort((a,b)=>m70[b]-m70[a]);
  const oMins=order.map(i=>mins[i]), o70=order.map(i=>m70[i]), o69=order.map(i=>m69[i]);
  groupedBar('chCompareMin', oMins, [
    {label:'ปี 2569',data:o69,color:'#a78bfa'},
    {label:'ปี 2570',data:o70,color:'#2563eb'}
  ], true);

  // strategy compare
  const strs = Object.keys(STRAT_COLOR);
  const s70=strs.map(s=>sum(r70.filter(r=>r.strategy===s),r=>r.amount));
  const s69=strs.map(s=>sum(r69.filter(r=>r.strategy===s),r=>r.amount));
  groupedBar('chCompareStrategy', strs, [
    {label:'ปี 2569',data:s69,color:'#a78bfa'},
    {label:'ปี 2570',data:s70,color:'#2563eb'}
  ], false);

  // delta chart
  const deltas = oMins.map((m,i)=>({key:m,value:o70[i]-o69[i]})).sort((a,b)=>b.value-a.value);
  hbar('chDelta', deltas.map(d=>d.key), deltas.map(d=>d.value),
    deltas.map(d=>d.value>=0?'#e11d48':'#16a34a'), {showLabels:true});

  // table
  const tbl=$('#tblCompare');
  const rowsT = oMins.map((m,i)=>({m,v69:o69[i],v70:o70[i],d:o70[i]-o69[i]}));
  tbl.innerHTML=`<thead><tr><th>กระทรวง</th><th class="num">ปี 2569</th><th class="num">ปี 2570</th><th class="num">เปลี่ยนแปลง</th><th class="num">%</th></tr></thead><tbody>`+
    rowsT.map(r=>`<tr><td>${esc(r.m)}</td><td class="num">${fmtBaht(r.v69)}</td><td class="num">${fmtBaht(r.v70)}</td>
      <td class="num" style="color:${r.d>0?'var(--rose)':r.d<0?'var(--green)':'inherit'}">${r.d>0?'+':''}${fmtBaht(r.d)}</td>
      <td class="num" style="color:${r.d>0?'var(--rose)':r.d<0?'var(--green)':'inherit'}">${r.v69?((r.d/r.v69*100).toFixed(1)+'%'):'ใหม่'}</td></tr>`).join('')+
    `<tr style="font-weight:800;background:var(--surface-2)"><td>รวมทั้งสิ้น</td><td class="num">${fmtBaht(t69)}</td><td class="num">${fmtBaht(t70)}</td>
      <td class="num" style="color:${delta>0?'var(--rose)':'var(--green)'}">${delta>0?'+':''}${fmtBaht(delta)}</td>
      <td class="num">${t69?((delta/t69*100).toFixed(1)+'%'):'-'}</td></tr></tbody>`;
}

function groupedBar(id,labels,datasets,horizontal){
  destroyChart(id); const ctx=document.getElementById(id); if(!ctx) return;
  const o=baseOpts();
  charts[id]=new Chart(ctx,{type:'bar',
    data:{labels:labels.map(l=>l.length>26?l.slice(0,25)+'…':l),
      datasets:datasets.map(d=>({label:d.label,data:d.data,backgroundColor:d.color,borderRadius:5,maxBarThickness:30}))},
    options:{...o, indexAxis:horizontal?'y':'x',
      plugins:{...o.plugins,tooltip:{...o.plugins.tooltip,callbacks:{label:c=>c.dataset.label+': '+fmtBaht(horizontal?c.parsed.x:c.parsed.y)}},datalabels:{display:false}},
      scales:horizontal?
        {x:{grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{size:10.5}}},y:{grid:{display:false},ticks:{color:tickColor(),font:{size:11}}}}:
        {x:{grid:{display:false},ticks:{color:tickColor(),font:{size:10.5},callback:function(v){const l=this.getLabelForValue(v);return l.length>12?l.slice(0,11)+'…':l;}}},y:{grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{size:10.5}}}}
    }});
}

// ============================================================
//  ADVANCED ANALYTICS
// ============================================================
function renderAnalytics(){
  const rows = currentRows();
  const total = sum(rows,r=>r.amount);

  // ----- Pareto by agency -----
  const byAgc = groupSum(rows,'agc_name');
  let cum=0; const cumPct=[];
  byAgc.forEach(d=>{ cum+=d.value; cumPct.push(total? cum/total*100:0); });
  paretoChart('chPareto', byAgc.slice(0,20).map(d=>d.key), byAgc.slice(0,20).map(d=>d.value), cumPct.slice(0,20));

  // ----- Concentration metrics -----
  const vals = byAgc.map(d=>d.value);
  const gini = giniCoef(vals);
  const hhi = sum(vals.map(v=>Math.pow(v/total,2)))*10000;
  // how many agencies cover 80%
  let c=0,n80=0; for(const v of vals){ c+=v; n80++; if(c>=total*0.8) break; }
  const top3pct = sum(byAgc.slice(0,3).map(d=>d.value))/total;
  const cr = [
    {name:'ดัชนี Gini',val:gini.toFixed(3),desc:'ความเหลื่อมล้ำของการจัดสรรงบระหว่างหน่วยงาน (0=เท่ากันหมด, 1=กระจุกสุด)'},
    {name:'ดัชนี HHI',val:Math.round(hhi).toLocaleString(),desc:'ระดับการกระจุกตัว >2,500 = กระจุกตัวสูงมาก'},
    {name:'หน่วยงานที่กินงบ 80%',val:n80+' / '+byAgc.length,desc:'จำนวนหน่วยงานที่รวมกันได้งบ 80% แรก (ยิ่งน้อย ยิ่งกระจุก)'},
    {name:'งบ 3 หน่วยงานสูงสุด',val:fmtPct(top3pct),desc:'สัดส่วนงบที่ตกอยู่กับ 3 หน่วยงานใหญ่ที่สุด'},
  ];
  $('#concentrationBox').innerHTML = cr.map(m=>`
    <div class="metric"><div class="m-info"><div class="m-name">${m.name}</div><div class="m-desc">${m.desc}</div></div>
    <div class="m-val">${m.val}</div></div>`).join('');

  // ----- Treemap (ministry) -----
  renderTreemap(rows,total);

  // ----- Histogram -----
  histogram('chHistogram', rows.map(r=>r.amount));

  // ----- Outliers (mean + 2sd) -----
  const amts = rows.map(r=>r.amount);
  const mean = amts.length? sum(amts)/amts.length:0;
  const sd = Math.sqrt(amts.length? sum(amts.map(a=>Math.pow(a-mean,2)))/amts.length:0);
  const threshold = mean+2*sd;
  const outliers = rows.filter(r=>r.amount>threshold).sort((a,b)=>b.amount-a.amount);
  $('#outlierBox').innerHTML = outliers.length? outliers.map(r=>{
    const z=((r.amount-mean)/sd).toFixed(1);
    return `<div class="outlier"><div class="o-amt">${fmtShort(r.amount)}</div>
      <div class="o-body"><div class="o-name">${esc(r.item_name||r.output_name)}</div>
      <div class="o-meta">${esc(r.agc_name)} · ${esc(r.strategy)}</div>
      <span class="o-z">สูงกว่าค่าเฉลี่ย ${z} S.D.</span></div></div>`;
  }).join('') : '<p style="color:var(--muted)">ไม่พบรายการที่ผิดปกติทางสถิติในชุดข้อมูลที่กรอง</p>';

  // ----- Duplication detection -----
  renderDuplication(rows);

  // ----- Item-level YoY (จับคู่รายการต่อรายการ ข้ามปี — ใช้ข้อมูลทั้งหมด ไม่ขึ้นกับตัวกรอง) -----
  renderItemYoY();
}

function renderItemYoY(){
  const newItems=DATA.rows2570.filter(r=>r._itemStatus==='new');
  const cancelItems=DATA.rows2569.filter(r=>r._itemStatus==='cancel');
  const contItems=DATA.rows2570.filter(r=>r._itemStatus==='cont' && r._itemMatch);
  const newTotal=sum(newItems,r=>r.amount), cancelTotal=sum(cancelItems,r=>r.amount);
  const contN=contItems.length;
  // KPI
  $('#itemYoyKpi').innerHTML=[
    {l:'รายการต่อเนื่อง',v:contN,u:'รายการ',c:'#2563eb',s:'จับคู่ข้ามปีได้'},
    {l:'รายการใหม่ปี 2570',v:newItems.length,u:'รายการ',c:'#16a34a',s:'งบรวม '+fmtShort(newTotal)+' บาท'},
    {l:'รายการที่ถูกตัด',v:cancelItems.length,u:'รายการ',c:'#e11d48',s:'งบรวม '+fmtShort(cancelTotal)+' บาท'},
  ].map(k=>`<div class="iyk" style="--c:${k.c}">
      <div class="iyk-l">${k.l}</div>
      <div class="iyk-v">${k.v} <span>${k.u}</span></div>
      <div class="iyk-s">${k.s}</div></div>`).join('');

  const rowHTML=(r,extra)=>`<div class="ic-row" data-y="${r.year}" data-agc="${escAttr(r.agc)}" data-out="${escAttr(r.output_name)}" data-item="${escAttr(r.item_name)}">
      <div class="ic-info"><div class="ic-name">${esc(r.item_name||'(ไม่ระบุ)')}</div>
        <div class="ic-meta">${esc(r.agc_name)} · ${esc(r.output_name)}</div></div>
      <div class="ic-amt">${extra||fmtBaht(r.amount)}</div></div>`;

  $('#itemNewList').innerHTML=newItems.sort((a,b)=>b.amount-a.amount).slice(0,12).map(r=>rowHTML(r)).join('')
    || '<p class="muted-note">ไม่มี</p>';
  $('#itemCancelList').innerHTML=cancelItems.sort((a,b)=>b.amount-a.amount).slice(0,12).map(r=>rowHTML(r)).join('')
    || '<p class="muted-note">ไม่มี</p>';

  // changed continuing items (by abs delta)
  const changes=contItems.map(r=>({r,d:r.amount-r._itemMatch.amount}))
    .filter(x=>x.d!==0).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,12);
  $('#itemChangeList').innerHTML=changes.map(x=>{
    const r=x.r, cls=x.d>0?'up':'down', pct=r._itemMatch.amount? (x.d/r._itemMatch.amount*100).toFixed(0):'–';
    const extra=`<span class="ic-delta ${cls}">${x.d>0?'▲ +':'▼ '}${fmtBaht(Math.abs(x.d))}</span><span class="ic-pct">${fmtBaht(r._itemMatch.amount)}→${fmtBaht(r.amount)}${pct!=='–'?` (${x.d>0?'+':''}${pct}%)`:''}</span>`;
    return rowHTML(r,extra);
  }).join('') || '<p class="muted-note">ไม่มีรายการที่งบเปลี่ยนแปลง</p>';

  // คลิกแถว → เปิด modal ของรายการนั้น
  $$('#itemNewList .ic-row, #itemCancelList .ic-row, #itemChangeList .ic-row').forEach(el=>{
    el.onclick=()=>{
      const src=el.dataset.y==='2570'?DATA.rows2570:DATA.rows2569;
      const row=src.find(r=>r.agc===el.dataset.agc && r.output_name===el.dataset.out && r.item_name===el.dataset.item);
      if(row) openModal(row);
    };
  });
}

function paretoChart(id,labels,values,cumPct){
  destroyChart(id); const ctx=document.getElementById(id); if(!ctx) return;
  const o=baseOpts();
  charts[id]=new Chart(ctx,{
    data:{labels:labels.map(l=>l.length>16?l.slice(0,15)+'…':l),
      datasets:[
        {type:'bar',label:'งบประมาณ',data:values,backgroundColor:'#2563eb',borderRadius:4,yAxisID:'y',order:2},
        {type:'line',label:'% สะสม',data:cumPct,borderColor:'#e11d48',backgroundColor:'#e11d48',
         yAxisID:'y1',tension:.3,pointRadius:3,pointBackgroundColor:'#e11d48',order:1,borderWidth:2}
      ]},
    options:{...o,
      plugins:{...o.plugins,datalabels:{display:false},
        tooltip:{...o.plugins.tooltip,callbacks:{label:c=>c.datasetIndex===0? 'งบ: '+fmtBaht(c.parsed.y):'สะสม: '+c.parsed.y.toFixed(1)+'%'}}},
      scales:{
        x:{grid:{display:false},ticks:{color:tickColor(),font:{size:10},maxRotation:60,minRotation:45}},
        y:{position:'left',grid:{color:gridColor()},ticks:{color:tickColor(),callback:v=>fmtShort(v),font:{size:10}}},
        y1:{position:'right',min:0,max:100,grid:{display:false},ticks:{color:'#e11d48',callback:v=>v+'%',font:{size:10}}}
      }}
  });
}

function histogram(id,amts){
  // log-scale buckets
  const buckets=[
    {label:'<1 ล้าน',min:0,max:1e6},
    {label:'1–5 ล้าน',min:1e6,max:5e6},
    {label:'5–10 ล้าน',min:5e6,max:1e7},
    {label:'10–50 ล้าน',min:1e7,max:5e7},
    {label:'50–100 ล้าน',min:5e7,max:1e8},
    {label:'>100 ล้าน',min:1e8,max:Infinity},
  ];
  const counts=buckets.map(b=>amts.filter(a=>a>=b.min&&a<b.max).length);
  destroyChart(id); const ctx=document.getElementById(id); if(!ctx) return;
  const o=baseOpts();
  charts[id]=new Chart(ctx,{type:'bar',
    data:{labels:buckets.map(b=>b.label),datasets:[{data:counts,backgroundColor:PALETTE,borderRadius:6}]},
    options:{...o,plugins:{...o.plugins,legend:{display:false},
      tooltip:{...o.plugins.tooltip,callbacks:{label:c=>c.parsed.y+' รายการ'}},
      datalabels:{display:true,anchor:'end',align:'end',color:tickColor(),font:{family:'Sarabun',weight:'700',size:12},formatter:v=>v||''}},
      scales:{x:{grid:{display:false},ticks:{color:tickColor(),font:{size:11}}},
              y:{grid:{color:gridColor()},ticks:{color:tickColor(),precision:0,font:{size:11}},title:{display:true,text:'จำนวนรายการ',color:tickColor()}}}}
  });
}

function renderTreemap(rows,total){
  const byMin = groupSum(rows,'min_name');
  const el = $('#treemap'); el.innerHTML='';
  // simple squarified-ish: flex with proportional width, wrap
  byMin.forEach((d,i)=>{
    const pct=d.value/total;
    const node=document.createElement('div');
    node.className='tm-node';
    node.style.background=PALETTE[i%PALETTE.length];
    // area ~ value; use flex-basis percentage and min height scaling
    const basis=Math.max(pct*100, 8);
    node.style.flex=`${pct} 1 ${basis>60?60:basis}%`;
    node.style.minHeight=(80+pct*420)+'px';
    node.innerHTML=`<div class="t-name">${esc(d.key)}</div><div class="t-val">${fmtShort(d.value)} บาท</div><div class="t-pct">${fmtPct(pct)}</div>`;
    node.onclick=()=>toggleFilter('ministry',d.key);
    el.appendChild(node);
  });
}

function renderDuplication(rows){
  // Group similar items by keyword signature
  const keywords=[
    {key:'TO BE NUMBER ONE',test:t=>/to be number one/i.test(t)},
    {key:'รณรงค์ป้องกันและแก้ไขปัญหายาเสพติด',test:t=>/รณรงค์/.test(t)&&/ป้องกัน|แก้ไข/.test(t)},
    {key:'การปราบปราม/สืบสวน/จับกุม',test:t=>/ปราบปราม|สืบสวน|จับกุม|หาข่าว|การข่าว/.test(t)},
    {key:'บำบัด รักษา ฟื้นฟู ผู้ติดยาเสพติด',test:t=>/บำบัด|ฟื้นฟู|รักษา/.test(t)},
    {key:'ป้องกัน/ภูมิคุ้มกัน เด็กและเยาวชน',test:t=>/เยาวชน|เด็ก|สถานศึกษา|ภูมิคุ้มกัน/.test(t)},
    {key:'กองทุนแม่ของแผ่นดิน / ชุมชนเข้มแข็ง',test:t=>/กองทุนแม่|ชุมชน|หมู่บ้าน/.test(t)},
  ];
  const box=$('#dupBox'); box.innerHTML='';
  const groups=[];
  keywords.forEach(kw=>{
    const matched=rows.filter(r=>kw.test((r.item_name+' '+r.output_name+' '+r.act_name)));
    const agencies=new Set(matched.map(r=>r.agc_name));
    if(matched.length>=2 && agencies.size>=2){
      groups.push({kw:kw.key,rows:matched,total:sum(matched,r=>r.amount),agencies});
    }
  });
  groups.sort((a,b)=>b.total-a.total);
  if(!groups.length){ box.innerHTML='<p style="color:var(--muted)">ไม่พบรูปแบบโครงการซ้ำซ้อนในข้อมูลที่กรอง</p>'; return; }
  box.innerHTML=groups.map(g=>{
    const byAg=groupSum(g.rows,'agc_name').slice(0,8);
    return `<div class="dup">
      <div class="d-head"><div class="d-title">🔁 ${esc(g.kw)}</div><div class="d-total">${fmtBaht(g.total)} บาท</div></div>
      <div class="d-meta">พบใน ${g.agencies.size} หน่วยงาน · ${g.rows.length} รายการ — อาจมีความซ้ำซ้อนเชิงนโยบาย ควรตรวจสอบการบูรณาการ</div>
      <div class="d-list">${byAg.map(a=>`<div><span>${esc(a.key)}</span><span style="font-weight:600">${fmtBaht(a.value)}</span></div>`).join('')}</div>
    </div>`;
  }).join('');
}

function giniCoef(values){
  const v=values.slice().filter(x=>x>0).sort((a,b)=>a-b);
  const n=v.length; if(!n) return 0;
  let cum=0; for(let i=0;i<n;i++) cum+=(i+1)*v[i];
  const s=sum(v);
  return (2*cum)/(n*s) - (n+1)/n;
}

// ============================================================
//  FUZZY NAME MATCHING (project status across years)
// ============================================================
const STATUS_META={
  cont:{cls:'cont',icon:'🔄',label:'ต่อเนื่อง',desc:'ชื่อโครงการตรงกันทั้งปี 2569 และ 2570'},
  new:{cls:'new',icon:'🆕',label:'ใหม่',desc:'ปรากฏเฉพาะปี 2570'},
  cancel:{cls:'cancel',icon:'🚫',label:'ยกเลิก',desc:'ปรากฏเฉพาะปี 2569 (ไม่มีต่อในปี 2570)'}
};
function normName(s){
  return String(s||'')
    .replace(/\(.*?\)/g,'')          // ตัดวงเล็บ
    .replace(/[\s​().,/"'’“”\-–—]/g,'') // ตัดช่องว่าง/เครื่องหมาย
    .toLowerCase();
}
function levenshtein(a,b){
  const m=a.length,n=b.length;
  if(!m) return n; if(!n) return m;
  let prev=new Array(n+1); for(let j=0;j<=n;j++) prev[j]=j;
  for(let i=1;i<=m;i++){
    let cur=[i];
    for(let j=1;j<=n;j++){
      const cost=a[i-1]===b[j-1]?0:1;
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
    }
    prev=cur;
  }
  return prev[n];
}
function nameSim(a,b){
  const m=Math.max(a.length,b.length);
  if(!m) return 1;
  return 1-levenshtein(a,b)/m;
}
function isNameMatch(a,b){
  if(a===b) return true;
  const short=a.length<=b.length?a:b, long=a.length<=b.length?b:a;
  if(short.length>=8 && long.includes(short)) return true; // containment
  return nameSim(a,b)>=0.80;
}
// รหัส agc ปี 2569 มีศูนย์นำหน้า (02004) แต่ปี 2570 ไม่มี (2004) → ตัดศูนย์นำหน้าก่อนเทียบ
function normCode(c){ return String(c||'').replace(/^0+/,''); }
// unique projects per year: {agc(raw), agcN(normalized), name, norm}
function uniqueProjects(rows){
  const seen=new Set(), list=[];
  rows.forEach(r=>{
    const k=r.agc+'||'+r.output_name;
    if(seen.has(k)) return; seen.add(k);
    list.push({agc:r.agc, agcN:normCode(r.agc), agc_name:r.agc_name, name:r.output_name, norm:normName(r.output_name)});
  });
  return list;
}
function bestMatch(proj, pool){
  // pool = projects of other year; match within same agency (normalized code)
  let best=null, bestSim=0;
  pool.forEach(q=>{
    if(q.agcN!==proj.agcN) return;
    if(isNameMatch(proj.norm,q.norm)){
      const s=nameSim(proj.norm,q.norm);
      if(s>=bestSim){ bestSim=s; best=q; }
    }
  });
  return best;
}
function buildStatuses(){
  const p70=uniqueProjects(DATA.rows2570);
  const p69=uniqueProjects(DATA.rows2569);
  // map: agc||name -> {status, matchName}
  const map70=new Map(), map69=new Map();
  p70.forEach(p=>{ const m=bestMatch(p,p69); map70.set(p.agc+'||'+p.name,{status:m?'cont':'new',match:m?m.name:null}); });
  p69.forEach(p=>{ const m=bestMatch(p,p70); map69.set(p.agc+'||'+p.name,{status:m?'cont':'cancel',match:m?m.name:null}); });
  DATA.rows2570.forEach(r=>{ const o=map70.get(r.agc+'||'+r.output_name)||{status:'new',match:null}; r._status=o.status; r._match=o.match; });
  DATA.rows2569.forEach(r=>{ const o=map69.get(r.agc+'||'+r.output_name)||{status:'cancel',match:null}; r._status=o.status; r._match=o.match; });
  DATA._statusMaps={map70,map69};
  buildItemStatuses();
}

// ----- การจับคู่ระดับรายการ (item-to-item) ข้ามปี -----
const ITEM_SIM_T=0.80;
function buildItemStatuses(){
  [...DATA.rows2570,...DATA.rows2569].forEach(r=>{ r._itemStatus=null; r._itemMatch=null; });
  // จัดกลุ่มรายการปี 2570 ตามโครงการ (agc + output_name) แล้วจับคู่กับรายการในโครงการคู่ของปี 2569
  const groups=new Map();
  DATA.rows2570.forEach(r=>{ const k=normCode(r.agc)+'||'+r.output_name; if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(r); });
  groups.forEach(rows70=>{
    const s=rows70[0];
    if(s._status!=='cont'){ rows70.forEach(r=>r._itemStatus='new'); return; }   // โครงการใหม่ → รายการใหม่ทั้งหมด
    const agcN=normCode(s.agc), name69=s._match||s.output_name;
    const rows69=DATA.rows2569.filter(x=>normCode(x.agc)===agcN && x.output_name===name69);
    greedyMatchItems(rows70,rows69);
  });
  // เก็บตก
  DATA.rows2570.forEach(r=>{ if(!r._itemStatus) r._itemStatus='new'; });
  DATA.rows2569.forEach(r=>{ if(!r._itemStatus) r._itemStatus='cancel'; });
}
function greedyMatchItems(rows70,rows69){
  const pairs=[];
  rows70.forEach(a=>rows69.forEach(b=>pairs.push({a,b,s:nameSim(normName(a.item_name),normName(b.item_name))})));
  pairs.sort((x,y)=>y.s-x.s);
  const ua=new Set(), ub=new Set();
  pairs.forEach(p=>{
    if(p.s>=ITEM_SIM_T && !ua.has(p.a) && !ub.has(p.b)){
      ua.add(p.a); ub.add(p.b);
      p.a._itemStatus='cont'; p.a._itemMatch=p.b;
      p.b._itemStatus='cont'; p.b._itemMatch=p.a;
    }
  });
  rows70.forEach(r=>{ if(!ua.has(r)) r._itemStatus='new'; });
  rows69.forEach(r=>{ if(!ub.has(r)) r._itemStatus='cancel'; });
}
function statusBadge(st){
  const m=STATUS_META[st]; if(!m) return '';
  return `<span class="sbadge ${m.cls}">${m.icon} ${m.label}</span>`;
}
function itemBadge(st){
  const m=STATUS_META[st]; if(!m) return '';
  return `<span class="sbadge sm ${m.cls}">${m.icon} ${m.label}</span>`;
}

// ============================================================
//  EXPLORER
// ============================================================
let explorerSort='amount_desc';
let explorerStatus='';
let explorerLevel='project'; // 'project' | 'item'
function renderStatusSummary(){
  const isItem=explorerLevel==='item';
  const unit=isItem?'รายการ':'โครงการ';
  const cnt={cont:0,new:0,cancel:0};
  if(isItem){
    DATA.rows2570.forEach(r=>{ if(r._itemStatus==='cont')cnt.cont++; else if(r._itemStatus==='new')cnt.new++; });
    DATA.rows2569.forEach(r=>{ if(r._itemStatus==='cancel')cnt.cancel++; });
  }else{
    const u70=uniqueProjects(DATA.rows2570), u69=uniqueProjects(DATA.rows2569);
    u70.forEach(p=>{ const o=DATA._statusMaps.map70.get(p.agc+'||'+p.name); if(o) cnt[o.status]++; });
    u69.forEach(p=>{ const o=DATA._statusMaps.map69.get(p.agc+'||'+p.name); if(o&&o.status==='cancel') cnt.cancel++; });
  }
  const cfg=[
    {st:'cont',color:'#2563eb',sub:'มีต่อเนื่องทั้ง 2 ปี',n:cnt.cont},
    {st:'new',color:'#16a34a',sub:unit+'ที่เพิ่มในปี 2570',n:cnt.new},
    {st:'cancel',color:'#e11d48',sub:unit+'ที่หายไปจากปี 2569',n:cnt.cancel},
  ];
  $('#statusSummary').innerHTML=cfg.map(c=>{
    const m=STATUS_META[c.st];
    return `<div class="ssum ${explorerStatus===c.st?'active':''}" style="--ssc:${c.color}" data-st="${c.st}">
      <div class="ss-top">${m.icon} ${m.label}</div>
      <div class="ss-num" style="color:${c.color}">${c.n} <span style="font-size:14px;font-weight:600;color:var(--muted)">${unit}</span></div>
      <div class="ss-sub">${c.sub}</div></div>`;
  }).join('');
  $$('#statusSummary .ssum').forEach(el=>el.onclick=()=>{
    const st=el.dataset.st;
    explorerStatus=(explorerStatus===st)?'':st;
    // สลับปีอัตโนมัติให้เห็นสถานะนั้น: ยกเลิก→2569, ใหม่→2570
    if(explorerStatus==='cancel' && state.year!=='2569') setYear('2569');
    else if(explorerStatus==='new' && state.year!=='2570') setYear('2570');
    $('#tblStatus').value=explorerStatus;
    renderExplorer(); renderStatusSummary();
  });
}

function renderExplorer(){
  renderStatusSummary();
  const isItem=explorerLevel==='item';
  const rows=currentRows();
  const q=($('#tblSearch').value||'').toLowerCase();
  const baseRows=q? rows.filter(r=>(r.min_name+r.agc_name+r.output_name+r.act_name+r.item_name).toLowerCase().includes(q)):rows;

  // hint
  const hint=$('#explorerHint');
  if(explorerStatus==='cancel' && state.year==='2570') hint.innerHTML='⚠️ สถานะ "ยกเลิก" มีเฉพาะข้อมูลปี 2569 — สลับไปดูปี 2569 เพื่อแสดงผล';
  else if(explorerStatus==='new' && state.year==='2569') hint.innerHTML='⚠️ สถานะ "ใหม่" มีเฉพาะข้อมูลปี 2570 — สลับไปดูปี 2570 เพื่อแสดงผล';
  else hint.innerHTML=`💡 คลิกที่แถวเพื่อเปิดหน้าต่างเปรียบเทียบ · กำลังแสดง<b> ${isItem?'ระดับรายการ (Item)':'ระดับโครงการ (Output)'}</b>`;

  const tbl=$('#tblExplorer');

  if(isItem){
    // ----- โหมดรายการ: แต่ละแถวคือรายการ -----
    let filtered=baseRows.slice();
    if(explorerStatus) filtered=filtered.filter(r=>r._itemStatus===explorerStatus);
    filtered.sort(sortFn);
    EXPLORER_VIEW=filtered.map(r=>({type:'item',row:r}));
    $('#explorerCount').textContent=`${filtered.length} รายการ · รวม ${fmtBaht(sum(filtered,r=>r.amount))} บาท · ปี ${state.year}`;
    tbl.innerHTML=`<thead><tr><th class="rank">#</th><th>สถานะรายการ</th><th>กระทรวง</th><th>หน่วยงาน</th><th>โครงการ</th><th>รายการ</th><th>ยุทธศาสตร์</th><th class="num">งบ (บาท)</th></tr></thead><tbody>`+
      filtered.slice(0,400).map((r,i)=>`<tr class="clickable" data-idx="${i}">
        <td class="rank">${i+1}</td><td>${statusBadge(r._itemStatus)}</td>
        <td>${esc(r.min_name)}</td><td>${esc(r.agc_name)}</td>
        <td>${esc(r.output_name)}</td><td>${esc(r.item_name)}</td>
        <td><span class="tag" style="color:${STRAT_COLOR[r.strategy]};background:${STRAT_COLOR[r.strategy]}1a">${esc(r.strategy)}</span></td>
        <td class="num">${fmtBaht(r.amount)}</td></tr>`).join('')+`</tbody>`;
    capNote(tbl,filtered.length,8);
  } else {
    // ----- โหมดโครงการ: รวมรายการเป็นโครงการ (agc + output_name) -----
    const map=new Map();
    baseRows.forEach(r=>{ const k=normCode(r.agc)+'||'+r.output_name;
      if(!map.has(k)) map.set(k,{rep:r,total:0,count:0});
      const g=map.get(k); g.total+=r.amount; g.count++; });
    let projects=[...map.values()];
    if(explorerStatus) projects=projects.filter(p=>p.rep._status===explorerStatus);
    projects.sort((a,b)=>{
      if(explorerSort==='amount_asc') return a.total-b.total;
      if(explorerSort==='min_name') return a.rep.min_name.localeCompare(b.rep.min_name,'th');
      return b.total-a.total;
    });
    EXPLORER_VIEW=projects.map(p=>({type:'project',row:p.rep}));
    $('#explorerCount').textContent=`${projects.length} โครงการ · รวม ${fmtBaht(sum(projects,p=>p.total))} บาท · ปี ${state.year}`;
    tbl.innerHTML=`<thead><tr><th class="rank">#</th><th>สถานะโครงการ</th><th>กระทรวง</th><th>หน่วยงาน</th><th>โครงการ (Output)</th><th class="num">รายการ</th><th>ยุทธศาสตร์</th><th class="num">งบรวม (บาท)</th></tr></thead><tbody>`+
      projects.slice(0,400).map((p,i)=>`<tr class="clickable" data-idx="${i}">
        <td class="rank">${i+1}</td><td>${statusBadge(p.rep._status)}</td>
        <td>${esc(p.rep.min_name)}</td><td>${esc(p.rep.agc_name)}</td>
        <td>${esc(p.rep.output_name)}</td><td class="num">${p.count}</td>
        <td><span class="tag" style="color:${STRAT_COLOR[p.rep.strategy]};background:${STRAT_COLOR[p.rep.strategy]}1a">${esc(p.rep.strategy)}</span></td>
        <td class="num">${fmtBaht(p.total)}</td></tr>`).join('')+`</tbody>`;
    capNote(tbl,projects.length,8);
  }
  $$('#tblExplorer tbody tr.clickable').forEach(tr=>{
    tr.onclick=()=>{ const v=EXPLORER_VIEW[+tr.dataset.idx]; if(!v) return;
      v.type==='project'? openProjectModal(v.row) : openItemModal(v.row); };
  });
}
function sortFn(a,b){
  if(explorerSort==='amount_asc') return a.amount-b.amount;
  if(explorerSort==='min_name') return a.min_name.localeCompare(b.min_name,'th');
  return b.amount-a.amount;
}
function capNote(tbl,n,cols){
  if(n>400) tbl.querySelector('tbody').insertAdjacentHTML('beforeend',`<tr><td colspan="${cols}" style="text-align:center;color:var(--muted);padding:14px">แสดง 400 แถวแรกจาก ${n} — ใช้ตัวกรองเพื่อแคบผลลัพธ์</td></tr>`);
}
let EXPLORER_VIEW=[];

// ============================================================
//  PROJECT DETAIL MODAL
// ============================================================
function projectTotal(rows,agc,outName){
  const a=normCode(agc);
  return sum(rows.filter(r=>normCode(r.agc)===a && r.output_name===outName),r=>r.amount);
}
// แสดงรายละเอียดเต็มรูปของ "โครงการ" (agc + output_name) ในปีที่กำหนด
function projectDetailHTML(year, agc, outputName, opts={}){
  const src = year===2569?DATA.rows2569:DATA.rows2570;
  const a=normCode(agc);
  const rows=src.filter(r=>normCode(r.agc)===a && r.output_name===outputName);
  if(!rows.length) return `<div class="expand-empty">ไม่พบข้อมูลโครงการนี้ในปี ${year}</div>`;
  const total=sum(rows,r=>r.amount), first=rows[0];
  const items=rows.slice().sort((x,y)=>y.amount-x.amount);
  const nCont=items.filter(it=>it._itemStatus==='cont').length;
  const nNew=items.filter(it=>it._itemStatus==='new').length;
  const nCancel=items.filter(it=>it._itemStatus==='cancel').length;
  const legend = (nNew||nCancel)? `<div class="ei-legend">🔄 ต่อเนื่อง ${nCont}`+(nNew?` · 🆕 ใหม่ ${nNew}`:'')+(nCancel?` · 🚫 ยกเลิก ${nCancel}`:'')+`</div>`:'';
  return `
    <div class="expand-head">
      <div><span class="expand-year">📁 ข้อมูลปีงบประมาณ ${year}</span>
        <div class="expand-proj">${esc(outputName)}</div></div>
      <button class="expand-close" id="expandClose">✕ ปิดข้อมูลปี ${year}</button>
    </div>
    <div class="expand-amount">${fmtBaht(total)} <span>บาท</span> <em>· ${rows.length} รายการ</em></div>
    <div class="modal-grid">
      <div class="mg"><div class="lbl">กระทรวง</div><div class="val">${esc(first.min_name)}</div></div>
      <div class="mg"><div class="lbl">หน่วยรับงบประมาณ</div><div class="val">${esc(first.agc_name)}</div></div>
      <div class="mg"><div class="lbl">กลุ่มงบประมาณ</div><div class="val">${esc(first.group_budget)}</div></div>
      <div class="mg"><div class="lbl">ยุทธศาสตร์ (จำแนก)</div><div class="val">${esc(first.strategy)}</div></div>
      <div class="mg full"><div class="lbl">แผนงาน</div><div class="val">${esc(first.plan_name)}</div></div>
    </div>
    <div class="expand-items">
      <div class="ei-title">รายการย่อยทั้งหมด (${rows.length}) ${legend}</div>
      ${items.map(it=>`<div class="ei-row">
        <div class="ei-info"><div class="ei-name">${itemBadge(it._itemStatus)} ${esc(it.item_name||'(ไม่ระบุรายการ)')}</div>
          <div class="ei-act">${esc(it.act_name)} · ${esc(it.cap_ncap)}${it._itemMatch?` · ปีก่อน ${fmtBaht(it._itemMatch.amount)} บาท`:''}</div></div>
        <div class="ei-amt">${fmtBaht(it.amount)}</div></div>`).join('')}
    </div>
    ${opts.back?`<button class="expand-back" id="expandBack">← เลือกโครงการอื่น</button>`:''}`;
}

// ค้นหาโครงการในปีที่กำหนดที่ชื่อใกล้เคียงที่สุด N อันดับ (ทุกหน่วยงาน)
function similarProjects(sourceName, year, topN){
  const pool=uniqueProjects(year===2569?DATA.rows2569:DATA.rows2570);
  const sn=normName(sourceName);
  return pool.map(p=>({...p, sim:nameSim(sn,p.norm)}))
    .sort((a,b)=>b.sim-a.sim).slice(0,topN);
}

let MODAL_CTX=null, MODAL_CANDIDATES=[], MODAL_SEARCH_YEAR=null;

function collapseExpand(){
  const el=$('#modalExpand'); if(!el) return; el.innerHTML=''; el.classList.remove('open');
  const modal=$('.modal'); if(modal) modal.classList.remove('expanded');
}
function showExpand(html){
  const el=$('#modalExpand'); if(!el) return; el.innerHTML=html; el.classList.add('open');
  const modal=$('.modal'); if(modal) modal.classList.add('expanded');
  el.scrollIntoView({behavior:'smooth',block:'nearest'});
  const c=$('#expandClose'); if(c) c.onclick=collapseExpand;
  const back=$('#expandBack'); if(back) back.onclick=()=>showCandidatesView(MODAL_SEARCH_YEAR);
  $$('#modalExpand .cand').forEach(b=>b.onclick=()=>{
    const cd=MODAL_CANDIDATES[+b.dataset.idx];
    showExpand(projectDetailHTML(cd.year,cd.agc,cd.name,{back:true}));
  });
}
function showCandidatesView(year){
  MODAL_SEARCH_YEAR=year;
  MODAL_CANDIDATES=similarProjects(MODAL_CTX.output_name,year,3).map(p=>({year,agc:p.agc,agc_name:p.agc_name,name:p.name,sim:p.sim}));
  const html=`
    <div class="expand-head">
      <div><span class="expand-year">🔍 โครงการปี ${year} ที่ใกล้เคียงที่สุด 3 อันดับ</span>
        <div class="expand-proj">เทียบกับ: ${esc(MODAL_CTX.output_name)}</div></div>
      <button class="expand-close" id="expandClose">✕ ปิด</button>
    </div>
    <div class="cand-list">${MODAL_CANDIDATES.map((c,i)=>`
      <button class="cand" data-idx="${i}">
        <span class="cand-rank">${i+1}</span>
        <span class="cand-body"><span class="cand-name">${esc(c.name)}</span>
          <span class="cand-meta">${esc(c.agc_name)} · ความคล้าย ${(c.sim*100).toFixed(0)}% · งบรวม ${fmtBaht(projectTotal(year===2569?DATA.rows2569:DATA.rows2570,c.agc,c.name))} บาท</span></span>
        <span class="cand-go">ดู →</span>
      </button>`).join('')}</div>
    <div class="cand-hint">คลิกเลือกโครงการเพื่อดูรายละเอียดข้อมูลปี ${year}</div>`;
  showExpand(html);
}

// รายการทั้งหมดของโครงการหนึ่งในปีที่กำหนด
function projItemsOf(year, agc, outputName){
  if(!outputName) return [];
  const src=year===2570?DATA.rows2570:DATA.rows2569;
  const a=normCode(agc);
  return src.filter(r=>normCode(r.agc)===a && r.output_name===outputName);
}

// ----- Hero: เปรียบเทียบ 2569 → 2570 -----
function heroHTML(v69,v70){
  const has69=v69!=null, has70=v70!=null;
  let delta;
  if(has69&&has70){
    const d=v70-v69, cls=d>0?'up':d<0?'down':'flat', pct=v69?(d/v69*100):null;
    delta=`<div class="cmp-delta ${cls}">${d>0?'▲ เพิ่มขึ้น ':d<0?'▼ ลดลง ':'— คงเดิม '}${fmtBaht(Math.abs(d))} บาท`+
      `${pct!=null&&d!==0?` <small>${d>0?'+':''}${pct.toFixed(1)}% จากปี 2569</small>`:''}</div>`;
  } else if(has70){
    delta=`<div class="cmp-delta new">🆕 เพิ่มใหม่ในปี 2570 <small>ไม่มีในปี 2569</small></div>`;
  } else {
    delta=`<div class="cmp-delta cancel">🚫 ถูกตัดออก ไม่มีต่อในปี 2570 <small>มีเฉพาะปี 2569</small></div>`;
  }
  return `<div class="cmp">
    <div class="cmp-year y69 ${has69?'':'empty'}"><div class="cmp-lbl">ปีงบประมาณ 2569</div>
      <div class="cmp-val">${has69?fmtBaht(v69):'—'}</div><div class="cmp-unit">${has69?'บาท':'ไม่มี'}</div></div>
    <div class="cmp-arrow">→</div>
    <div class="cmp-year y70 ${has70?'':'empty'}"><div class="cmp-lbl">ปีงบประมาณ 2570</div>
      <div class="cmp-val">${has70?fmtBaht(v70):'—'}</div><div class="cmp-unit">${has70?'บาท':'ไม่มี'}</div></div>
  </div>${delta}`;
}

// ----- ตารางเทียบรายการต่อรายการในโครงการ -----
function buildItemPairs(agc, name70, name69){
  const rows70=projItemsOf(2570,agc,name70), rows69=projItemsOf(2569,agc,name69);
  const usedB=new Set(), pairs=[];
  rows70.forEach(a=>{ const b=(a._itemMatch && rows69.indexOf(a._itemMatch)>=0)? a._itemMatch:null; if(b)usedB.add(b); pairs.push({a,b}); });
  rows69.forEach(b=>{ if(!usedB.has(b)) pairs.push({a:null,b}); });
  pairs.sort((x,y)=>Math.max((y.a&&y.a.amount)||0,(y.b&&y.b.amount)||0)-Math.max((x.a&&x.a.amount)||0,(x.b&&x.b.amount)||0));
  return pairs;
}
function itemCompareTableHTML(pairs){
  const t69=sum(pairs,p=>p.b?p.b.amount:0), t70=sum(pairs,p=>p.a?p.a.amount:0);
  const body=pairs.map(p=>{
    const a=p.a,b=p.b, base=a||b;
    let dcell;
    if(a&&b){ const d=a.amount-b.amount, cls=d>0?'up':d<0?'down':'flat', pct=b.amount?(d/b.amount*100):null;
      dcell=`<span class="ict-d ${cls}">${d>0?'+':d<0?'−':'±'}${fmtBaht(Math.abs(d))}${pct!=null&&d!==0?` <small>${d>0?'+':''}${pct.toFixed(0)}%</small>`:''}</span>`; }
    else if(a) dcell=`<span class="sbadge sm new">🆕 ใหม่</span>`;
    else dcell=`<span class="sbadge sm cancel">🚫 ตัด</span>`;
    return `<tr><td class="l"><div class="ict-name">${esc(base.item_name||'(ไม่ระบุ)')}</div><div class="ict-act">${esc(base.act_name)}</div></td>
      <td class="num">${b?fmtBaht(b.amount):'<span class="muted0">—</span>'}</td>
      <td class="num">${a?fmtBaht(a.amount):'<span class="muted0">—</span>'}</td>
      <td class="num">${dcell}</td></tr>`;
  }).join('');
  const dt=t70-t69, dcls=dt>0?'up':dt<0?'down':'flat';
  return `<table class="ictab"><thead><tr><th class="l">รายการ (กิจกรรม)</th><th>ปี 2569</th><th>ปี 2570</th><th>Δ</th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td class="l">รวม ${pairs.length} รายการ</td><td class="num">${fmtBaht(t69)}</td><td class="num">${fmtBaht(t70)}</td>
      <td class="num"><span class="ict-d ${dcls}">${dt>0?'+':dt<0?'−':'±'}${fmtBaht(Math.abs(dt))}</span></td></tr></tfoot></table>`;
}

// ====== POPUP: ระดับโครงการ ======
function openProjectModal(r){
  if(!r) return; MODAL_CTX=r; collapseExpand();
  const year=r.year, otherYear=year===2570?2569:2570, cont=r._status==='cont';
  const name70 = year===2570? r.output_name : (cont?(r._match||r.output_name):null);
  const name69 = year===2569? r.output_name : (cont?(r._match||r.output_name):null);
  const v70 = name70? sum(projItemsOf(2570,r.agc,name70),x=>x.amount):null;
  const v69 = name69? sum(projItemsOf(2569,r.agc,name69),x=>x.amount):null;
  $('#modalStatus').innerHTML='';

  let analysis='';
  if(cont){
    const pairs=buildItemPairs(r.agc,name70,name69);
    const nNew=pairs.filter(p=>p.a&&!p.b).length, nCut=pairs.filter(p=>!p.a&&p.b).length;
    analysis=`<div class="m2-sec"><div class="m2-sec-h">📊 เปรียบเทียบรายการในโครงการ (${pairs.length} รายการ)
      ${nNew?`<span class="sbadge sm new">🆕 ใหม่ ${nNew}</span>`:''}${nCut?`<span class="sbadge sm cancel">🚫 ตัด ${nCut}</span>`:''}</div>
      ${itemCompareTableHTML(pairs)}</div>`;
  } else {
    const yr=year, nm=year===2570?name70:name69;
    const items=projItemsOf(yr,r.agc,nm).slice().sort((a,b)=>b.amount-a.amount);
    analysis=`<div class="m2-sec"><div class="m2-sec-h">รายการในโครงการ (${items.length} รายการ · ปี ${yr})</div>
      <table class="ictab"><thead><tr><th class="l">รายการ (กิจกรรม)</th><th>งบ ${yr}</th></tr></thead><tbody>
      ${items.map(it=>`<tr><td class="l"><div class="ict-name">${esc(it.item_name||'(ไม่ระบุ)')}</div><div class="ict-act">${esc(it.act_name)}</div></td><td class="num">${fmtBaht(it.amount)}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="modal-actions"><button class="modal-action" id="actSearch">🔍 ค้นหาโครงการที่ใกล้เคียงในปี ${otherYear}</button></div>`;
  }

  $('#modalBody').innerHTML=`
    <div class="modal-main">
      <div class="m2-kicker">โครงการ · Output</div>
      <div class="m2-bc">${esc(r.min_name)} <span class="sep">›</span> ${esc(r.agc_name)}</div>
      <div class="m2-title">${esc(r.output_name)}</div>
      <div class="m2-status">${statusBadge(r._status)} <span style="font-size:12px;color:var(--muted)">${STATUS_META[r._status].desc}</span></div>
      ${heroHTML(v69,v70)}
      ${analysis}
    </div>
    <div class="modal-expand" id="modalExpand"></div>`;
  const as=$('#actSearch'); if(as) as.onclick=()=>showCandidatesView(otherYear);
  $('#modalBackdrop').classList.add('show');
}

// ====== POPUP: ระดับรายการ ======
function openItemModal(r){
  if(!r) return; MODAL_CTX=r; collapseExpand();
  const year=r.year, otherYear=year===2570?2569:2570, mt=r._itemMatch;
  const v70 = year===2570? r.amount : (mt?mt.amount:null);
  const v69 = year===2569? r.amount : (mt?mt.amount:null);
  $('#modalStatus').innerHTML='';
  const dl=[['ลักษณะงบ',r.cap_ncap],['ยุทธศาสตร์ (จำแนก)',r.strategy]];
  const cont=r._status==='cont';
  const pn70=year===2570?r.output_name:(cont?(r._match||r.output_name):null);
  const pn69=year===2569?r.output_name:(cont?(r._match||r.output_name):null);
  const p70=pn70?sum(projItemsOf(2570,r.agc,pn70),x=>x.amount):null;
  const p69=pn69?sum(projItemsOf(2569,r.agc,pn69),x=>x.amount):null;
  const matchNote=(mt && normName(r.item_name)!==normName(mt.item_name))?
    `<div class="yoy-note" style="margin-top:8px">🔗 จับคู่ (Fuzzy) กับรายการปี ${otherYear}: “${esc(mt.item_name)}”</div>`:'';

  $('#modalBody').innerHTML=`
    <div class="modal-main">
      <div class="m2-kicker">รายการ · Item</div>
      <div class="m2-bc">${esc(r.min_name)} <span class="sep">›</span> ${esc(r.agc_name)} <span class="sep">›</span> ${esc(r.output_name)}</div>
      <div class="m2-title">${esc(r.item_name||'(ไม่ระบุรายการ)')}</div>
      <div class="m2-status">${statusBadge(r._itemStatus)} <span style="font-size:12px;color:var(--muted)">${STATUS_META[r._itemStatus].desc} · ระดับรายการ</span></div>
      ${heroHTML(v69,v70)}
      ${matchNote}
      <div class="m2-sec">
        <div class="m2-sec-h">รายละเอียดรายการ</div>
        <div class="m2-item-details">
          <div class="id-row main-item">${esc(r.objc||'-')} <span class="sep-gt">&gt;</span> ${esc(r.objc8||'-')}</div>
          <div class="id-row">${esc(r.item_name||'(ไม่ระบุรายการ)')}</div>
          <div class="id-row sub-item">${esc(r.act_name||'(ไม่ระบุกิจกรรม)')}</div>
        </div>
        <div class="m2-dl">${dl.map(d=>`<div class="d ${d[0]==='กิจกรรม (Activity)'?'full':''}"><div class="k">${d[0]}</div><div class="v">${esc(d[1]||'-')}</div></div>`).join('')}</div>
      </div>
      <div class="m2-ctx">
        <div class="m2-ctx-h">📁 อยู่ในโครงการ</div>
        <div class="m2-ctx-name">${esc(r.output_name)}</div>
        <div class="m2-ctx-row"><span>งบรวมโครงการ ปี 2569</span><span class="v">${p69!=null?fmtBaht(p69)+' บาท':'—'}</span></div>
        <div class="m2-ctx-row"><span>งบรวมโครงการ ปี 2570</span><span class="v">${p70!=null?fmtBaht(p70)+' บาท':'—'}</span></div>
        <div class="modal-actions" style="margin-top:12px"><button class="modal-action" id="actProj">📊 ดูเปรียบเทียบทั้งโครงการ</button></div>
      </div>
    </div>
    <div class="modal-expand" id="modalExpand"></div>`;
  const ap=$('#actProj'); if(ap) ap.onclick=()=>openProjectModal(r);
  $('#modalBackdrop').classList.add('show');
}
// alias เดิม (ใช้ในจุดที่เปิดรายการ)
function openModal(r){ return openItemModal(r); }
function closeModal(){ $('#modalBackdrop').classList.remove('show'); collapseExpand(); }

// ============================================================
//  INSIGHTS
// ============================================================
function renderInsights(){
  const rows=currentRows();
  const total=sum(rows,r=>r.amount);
  const byMin=groupSum(rows,'min_name');
  const byAgc=groupSum(rows,'agc_name');
  const byStr=groupSum(rows,'strategy');
  const r69=applyFilters(DATA.rows2569), r70=applyFilters(DATA.rows2570);
  const t69=sum(r69,r=>r.amount), t70=sum(r70,r=>r.amount);
  const cap=groupSum(rows,'cap_ncap');
  const invest=cap.find(c=>/ลงทุน/.test(c.key));
  const investPct=invest? invest.value/total:0;
  const supress=byStr.find(s=>s.key==='ปราบปราม');
  const prevent=byStr.find(s=>s.key==='ป้องกัน/สร้างภูมิคุ้มกัน');
  const treat=byStr.find(s=>s.key==='บำบัดรักษา/ฟื้นฟู');

  const cards=[];
  cards.push({ic:'#2563eb',icon:'🏛️',title:'การกระจุกตัวระดับกระทรวง',
    num:byMin.length?fmtPct(byMin[0].value/total):'-',
    body:`กระทรวง <b>${esc(byMin[0]?.key||'-')}</b> ได้รับงบสูงสุด ${fmtBaht(byMin[0]?.value||0)} บาท คิดเป็นสัดส่วนข้างต้นของงบทั้งแผนงาน`,
    q:'คำถาม: เหตุใดงบจึงกระจุกที่กระทรวงเดียว มีการบูรณาการกับหน่วยงานอื่นเพียงพอหรือไม่?'});

  cards.push({ic:'#e11d48',icon:'⚖️',title:'สัดส่วน ปราบปราม vs ป้องกัน vs บำบัด',
    num:`${prevent?fmtPct(prevent.value/total):'0%'} : ${supress?fmtPct(supress.value/total):'0%'} : ${treat?fmtPct(treat.value/total):'0%'}`,
    body:`ป้องกัน ${fmtShort(prevent?.value||0)} · ปราบปราม ${fmtShort(supress?.value||0)} · บำบัด ${fmtShort(treat?.value||0)} บาท`,
    q:'คำถาม: สัดส่วนนี้สอดคล้องกับนโยบาย "ผู้เสพคือผู้ป่วย" และการแก้ปัญหาที่ต้นทางหรือไม่?'});

  cards.push({ic:'#d97706',icon:'🏗️',title:'งบลงทุนเทียบงบประจำ',
    num:fmtPct(investPct),
    body:`งบรายจ่ายลงทุนมีเพียง ${fmtShort(invest?.value||0)} บาท ที่เหลือเป็นรายจ่ายประจำ ${fmtShort(total-(invest?.value||0))} บาท`,
    q:'คำถาม: งบเกือบทั้งหมดเป็นรายจ่ายประจำ จะสร้างผลลัพธ์ที่ยั่งยืนได้อย่างไร?'});

  const dlt=t70-t69;
  cards.push({ic:dlt>=0?'#e11d48':'#16a34a',icon:'📈',title:'แนวโน้มงบ 2569 → 2570',
    num:`${dlt>=0?'+':''}${fmtShort(dlt)}`,
    body:`งบรวมเปลี่ยนจาก ${fmtShort(t69)} เป็น ${fmtShort(t70)} บาท (${t69?((dlt/t69*100).toFixed(1)):'-'}%)`,
    q:'คำถาม: การเปลี่ยนแปลงงบสะท้อนผลสัมฤทธิ์ของปีก่อนหรือไม่ มีตัวชี้วัดรองรับเพียงใด?'});

  cards.push({ic:'#7c3aed',icon:'🔝',title:'หน่วยงานรับงบสูงสุด',
    num:byAgc.length?fmtPct(byAgc[0].value/total):'-',
    body:`<b>${esc(byAgc[0]?.key||'-')}</b> ได้รับ ${fmtBaht(byAgc[0]?.value||0)} บาท เป็นหน่วยรับงบประมาณอันดับ 1`,
    q:'คำถาม: หน่วยงานนี้มีศักยภาพการเบิกจ่ายและผลงานที่ผ่านมาเป็นอย่างไร?'});

  // largest single item
  const topItem=rows.length?rows.reduce((a,b)=>a.amount>b.amount?a:b):null;
  if(topItem) cards.push({ic:'#0d9488',icon:'💸',title:'รายการเดี่ยวมูลค่าสูงสุด',
    num:fmtShort(topItem.amount),
    body:`"${esc(topItem.item_name||topItem.output_name)}" โดย ${esc(topItem.agc_name)}`,
    q:'คำถาม: รายการนี้มีรายละเอียดการใช้จ่ายและความคุ้มค่าชัดเจนเพียงใด?'});

  $('#insightCards').innerHTML=cards.map(c=>`
    <div class="insight" style="--ic:${c.ic}">
      <div class="i-icon">${c.icon}</div>
      <h4>${c.title}</h4>
      <span class="i-num">${c.num}</span>
      <p>${c.body}</p>
      <div class="i-q">${c.q}</div>
    </div>`).join('');
}

// ============================================================
//  UTIL: escape
// ============================================================
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
function escAttr(s){ return esc(s).replace(/'/g,'&#39;'); }

// ============================================================
//  FILTERS UI
// ============================================================
function populateFilters(){
  const allRows=DATA.rows2570.concat(DATA.rows2569);
  fillSelect('#fMinistry', groupSum(allRows,'min_name').map(d=>d.key));
  fillSelect('#fStrategy', Object.keys(STRAT_COLOR));
  fillSelect('#fCap', Array.from(new Set(allRows.map(r=>r.cap_ncap))));
}
function fillSelect(sel,items){
  const el=$(sel);
  el.innerHTML='<option value="">ทั้งหมด</option>'+items.map(i=>`<option value="${escAttr(i)}">${esc(i)}</option>`).join('');
}
function toggleFilter(type,value){
  state[type]=(state[type]===value)?'':value;
  syncFilterUI(); renderAll();
}
function syncFilterUI(){
  $('#fMinistry').value=state.ministry;
  $('#fStrategy').value=state.strategy;
  $('#fCap').value=state.cap;
  // active chips
  const chips=[];
  if(state.ministry) chips.push(['กระทรวง',state.ministry,'ministry']);
  if(state.strategy) chips.push(['ยุทธศาสตร์',state.strategy,'strategy']);
  if(state.cap) chips.push(['ลักษณะงบ',state.cap,'cap']);
  if(state.search) chips.push(['ค้นหา',state.search,'search']);
  $('#fActive').innerHTML=chips.map(c=>`<span class="chip" data-clear="${c[2]}"><b>${c[0]}:</b> ${esc(c[1])} ✕</span>`).join('');
  $$('#fActive .chip').forEach(ch=>ch.onclick=()=>{ state[ch.dataset.clear]= ch.dataset.clear==='search'?'':''; if(ch.dataset.clear==='search') $('#fSearch').value=''; syncFilterUI(); renderAll(); });
}

// ============================================================
//  RENDER DISPATCH
// ============================================================
let activeSection='overview';
function renderAll(){
  const map={overview:renderOverview,ministry:renderMinistry,strategy:renderStrategy,
    compare:renderCompare,analytics:renderAnalytics,explorer:renderExplorer,insights:renderInsights};
  // render current + keep others fresh on switch
  (map[activeSection]||renderOverview)();
}
function setYear(y){
  state.year=y;
  $$('.yt-btn').forEach(x=>x.classList.toggle('active',x.dataset.year===y));
  renderAll();
}
function switchSection(id){
  activeSection=id;
  $$('.section').forEach(s=>s.classList.toggle('active',s.id===id));
  $$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.section===id));
  renderAll();
  window.scrollTo({top:0,behavior:'smooth'});
  closeSidebar();
}

// ============================================================
//  EXPORT CSV
// ============================================================
function exportCSV(){
  const rows=currentRows();
  const cols=['min_name','agc_name','group_budget','plan_name','output_name','act_name','objc','cap_ncap','strategy','item_name','amount'];
  const head=['กระทรวง','หน่วยงาน','กลุ่มงบ','แผนงาน','โครงการ','กิจกรรม','งบรายจ่าย','ลักษณะ','ยุทธศาสตร์','รายการ','งบประมาณ'];
  const csv=[head.join(',')].concat(rows.map(r=>cols.map(c=>{
    let v=r[c]==null?'':String(r[c]);
    if(/[",\n]/.test(v)) v='"'+v.replace(/"/g,'""')+'"';
    return v;
  }).join(','))).join('\n');
  const blob=new Blob(['﻿'+csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`งบยาเสพติด_${state.year}_filtered.csv`;
  a.click();
}

// ============================================================
//  SIDEBAR (mobile)
// ============================================================
function openSidebar(){ $('#sidebar').classList.add('open'); $('#overlay').classList.add('show'); }
function closeSidebar(){ $('#sidebar').classList.remove('open'); $('#overlay').classList.remove('show'); }

// ============================================================
//  INIT
// ============================================================
function init(){
  if(window.ChartDataLabels) Chart.register(window.ChartDataLabels);
  Chart.defaults.font.family='Sarabun';
  buildStatuses();
  populateFilters();

  // nav
  $$('.nav-item').forEach(n=>n.onclick=e=>{e.preventDefault();switchSection(n.dataset.section);});

  // year toggle
  $$('.yt-btn').forEach(b=>b.onclick=()=>setYear(b.dataset.year));

  // filters
  $('#fMinistry').onchange=e=>{state.ministry=e.target.value;syncFilterUI();renderAll();};
  $('#fStrategy').onchange=e=>{state.strategy=e.target.value;syncFilterUI();renderAll();};
  $('#fCap').onchange=e=>{state.cap=e.target.value;syncFilterUI();renderAll();};
  let st;
  $('#fSearch').oninput=e=>{clearTimeout(st);st=setTimeout(()=>{state.search=e.target.value.trim();syncFilterUI();renderAll();},250);};
  $('#fReset').onclick=()=>{state.ministry=state.strategy=state.cap=state.search='';$('#fSearch').value='';syncFilterUI();renderAll();};

  // explorer tools
  let et;
  $('#tblSearch').oninput=()=>{clearTimeout(et);et=setTimeout(renderExplorer,200);};
  $('#tblSort').onchange=e=>{explorerSort=e.target.value;renderExplorer();};
  $('#tblStatus').onchange=e=>{
    explorerStatus=e.target.value;
    if(explorerStatus==='cancel' && state.year!=='2569') setYear('2569');
    else if(explorerStatus==='new' && state.year!=='2570') setYear('2570');
    renderExplorer();
  };
  // level toggle (project / item)
  $$('.lt-btn').forEach(b=>b.onclick=()=>{
    explorerLevel=b.dataset.level;
    $$('.lt-btn').forEach(x=>x.classList.toggle('active',x===b));
    renderExplorer();
  });

  // modal close
  $('#modalClose').onclick=closeModal;
  $('#modalBackdrop').onclick=e=>{ if(e.target===$('#modalBackdrop')) closeModal(); };
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });

  // export/print
  $('#exportBtn').onclick=exportCSV;
  $('#printBtn').onclick=()=>window.print();

  // theme (localStorage อาจ throw บน file:// บางเบราว์เซอร์ → ห่อ try/catch)
  const saved=safeStorageGet('bd-theme');
  if(saved) document.documentElement.setAttribute('data-theme',saved);
  updateThemeIcon();
  $('#themeBtn').onclick=()=>{
    const cur=isDark()?'':'dark';
    if(cur) document.documentElement.setAttribute('data-theme','dark');
    else document.documentElement.removeAttribute('data-theme');
    safeStorageSet('bd-theme',cur);
    updateThemeIcon(); renderAll();
  };

  // sidebar mobile
  $('#hamburger').onclick=openSidebar;
  $('#overlay').onclick=closeSidebar;

  syncFilterUI();
  renderAll();
}
function updateThemeIcon(){ $('#themeBtn').textContent=isDark()?'☀️':'🌙'; }

if(document.readyState!=='loading') init();
else document.addEventListener('DOMContentLoaded',init);

})();
