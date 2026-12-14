(() => {
  'use strict';
  const sections = new Map();
  function imageSrc(value) {
    if (typeof value !== 'string') return '';
    if (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(value)) return value;
    return /^assets\/(?:[a-z0-9_-]+\/)+[a-z0-9_.-]+\.(?:png|jpe?g|webp)$/i.test(value) ? value : '';
  }
  window.GroupCMS = {
    sections, imageSrc,
    register(key, spec) { sections.set(key,spec); },
    apply(doc, page, records) {
      for (const [key, spec] of sections) {
        if (!spec.pages.includes(page) || !records[key]?.length) continue;
        spec.apply(doc, page, records[key]);
      }
    }
  };
})();

(() => {
  'use strict';
  const cms = window.GroupCMS;
  const text = value => typeof value === 'string' ? value.trim() : '';
  const rawSrc = img => img?.getAttribute('src') || '';
  const imageSrc = value => text(value) ? cms.imageSrc(text(value)) : '';
  const isNew = id => /^new-[A-Za-z0-9_-]+$/.test(id);
  const element = (doc, tag, css, content) => {
    const node = doc.createElement(tag);
    if (css) node.className = css;
    if (content) node.textContent = content;
    return node;
  };

  // The two SVG portraits use different viewBoxes of one shared photograph.
  // Keep each SVG intact on a name/status change or when no replacement is given.
  const piId = 'member-pi';
  const isPI = item => item.id === piId;
  const roster = (doc, graduated) => doc.querySelector(graduated
    ? '.member-roster[aria-labelledby="alumni"] .member-grid'
    : '.member-roster[aria-labelledby="current-members"] .member-grid');
  function members(doc) {
    const records = new Map();
    const pi = doc.querySelector('.people .pi-card');
    if (pi) {
      const title = pi.querySelector('.pi-copy h2');
      const role = pi.querySelector('.pi-role');
      records.set(piId, {node: pi, item: {
        id: piId, name: text(title?.firstChild?.textContent),
        english: text(title?.querySelector('small')?.textContent),
        role: role ? Array.from(role.childNodes, n => n.nodeName === 'BR' ? '\n' : n.textContent).join('').trim() : '',
        intro: text(pi.querySelector('.pi-details > p')?.textContent),
        graduated: false, image: rawSrc(pi.querySelector('.pi-portrait img'))
      }});
    }
    for (const graduated of [false, true]) {
      for (const node of roster(doc, graduated)?.querySelectorAll('.member-card') || []) {
        const name = text(node.querySelector('h4')?.textContent);
        const key = 'member-' + Array.from(name, c => c.codePointAt(0).toString(16)).join('-');
        let id = node.dataset.cmsId || key;
        for (let n = 2; records.has(id); n++) id = key + '-' + n;
        records.set(id, {node, item: {
          id, name, graduated, english: '', role: '',
          intro: text(node.querySelector('.member-intro')?.textContent),
          image: rawSrc(node.querySelector('img'))
        }});
      }
    }
    return records;
  }

  function updatePI(doc, node, item, old) {
    const heading = node.querySelector('.pi-copy h2');
    if (item.name !== old.name || item.english !== old.english) {
      heading.replaceChildren(text(item.name));
      if (text(item.english)) {
        const small = element(doc, 'small', '', text(item.english));
        small.lang = 'en';
        heading.append(' ', small);
      }
    }
    if (item.role !== old.role) {
      const role = node.querySelector('.pi-role');
      role.replaceChildren();
      text(item.role).split(/\r?\n/).forEach((line, i) => {
        if (i) role.append(doc.createElement('br'));
        role.append(line);
      });
    }
    if (item.intro !== old.intro) {
      const intro = node.querySelector('.pi-details > p');
      intro.textContent = text(item.intro);
      intro.style.whiteSpace = 'pre-line';
    }
    const img = node.querySelector('.pi-portrait img');
    img.alt = text(item.name);
    if (item.image !== old.image) {
      const src = imageSrc(item.image);
      if (src) cms.setImage(img, src);
    }
  }

  function applyMembers(doc, page, items) {
    if (page !== 'people.html') return;
    const current = members(doc);
    for (const item of items) {
      const id = text(item.id);
      const old = current.get(id);
      if (item._deleted === true) { old?.node.remove(); continue; }
      if (!text(item.name) || (!old && !isNew(id))) continue;
      if (isPI(item)) { updatePI(doc, old.node, item, old.item); continue; }
      const list = roster(doc, item.graduated === true);
      if (!list) continue;
      const node = old?.node || element(doc, 'li', 'member-card');
      node.dataset.cmsId = id;
      if (!old) node.append(doc.createElement('h4'));
      node.querySelector('h4').textContent = text(item.name);
      if (item.image !== old?.item.image) {
        const src = imageSrc(item.image);
        if (src) {
          const img = doc.createElement('img');
          img.alt = '';
          cms.setImage(img, src);
          const portrait = node.querySelector('img, .yuquan-portrait');
          if (portrait) portrait.replaceWith(img);
          else node.prepend(img);
        }
      }
      const intro = node.querySelector('.member-intro');
      if (text(item.intro)) {
        const p = intro || element(doc, 'p', 'member-intro');
        p.textContent = text(item.intro);
        p.style.cssText = 'margin-top:.35rem;font-size:.88rem;line-height:1.6;text-align:center;white-space:pre-line;overflow-wrap:anywhere';
        if (!intro) node.append(p);
      } else intro?.remove();
      if (node.parentNode !== list) list.append(node);
    }
  }

  cms.register('members', {
    label: '团队成员', pages: ['people.html'],
    read(doc, page) { return page === 'people.html' ? Array.from(members(doc).values(), r => r.item) : []; },
    apply: applyMembers,
    title: r => r.name,
    subtitle: r => isPI(r) ? '课题组负责人' : r.graduated ? '已毕业成员' : '现有成员',
    defaults: {name: '', english: '', role: '', intro: '', image: '', graduated: false},
    fields: [
      {key: 'name', label: '姓名', type: 'text', required: true},
      {key: 'english', label: '英文名', type: 'text', show: isPI},
      {key: 'role', label: '单位与职务', type: 'textarea', show: isPI},
      {key: 'graduated', label: '已毕业', type: 'checkbox', show: r => !isPI(r)},
      {key: 'intro', label: '个人介绍', type: 'textarea'},
      {key: 'image', label: '个人照片（不上传则保留原照）', type: 'image'}
    ]
  });

  // Stable keys for the ten existing grids. A title in a caption-free album
  // remains available to screen readers without adding text under the image.
  const categories = [
    ['activity-5', '学术交流', true],
    ['propulsion-photos', '第四届全国水下推进技术学术研讨会', false],
    ['conference-photos', '2024 年第六届全国空泡研讨会', false],
    ['cooperation', '交流与合作', true],
    ['activity-0', '毕业答辩与实验室', true],
    ['hiking', '登山与郊游', true],
    ['paddling', '桨板与浮桥', false],
    ['barbecue', '出游聚餐与烧烤', false],
    ['activity-3', '球场与雪场', false],
    ['activity-4', '聚餐与日常', false]
  ].map(([value, label, captions]) => ({value, label, captions}));
  const category = value => categories.find(c => c.value === value);
  function photos(doc) {
    const grids = new Map(), records = new Map();
    for (const grid of doc.querySelectorAll('.moments .activity-grid')) {
      const heading = grid.previousElementSibling;
      const group = categories.find(c => c.value === heading?.id || c.label === text(heading?.textContent));
      if (!group) continue;
      grids.set(group.value, grid);
      for (const node of grid.querySelectorAll('figure')) {
        const img = node.querySelector('img');
        const href = node.querySelector('a')?.getAttribute('href') || '';
        const id = node.dataset.cmsId || 'photo-' + href.split('/').pop().split(/[.?]/)[0];
        const title = text(node.dataset.cmsTitle ?? node.querySelector('figcaption')?.textContent);
        records.set(id, {node, item: {
          id, category: group.value, title, image: rawSrc(img), alt: img?.getAttribute('alt') || ''
        }});
      }
    }
    return {grids, records};
  }

  function applyPhotos(doc, page, items) {
    if (page !== 'activities.html') return;
    const {grids, records} = photos(doc);
    const touched = new Set();
    for (const item of items) {
      const id = text(item.id), old = records.get(id);
      if (item._deleted === true) {
        if (old) { touched.add(old.node.parentNode); old.node.remove(); }
        continue;
      }
      const group = category(item.category);
      const grid = grids.get(item.category);
      if (!grid || !group || (!old && !isNew(id))) continue;
      const changed = item.image !== old?.item.image;
      const src = changed ? imageSrc(item.image) : '';
      if (!old && !src) continue;
      const node = old?.node || doc.createElement('figure');
      const link = node.querySelector('a') || doc.createElement('a');
      const img = link.querySelector('img') || doc.createElement('img');
      if (!old) {
        link.target = '_blank';
        link.rel = 'noopener';
        img.decoding = 'async';
        img.loading = 'lazy';
        link.append(img);
        node.append(link);
      }
      // Never replace the original-resolution link with its inline thumbnail.
      if (src) {
        link.setAttribute('href', src);
        cms.setImage(img, src);
        img.removeAttribute('width');
        img.removeAttribute('height');
      }
      const title = text(item.title);
      node.dataset.cmsId = id;
      node.dataset.cmsTitle = title;
      img.alt = text(item.alt) || title || group.label;
      link.setAttribute('aria-label', '放大查看：' + img.alt);
      const caption = node.querySelector('figcaption');
      if (group.captions && title) {
        const label = caption || doc.createElement('figcaption');
        label.textContent = title;
        if (!caption) node.append(label);
      } else caption?.remove();
      if (node.parentNode !== grid) {
        if (node.parentNode) touched.add(node.parentNode);
        node.classList.remove('album-lead');
        grid.append(node);
        touched.add(grid);
      }
    }
    for (const grid of touched) {
      const count = grid.childElementCount;
      grid.style.gridTemplateColumns = count === 2 ? 'repeat(2,minmax(0,1fr))' : '';
      grid.hidden = count === 0;
      const heading = grid.previousElementSibling;
      if (heading?.tagName === 'H3') heading.hidden = !count;
    }
  }

  cms.register('photos', {
    label: '组内相册', pages: ['activities.html'],
    read(doc, page) { return page === 'activities.html' ? Array.from(photos(doc).records.values(), r => r.item) : []; },
    apply: applyPhotos,
    title: r => r.title || r.alt || category(r.category)?.label || '照片',
    subtitle: r => category(r.category)?.label || '',
    defaults: {category: 'activity-5', image: '', title: '', alt: ''},
    fields: [
      {key: 'category', label: '相册分类', type: 'select', required: true, options: categories.map(({value, label}) => ({value, label}))},
      {key: 'image', label: '活动照片', type: 'image', required: true},
      {key: 'title', label: '照片标题', type: 'text', placeholder: '无图注的分类保留原排版'},
      {key: 'alt', label: '图片描述', type: 'text', placeholder: '供读屏使用，留空时使用标题或分类名'}
    ]
  });
})();

