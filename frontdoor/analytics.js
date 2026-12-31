(function () {
  'use strict';
  if (window.GAHAnalytics) return;
  var boot = window.GAH_CONSENT_BOOT || {};
  var id = boot.ga4MeasurementId || '';
  var allowedHost = /^(grokarchivehub\.com|www\.grokarchivehub\.com|wiki\.grokarchivehub\.com)$/.test(location.hostname);
  var automation = /(?:GAH[- /](?:Monitor|Analytics-Audit)|HeadlessChrome|Playwright|Lighthouse|Googlebot|bingbot)/i.test(navigator.userAgent || '');
  var excluded = /^(?:\/api(?:\/|$)|\/admin(?:\/|$)|\/login(?:\/|$)|\/account(?:\/|$)|\/frontdoor\/|\/cdn-cgi\/)/.test(location.pathname);
  var eligible = allowedHost && !automation && !excluded && boot.googleTagEnabled === true && /^G-[A-Z0-9]+$/.test(id);
  var granted = false, configured = false, loading = false, navigation = 0, sentNavigation = -1;
  var advanced = boot.advancedAnalytics === true && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1';
  var pendingMeasurement = false, automaticGrantedNavigation = -1, sentCookielessNavigation = -1;
  var previous = document.referrer || '', current = location.href;
  var debug = new URL(location.href).searchParams.get('gah_debug') === '1' ||
    /^https:\/\/tagassistant\.google\.com(?:\/|$)/i.test(previous) ||
    new URL(location.href).searchParams.has('gtm_debug');
  var engagementTimer;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  function state(value) { document.documentElement.setAttribute('data-gah-analytics', value); }
  function safeUrl(value) {
    if (!value) return '';
    try {
      var u = new URL(value, location.origin), out = new URL(u.origin + u.pathname);
      // Preserve bounded campaign attribution, never search text, tokens or arbitrary query strings.
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_content'].forEach(function (key) {
        var v = u.searchParams.get(key);
        if (v && /^[A-Za-z0-9_. -]{1,80}$/.test(v)) out.searchParams.set(key, v);
      });
      if (/^\/pdf-lite(?:\.html)?$/.test(u.pathname) && /^EFTA\d{8}$/.test(u.searchParams.get('id') || '')) out.searchParams.set('id', u.searchParams.get('id'));
      return /^https?:$/.test(u.protocol) ? out.href : '';
    } catch (_) { return ''; }
  }
  function documentId() { return (location.pathname.match(/EFTA\d{8}/i) || [])[0] || (/^EFTA\d{8}$/.test(new URL(location.href).searchParams.get('id') || '') ? new URL(location.href).searchParams.get('id') : ''); }
  function event(name, params) {
    if (!eligible || !granted || !configured) return;
    window.gtag('event', name, Object.assign({ send_to: id, page_location: safeUrl(location.href) }, debug ? {debug_mode:true,traffic_type:'gah_operations'} : {}, params || {}));
  }
  function coarseLocation() {
    var path = location.pathname;
    if (/^\/archive\/EFTA\d{8}\/?$/.test(path)) path = '/archive/';
    return location.origin + path;
  }
  function safePrechoiceRoute() {
    return advanced && !location.search && /^\/(?:$|news\/?$|latest\/?$|archive\/?$|archive\/ids\/?$|archive\/EFTA\d{8}\/?$|start\/?$|guides\/?$|investigations\/?$)/.test(location.pathname);
  }
  function pageview() {
    if (!eligible || !configured) return;
    if (!granted) {
      if (pendingMeasurement && safePrechoiceRoute() && sentCookielessNavigation === navigation) state('cookieless-pageview-queued');
      return;
    }
    if (sentNavigation === navigation) return;
    sentNavigation = navigation;
    var params = {page_location: safeUrl(location.href), page_referrer: safeUrl(previous), page_title: document.title.replace(/[\w.+-]+@[\w.-]+/g, '[redacted]').slice(0, 160)};
    // A denied-state ping is not an observed consented pageview. Count one observed view on grant.
    if (automaticGrantedNavigation !== navigation) event('page_view', params);
    state('pageview-queued');
    // Classify a consented public page open once per navigation. Send no search terms or link text.
    if (navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1') {
      var path = location.pathname;
      if (location.hostname === 'wiki.grokarchivehub.com') {
        if (/^\/receipts\/[a-zA-Z0-9_-]+\/?$/.test(path)) event('wiki_receipt_view');
        else if (/^\/archive\/EFTA\d{8}\/?$/.test(path)) event('wiki_record_view');
        else if (/^\/catalog\//.test(path)) event('wiki_catalog_view');
        else if (/^\/(?:topics|research)\//.test(path)) event('wiki_research_view');
      } else if (/^\/(news|investigations|dispatches|evidence-briefs|document-autopsies)\/[a-z0-9-]+\/?$/.test(path)) {
        event('editorial_article_view');
      } else if (/^\/guides\/[a-z0-9-]+\/?$/.test(path)) {
        event('research_guide_view');
      } else if (/^\/atlas\/?$/.test(path)) {
        event('story_atlas_view');
      } else if (/^\/(?:entities|timelines|topics|reels|research)\//.test(path)) {
        event('research_page_view');
      } else if (/^\/archive\/EFTA[0-9]{8}\/?$/.test(path)) {
        event('archive_dossier_view');
      }
    }
    if (/^\/pdf-lite(?:\.html)?$/.test(location.pathname)) event('pdf_view', {document_id: documentId(), viewer: 'pdf-lite'});
    clearTimeout(engagementTimer);
    if (documentId()) engagementTimer = setTimeout(function () {
      if (!document.hidden) event('evidence_engagement', {document_id: documentId(), engagement_time_msec: 30000});
    }, 30000);
  }
  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(function (part) {
      var name = part.trim().split('=')[0];
      if (!/^_ga(?:_|$)|^_gid$|^_gat/.test(name)) return;
      ['', '; Domain=grokarchivehub.com', '; Domain=' + location.hostname].forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax' + domain;
      });
    });
  }
  // Only the optional coarse ping yields to rendering. Grants load immediately.
  // Recheck the live decision and route before queueing any tag configuration.
  var pendingStart;
  function schedulePrechoice() {
    if (pendingStart) return;
    function start() {
      if (pendingStart !== start) return;
      pendingStart = null;
      clearTimeout(deadline);
      window.removeEventListener('load', idle);
      if (pendingMeasurement && !granted && !loading && !configured && safePrechoiceRoute()) loadTag();
    }
    function idle() {
      if (window.requestIdleCallback) window.requestIdleCallback(start, {timeout: 400});
      else setTimeout(start, 0);
    }
    pendingStart = start;
    var deadline = setTimeout(start, 1200);
    if (document.readyState === 'complete') idle();
    else window.addEventListener('load', idle, {once:true});
  }
  function applyConsent(consent, options) {
    granted = !!consent && consent.analytics_storage === 'granted';
    pendingMeasurement = !granted && !!options && options.prechoice === true && safePrechoiceRoute();
    window['ga-disable-' + id] = !eligible || (!granted && !pendingMeasurement);
    var next = {analytics_storage: granted ? 'granted' : 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'};
    // Advertising remains disabled until the independent approval and route gates pass.
    window.gtag('consent', 'update', next);
    if (!granted) { clearTimeout(engagementTimer); clearAnalyticsCookies(); if (!pendingMeasurement) { state(eligible ? 'consent-denied' : 'excluded'); return; } }
    if (!eligible) { state('excluded'); return; }
    if (configured) {
      if (granted) window.gtag('set', {page_location:safeUrl(location.href),page_referrer:safeUrl(previous),page_title:document.title.replace(/[\w.+-]+@[\w.-]+/g,'[redacted]').slice(0,160)});
      pageview(); return;
    }
    if (loading) return;
    if (pendingMeasurement) return schedulePrechoice();
    loadTag();
  }
  function loadTag() {
    loading = true;
    var script = document.createElement('script');
    script.async = true;
    if (!granted) script.fetchPriority = 'low';
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-gah-google-tag', 'true');
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    script.onerror = function () { loading = false; state('tag-load-failed'); script.remove(); };
    window.gtag('set', {page_location: granted ? safeUrl(location.href) : coarseLocation(), page_referrer: granted ? safeUrl(previous) : '', page_title: granted ? document.title.replace(/[\w.+-]+@[\w.-]+/g, '[redacted]').slice(0,160) : 'Grok Archive Hub'});
    // The direct, consent-gated runtime owns GA4. Cloudflare can inject a first-party
    // gateway declaration even when its loader is blocked by our CSP. Google otherwise
    // defers to that unavailable loader, leaving pageviews queued forever.
    // Remove only this stream's stale declaration and pre-initialization commands;
    // preserve every consent command and never reset an initialized Google runtime.
    if (!window.google_tag_manager && Array.isArray(window.google_tags_first_party) &&
        window.google_tags_first_party.indexOf(id) !== -1) {
      window.google_tags_first_party = window.google_tags_first_party.filter(function (value) { return value !== id; });
      if (Array.isArray(window.dataLayer)) {
        for (var i = window.dataLayer.length - 1; i >= 0; i--) {
          var command = window.dataLayer[i];
          if (command && (command[0] === 'js' || (command[0] === 'set' && command[1] === 'developer_id.dY2E1Nz'))) {
            window.dataLayer.splice(i, 1);
          }
        }
      }
    }
    window.gtag('js', new Date());
    if (granted) automaticGrantedNavigation = navigation;
    else sentCookielessNavigation = navigation;
    // The actual Google tag produces an initial pageview even when send_page_view is false.
    // Use the supported gtag.js loader for a G- measurement ID; Google-only tag settings and gtag set own configuration.
    // Configure one automatic initial view; never send an additional manual view in the same consent state.
    window.gtag('set', Object.assign({send_page_view: true, cookie_domain: 'grokarchivehub.com', allow_google_signals: false, allow_ad_personalization_signals: false, page_location: granted ? safeUrl(location.href) : coarseLocation(), page_referrer: granted ? safeUrl(previous) : '', page_title: granted ? document.title.replace(/[\w.+-]+@[\w.-]+/g, '[redacted]').slice(0,160) : 'Grok Archive Hub', url_passthrough: false}, debug ? {debug_mode:true,traffic_type:'gah_operations'} : {}));
    script.onload = function () {
      if (configured || (!granted && (!pendingMeasurement || !safePrechoiceRoute()))) { loading = false; return; }
      configured = true;
      pageview();
    };
    state('tag-loading');
    document.head.appendChild(script);
  }
  function navigationKey(value) {
    var u = new URL(value);
    u.hash = '';
    // Diagnostic and CMP URL cleanup does not represent another content navigation.
    ['gah_debug', 'gtm_debug', 'gtm_preview', 'gtm_auth', 'fc', 'fctype'].forEach(function (key) { u.searchParams.delete(key); });
    return u.href;
  }
  function navigate() {
    if (navigationKey(location.href) === navigationKey(current)) { current = location.href; return; }
    previous = current; current = location.href; navigation++; if (!granted) { pendingMeasurement = false; window['ga-disable-' + id] = true; } else if (configured) window.gtag('set', {page_location:safeUrl(location.href),page_referrer:safeUrl(previous),page_title:document.title.replace(/[\w.+-]+@[\w.-]+/g,'[redacted]').slice(0,160)}); pageview();
  }
  ['pushState', 'replaceState'].forEach(function (method) {
    var original = history[method];
    history[method] = function () { var result = original.apply(this, arguments); navigate(); return result; };
  });
  window.addEventListener('popstate', navigate);
  window.addEventListener('pageshow', function (e) { if (e.persisted) { navigation++; pageview(); } });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var u; try { u = new URL(a.href, location.origin); } catch (_) { return; }
    if (/\.pdf$/i.test(u.pathname) || /\/pdf-lite(?:\.html)?$/.test(u.pathname)) event('evidence_source_click', {document_id: documentId(), destination_host: u.hostname, viewer: /pdf-lite/.test(u.pathname) ? 'pdf-lite' : 'source-pdf'});
  });
  // Reading recommendations are editorial navigation, not evidence or automatic pageviews.
  function readingClick(e) {
    if (!e.isTrusted || e.defaultPrevented || (e.type === 'auxclick' ? e.button !== 1 : e.button !== 0) ||
        navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a && /^\/guides\/[a-z0-9-]+\/?$/.test(location.pathname) && !debug &&
        a.closest('main') && location.hostname === 'grokarchivehub.com') {
      var target;
      try { target = new URL(a.href, location.origin); } catch (_) { return; }
      var kind = '';
      if (target.origin === 'https://www.justice.gov' && /^\/epstein(?:\/|$)/.test(target.pathname)) kind = 'doj';
      if (target.origin === location.origin && target.pathname !== location.pathname) {
        if (/^\/archive\/EFTA\d{8}\/?$/.test(target.pathname)) kind = 'record';
        if (/^\/(investigations|news|dispatches|evidence-briefs|document-autopsies)\/[a-z0-9-]+\/?$/.test(target.pathname)) kind = 'article';
      }
      if (kind) event('guide_' + kind + '_click', {page_location:location.origin + location.pathname});
    }
    if (a && !debug && location.origin === 'https://grokarchivehub.com' && a.closest('main')) {
      var cta = a.getAttribute('data-research-cta');
      var destination = a.getAttribute('href');
      // Fixed allowlist: record intent only, never a payment or email content.
      var revenueIntent = {
        bulk: ['/api/bulk/v1/purchase', 'bulk_api_click'],
        docs: ['/api/bulk/v1/openapi.json', 'bulk_api_docs_click'],
        feed: ['/contact#research-data', 'research_feed_click'],
        inquiry: ['mailto:grokcloudflare@gmail.com?subject=GAH%20research%20data%20inquiry', 'research_data_inquiry_click']
      };
      var intent = Object.prototype.hasOwnProperty.call(revenueIntent, cta) && revenueIntent[cta];
      // The production HTML rewriter may emit absolute same-origin hrefs.
      // Accept both literal forms, never an arbitrary host, query or mail body.
      function matchesRevenueDestination(expected) {
        return destination === expected ||
          (expected.charAt(0) === '/' && destination === location.origin + expected);
      }
      if (intent && (matchesRevenueDestination(intent[0]) ||
          (cta === 'docs' && matchesRevenueDestination('/api/bulk/v1/discovery'))))
        event(intent[1], {page_location:location.origin + location.pathname});
    }
    if (a && !debug && a.closest('nav[data-gah-paths]')) {
      var next;
      try { next = new URL(a.href,location.origin); } catch (_) { return; }
      if (/^https:\/\/(?:wiki\.)?grokarchivehub\.com$/.test(next.origin) && !next.search && !next.hash)
        event('research_tool_click',{page_location:location.origin+location.pathname,link_url:next.origin+next.pathname});
    }
    var card = a && a.closest('#gah-next-read, #gah-letter-next');
    if (!card || !/^(gah-next-read|gah-letter-next)$/.test(card.id)) return;
    var u; try { u = new URL(a.href, location.origin); } catch (_) { return; }
    // Only canonical public editorial paths. Never send a query string, fragment or link text.
    var editorial = /^\/(?:book-of-black|corrections|dispatches|document-autopsies|evidence-briefs|guides|investigations|methodology|news|reels|research)\/[a-z0-9-]+$/;
    if (!/^https:\/\/(?:www\.)?grokarchivehub\.com$/.test(location.origin) ||
        u.origin !== location.origin || !editorial.test(location.pathname) ||
        !editorial.test(u.pathname) || u.pathname === location.pathname) return;
    event('continue_reading_click', {page_location: location.origin + location.pathname,
      link_url: u.origin + u.pathname, link_domain: u.hostname, link_id: card.id});
  }
  document.addEventListener('click', readingClick);
  document.addEventListener('auxclick', readingClick);
  state(eligible ? 'awaiting-consent' : 'excluded');
  window.GAHAnalytics = Object.freeze({applyConsent: applyConsent, searchHeaders: function () {
    return eligible && granted && configured && location.origin === 'https://grokarchivehub.com' &&
      navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1'
      ? {'Content-Type':'application/json','X-GAH-Analytics-Consent':'granted'} : {'Content-Type':'application/json'};
  }, event: function (name, params) {
    if (!/^(?:external_source_click|patreon_cta_click|evidence_source_click)$/.test(name)) return;
    var safe = {};
    ['document_id','destination_host','viewer','cta_id'].forEach(function (key) {
      var value = String((params || {})[key] || '');
      if (value && /^[A-Za-z0-9_.-]{1,100}$/.test(value)) safe[key] = value;
    });
    event(name, safe);
  }});
})();
