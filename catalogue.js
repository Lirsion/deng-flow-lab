const filters = document.querySelector('#bibliography-filters');
const search = filters.elements.query;
const year = filters.elements.year;
const topic = filters.elements.topic;
const results = Array.from(document.querySelectorAll('#bibliography-list > li'), element => ({
  element,
  text: element.textContent.toLowerCase().replace(/\s+/g, ' '),
}));
const count = document.querySelector('#bibliography-count');
const more = document.querySelector('#bibliography-more');
const pageSize = 20;
let shown = pageSize;

function selectTopicFromLink() {
  const linkedTopic = window.location.hash.slice(1);
  topic.value = Array.from(topic.options).some(option => option.value === linkedTopic) ? linkedTopic : '';
}

function renderCatalogue() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = results.filter(({element, text}) =>
    (!year.value || element.dataset.year === year.value) &&
    (!topic.value || element.dataset.topic === topic.value || (element.dataset.related || '').split(' ').includes(topic.value)) &&
    terms.every(term => text.includes(term))
  );

  const visible = matches.slice(0, shown);
  const visibleSet = new Set(visible);
  for (const result of results) result.element.hidden = !visibleSet.has(result);

  count.textContent = matches.length
    ? `找到 ${matches.length} 篇，已显示 ${visible.length} 篇`
    : '没有符合条件的论文。可尝试更短的关键词或选择全部年份和主题。';
  more.hidden = matches.length <= shown;
  return visible;
}

function resetResults() {
  shown = pageSize;
  renderCatalogue();
}

filters.addEventListener('submit', event => {
  event.preventDefault();
  resetResults();
});
search.addEventListener('input', resetResults);
year.addEventListener('change', resetResults);
topic.addEventListener('change', () => {
  history.replaceState(null, '', location.pathname + location.search + (topic.value ? '#' + topic.value : ''));
  resetResults();
});
more.addEventListener('click', () => {
  const firstNew = shown;
  shown += pageSize;
  const visible = renderCatalogue();
  visible[firstNew]?.element.querySelector('a').focus();
});
filters.hidden = false;
count.hidden = false;
selectTopicFromLink();
window.addEventListener('hashchange', () => {
  selectTopicFromLink();
  resetResults();
});
renderCatalogue();