(() => {
  'use strict';
  const topics = [
    ['propulsion', '拍翼'], ['stratified-flow', '分层流'],
    ['fluid-structure', '流固耦合与稳定性'], ['data-driven', '数据驱动流动建模'],
    ['cavitation', '空化与多相流'], ['fish-schools', '鱼群集体游动'], ['other', '其他流体与工程研究']
  ].map(([value, label]) => ({value, label}));
  const topicNames = new Map(topics.map(t => [t.value, t.label]));

  function normalizeDoi(value) {
    let doi = String(value || '').trim().replace(/^doi\s*[:：]\s*/i, '');
    if (/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//i.test(doi)) {
      doi = doi.replace(/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//i, '').split(/[?#]/)[0];
      try { doi = decodeURIComponent(doi); } catch { return ''; }
    }
    return doi.length <= 255 && /^10\.\d{4,9}\/[^\s\x00-\x1f\x7f]+$/i.test(doi) &&
      !doi.split('/').some(part => part === '.' || part === '..') ? doi : '';
  }

  function validate(item, rows = []) {
    const doi = normalizeDoi(item.doi).toLowerCase();
    if (!doi) return '请输入有效的 DOI 或 doi.org 链接。';
    if (!/^(?:19|20|21)\d{2}$/.test(item.year)) return '请填写四位发表年份。';
    if (item.topic === item.related) return '交叉方向应与主方向不同，也可以不选。';
    if (rows.some(r => !r._deleted && r.id !== item.id && normalizeDoi(r.doi).toLowerCase() === doi))
      return '目录里已有此 DOI，请编辑已有论文。';
    return '';
  }

  // Keep Crossref markup inert, including in detached previews.
  function clean(value) {
    const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
    return String(value || '').replace(/<[^>]*>/g, '')
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, k) => entities[k])
      .replace(/\s+/g, ' ').trim();
  }

  async function lookup(value) {
    const doi = normalizeDoi(value);
    if (!doi) throw new Error('请输入 DOI 或 doi.org 链接。');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi), {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (res.status === 404) throw new Error('Crossref 未收录此 DOI，请核对或手动填写。');
      if (!res.ok) throw new Error('Crossref 暂时无法查询，请稍后再试或手动填写。');
      const data = (await res.json()).message;
      if (!data || normalizeDoi(data.DOI).toLowerCase() !== doi.toLowerCase())
        throw new Error('返回的 DOI 不匹配，请核对后手动填写。');
      const year = ['published-print','published','issued','published-online']
        .map(key => data[key]?.['date-parts']?.[0]?.[0]).find(Boolean);
      const authors = (data.author || []).map(a => clean(a.name || [a.given, a.family, a.suffix].filter(Boolean).join(' ')))
        .filter(Boolean).join(', ');
      return {doi: data.DOI, title: clean(data.title?.[0]), authors,
        journal: clean(data['container-title']?.[0]), year: String(year || '')};
    } catch (error) {
      if (error.name === 'AbortError' || error instanceof TypeError || error instanceof SyntaxError)
        throw new Error('无法读取 Crossref 数据。请检查网络，或手动填写论文信息。');
      throw error;
    } finally { clearTimeout(timer); }
  }

  // The original DOI identifies an existing row even if its year or position changes.
  function key(li) {
    if (li.dataset.paperId) return li.dataset.paperId;
    const doi = normalizeDoi(li.querySelector('a').getAttribute('href')).toLowerCase();
    let hash = 2166136261;
    for (let i = 0; i < doi.length; i++) hash = Math.imul(hash ^ doi.charCodeAt(i), 16777619);
    return 'paper-' + (hash >>> 0).toString(16).padStart(8, '0');
  }
  function read(doc, page) {
    if (page !== 'publications.html') return [];
    return Array.from(doc.querySelectorAll('#bibliography-list > li'), li => ({
      id: key(li), doi: normalizeDoi(li.querySelector('a').getAttribute('href')),
      title: li.querySelector('a').textContent.trim(), authors: li.querySelector('p').textContent.trim(),
      journal: li.querySelector('small').textContent.split(' · ').slice(1,-1).join(' · '),
      year: li.dataset.year, topic: li.dataset.topic, related: li.dataset.related || ''
    }));
  }

  function apply(doc, page, items) {
    const home = page === 'index.html';
    if (!home && page !== 'publications.html') return;
    const list = doc.querySelector(home ? '.recent ul' : '#bibliography-list');
    if (!list || !items.length) return;
    const old = new Map(Array.from(list.children, li => [key(li), li]));
    const yearOf = li => li.dataset.year || li.lastElementChild?.textContent.match(/\d{4}$/)?.[0] || '0';
    const minYear = yearOf(list.lastElementChild || {dataset:{}});
    function el(tag, text) {
      const node = doc.createElement(tag);
      if (text != null) node.textContent = text;
      return node;
    }
    for (const r of items) {
      const previous = old.get(r.id);
      if (r._deleted) { previous?.remove(); continue; }
      const doi = normalizeDoi(r.doi);
      if (!doi || !/^\d{4}$/.test(r.year) || !topicNames.has(r.topic)) continue;
      if (home && !previous && (r.year < minYear || (r.year === minYear && !r.id.startsWith('new-')))) continue;
      if (!home && !previous && !r.id.startsWith('new-')) continue;
      const li = el('li');
      li.dataset.paperId = r.id;
      li.dataset.year = r.year;
      const link = el('a', r.title);
      link.href = 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/');
      if (home) {
        li.lang = 'en';
        const publication = el('p');
        publication.append(el('i', r.journal), ', ' + r.year);
        li.append(link, el('p', r.authors), publication);
      } else {
        li.dataset.topic = r.topic;
        const labels = [topicNames.get(r.topic)];
        if (r.related !== r.topic && topicNames.has(r.related)) {
          li.dataset.related = r.related;
          labels.push(topicNames.get(r.related));
        }
        const reference = el('span', 'DOI ' + doi);
        reference.className = 'bibliography-doi';
        li.append(el('small', [r.year, r.journal, labels.join(' / ')].join(' · ')),
          link, el('p', r.authors), reference);
        const cross = previous?.querySelector('.paper-cross');
        if (cross) li.append(cross);
      }
      if (previous) previous.replaceWith(li);
      else list.prepend(li);
    }
    const sorted = Array.from(list.children).sort((a,b) => Number(yearOf(b)) - Number(yearOf(a)));
    list.replaceChildren(...(home ? sorted.slice(0,5) : sorted));
    if (home) return;
    const years = Array.from(new Set(sorted.map(yearOf)));
    const select = doc.querySelector('#bibliography-filters [name="year"]');
    if (select) {
      const current = select.value;
      select.replaceChildren(...['', ...years].map(y => {
        const opt = el('option', y || '全部年份');
        opt.value = y;
        return opt;
      }));
      if (years.includes(current)) select.value = current;
    }
    const intro = doc.querySelector('.detail-intro h1 + p');
    const range = years.length > 1 ? years[years.length-1] + '–' + years[0] : years[0];
    if (intro) intro.textContent = (range ? range + ' 年发表的' : '') + '期刊论文与综述';
  }

  window.GroupCMS.register('papers', {
    label: '论文管理', pages: ['publications.html','index.html'], read, apply, lookup, normalizeDoi, validate,
    title: r => r.title,
    subtitle: r => [r.year, r.journal, topicNames.get(r.topic)].filter(Boolean).join(' · '),
    defaults: {topic: 'other', related: ''},
    fields: [
      {key:'doi', label:'DOI', type:'text', required:true, placeholder:'10.1088/1748-3190/ae3c72 或 doi.org 链接'},
      {key:'title', label:'论文题名', type:'textarea', required:true},
      {key:'authors', label:'作者（按署名顺序）', type:'textarea', required:true, placeholder:'用英文逗号分隔'},
      {key:'journal', label:'期刊', type:'text', required:true},
      {key:'year', label:'发表年份', type:'text', required:true, placeholder:'2026'},
      {key:'topic', label:'研究方向', type:'select', required:true, options: topics},
      {key:'related', label:'交叉方向', type:'select', options: [{value:'',label:'无'}, ...topics]}
    ]
  });
})();

