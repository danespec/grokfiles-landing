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
        year.value='';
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
        trace.onclick = () => {
          search.value=id;
          tier.value='all';
          year.value='';
          update();
          search.focus();
        };
        origin.append(trace, node('small',visible.length+' of '+all.length+' stories shown'));
        if (archive.has(id)) origin.append(node('small','DS9 archive copy · ID verified. No direct DOJ byte comparison.'));
        const branches = node('ul');
        for (const row of visible) {
          const li = node('li');
          li.append(link(row.id+' · '+row.title+' ('+row.item.dataset.tier+')','#story-'+row.id.toLowerCase()));
          branches.append(li);
        }
        card.append(origin,branches);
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
        group.append(origin,branches);
        groups.push(group);
      }
      network.replaceChildren(node('p', count ? count+' matching citations across '+groups.length+' records' :
        'No reviewed links match. Other story evidence may exist. See the matching index below.'),...groups);
    }
    const refresh = () => {
      const time = view.value==='time';
      const connections = view.value==='graph';
      if (time && !dated) drawDates();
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
    for (const control of [year,view]) control.addEventListener('change',update);
    byId('reset').onclick = () => {
      search.value=year.value='';
      tier.value='all';
      update();
      search.focus();
    };
    // Opening a story can surface its reviewed records without a visit to the graph.
    document.addEventListener('toggle', event => {
      if (event.target.open && event.target.classList.contains('story-entry') && !graph) loadGraph();
    }, true);
    tools.hidden=false;
    return {refresh, matches(item) {
      const row = byItem.get(item);
      if (view.value==='shared') {
        const exact = /^EFTA[- ]*(\d{8})$/i.exec(search.value.trim());
        if (!row.ids.length || (exact && !row.ids.includes('EFTA'+exact[1]))) return false;
      }
      return !year.value || (row.start<=+year.value && row.end>=+year.value);
    }};
  }
  const tools = document.getElementById('atlas-tools');
  if (tools && list.length) explorer = initExplorer(tools);
  update();
  const openTarget = () => {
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
