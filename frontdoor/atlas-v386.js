(() => {
  'use strict';
  const list = [...document.querySelectorAll('.story-index li')];
  const search = document.getElementById('atlas-search');
  const tier = document.getElementById('atlas-tier');
  let explorer;
  const update = () => {
    const terms = search.value.trim().toLowerCase().replace(/\befta[- ]+(?=\d{8}\b)/g,'efta').split(/\s+/).filter(Boolean);
    let count = 0;
    list.forEach(item => {
      const show = (!explorer || explorer.matches(item)) && (tier.value === 'all' || item.dataset.tier === tier.value) && terms.every(term => item.dataset.search.includes(term));
      item.hidden = !show;
      if (show) count++;
    });
    document.getElementById('atlas-results').textContent = count + (count === 1 ? ' story' : ' stories') + (count === list.length ? '' : ' of ' + list.length);
    document.getElementById('atlas-empty').hidden = count !== 0;
    explorer?.refresh();
  };
  document.getElementById('atlas-filters').hidden = false;
  search.addEventListener('input', update);
  tier.addEventListener('change', update);
  function initExplorer(tools) {
    const byId = id => document.getElementById('atlas-' + id);
    const view = byId('view');
    const year = byId('year');
    const network = byId('network');
    const guide = byId('guide');
    const intro = guide.textContent;
    const index = list[0].parentElement;
    const node = (tag, text, cls) => {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (cls) el.className = cls;
      return el;
    };
    const link = (label, href) => {
      const a = node('a', label);
      a.href = href;
      return a;
    };
    const rows = list.map(item => {
      const [number, title] = item.querySelectorAll('span');
      const id = number.textContent;
      const span = item.dataset.span;
      // Keep qualified spans verbatim. Use their explicit years only for browsing.
      const years = span.match(/\b\d{4}\b/g).map(Number);
      const start = Math.min(...years), end = Math.max(...years);
      const sort = span.match(/^\d{4}(?:-\d\d){0,2}/)?.[0] || String(start);
      return {item, id, title:title.textContent, span, start, end, sort};
    });
    const shared = document.getElementById('shared-records');
    const records = new Map();
    for (const row of rows) {
      row.ids = (row.item.dataset.shared || '').split(' ').filter(Boolean);
      for (const id of row.ids) {
        if (!records.has(id)) records.set(id, []);
        records.get(id).push(row);
      }
    }
    const stories = new Map(rows.map(row => [row.id,row]));
    const byItem = new Map(rows.map(row => [row.item,row]));
    const first = Math.min(...rows.map(r=>r.start));
    const last = Math.max(...rows.map(r=>r.end));
    for (let y=first; y<=last; y++) year.add(new Option(String(y),String(y)));
    const chronological = [...rows].sort((a,b)=>a.sort.localeCompare(b.sort));
    const controls = node('div',null,'atlas-controls atlas-range');
    const until = node('select');
    until.id='atlas-until';
    until.add(new Option('Single year',''));
    for (let y=first; y<=last; y++) until.add(new Option(String(y),String(y)));
    const compare = node('select');
    compare.id='atlas-compare';
    compare.add(new Option('All tracks',''));
    for (const row of rows) compare.add(new Option(row.id+' · '+row.title,row.id));
    function field(title,control) {
      const label=node('label',title);
      label.append(control);
      return label;
    }
    controls.append(field('Through year',until),field('Compare with story',compare));
    const toolsBar=node('div',null,'atlas-toolbar');
    const notes=node('div',null,'atlas-notes');
    const status=node('span');
    status.setAttribute('role','status');
    const share=link('Share view','#');
    const scale=node('span');
    guide.before(controls,toolsBar);
    guide.after(notes);
    const collapsed=new Set();
    let zoom=1;
    const canvas=()=>view.value==='time'?index:view.value==='shared'?shared:network;
    const range=()=>[Number(year.value)||first,Number(until.value||year.value)||last].sort((a,b)=>a-b);
    const action=(label,fn)=>{
      const button=node('button',label);
      button.onclick=fn;
      return button;
    };
    function rescale(next) {
      zoom=Math.min(3,Math.max(1,next));
      for (const area of [index,shared,network]) {
        area.classList.toggle('atlas-window',area===canvas() && view.value!=='index');
        area.dataset.zoom=area===canvas() && view.value!=='index'?zoom:'1';
      }
      scale.textContent=zoom+'×';
    }
    toolsBar.append(action('Zoom out',()=>rescale(zoom-1)),scale,action('Zoom in',()=>rescale(zoom+1)),
      action('Pan left',()=>canvas().scrollBy(-220,0)),action('Pan right',()=>canvas().scrollBy(220,0)),
      action('Reset zoom',()=>{rescale(1);canvas().scrollLeft=0;}),share,status);
    function locationForView() {
      const params=new URLSearchParams({view:view.value,tier:tier.value,from:year.value,to:until.value,story:compare.value,zoom});
      const id=search.value.trim().toUpperCase().replace(/^EFTA[- ]/,'EFTA');
      if (records.has(id)||graph?.document_nodes.some(d=>d.id===id)) params.set('doc',id);
      if (collapsed.size) params.set('fold',[...collapsed].join(','));
      return '#atlas?'+params;
    }
    share.onclick=async event=>{
      event.preventDefault();
      const url=new URL(locationForView(),location.href);
      history.replaceState(null,'',url);
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent='Link copied. Free text stays private.';
      } catch { status.textContent='Copy the address bar link. Free text stays private.'; }
    };
    function restore() {
      if (!location.hash.startsWith('#atlas?')) return false;
      const params=new URLSearchParams(location.hash.slice(7));
      for (const [key,control] of Object.entries({view,tier,from:year,to:until,story:compare})) {
        const value=params.get(key);
        if ([...control.options].some(o=>o.value===value)) control.value=value;
      }
      const doc=params.get('doc');
      search.value=/^EFTA\d{8}$/.test(doc)?doc:'';
      collapsed.clear();
      for (const id of (params.get('fold')||'').split(',').slice(0,100)) {
        if (/^EFTA\d{8}$/.test(id)) collapsed.add(id);
      }
      rescale(Number(params.get('zoom'))||1);
      update();
      tools.scrollIntoView({block:'start'});
      return true;
    }
    function connect(group,origin,branches,id) {
      const toggle=action('',()=>{
        if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
        sync();
      });
      function sync() {
        branches.hidden=collapsed.has(id);
        toggle.textContent=branches.hidden?'Expand':'Collapse';
        toggle.setAttribute('aria-label',toggle.textContent+' '+id);
        toggle.setAttribute('aria-expanded',String(!branches.hidden));
        share.href=locationForView();
      }
      sync();
      if (records.has(id)) {
        group.classList.add('atlas-common');
        origin.append(node('small','Shared · '+records.get(id).length+' stories'));
      }
      origin.append(toggle);
      group.append(origin,branches);
    }
    function related(row,anchor) {
      const sharedIds=row.ids.filter(id=>anchor.ids.includes(id));
      const [lo,hi]=range();
      const overlap=Math.max(lo,row.start,anchor.start)<=Math.min(hi,row.end,anchor.end);
      return {sharedIds,overlap};
    }
    function discover() {
      const anchor=stories.get(compare.value);
      notes.replaceChildren();
      if (!anchor) return;
      const matches=rows.filter(row=>row!==anchor&&!row.item.hidden);
      const summary=node('details');
      summary.open=true;
      summary.append(node('summary','Story '+anchor.id+' · '+matches.length+' related tracks'));
      for (const row of matches) {
        const {sharedIds,overlap}=related(row,anchor);
        const line=node('p');
        line.append(link(row.id+' · '+row.title+' · '+row.item.dataset.tier,'#story-'+row.id.toLowerCase()));
        for (const id of sharedIds) line.append(action('Shared citation '+id,()=>traceShared(id)));
        if (overlap) line.append(node('small','Year overlap only · unreviewed as a connection'));
        summary.append(line);
      }
      notes.append(summary);
    }
    function traceShared(id) {
      search.value=id;
      tier.value='all';
      view.value='shared';
      compare.value=until.value=year.value='';
      collapsed.delete(id);
      update();
      search.focus();
    }
    function tracks() {
      const [lo,hi]=range();
      for (const row of rows) {
        const svg=row.item.querySelector('.atlas-span svg');
        svg.setAttribute('viewBox',(lo-first)+' 0 '+(hi-lo+1)+' 1');
      }
    }
    let dated = false;
    function drawDates() {
      for (const row of rows) {
        const label = node('span', row.span, 'atlas-span');
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 '+(last-first+1)+' 1');
        svg.setAttribute('preserveAspectRatio','none');
        svg.setAttribute('aria-hidden','true');
        const bar = document.createElementNS(svg.namespaceURI,'rect');
        bar.setAttribute('x',row.start-first);
        bar.setAttribute('width',row.end-row.start+1);
        bar.setAttribute('height',1);
        svg.append(bar);
        label.append(svg);
        row.item.querySelector('a').append(label);
        const events=node('div',null,'atlas-events');
        if (row.id==='4') {
          events.append(link('11 Aug 2019 · Conflicting accounts of cell assignment · Story 4','#story-4'),
            node('small','Open question · Had the officers been briefed? See the published discussion of the email and call notes.'));
        }
        if (row.id==='24' && row.ids.includes('EFTA00039416')) {
          events.append(action('10 Mar 2020 · Discovery letter · EFTA00039416',()=>traceShared('EFTA00039416')),
            link('Supporting record and limits on video interpretation','/investigations/ch0080-video-file-windows'));
        }
        for (const id of row.ids) events.append(action(id,()=>traceShared(id)));
        if (events.childElementCount) row.item.append(events);
      }
      dated = true;
    }
    let graph, loading = false;
    async function loadGraph() {
      if (loading) return;
      loading = true;
      network.textContent = 'Loading reviewed citations…';
      const controller = new AbortController();
      const timeout = setTimeout(()=>controller.abort(),12000);
      try {
        const response = await fetch('/api/v1/atlas/graph',{signal:controller.signal});
        if (!response.ok) throw Error();
        const data = await response.json();
        if (data.schema !== 'gah.atlas.citation-graph.v1' ||
            data.published_data_sha256 !== tools.dataset.edition ||
            data.review_status !== 'partial_citation_pilot' ||
            !data.document_nodes.every(d => /^EFTA\d{8}$/.test(d.id) &&
              d.archive_url === 'https://grokarchivehub.com/archive/'+d.id &&
              /^https:\/\/grokarchivehub\.com\/(investigations|reels)\/[a-z0-9-]+$/.test(d.editorial_canonical_url)) ||
            !data.edges.every(e=>e.relation==='cites_public_record' && stories.has(e.from) &&
              data.document_nodes.some(doc=>doc.id===e.to))) throw Error();
        graph = data;
        for (const row of rows) {
          const docs = graph.edges.filter(e=>e.from===row.id);
          if (!docs.length) continue;
          const nav = node('div', 'Reviewed citations ', 'atlas-related');
          for (const edge of docs) nav.append(pivot(edge.to));
          document.getElementById('story-'+row.id.toLowerCase()).querySelector('.entry-body').prepend(nav);
        }
        update();
      } catch {
        network.replaceChildren(node('p','Reviewed connections unavailable for this edition. The story index remains available.'));
        const retry = node('button','Retry');
        retry.onclick = loadGraph;
        network.append(retry);
      } finally {
        clearTimeout(timeout);
        loading = false;
      }
    }
    function pivot(id) {
      const button = node('button','Trace '+id);
      button.onclick = () => {
        tier.value='all';
        year.value=until.value=compare.value='';
        search.value=id;
        view.value='graph';
        update();
        search.focus();
      };
      return button;
    }
    function drawShared() {
      const groups = [];
      const exact = /^EFTA[- ]*(\d{8})$/i.exec(search.value.trim());
      const archive = new Set(shared.dataset.archived.split(' '));
      const sorted = [...records].sort(([a,x],[b,y])=>y.length-x.length || a.localeCompare(b));
      for (const [id,all] of sorted) {
        if (exact && id !== 'EFTA'+exact[1]) continue;
        const visible = all.filter(row=>!row.item.hidden);
        if (!visible.length) continue;
        const card = node('div', null, 'atlas-cluster');
        const origin = node('div', null, 'atlas-record');
        const trace = node('button','Trace '+id);
        trace.onclick = () => traceShared(id);
        origin.append(trace, node('small',visible.length+' of '+all.length+' stories shown'));
        if (archive.has(id)) origin.append(node('small','DS9 archive copy · ID verified. No direct DOJ byte comparison.'));
        const branches = node('ul');
        for (const row of visible) {
          const li = node('li');
          li.append(link(row.id+' · '+row.title+' ('+row.item.dataset.tier+')','#story-'+row.id.toLowerCase()));
          branches.append(li);
        }
        connect(card,origin,branches,id);
        groups.push(card);
      }
      shared.replaceChildren(node('p',groups.length+' of '+records.size+' shared records'),...groups);
    }
    function drawGraph() {
      if (!graph) return loadGraph();
      const groups = [];
      let count = 0;
      const exact = /^EFTA[- ]*(\d{8})$/i.exec(search.value.trim());
      for (const doc of graph.document_nodes) {
        if (exact && doc.id !== 'EFTA'+exact[1]) continue;
        const matches = graph.edges.filter(e=>e.to===doc.id && !stories.get(e.from).item.hidden);
        if (!matches.length) continue;
        count += matches.length;
        const group = node('div',null,'atlas-cluster');
        const origin = node('div',null,'atlas-record');
        origin.append(link(doc.id,doc.archive_url),pivot(doc.id),
          link(doc.editorial_canonical_url.includes('/investigations/')?'Read investigation':'Read coverage',doc.editorial_canonical_url));
        const branches = node('ul');
        for (const edge of matches) {
          const {id,title,item} = stories.get(edge.from);
          const branch = node('li');
          branch.append(link(id+' · '+title+' ('+item.dataset.tier+')','#story-'+id.toLowerCase()));
          branches.append(branch);
        }
        connect(group,origin,branches,doc.id);
        groups.push(group);
      }
      network.replaceChildren(node('p', count ? count+' matching citations across '+groups.length+' records' :
        'No reviewed links match. Other story evidence may exist. See the matching index below.'),...groups);
    }
    const refresh = () => {
      const time = view.value==='time';
      const connections = view.value==='graph';
      if (time && !dated) drawDates();
      if (time) tracks();
      rescale(zoom);
      toolsBar.hidden=view.value==='index';
      status.textContent='';
      share.href=locationForView();
      discover();
      if (index.classList.contains('atlas-time')!==time) {
        index.classList.toggle('atlas-time',time);
        index.append(...(time?chronological:rows).map(r=>r.item));
      }
      const overlap = view.value==='shared';
      if (shared) {
        shared.hidden=!overlap;
        if (overlap) drawShared();
      }
      network.hidden=!connections;
      guide.textContent = overlap ? 'These stories cite the same document. A shared citation alone does not establish a relationship between people or confirm a claim. Select Trace to show all stories for one record.' : time ? 'Story spans · '+first+'–'+last+'. Bars show years covered, including endpoints. Dates retain their published precision.' :
        connections ? 'Partial review · Lines show citations only. A shared record implies no wrongdoing. Trace a document to clear other filters and find all its stories.' : intro;
      if (connections) drawGraph();
    };
    for (const control of [year,until,view,compare]) control.addEventListener('change',update);
    byId('reset').onclick = () => {
      search.value=year.value=until.value=compare.value='';
      collapsed.clear();
      rescale(1);
      tier.value='all';
      update();
      search.focus();
    };
    // Opening a story can surface its reviewed records without a visit to the graph.
    document.addEventListener('toggle', event => {
      if (event.target.open && event.target.classList.contains('story-entry') && !graph) loadGraph();
    }, true);
    for (const row of rows) {
      if (!row.ids.length) continue;
      const nav=node('div','Shared records ','atlas-related');
      for (const id of row.ids) nav.append(action(id,()=>traceShared(id)));
      document.getElementById('story-'+row.id.toLowerCase()).querySelector('.entry-body').append(nav);
    }
    tools.hidden=false;
    return {refresh, restore, matches(item) {
      const row = byItem.get(item);
      if (view.value==='shared') {
        const exact = /^EFTA[- ]*(\d{8})$/i.exec(search.value.trim());
        if (!row.ids.length || (exact && !row.ids.includes('EFTA'+exact[1]))) return false;
      }
      const [lo,hi]=range();
      if (row.start>hi || row.end<lo) return false;
      const anchor=stories.get(compare.value);
      if (!anchor || row===anchor) return true;
      const relation=related(row,anchor);
      return relation.overlap || relation.sharedIds.length>0;
    }};
  }
  const tools = document.getElementById('atlas-tools');
  if (tools && list.length) explorer = initExplorer(tools);
  update();
  const openTarget = () => {
    if (explorer?.restore()) return;
    if (location.hash==='#shared-records' && document.getElementById('shared-records')) {
      document.getElementById('atlas-view').value='shared';
      update();
      tools.scrollIntoView({block:'start'});
      return;
    }
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (target && target.classList.contains('story-entry')) {
      target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
  };
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();