(() => {
  'use strict';
  const cms = window.GroupCMS;
  const overview = 'research.html';
  const names = new Map([
    ['propulsion', '拍翼'], ['stratified-flow', '分层流'],
    ['fluid-structure', '流固耦合与稳定性'], ['data-driven', '数据驱动流动建模'],
    ['cavitation', '空化与多相流'], ['fish-schools', '鱼群集体游动']
  ]);
  const route = id => 'research-' + id + '.html';
  const pages = [...names.keys()].map(route);
  const pageTopic = page => [...names.keys()].find(id => page === route(id));
  const options = [...names].map(([value, label]) => ({value, label}));
  const field = (key, label, type = 'text', required = false) => ({key, label, type, required});
  const all = (node, selector) => Array.from(node.querySelectorAll(selector));
  const str = v => typeof v === 'string' ? v.trim() : '';
  const text = node => str(node?.textContent);
  const attr = (node, key) => node?.getAttribute(key) || '';
  const href = node => attr(node, 'href');
  const put = (node, value) => {
    if (node && typeof value === 'string' && text(node) !== value.trim()) node.textContent = value.trim();
  };
  function element(doc, tag, cls, value) {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (value) put(el, value);
    return el;
  }
  function safeUrl(raw) {
    const s = str(raw);
    if (!/^https?:\/\//i.test(s)) return '';
    try {
      const url = new URL(s);
      if (url.username || url.password || !['https:', 'http:'].includes(url.protocol)) return '';
      return s;
    } catch { return ''; }
  }
  function validate(row) {
    for (const [key,label] of [['url','论文链接'], ['creditUrl','图片出处链接'], ['licenseUrl','许可链接']]) {
      if (str(row[key]) && !safeUrl(row[key])) return label + '请使用完整的 https:// 或 http:// 地址。';
    }
    return '';
  }
  function setLink(link, raw, label) {
    const url = safeUrl(raw);
    if (url) {
      link.setAttribute('href', url);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    } else {
      link.removeAttribute('href');
      link.removeAttribute('target');
    }
    put(link, str(label) || url);
  }
  const figureFields = [
    field('image', '配图（原为示意图时留空保留示意图）', 'image'),
    field('alt', '图片替代文字'),
    field('caption', '图注', 'textarea'),
    field('credit', '图片出处（更换图片时请一并核对）'),
    field('creditUrl', '图片出处链接', 'url'),
    field('license', '图片许可或版权说明'),
    field('licenseUrl', '许可链接', 'url')
  ];
  function readFigure(fig) {
    const img = fig?.querySelector('img');
    const cap = fig?.querySelector('figcaption');
    const [source, license] = cap ? all(cap, 'a') : [];
    const caption = cap?.querySelector('span') || (source ? cap.firstChild : cap);
    return {
      image: attr(img, 'src'), alt: attr(img, 'alt') || attr(fig?.querySelector('svg'), 'aria-label'),
      caption: caption === source ? '' : text(caption),
      credit: text(source), creditUrl: href(source),
      license: text(license) || (source ? text(source.nextSibling).replace(/^·\s*/, '') : ''),
      licenseUrl: href(license)
    };
  }
  function updateFigure(fig, row, front = false) {
    const doc = fig.ownerDocument;
    const before = readFigure(fig);
    const img = fig.querySelector('img');
    const graphic = fig.querySelector('svg, .stratified-schematic');
    const raw = str(row.image);
    const changed = !!raw && raw !== before.image;
    // The overview has its own bibliographic caption and, for cavitation, a separate photograph.
    if (front && (!changed || (!raw && row.id === 'cavitation'))) return;
    if (changed && raw) {
      const src = cms.imageSrc(raw);
      if (!src) return;
      const next = element(doc, 'img');
      cms.setImage(next, src);
      next.alt = str(row.alt) || str(row.title);
      const old = img?.closest('a') || img || graphic;
      if (old) old.replaceWith(next);
      else fig.prepend(next);
    } else if (changed && img) {
      (img.closest('a') || img).remove();
    } else if (typeof row.alt === 'string' && before.alt !== str(row.alt)) {
      if (img) {
        img.alt = str(row.alt);
        if (img.closest('a')) img.closest('a').setAttribute('aria-label', '查看原图 ' + img.alt);
      } else if (graphic) {
        graphic.setAttribute('role', 'img');
        graphic.setAttribute('aria-label', str(row.alt) || str(row.title));
      }
    }
    let cap = fig.querySelector('figcaption');
    const show = !!fig.querySelector('img,svg,.stratified-schematic');
    fig.hidden = !show;
    if (!show) return;
    const info = {...before, ...row};
    if (!changed && !['caption','credit','creditUrl','license','licenseUrl'].some(k => str(info[k]) !== before[k])) return;
    if (!cap) {
      cap = element(doc, 'figcaption');
      fig.append(cap);
    }
    cap.replaceChildren();
    if (str(info.caption)) cap.append(element(doc, 'span', '', info.caption));
    for (const [label, url] of [[info.credit, info.creditUrl], [info.license, info.licenseUrl]]) {
      if (!str(label) && !safeUrl(url)) continue;
      if (cap.childNodes.length) cap.append(' · ');
      if (safeUrl(url)) {
        const link = element(doc, 'a');
        setLink(link, url, label);
        cap.append(link);
      } else cap.append(str(label));
    }
  }
  function topicFromLink(link) {
    return pageTopic(href(link).split(/[?#]/)[0]);
  }
  function changeTopic(doc, page, row) {
    const id = row.id, title = str(row.title);
    if (!names.has(id) || row._deleted || !title) return;
    for (const a of all(doc, '.topic-index a, .picker a, .x-links a')) {
      if (href(a) === '#' + id || topicFromLink(a) === id) put(a.querySelector('span') || a, title);
    }
    if (page === route(id)) {
      const primary = doc.querySelector('.topic-primary');
      if (!primary) return;
      if (str(row.en)) primary.dataset.cmsEn = str(row.en);
      put(primary.querySelector('h1'), title);
      put(doc.querySelector('title'), title + " · Jian's Group");
      const [first, second] = all(primary, ':scope > p');
      put(first, row.problem);
      put(second, row.methods);
      if (str(row.lead)) doc.querySelector('meta[name="description"]')?.setAttribute('content', str(row.lead));
      const fig = doc.querySelector('.topic-figure');
      if (fig) updateFigure(fig, row);
    }
    if (page === overview) {
      const entry = doc.getElementById(id);
      if (!entry) return;
      put(entry.querySelector('h2 a'), title);
      put(entry.querySelector('h2 small'), row.en);
      put(entry.querySelector('.field-copy > p'), row.lead);
      const fig = entry.querySelector('.research-figure');
      if (fig) updateFigure(fig, row, true);
      for (const a of all(doc, '.cases-list a')) {
        if (topicFromLink(a) !== id) continue;
        const label = a.querySelector('span');
        if (text(label) !== title) {
          put(label, title);
          a.parentElement.dataset.index += ' ' + title;
        }
      }
      for (const a of all(doc, '.field-end a[href^="#cross-"]')) {
        const group = doc.getElementById(href(a).slice(1));
        if (group && id !== a.closest('.field')?.id && all(group,'.x-links a').some(l => topicFromLink(l) === id)
            && title !== names.get(id)) put(a, title);
      }
    }
    if (title !== names.get(id)) {
      for (const span of all(doc, '.peer > span')) {
        const parts = text(span).split(' × ');
        put(span, parts.map(part => part === names.get(id) ? title : part).join(' × '));
      }
    }
  }
  cms.register('topics', {
    label: '研究方向', fixed: true, pages: [overview, 'index.html', ...pages], validate,
    title: r => r.title, subtitle: r => r.en, defaults: {},
    fields: [
      field('title', '方向名称', 'text', true), field('en', '英文名称', 'text', true),
      field('lead', '研究总览摘要', 'textarea', true),
      field('problem', '方向专页第一段', 'textarea', true),
      field('methods', '方向专页第二段', 'textarea', true), ...figureFields
    ],
    read(doc, page) {
      const id = pageTopic(page), main = doc.querySelector('.topic-primary');
      if (!id || !main) return [];
      const [a,b] = all(main, ':scope > p');
      const english = {
        propulsion:'Flapping foils', 'stratified-flow':'Stratified flows',
        'fluid-structure':'Fluid–structure interaction and stability', 'data-driven':'Data-driven modelling',
        cavitation:'Cavitation & multiphase flow', 'fish-schools':'Collective swimming'
      };
      return [{
        id, title: text(main.querySelector('h1')), en: main.dataset.cmsEn || english[id],
        lead: attr(doc.querySelector('meta[name="description"]'), 'content'),
        problem: text(a), methods: text(b), ...readFigure(doc.querySelector('.topic-figure'))
      }];
    },
    apply(doc, page, items) { for (const row of items) changeTopic(doc, page, row); }
  });

  // Existing anchors stay intact (the cavitation page deliberately starts with case-3).
  const newId = /^new-[a-zA-Z0-9_-]{1,96}$/;
  function caseOrigin(id) {
    return [...names.keys()].find(topic => id.startsWith(topic + '-case-') && /^\d+$/.test(id.slice(topic.length + 6)));
  }
  function caseId(topic, anchor) {
    if (!topic || !anchor.startsWith('case-')) return '';
    if (/^case-\d+$/.test(anchor)) return topic + '-' + anchor;
    const id = anchor.slice(5);
    return newId.test(id) || caseOrigin(id) ? id : '';
  }
  function linkId(a) {
    return caseId(topicFromLink(a), href(a).split('#')[1] || '');
  }
  function readCase(article, topic) {
    const heading = article.querySelector('h3');
    const source = article.querySelector('.case-reference');
    const [a,b] = all(article, '.case-text > p');
    return {
      id: caseId(topic, heading.id), topic, title: text(heading),
      byline: text(source).replace(/\s*↗$/, ''), url: href(source), intro: text(a), result: text(b),
      ...readFigure(article.querySelector('.case-figure'))
    };
  }
  function changeDetail(doc, topic, row, anchor) {
    const section = doc.querySelector('.research-cases');
    if (!section) return;
    let article = all(section, '.research-case').find(el => caseId(topic, el.querySelector('h3')?.id || '') === row.id);
    if (row._deleted || row.topic !== topic) {
      if (!article) return;
      article.remove();
    } else {
      if (!article) {
        article = element(doc, 'article', 'research-case');
        article.setAttribute('aria-labelledby', anchor);
        const copy = element(doc, 'div', 'case-text');
        const h3 = element(doc, 'h3');
        h3.id = anchor;
        copy.append(h3, element(doc, 'a', 'case-reference'), element(doc, 'p'), element(doc, 'p'));
        article.append(copy, element(doc, 'figure', 'case-figure'));
        section.append(article);
      }
      put(article.querySelector('h3'), row.title);
      const link = article.querySelector('.case-reference');
      const url = safeUrl(row.url), label = str(row.byline) || url;
      setLink(link, url, label + (url ? ' ↗' : ''));
      link.hidden = !label;
      const [first,second] = all(article, '.case-text > p');
      put(first, row.intro);
      put(second, row.result);
      if (second) second.hidden = !text(second);
      const fig = article.querySelector('.case-figure');
      if (fig) updateFigure(fig, row);
      article.querySelector('.case-text').style.gridColumn = !fig || fig.hidden ? '1 / -1' : '';
    }
    const nav = section.querySelector('.case-nav');
    const headings = all(section, '.research-case h3');
    if (nav) {
      nav.replaceChildren(...headings.map((h, i) => {
        const link = element(doc, 'a');
        link.setAttribute('href', '#' + h.id);
        link.append(element(doc, 'small', '', String(i + 1).padStart(2, '0')), ' ' + text(h));
        return link;
      }));
    }
    section.hidden = !headings.length;
    const sectionLink = doc.querySelector('.topic-links a[href="#research-cases"]');
    if (sectionLink) sectionLink.hidden = !headings.length;
  }
  function changeIndex(doc, row, dest) {
    const group = doc.getElementById(row.topic);
    const list = group?.querySelector('.paper-links');
    const index = doc.querySelector('.cases-list');
    let short, full;
    for (const a of all(doc, '.paper-links a, .cases-list a')) {
      if (linkId(a) !== row.id) continue;
      if (row._deleted || row.topic !== topicFromLink(a)) a.parentElement.remove();
      else if (a.closest('.cases-list')) full = a;
      else short = a;
    }
    if (row._deleted || !index || !list) return;
    if (!short) {
      const li = element(doc, 'li');
      short = element(doc, 'a');
      li.append(short, ' ', element(doc, 'small'));
      list.append(li);
    }
    if (!full) {
      const li = element(doc, 'li');
      full = element(doc, 'a');
      const body = element(doc, 'div');
      body.append(element(doc, 'strong'), element(doc, 'small'));
      full.append(element(doc, 'span'), body);
      const arrow = doc.querySelector('.cases-list .arrow, .view-bar .arrow');
      if (arrow) full.append(arrow.cloneNode(true));
      li.append(full);
      const peers = all(index, 'li > a').filter(a => topicFromLink(a) === row.topic);
      if (peers.length) peers.at(-1).parentElement.after(li);
      else index.append(li);
    }
    if (!href(short)) short.setAttribute('href', dest);
    if (!href(full)) full.setAttribute('href', dest);
    put(short, row.title);
    put(short.parentElement.querySelector('small'), str(row.byline).match(/\b(?:19|20)\d{2}\b/)?.[0] || '');
    const title = text(group.querySelector('h2 a'));
    put(full.querySelector('span'), title);
    put(full.querySelector('strong'), row.title);
    put(full.querySelector('small'), row.byline);
    const li = full.parentElement;
    // Preserve editorial search synonyms after the original DOI, e.g. PIV and DNS.
    if (!li.hasAttribute('data-cms-aliases')) {
      li.dataset.cmsAliases = attr(li,'data-index').split(/https?:\/\/doi\.org\/\S+\s+/i)[1] || '';
    }
    li.dataset.index = [row.title,row.byline,row.intro,row.result,row.url,row.caption,row.credit,
      title,text(group.querySelector('h2 small')),li.dataset.cmsAliases].map(str).join(' ');
  }
  cms.register('cases', {
    label: '研究案例', pages: [overview, ...pages], validate,
    title: r => r.title, subtitle: r => [names.get(r.topic),r.byline].filter(Boolean).join(' · '),
    defaults: {topic: 'propulsion', title:'', intro:'', result:'', byline:'', url:'',
      image:'', alt:'', caption:'', credit:'', creditUrl:'', license:'', licenseUrl:''},
    fields: [
      {...field('topic', '所属方向', 'select', true), options},
      field('title', '案例标题', 'text', true), field('intro', '研究内容', 'textarea', true),
      field('result', '研究结果', 'textarea'), {...field('byline','论文出处'),placeholder:'作者 · 期刊 · 年份'},
      {...field('url','论文链接','url'),placeholder:'https://doi.org/…'}, ...figureFields
    ],
    read(doc, page) {
      const topic = pageTopic(page);
      return topic ? all(doc,'.research-case').map(a => readCase(a,topic)).filter(r => r.id) : [];
    },
    apply(doc, page, items) {
      const topic = pageTopic(page);
      for (const row of items) {
        if (typeof row.id !== 'string') continue;
        const origin = caseOrigin(row.id);
        if (!origin && !newId.test(row.id)) continue;
        if (!row._deleted && (!names.has(row.topic) || !str(row.title))) continue;
        const anchor = origin && origin === row.topic ? row.id.slice(origin.length + 1) : 'case-' + row.id;
        const dest = row._deleted ? '' : route(row.topic) + '#' + anchor;
        if (topic) changeDetail(doc,topic,row,anchor);
        if (page === overview) changeIndex(doc,row,dest);
        for (const a of all(doc, '.further, .intersection .field-end a[href*="#case-"]')) {
          if (linkId(a) !== row.id) continue;
          if (row._deleted) a.remove();
          else {
            if (topicFromLink(a) !== row.topic) a.setAttribute('href',dest);
            if (a.matches('.further')) put(a,'延伸阅读　' + str(row.title));
          }
        }
      }
      if (page === overview && doc.defaultView) {
        doc.querySelector('.case-search input')?.dispatchEvent(new doc.defaultView.Event('input'));
      }
    }
  });
  cms.register('cross', {
    label: '交叉研究', fixed: true, pages: [overview,...pages], validate,
    title: r => r.title, subtitle: r => r.byline, defaults: {},
    fields: [
      field('title','研究标题','text',true),field('description','研究简介','textarea',true),
      field('byline','论文出处','text',true),field('url','论文链接','url',true)
    ],
    read(doc, page) {
      if (page !== overview) return [];
      return all(doc, '.intersection').map(el => {
        const ref = el.querySelector('.field-end a:first-child');
        return {id:el.id,title:text(el.querySelector('h2')),description:text(el.querySelector('.x-text > p')),
          byline:text(ref).replace(/\s*↗$/, ''),url:href(ref)};
      });
    },
    apply(doc, page, items) {
      for (const row of items) {
        if (row._deleted || !str(row.title) || !/^cross-(layers|school|wake|bubble)$/.test(row.id)) continue;
        const el = doc.getElementById(row.id);
        if (page === overview && el?.matches('.intersection')) {
          put(el.querySelector('h2'),row.title);
          put(el.querySelector('.x-text > p'),row.description);
          setLink(el.querySelector('.field-end a:first-child'),row.url,str(row.byline) + (safeUrl(row.url) ? ' ↗' : ''));
        }
        for (const a of all(doc,'.field .field-end a, .peer')) {
          if (href(a).split('#')[1] !== row.id) continue;
          if (a.matches('.peer')) put(a.querySelector('strong'),row.title);
          else a.title = str(row.title);
        }
      }
    }
  });
})();

(() => {
  'use strict';
  const cms = window.GroupCMS;
  const page = location.pathname.split('/').pop() || 'index.html';
  if (![...cms.sections.values()].some(s => s.pages.includes(page))) return;
  const origin = 'https://jians-group-editor.leexin1994.chatgpt.site';
  const base = {"members":["member-pi","member-674e-5947-5cf0","member-674e-946b","member-6bdb-96ea-7ef4","member-8983-946b-6715","member-8f9b-5fd7-4e7e","member-674e-96ea-67d4","member-65bd-6f47-827a","member-6bdb-5174-6e90","member-674e-7ecd-534e","member-9648-5353","member-5f20-5954","member-9646-840c","member-50-72-61-62-61-6c","member-5218-4e39-77f3","member-5f6d-51ef","member-738b-4f73-4e1c","member-738b-4e66-7ea2","member-9773-535a-6587","member-85e4-7984-5b9d","member-80e5-4fca-6770"],"photos":["photo-cctam-2025","photo-conference-cavitation-talk-76","photo-conference-propulsion-4-delegates","photo-conference-underwater-propulsion-4","photo-conference-entrance-group","photo-conference-2024-cavitation-group-2","photo-conference-2024-cavitation-group-3","photo-conference-cavitation-signing","photo-mit-campus","photo-conference-waterfront-group","photo-graduation-yuquan-group","photo-graduation-gown-group","photo-graduation-gate","photo-activity-046","photo-activity-093","photo-activity-102","photo-activity-018","photo-huangshan-pines","photo-huangshan-cableway","photo-huangshan-tianhai","photo-huangshan-group","photo-activity-027","photo-mountain-selfie","photo-activity-118","photo-activity-063","photo-activity-117","photo-outdoor-rock-stairs","photo-outdoor-pagoda","photo-outdoor-trail-group","photo-activity-051","photo-autumn-outing","photo-outdoor-leafy-path","photo-outdoor-hillside-group","photo-activity-057","photo-activity-067","photo-activity-108","photo-activity-120","photo-activity-002","photo-activity-116","photo-outdoor-water-crossing","photo-outdoor-trip-meal","photo-outdoor-grill-prep","photo-outdoor-poolside-grill","photo-outdoor-barbecue-group","photo-basketball-game","photo-activity-080","photo-activity-069","photo-activity-091","photo-activity-024","photo-activity-101","photo-activity-099","photo-snow-tubing","photo-snowboard","photo-snowboard-downhill","photo-activity-015","photo-activity-104","photo-activity-106","photo-activity-066","photo-activity-083","photo-activity-019"],"papers":["paper-e2d1ebb6","paper-5edbd35d","paper-047c9021","paper-329ad7f0","paper-950b4bbb","paper-9d02903f","paper-b1b0bb93","paper-4217fd45","paper-e38a318b","paper-6e9b6373","paper-331d568a","paper-6fa836af","paper-5e8ae4ae","paper-ad5c84a5","paper-daf05ef0","paper-287f4cc9","paper-2c27d8e1","paper-0184f18d","paper-bccc6e6b","paper-82f79607","paper-75951654","paper-40ff4d7f","paper-2fbd3d98","paper-66f71d0c","paper-0faff1d8","paper-cd045dda","paper-9d2fbf0a","paper-a286d7a1","paper-221009ce","paper-005d6f8a","paper-4690c513","paper-27724ef7","paper-f30dfeaf","paper-30c39b7f","paper-c0d55eb7","paper-092eeed2","paper-9c6fb5c4","paper-8ba504e7","paper-71c58af6","paper-765fb57a","paper-d542cccc","paper-f122e839","paper-7566f3aa","paper-fe3e7dcd","paper-f108991c","paper-f3179672","paper-2592b241","paper-3717dd37","paper-6dfb70ee","paper-5743026f","paper-53ed85b9","paper-e9f1e0e9","paper-99fa7e14","paper-109f77ea","paper-1513ea18","paper-5e2a0264","paper-599f813c","paper-c8b790b4","paper-054f8a37","paper-ab6de579","paper-5fc35592","paper-a8142538","paper-8d98b836","paper-aad61abe","paper-d8f0cae1","paper-b5b33054","paper-2a6bdd8f","paper-979de9a6","paper-f1964332","paper-c4dca52d","paper-2f108021","paper-fc8626bb","paper-b177c5d9","paper-892a11ac","paper-c7294c8b","paper-ab8def48","paper-c529cc8e","paper-fa0f9766","paper-6a793301","paper-4ec15fff","paper-9ac95456","paper-62dc440b","paper-c3e03d67","paper-397c5f48","paper-7fd434fe","paper-86529683","paper-8514cbe7","paper-33212885","paper-89604cd7","paper-8673a820"],"topics":["propulsion","stratified-flow","fluid-structure","data-driven","cavitation","fish-schools"],"cases":["propulsion-case-1","propulsion-case-2","propulsion-case-3","stratified-flow-case-1","stratified-flow-case-2","stratified-flow-case-3","fluid-structure-case-1","fluid-structure-case-2","fluid-structure-case-3","data-driven-case-1","data-driven-case-2","data-driven-case-3","cavitation-case-3","cavitation-case-1","cavitation-case-2","fish-schools-case-1","fish-schools-case-2","fish-schools-case-3"],"cross":["cross-layers","cross-school","cross-wake","cross-bubble"]};
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const image = /^\/api\/images\/[a-f0-9]{64}$/;
  const object = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const newId = id => id.startsWith('new-') && uuid.test(id.slice(4));
  const cacheKey = 'jians-group-live-v17';
  const maxSize = 4 * 1024 * 1024;
  cms.imageSrc = value => typeof value === 'string' && image.test(value) ? origin+value : '';
  cms.setImage = (img,src) => {
    img.crossOrigin='anonymous';
    img.referrerPolicy='no-referrer';
    img.setAttribute('src',src);
  };
  function validId(section,id) {
    const spec = cms.sections.get(section);
    return spec && typeof id === 'string' &&
      (base[section].includes(id) || (!spec.fixed && newId(id)));
  }
  function validRow(section,spec,r) {
    if (!object(r) || !validId(section,r.id)) return false;
    if (r._deleted === true) return !spec.fixed && r.id!=='member-pi' && Object.keys(r).length===2;
    if (Object.keys(r).some(k=> k!=='id' && !spec.fields.some(f=>f.key===k))) return false;
    for (const f of spec.fields) {
      const v = r[f.key];
      if (v===undefined && !f.required) continue;
      if (f.type==='checkbox') {
        if (typeof v !== 'boolean') return false;
        continue;
      }
      if (typeof v !== 'string' || v.length>12000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|[\ud800-\udfff]/u.test(v)) return false;
      if (f.type==='image') {
        if (v ? !image.test(v) : (f.required && newId(r.id))) return false;
      } else if (f.required && !v.trim()) return false;
      if (f.type==='select' && !f.options.some(o=>o.value===v)) return false;
      if (f.type==='url' && v && /[\s\\]/.test(v)) return false;
    }
    return !spec.validate?.(r);
  }
  function valid(data) {
    if (!object(data) || typeof data.revision!=='string' ||
      (data.revision!=='base' && !uuid.test(data.revision)) ||
      !object(data.records) || !object(data.versions)) return false;
    for (const [key,v] of Object.entries(data.versions)) {
      const parts=key.split('/');
      if (parts.length!==2 || !validId(...parts) || typeof v!=='string' || !uuid.test(v)) return false;
    }
    for (const [section,rows] of Object.entries(data.records)) {
      const spec=cms.sections.get(section);
      if (!spec || !Array.isArray(rows) || rows.length>2000 || (data.revision==='base' && rows.length)) return false;
      const seen=new Set();
      for (const r of rows) {
        if (!validRow(section,spec,r) || seen.has(r.id)) return false;
        seen.add(r.id);
      }
    }
    return true;
  }

  function refreshSearch(records) {
    // catalogue.js exposes a lexical results array. Keep its search terms,
    // selected filters, focus, and pagination while replacing the search index.
    if (page==='publications.html' && records.papers?.length &&
        typeof renderCatalogue==='function' && typeof results!=='undefined' && Array.isArray(results)) {
      results.length=0;
      for (const element of document.querySelectorAll('#bibliography-list > li')) {
        results.push({element,text:element.textContent.toLowerCase().replace(/\s+/g,' ')});
      }
      renderCatalogue();
    }
    // The original case filter captured its rows at page load. Query the
    // updated list on input, including any new cases, after the original handler.
    if (page==='research.html' && (records.cases?.length || records.topics?.length)) {
      const field=document.querySelector('.case-search input'), label=document.querySelector('.case-search span');
      if (!field || !label) return;
      function filter() {
        const terms=field.value.toLowerCase().trim().split(/\s+/);
        let count=0;
        for (const row of document.querySelectorAll('.cases-list [data-index]')) {
          row.hidden=!terms.every(term=>row.dataset.index.toLowerCase().includes(term));
          if (!row.hidden) count++;
        }
        label.textContent=count?'共 '+count+' 个案例':'没有匹配的案例，请尝试其他关键词';
      }
      field.addEventListener('input',filter);
      filter();
    }
  }
  function render(data) {
    const anchor=location.hash.slice(1);
    const newTarget=anchor.startsWith('case-') && !document.getElementById(anchor) && window.scrollY===0;
    cms.apply(document,page,data.records);
    refreshSearch(data.records);
    if (newTarget) document.getElementById(anchor)?.scrollIntoView({block:'start'});
    document.documentElement.dataset.jgRevision=data.revision;
  }
  async function load() {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),7000);
    let data, fresh=false;
    try {
      const response=await fetch(origin+'/api/live',{
        method:'GET',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
        referrerPolicy:'no-referrer',signal:controller.signal
      });
      if (!response.ok || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'') ||
          Number(response.headers.get('content-length'))>maxSize) throw Error();
      const source=await response.text();
      if (source.length>maxSize) throw Error();
      data=JSON.parse(source);
      if (!valid(data)) throw Error();
      fresh=true;
    } catch {
      // A cached edition is only a short fallback for outages. A fresh response
      // always wins, including an intentional rollback to the static pages.
      try {
        const cached=JSON.parse(localStorage.getItem(cacheKey));
        const age=Date.now()-cached.saved;
        if (!Number.isFinite(age) || age<0 || age>86400000 || !valid(cached.data)) return;
        data=cached.data;
      } catch { return; }
    } finally { clearTimeout(timeout); }
    render(data);
    if (fresh) {
      try {
        if (data.revision==='base') localStorage.removeItem(cacheKey);
        else localStorage.setItem(cacheKey,JSON.stringify({saved:Date.now(),data}));
      } catch { /* Private browsing or a full storage quota. */ }
    }
  }
  // The static pages and their own controls are usable before the request starts.
  load().catch(()=>{});
})();
