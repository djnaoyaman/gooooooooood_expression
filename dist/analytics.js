import {byId,categories,categoryGroups,inputOptions,engineOptions} from './catalog.js';
import {coverageAreas,learningOptions,targetOptions,contextOptions} from './coverage.js';
import {trails} from './discovery.js';

const keys = rows => rows.map(row => row[0]);
const values = {
  category:['all','saved',...keys(categories)], area:['all',...categoryGroups.map(g=>g.id),...coverageAreas.map(g=>g.id)],
  input:keys(inputOptions), engine:keys(engineOptions), level:keys(learningOptions),
  target:keys(targetOptions), context:keys(contextOptions), order:['curated','name','category'],
  trail:trails.map(t=>t.id)
};
const eventsWithExpression = new Set(['copy_code','copy_brief','add_to_collection','remove_from_collection']);
export function track(name, params = {}) {
  try {
    const id = byId.has(params.expression_id) ? params.expression_id : null;
    let fields;
    if (eventsWithExpression.has(name) && id) fields = {expression_id:id};
    else if (name === 'copy_color') fields = {};
    else if (name === 'view_section' && ['explore','easing','sound','colors'].includes(params.section))
      fields = {section:params.section};
    else if (name === 'view_expression' && id && ['page','dialog'].includes(params.placement))
      fields = {expression_id:id,placement:params.placement};
    else if (name === 'demo_interaction' && id && ['interact','reset','adjust','play','pause','replay'].includes(params.action))
      fields = {expression_id:id,action:params.action};
    else if (name === 'share' && ['native','copy_link'].includes(params.method))
      fields = {method:params.method,...(id ? {expression_id:id} : {})};
    else if (name === 'compare_expressions' && typeof params.expression_ids === 'string') {
      const ids = params.expression_ids.split(',');
      if ([2,3].includes(ids.length) && ids.length === params.item_count &&
          new Set(ids).size === ids.length && ids.every(id => byId.has(id)))
        fields = {expression_ids:ids.join(','),item_count:ids.length};
    } else if (name === 'select_filter' && typeof params.filter_name === 'string') {
      const key = params.filter_name === 'sort' ? 'order' :
        params.filter_name === 'category-select' ? 'category' : params.filter_name.replace(/^(facet-|index-)/,'');
      if (Object.hasOwn(values,key) && values[key].includes(params.filter_value))
        fields = {filter_name:key,filter_value:params.filter_value};
    }
    if (fields) window.minaTrack?.(name, fields);
  } catch { /* Analytics must never interrupt the experience. */ }
}
export function expressionFromURL(value) {
  try {
    const url = new URL(value, location.href);
    const id = url.pathname.match(/\/expressions\/([a-z0-9-]+)\.html$/)?.[1];
    return id ? {expression_id:id} : {};
  } catch { return {}; }
}
const observed = new WeakMap();
export function observeDemo(host, id) {
  if (observed.has(host)) { observed.get(host).id = id; return; }
  const state = {id,last:-Infinity};
  observed.set(host,state);
  const interact = event => {
    if (!event.isTrusted || (event.type === 'keydown' && !['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))) return;
    const now = performance.now();
    if (now-state.last < 1000) return;
    state.last = now;
    track('demo_interaction',{expression_id:state.id,action:'interact'});
  };
  for (const type of ['click','input','keydown']) host.addEventListener(type,interact);
}
// Public, fixed filter values; search boxes and editable sample text are excluded.
document.addEventListener('change',event => {
  const el = event.target;
  if (!event.isTrusted || el.tagName !== 'SELECT' || !/^(facet-|index-(category|area|input|engine|level|target|context|order)$|category-select$|sort$)/.test(el.id)) return;
  track('select_filter',{filter_name:el.id,filter_value:el.value});
});
document.addEventListener('click',event => {
  const el = event.target.closest?.('[data-category],[data-trail]');
  if (!event.isTrusted || !el) return;
  track('select_filter',{filter_name:el.hasAttribute('data-trail')?'trail':'category',filter_value:el.dataset.trail || el.dataset.category});
});
