/* Fixture-driven visual prototypes. No backend, network calls or persistent app data. */
(() => {
  'use strict';
  const theme = document.body.dataset.theme;
  const view = document.body.dataset.view;
  const prefix = {studio:'01-studio',ledger:'02-ledger',focus:'03-focus'}[theme];
  const TODAY = '2026-12-17';
  const stages = [
    {name:'New',prob:10,color:'#06d6a0'}, {name:'Qualified',prob:25,color:'#ffc145'},
    {name:'Proposal',prob:50,color:'#f78c6b'}, {name:'Negotiation',prob:75,color:'#118ab2'},
    {name:'Won',prob:100,color:'#06d6a0'}, {name:'Lost',prob:0,color:'#ef476f'}
  ];
  const companies = ['Northstar Studio','Elmwood Energy','Apex Mobility','Harbor Health','Atlas Logistics','Meridian Labs','Moss & Co.','Spruce Works','Cedar Systems','Fieldwork Supply','Forma Architecture','Lumen Foods'];
  const contacts = ['Alice Chen','Ben Wright','Olivia Hart','Sam Rivera','Amira Patel','Nina Flores','Theo Martin','Leila Hassan','Mateo Silva','Riley Brooks','Maya Evans','Eli Carter'];
  let deals = [
    ['Discovery engagement',0,18000,'2026-12-30',0], ['Field trial',1,12500,'2027-01-15',0], ['Fleet assessment',2,9000,'2026-12-12',0],
    ['Patient onboarding',3,24000,'2026-12-28',1], ['Service extension',4,32000,'2027-01-22',1,35],
    ['Laboratory rollout',5,48000,'2026-12-11',2], ['Equipment plan',6,16500,'2026-12-23',2], ['Workshop refresh',7,22000,'2027-01-08',2],
    ['Annual platform plan',0,36000,'2026-12-22',3], ['Support agreement',8,28000,'2026-12-18',3],
    ['Studio partnership',0,34000,'2026-12-14',4], ['Supply agreement',9,28500,'2026-12-05',4],
    ['Office expansion',10,16000,'2026-12-08',5], ['Warehouse pilot',4,24500,'2026-11-18',5], ['Seasonal order',11,8500,'2026-10-22',5]
  ].map((d,i)=>({id:i+1,name:d[0],org:d[1],contact:d[1],value:d[2],expected:d[3],stage:d[4],prob:d[5]??stages[d[4]].prob,actual:d[4]>3?d[3]:null}));
  const historicRevenue = [22500,34000,28000,46500,39000,58000,43500,61000,52000,68000,57500];
  const historicCounts = [1,2,1,3,2,3,2,3,2,4,3];
  const historicNames = ['Service renewal','Platform rollout','Annual supply plan','Research partnership','Site upgrade','Systems integration','Equipment renewal','Operations program'];
  historicRevenue.forEach((value,m) => {
    const count=historicCounts[m];
    for(let n=0;n<count;n++){
      const org=(m+n+2)%companies.length;
      const date=`2026-${String(m+1).padStart(2,'0')}-${String(7+n*5).padStart(2,'0')}`;
      deals.push({id:deals.length+1,name:historicNames[(m+n)%historicNames.length],org,contact:org,value:Math.floor(value/count)+(n===count-1?value%count:0),stage:4,prob:100,expected:date,actual:date});
    }
  });
  // Put the most recent wins at the top of their board column.
  deals.sort((a,b)=>a.stage===4&&b.stage===4?b.actual.localeCompare(a.actual):0);
  let tasks = [
    {id:1,title:'Follow up on the laboratory proposal',deal:6,due:'2026-12-15'},
    {id:2,title:'Confirm the support start date',deal:10,due:TODAY},
    {id:3,title:'Send the updated platform agreement',deal:9,due:'2026-12-18'},
    {id:4,title:'Share the onboarding schedule',deal:4,due:'2026-12-21'},
    {id:5,title:'Prepare the workshop walkthrough',deal:8,due:'2026-12-22'}
  ];
  let expandedTasks=false;
  let activities=[
    {type:'phone',text:'Call with <strong>Nina Flores</strong>',meta:'Meridian Labs · Laboratory rollout',time:'09:45',deal:6},
    {type:'arrow',text:'Moved from Proposal to Negotiation',meta:'Northstar Studio · Annual platform plan',time:'09:12',deal:9},
    {type:'mail',text:'Email to <strong>Mateo Silva</strong>',meta:'Cedar Systems · Support agreement',time:'Yesterday',deal:10},
    {type:'note',text:'Added notes from the discovery meeting',meta:'Harbor Health · Patient onboarding',time:'Yesterday',deal:4},
    {type:'check',text:'Moved from Negotiation to Won',meta:'Northstar Studio · Studio partnership',time:'14 Dec',deal:11},
    {type:'mail',text:'Sent the workshop proposal',meta:'Spruce Works · Workshop refresh',time:'14 Dec',deal:8},
    {type:'phone',text:'Call with <strong>Amira Patel</strong>',meta:'Atlas Logistics · Service extension',time:'13 Dec',deal:5},
    {type:'note',text:'Recorded field trial requirements',meta:'Elmwood Energy · Field trial',time:'12 Dec',deal:2},
    {type:'phone',text:'Call with <strong>Olivia Hart</strong>',meta:'Apex Mobility · Fleet assessment',time:'11 Dec',deal:3},
    {type:'mail',text:'Shared the equipment plan',meta:'Moss & Co. · Equipment plan',time:'10 Dec',deal:7}
  ];
  let expandedActivity=false;
  const paths={
    dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    organization:'M4 21V5l8-3 8 3v16 M2 21h20 M8 8h1 M15 8h1 M8 12h1 M15 12h1 M10 21v-5h4v5',
    contacts:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    deals:'M3 7h18v13H3z M8 7V4h8v3 M3 12c5 3 13 3 18 0 M10 12h4v4h-4z',
    pipeline:'M3 4h5v16H3z M10 4h5v11h-5z M17 4h4v7h-4z',
    plus:'M12 5v14 M5 12h14',arrow:'M4 12h16 M14 6l6 6-6 6',chevron:'m9 5 7 7-7 7',
    calendar:'M4 5h16v16H4z M16 3v4 M8 3v4 M4 10h16',clock:'M12 8v5l3 2 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
    check:'m5 12 4 4L19 6',close:'m6 6 12 12 M6 18 18 6',
    phone:'M5 3h4l2 5-3 2a14 14 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 14 3 5c0-1 1-2 2-2',
    mail:'M3 5h18v14H3z M3 5l9 8 9-8',note:'M5 3h10l4 4v14H5z M15 3v5h4 M9 12h6 M9 16h6',
    trend:'m3 17 6-6 4 4 8-10 M15 5h6v6',target:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 10v4 M10 12h4',
    grip:'M8 5h.01 M16 5h.01 M8 12h.01 M16 12h.01 M8 19h.01 M16 19h.01',
    move:'M12 3v18 M3 12h18 M8 7l4-4 4 4 M8 17l4 4 4-4 M7 8l-4 4 4 4 M17 8l4 4-4 4',
    shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z m-4 9 3 3 5-6'
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${name==='grip'?[5,12,19].flatMap(y=>[8,16].map(x=>`<circle cx="${x}" cy="${y}" r="1.7" fill="currentColor" stroke="none"/>`)).join(''):`<path d="${paths[name]||paths.note}"/>`}</svg>`;
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formatMoney = n => n.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
  const money = n => `USD ${formatMoney(n)}`;
  const metricMoney = n => `<span class="currency">USD</span>${formatMoney(n)}`;
  const shortMoney = n => `USD ${n===0?'0':`${+(n/1000).toFixed(1)}k`}`;
  const shortDate = date => new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',...(date.slice(0,4)!==TODAY.slice(0,4)?{year:'numeric'}:{})});
  const fullDate = date => new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const isLate = d => d.stage<4&&d.expected<TODAY;
  const stageDeals = i => deals.filter(d=>d.stage===i);
  const valueSum = rows => rows.reduce((a,d)=>a+d.value,0);
  const expectedSum = rows => rows.reduce((a,d)=>a+Math.round(d.value*d.prob)/100,0);
  const openDeals = () => deals.filter(d=>d.stage<4);
  const monthly = () => Array.from({length:12},(_,i)=>{const rows=deals.filter(d=>d.stage===4&&d.actual.startsWith(`2026-${String(i+1).padStart(2,'0')}`));return {name:new Date(2026,i,1).toLocaleString('en-US',{month:'short'}),value:valueSum(rows),count:rows.length};});
  const sumPanel = (title,subtitle,body,extra='') => `<section class="panel ${extra}"><header class="panel-head"><div><h2>${title}</h2><p class="panel-sub">${subtitle}</p></div></header>${body}</section>`;

  function sidebar(){
    const entries=[['Dashboard','dashboard','dashboard'],['Organizations','organization',null],['Contacts','contacts',null],['Deals','deals',null],['Pipeline','pipeline','pipeline']];
    return `<aside class="sidebar"><a class="brand" href="${prefix}-dashboard.html" aria-label="Accountable dashboard"><span class="brand-mark" aria-hidden="true">a</span>accountable</a><div class="workspace-label">SALES WORKSPACE</div><nav class="navigation" aria-label="Main navigation">${entries.map(([label,ic,page],i)=>`<${page?'a':'span'} class="nav-item ${view===page?'active':''}" ${page?`href="${prefix}-${page}.html" ${view===page?'aria-current="page"':''}`:'aria-disabled="true"'}>${icon(ic)}<span class="nav-number">0${i+1}</span>${label}</${page?'a':'span'}>`).join('')}</nav><div class="side-bottom"><div class="workspace-person"><div class="side-monogram">JM</div><div><strong>Jamie Morgan</strong><small>My workspace</small></div></div><div class="local-label"><span class="status-dot"></span>Local workspace</div><div class="side-note">Your data, on your computer.</div></div></aside>`;
  }
  function pageHead(){return `<header class="page-head ${view==='pipeline'?'pipeline-head':''}"><div><h1>${view==='dashboard'?'Dashboard':'Pipeline'}</h1><p>${view==='dashboard'?'Your sales, at a glance.':'Track stage, value and expected close date.'}</p></div><div class="head-actions"><span class="date-label">${icon('calendar')}Thursday, 17 December 2026</span><button class="btn" data-add="0">${icon('plus')}Add deal</button></div></header>`;}
  function metrics(){const open=openDeals(),won=monthly()[11];const rows=[['Open pipeline',metricMoney(valueSum(open)),`${open.length} open deals`,'pipeline'],['Expected revenue',metricMoney(expectedSum(open)),'Value × probability of close','target'],['Won revenue',metricMoney(won.value),'December 2026','trend'],['Deals won',won.count,'December 2026','check']];return `<section class="metric-strip" aria-label="Sales summary">${rows.map(([label,value,note,ic])=>`<div class="metric"><div class="metric-top"><span class="metric-label">${label}</span><span class="metric-symbol">${icon(ic)}</span></div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`).join('')}</section>`;}
  function chartTable(key){return `<details class="chart-data"><summary>View chart data</summary><table><caption class="sr-only">Monthly ${key==='value'?'won revenue':'deals won'} in 2026</caption><thead><tr><th scope="col">Month</th><th scope="col">${key==='value'?'Revenue':'Deals'}</th></tr></thead><tbody>${monthly().map(m=>`<tr><th scope="row">${m.name} 2026</th><td>${key==='value'?money(m.value):m.count}</td></tr>`).join('')}</tbody></table></details>`;}
  function curve(points){let d=`M ${points[0][0]} ${points[0][1]}`;for(let i=0;i<points.length-1;i++){const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],e=points[Math.min(points.length-1,i+2)];d+=` C ${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6},${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6},${c[0]} ${c[1]}`;}return d;}
  function revenueChart(){
    const months=monthly(),max=Math.max(80000,...months.map(m=>m.value)),w=740,h=222,left=76,right=24,top=16,bottom=188;
    const pts=months.map((m,i)=>[left+i*(w-left-right)/11,bottom-m.value/max*(bottom-top)]);
    const path=theme==='ledger'?pts.map((p,i)=>`${i?'L':'M'}${p[0]},${p[1]}`).join(' '):curve(pts);
    const svg=`<svg class="chart-svg line-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Won revenue by month, January to December 2026. December revenue ${money(months[11].value)}."><title>Won revenue, January–December 2026</title>${[0,20000,40000,60000,80000].map(v=>{const y=bottom-v/max*(bottom-top);return `<line x1="${left}" x2="${w-right}" y1="${y}" y2="${y}" stroke="#e7edef" stroke-dasharray="3 5"/><text x="${left-12}" y="${y+3}" text-anchor="end" class="num">${shortMoney(v)}</text>`;}).join('')}<path d="${path} L ${pts[11][0]},${bottom} L ${left},${bottom} Z" fill="#06d6a0" fill-opacity="${theme==='focus'?'.14':'.07'}"/><path d="${path}" fill="none" stroke="#008362" stroke-width="${theme==='focus'?3.2:2.6}" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p,i)=>`<g><title>${months[i].name} 2026: ${money(months[i].value)}</title><circle cx="${p[0]}" cy="${p[1]}" r="${i===11?5:3}" fill="${i===11?'#06d6a0':'#fff'}" stroke="#008362" stroke-width="1.7"/><text x="${p[0]}" y="212" text-anchor="middle">${months[i].name}</text></g>`).join('')}</svg>`;
    return `<section class="panel chart-panel"><header class="panel-head"><div><h2>Won revenue</h2><p class="panel-sub">Revenue closed, month by month</p></div><span class="period">Jan – Dec 2026</span></header><div class="chart-wrap">${svg}</div><div class="chart-footer"><span><i class="legend-line"></i> Revenue won</span><span>December <strong class="mono">${money(months[11].value)}</strong></span></div>${chartTable('value')}</section>`;
  }
  function winsChart(){const months=monthly(),w=360,h=222,left=25,right=10,top=28,bottom=188,step=(w-left-right)/12;return `<section class="panel chart-panel"><header class="panel-head"><div><h2>Deals won</h2><p class="panel-sub">Closed opportunities</p></div><span class="period">2026</span></header><div class="chart-wrap"><svg class="chart-svg bar-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Deals won each month in 2026; December ${months[11].count}."><title>Deals won, January–December 2026</title>${[0,2,4].map(v=>{const y=bottom-v/5*(bottom-top);return `<line x1="${left}" x2="${w-right}" y1="${y}" y2="${y}" stroke="#e7edef" stroke-dasharray="3 5"/><text x="${left-10}" y="${y+3}" text-anchor="end" class="num">${v}</text>`;}).join('')}${months.map((m,i)=>{const x=left+i*step+4,bh=m.count/5*(bottom-top),y=bottom-bh;return `<g><title>${m.name} 2026: ${m.count} deals won</title><rect x="${x}" y="${y}" width="${step-8}" height="${bh}" rx="${theme==='ledger'?1:4}" fill="${i===11?'#073b4c':'#06d6a0'}" stroke="${i===11?'#073b4c':'#008362'}" stroke-width=".8"/><text x="${x+(step-8)/2}" y="${y-8}" text-anchor="middle" class="num">${m.count}</text><text x="${x+(step-8)/2}" y="212" text-anchor="middle" style="font-size:8px">${m.name}</text></g>`;}).join('')}</svg></div><div class="chart-footer"><span>Jan – Dec 2026</span><span>December <strong class="mono">${months[11].count} deals</strong></span></div>${chartTable('count')}</section>`;}
  function stageChart(){const totals=stages.map((s,i)=>valueSum(stageDeals(i))),max=Math.max(1,...totals);return `<section class="panel stages-panel"><header class="panel-head"><div><h2>Current value by stage</h2><p class="panel-sub">Total deal value in each stage, right now</p></div><span class="period">${deals.length} deals · USD</span></header><div class="stage-rows" role="list" aria-label="Current value by stage">${stages.map((s,i)=>`<div class="stage-row" role="listitem" style="--stage:${s.color}"><span class="stage-name"><i class="stage-dot"></i>${s.name}<span class="stage-label-count">${stageDeals(i).length}</span></span><div class="stage-track" aria-hidden="true"><div class="stage-fill" style="width:${totals[i]/max*100}%"></div></div><span class="stage-value mono">${money(totals[i])}</span></div>`).join('')}</div></section>`;}
  function followups(){const pending=tasks.filter(t=>!t.done),visible=expandedTasks?pending:pending.slice(0,3);let group='';return `<section class="panel"><header class="panel-head"><div><h2>Follow-ups <span class="muted mono" style="font-size:11px;margin-left:5px">${pending.length}</span></h2><p class="panel-sub">Keep the next conversation moving</p></div><span class="period">${pending.filter(t=>t.due<TODAY).length} overdue</span></header><div class="task-list">${visible.map(t=>{const d=deals.find(d=>d.id===t.deal),label=t.due<TODAY?'Overdue':t.due===TODAY?'Today':'Upcoming';let html=group!==label?`<div class="task-group-label ${label==='Overdue'?'overdue':''}">${label}</div>`:'';group=label;return html+`<div class="task ${label==='Overdue'?'overdue':''}"><button class="task-check" data-done="${t.id}" aria-label="Mark done: ${escape(t.title)}">${icon('check')}</button><div class="task-body"><button class="text-action task-title" style="color:var(--ink)" data-detail="${d.id}">${escape(t.title)}</button><span class="task-context">${escape(companies[d.org])} · ${escape(contacts[d.contact])}</span></div><span class="task-date">${shortDate(t.due)}</span></div>`;}).join('')||'<p class="muted">All caught up. No follow-ups due.</p>'}</div><div class="panel-tail"><button class="text-action" data-tasks>${expandedTasks?'Show fewer':'View all follow-ups'}${icon('arrow')}</button></div></section>`;}
  function recent(){return `<section class="panel"><header class="panel-head"><div><h2>Recent activity</h2><p class="panel-sub">Conversations and deal updates</p></div><button class="text-action" data-activity>${expandedActivity?'Show fewer':'View all'}${icon('arrow')}</button></header><div class="activity-list">${activities.slice(0,expandedActivity?10:3).map(a=>`<article class="activity-item"><span class="activity-icon">${icon(a.type)}</span><div class="activity-copy"><p>${a.text}</p><button class="text-action activity-meta" style="font-weight:400;text-align:left" data-detail="${a.deal}">${escape(a.meta)}</button></div><time class="activity-time">${a.time}</time></article>`).join('')}</div></section>`;}
  function dashboard(){return `${metrics()}<div class="chart-grid">${revenueChart()}${winsChart()}</div>${stageChart()}<div class="bottom-grid">${followups()}${recent()}</div><div class="view-note">${icon('shield')}All figures reflect your current records. USD throughout.</div>`;}
  function card(d){const s=stages[d.stage],late=isLate(d),initials=companies[d.org].split(/\s/).map(x=>x[0]).slice(0,2).join('');return `<article class="deal-card" aria-label="${escape(d.name)}, ${s.name}, ${money(d.value)}"><div class="card-top"><span class="company-mark" aria-hidden="true">${initials}</span><button class="move-card" data-move="${d.id}" aria-label="Move deal: ${escape(d.name)}" title="Move deal">${icon('grip')}</button></div><button class="deal-name" data-detail="${d.id}">${escape(d.name)}</button><span class="deal-org">${escape(companies[d.org])}</span><div class="deal-contact">${escape(contacts[d.contact])}</div><div class="deal-amount-row"><div class="deal-value">${money(d.value)}</div><div class="deal-prob" title="${d.prob!==s.prob?'Manually edited probability':'Stage default probability'}">${d.prob}%</div></div><div class="card-bottom"><span class="close-date" title="${d.stage<4?'Expected':'Actual'} close date">${icon('calendar')}${shortDate(d.actual||d.expected)}</span>${late?`<span class="late-badge">${icon('clock')}Late</span>`:d.stage>3?`<span class="outcome-label ${d.stage===5?'lost':''}">${icon(d.stage===4?'check':'close')}${s.name}</span>`:''}</div></article>`;}
  function pipeline(){const open=openDeals();return `<section class="pipeline-summary" aria-label="Open pipeline summary"><div class="pipeline-figure"><small>Open pipeline</small><strong class="mono">${metricMoney(valueSum(open))}</strong></div><div class="pipeline-figure"><small>Expected revenue</small><strong class="mono">${metricMoney(expectedSum(open))}</strong></div><div class="pipeline-caption"><strong>${open.length} open opportunities</strong>Won and Lost excluded from these totals</div></section><div class="board-toolbar"><div class="board-label">${icon('pipeline')}All deals <span class="muted mono" style="font-size:10px;font-weight:400">${deals.length}</span></div><div class="board-legend"><i class="late-dot"></i>${open.filter(isLate).length} past expected close date</div></div><div class="board-scroll" tabindex="0" aria-label="Sales pipeline, scroll horizontally for all six stages"><div class="board">${stages.map((s,i)=>{const rows=stageDeals(i);return `<section class="column" style="--stage:${s.color}" aria-labelledby="stage-${i}"><header class="column-head"><div class="column-title-row"><span class="stage-dot"></span><h2 id="stage-${i}">${i===4?'✓ ':i===5?'× ':''}${s.name}</h2><span class="stage-count">${rows.length}</span></div><div class="column-value">${money(valueSum(rows))}</div><div class="column-expected">${i>3?'Closed · ':''}Expected <span class="mono">${money(expectedSum(rows))}</span></div></header><div class="card-stack" tabindex="0" aria-label="${s.name} deals">${rows.map(card).join('')}</div><button class="column-add" data-add="${i}">${icon('plus')}Add deal</button></section>`;}).join('')}</div></div><footer class="board-footer"><span>${icon('move')}Use a card's move control to change stage or position.</span><span>Expected revenue = value × probability</span></footer>`;}
  function render(){document.getElementById('app').innerHTML=`${sidebar()}<main>${pageHead()}${view==='dashboard'?dashboard():pipeline()}</main><dialog id="modal"></dialog><div class="toast" role="status" aria-live="polite"></div>`;bind();}
  const modal = () => document.getElementById('modal');
  function showDialog(title,body){modal().innerHTML=`<div class="dialog-heading"><h2 id="dialog-title">${escape(title)}</h2><button class="close-dialog" aria-label="Close dialog">${icon('close')}</button></div>${body}`;modal().setAttribute('aria-labelledby','dialog-title');modal().querySelector('.close-dialog').onclick=()=>modal().close();modal().showModal();}
  function notify(message){const el=document.querySelector('.toast');el.textContent=message;window.setTimeout(()=>{if(el.isConnected)el.textContent='';},2800);}
  function detail(id){
    const d=deals.find(d=>d.id===id);
    const note=isLate(d)?'This open deal is past its expected close date.':d.stage>3?`This deal is marked ${stages[d.stage].name}. Its actual close date is recorded above.`:`The default probability for ${stages[d.stage].name} is ${stages[d.stage].prob}%. A stage change applies the new stage's default.`;
    showDialog(d.name,`<dl class="detail-grid">
      <div><dt>Organization</dt><dd>${escape(companies[d.org])}</dd></div>
      <div><dt>Main contact</dt><dd>${escape(contacts[d.contact])}</dd></div>
      <div><dt>Value</dt><dd class="mono">${money(d.value)}</dd></div>
      <div><dt>Stage</dt><dd>${stages[d.stage].name}</dd></div>
      <div><dt>Probability</dt><dd>${d.prob}%</dd></div>
      <div><dt>Expected close date</dt><dd>${fullDate(d.expected)}</dd></div>
      ${d.actual?`<div><dt>Actual close date</dt><dd>${fullDate(d.actual)}</dd></div>`:''}
      </dl><div class="detail-note">${note}</div><div class="dialog-actions"><button class="btn" id="detail-move">${icon('move')}Move deal</button></div>`);
    document.getElementById('detail-move').onclick=()=>{modal().close();moveDialog(id);};
  }
  function moveDialog(id){const d=deals.find(d=>d.id===id);showDialog('Move deal',`<p class="muted" style="font-size:12px">${escape(d.name)}</p><form id="move-form"><label for="move-stage">Stage</label><select id="move-stage" name="stage">${stages.map((s,i)=>`<option value="${i}" ${d.stage===i?'selected':''}>${s.name}</option>`).join('')}</select><label for="move-position">Position in stage</label><select id="move-position" name="position"></select><div class="dialog-actions"><button type="button" class="btn secondary" data-cancel>Cancel</button><button class="btn" type="submit">Move deal</button></div></form>`);const stageSelect=document.getElementById('move-stage'),positionSelect=document.getElementById('move-position');function positions(){const rows=stageDeals(+stageSelect.value).filter(x=>x.id!==id);positionSelect.innerHTML=Array.from({length:rows.length+1},(_,i)=>`<option value="${i}">${i===rows.length?'At the end':`Before ${escape(rows[i].name)}`}</option>`).join('');positionSelect.value=String(rows.length);}positions();stageSelect.onchange=positions;modal().querySelector('[data-cancel]').onclick=()=>modal().close();document.getElementById('move-form').onsubmit=e=>{e.preventDefault();const next=+stageSelect.value,index=+positionSelect.value,old=d.stage;if(next!==old){d.stage=next;d.prob=stages[next].prob;if(next<4)d.actual=null;else if(old<4)d.actual=TODAY;activities.unshift({type:'arrow',text:`Moved from ${stages[old].name} to ${stages[next].name}`,meta:`${companies[d.org]} · ${d.name}`,time:'Just now',deal:id});}deals=deals.filter(x=>x.id!==id);const anchor=stageDeals(next)[index];if(anchor)deals.splice(deals.indexOf(anchor),0,d);else deals.push(d);modal().close();render();notify(`Moved ${d.name} to ${stages[next].name}`);};}
  function addDialog(stage){showDialog('Add deal',`<form id="add-form"><label for="deal-name">Deal name</label><input id="deal-name" name="name" required maxlength="200" placeholder="e.g. Annual service agreement"><label for="deal-org">Organization</label><select id="deal-org" name="org" required><option value="">Choose an organization</option>${companies.map((c,i)=>`<option value="${i}">${escape(c)}</option>`).join('')}</select><label for="deal-contact">Main contact</label><select id="deal-contact" name="contact" required><option value="">Choose a main contact</option>${contacts.map((c,i)=>`<option value="${i}">${escape(c)}</option>`).join('')}</select><div class="form-grid"><div><label for="deal-value">Value (USD)</label><input type="number" id="deal-value" name="value" required min="0" step="0.01" value="0"></div><div><label for="deal-stage">Stage</label><select id="deal-stage" name="stage">${stages.map((s,i)=>`<option value="${i}" ${stage===i?'selected':''}>${s.name}</option>`).join('')}</select></div></div><label for="deal-date">Expected close date</label><input type="date" id="deal-date" name="expected" required><div class="dialog-actions"><button type="button" class="btn secondary" data-cancel>Cancel</button><button class="btn" type="submit">Add deal</button></div></form>`);modal().querySelector('[data-cancel]').onclick=()=>modal().close();document.getElementById('add-form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target),next=+data.get('stage');deals.push({id:Math.max(...deals.map(d=>d.id))+1,name:data.get('name').trim(),org:+data.get('org'),contact:+data.get('contact'),value:+data.get('value'),stage:next,prob:stages[next].prob,expected:data.get('expected'),actual:next>3?TODAY:null});modal().close();render();notify('Deal added');};}
  function bind(){document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addDialog(+b.dataset.add));document.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>detail(+b.dataset.detail));document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>moveDialog(+b.dataset.move));document.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{tasks.find(t=>t.id===+b.dataset.done).done=true;render();notify('Follow-up marked done');});document.querySelector('[data-tasks]')?.addEventListener('click',()=>{expandedTasks=!expandedTasks;render();});document.querySelector('[data-activity]')?.addEventListener('click',()=>{expandedActivity=!expandedActivity;render();});}
  render();
})();
