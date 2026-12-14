// Only use membership verified against the source collections. Never put raw OCR in metadata.
export function buildRecordNavigation(ids, memberships) {
  const ordered = [...ids].sort();
  const position = new Map(ordered.map((id, i) => [id, i]));
  const origin = 'https://grokarchivehub.com';
  return function recordNavigation(profile) {
    const id = profile.clean;
    const i = position.get(id);
    if (i === undefined || !/^EFTA[0-9]{8}$/.test(id)) return null;
    const sets = memberships[id] || [];
    const dataset = sets.length === 1 ? sets[0] : null;
    const collection = dataset ? 'DOJ Data Set ' + dataset : 'Epstein files';
    const range = ordered[i - i % 100].toLowerCase();
    const links = [];
    if (dataset) links.push('<a href="' + origin + '/guides/epstein-files-data-set-' + dataset + '">' + collection + ' guide</a>');
    links.push('<a href="' + origin + '/archive/records/' + range + '#' + id + '">Find ' + id + ' in the directory</a>');
    const neighbors = [];
    for (const [label, index] of [['Previous', i - 1], ['Next', i + 1]]) {
      const other = ordered[index];
      if (other) neighbors.push('<a href="/archive/' + other + '">' + label + ' · ' + other + '</a>');
    }
    const text = profile.ocrExcerpt || '';
    const headers = (text.match(/\bSubject\s*:/gi) || []).length;
    const email = headers > 0 && /\bFrom\s*:/i.test(text);
    const type = email ? 'Email excerpt' : 'Source record';
    const title = id + ' · ' + type + ' | ' + collection;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const vocabulary = ['flight', 'invoice', 'calendar', 'travel', 'meeting', 'statement', 'transfer', 'report', 'schedule', 'payment', 'agreement', 'attachment'];
    const tokens = new Set(text.toLowerCase().match(/[a-z]+/g) || []);
    const terms = vocabulary.filter(term => tokens.has(term)).slice(0, 3);
    const detail = terms.length ? '. Terms in the excerpt include ' + terms.join(', ') + '.' : ' and browse nearby published identifiers.';
    const description = id + ' appears in ' + collection + '. Read the ' + words +
      '-word OCR excerpt' + (profile.hasPdf ? ' alongside the PDF' : '') +
      detail;
    const nav = '<nav class="evidence-dossier-section" aria-label="Browse archive records"><h2>Browse by identifier</h2><p>' +
      links.join(' · ') + '</p><p>' + neighbors.join(' &nbsp; ') + '</p></nav>';
    return {title, description, nav};
  };
}
