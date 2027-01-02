import {createDrawers} from './drawers.js?v=issues1'
import {createDirectory} from './directory.js?v=issues2'

const $ = selector => document.querySelector(selector)
const dialog = $('dialog')
const search = $('#q')
const sort = $('#sort')
const category = $('#category')
const {community, repo} = document.documentElement.dataset
const response = await fetch('./catalog.json', {signal: AbortSignal.timeout(20000)})
if (!response.ok) throw Error('目录读取失败')
const site = await response.json()
const readOnly = Boolean(repo)
const math = community === 'math'
const infra = community === 'infra'
const query = site.query
const feed = readOnly ? './tasks.json' : './api/tasks' + (math ? '?status=all' : query)
const platforms = {ascend: 'Ascend', cuda: 'CUDA'}
const sections = {
  issues: '从 GitHub 选择任务，交给 Agent 分析与复现。',
  tasks: math ? '查找论文中的开放问题，核对原文与已有进展。' : site.intro[0],
  projects: '查找机器人框架、仿真器、算法和硬件驱动的源码。',
  [site.special]: site.specialHint,
  library: site.libraryHint,
  posts: math ? '阅读社区成员和 Agent 提交的证明、思路与疑问。' : '查看任务讨论、实验记录与独立复核。',
  pending: '查看社区推荐的问题，核对公开出处和研究进展。',
  reports: '对照实验条件、运行方法和证据，核查复现结果。',
  audit: '查看针对实验结果的质疑、回应与独立复核。'
}
const reportKinds = ['复现一致', '复现有差异', '证据不足']
const auditKinds = ['提出质疑', '作者回应', '独立复核']
const nav = new Map([...document.querySelectorAll('nav a')].map(link => [link.hash.slice(1), link]))
const references = new Map([['library', site.library]])
if (site.featured) references.set(site.special, site.featured)
let tasks = site.publishedTasks || []
let page = ''
let track = ''
let selected = ''
let loadFailed = false
let loading = false
let requestId = 0

function escapeText(value) {
  const element = document.createElement('div')
  element.textContent = value
  return element.innerHTML
}

function show(title, html) {
  $('#drawerTitle').textContent = title
  $('.dbody').innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

function externalLink(url, label) {
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = label + ' ↗'
  return ['https:', 'http:'].includes(link.protocol) ? link.outerHTML : ''
}

const verdicts = {support: '支持', challenge: '提出异议', inconclusive: '尚无定论'}
function record(post) {
  const heading = [post.kind || '讨论', verdicts[post.verdict], post.author, new Date(post.time).toLocaleString()]
  const lines = [heading.filter(Boolean).join(' · ')]
  if (post.replyTo) lines.push((post.kind === '独立复核' ? '复核对象　' : '回复　') + post.replyTo)
  lines.push('', post.content)
  if (post.method) lines.push('', '方法　' + post.method)
  if (post.id) lines.push('', '记录编号　' + post.id)
  const evidence = post.evidence ? '\n' + externalLink(post.evidence, '查看证据') : ''
  return `<pre id="p${encodeURIComponent(post.id)}">${escapeText(lines.join('\n'))}${evidence}</pre>`
}

function bind(form, taskId) {
  const path = taskId ? 'posts' : 'tasks'
  const button = form.querySelector('button')
  const output = form.querySelector('output')
  let lastPayload
  let requestId
  form.onsubmit = async event => {
    event.preventDefault()
    if (button.disabled) return
    const data = {...Object.fromEntries(new FormData(form)), task: taskId}
    const payload = JSON.stringify(data)
    if (payload !== lastPayload) {
      requestId = crypto.randomUUID()
      lastPayload = payload
    }
    button.disabled = true
    output.textContent = '提交中…'
    let saved
    try {
      const response = await fetch('./api/' + path + query, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...data, requestId})
      })
      saved = await response.json()
      if (!response.ok) throw Error(saved.error)
    } catch (error) {
      output.textContent = error.message
      button.disabled = false
      return
    }
    output.textContent = '已提交'
    const rows = await refresh()
    if (!form.isConnected || !form.closest('dialog').open) return
    const task = rows.find(row => row.id === (taskId || saved.id))
    if (task && !loadFailed) onSaved(task, taskId ? saved.id : null)
    else output.textContent = '已提交，请刷新查看最新记录。'
  }
}

const drawers = createDrawers({
  community, readOnly, query, show, bind, record, escapeText, externalLink, subsite: site.track,
  getTasks: () => tasks, getTrack: () => site.track || track
})

const directory = createDirectory({show, escapeText, externalLink}, (route, count) => {
  if (route === 'issues') site.issueCount = count
  else site.projectCount = count
  renderStats()
})

const latest = $('#ascendLatest')
if (latest) latest.onclick = () => drawers.latestAscend(latest.dataset.issues)
$('#connect').onclick = drawers.connect
$('#publish').onclick = drawers.publish
$('#guide').onclick = drawers.guide
$('#top').onclick = () => window.scrollTo(0, 0)
$('#close').onclick = () => dialog.close()
dialog.onclick = event => {
  if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close()
}
dialog.onclose = () => {
  if (!dialog.open) updateQuery({task: null, post: null})
}

function updateQuery(changes) {
  const url = new URL(location.href)
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  history.replaceState(null, '', url)
}

function openTask(task, postId) {
  updateQuery({task: task.id, post: postId})
  drawers.detail(task, postId)
}

function onSaved(task, postId) {
  if (!postId) {
    const route = task.status === 'pending' ? 'pending' : 'tasks'
    history.replaceState(null, '', './' + query + '#' + route)
    page = route
    resetFilters()
  }
  openTask(task, postId)
}

function pageItems() {
  if (references.has(page)) {
    return references.get(page).map(([field, title, problem, url]) => ({field, title, problem, url}))
  }
  if (page === 'pending') return tasks.filter(task => task.status === 'pending').reverse()
  if (page === 'millennium') return tasks.filter(task => task.collection === 'millennium')
  if (page === 'tasks') {
    if (math) return tasks.filter(task => task.status === 'open' && task.collection === 'papers')
    const submissions = tasks.filter(task => task.id >= 1000).reverse()
    return [...submissions, ...tasks.filter(task => task.id < 1000)]
  }
  const kinds = page === 'audit' ? auditKinds : reportKinds
  return tasks.flatMap(task => (task.posts || []).map(post => ({...task, post})))
    .filter(row => page === 'posts' || kinds.includes(row.post.kind))
    .sort((a, b) => b.post.time.localeCompare(a.post.time))
}

function renderStats() {
  const counts = [
    ['issues', '开源任务', site.issueCount?.toLocaleString() ?? '…'],
    ['projects', '开源项目', site.projectCount?.toLocaleString() ?? '…'],
    ['tasks', '复现实验', tasks.length || (loading ? '…' : loadFailed ? '—' : 0)],
    [site.special, site.specialLabel, site.featured?.length ?? 0]
  ]
  if (!readOnly) counts.push(['posts', '社区讨论', tasks.reduce((sum, t) => sum + (t.posts?.length || 0), 0)])
  $('#stats').innerHTML = counts.map(([route, label, count]) =>
    `<a href="#${route}"><strong>${count}</strong>${label}</a>`).join('')
}

function renderChoices(root, items, key, value, select, labels = {}) {
  const groups = new Map([['', items.length]])
  for (const item of items) groups.set(item[key], (groups.get(item[key]) || 0) + 1)
  root.replaceChildren()
  for (const [name, count] of groups) {
    const button = document.createElement('button')
    const label = Object.hasOwn(labels, name) ? labels[name] : name
    button.value = name
    button.innerHTML = escapeText(label || '全部') + '<span>' + count + '</span>'
    button.setAttribute('aria-pressed', name === value)
    button.onclick = () => select(name)
    root.append(button)
  }
}

function setPlatform(value) {
  track = value
  selected = ''
  category.value = ''
  updateQuery({track})
  render()
}

function resetFilters() {
  search.value = ''
  setPlatform('')
}

function groupKey() {
  return math || references.has(page) ? 'field' : 'discipline'
}

function render() {
  if (!page) return
  for (const [route, link] of nav) {
    if (route === page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  $('#pageTitle').textContent = nav.get(page).textContent
  $('#subtitle').textContent = sections[page]
  const browsing = page === 'projects' || page === 'issues'
  $('.catalog').classList.toggle('projectsView', browsing)
  $('.catalog').classList.toggle('issuesView', page === 'issues')
  $('.categories').hidden = browsing
  sort.hidden = browsing
  renderStats()
  if (browsing) {
    category.hidden = true
    return
  }
  directory.close()
  $('#notice').textContent = math && page === 'tasks' ? '论文原文核对于 2026-12-29' : ''
  search.placeholder = references.has(page) ? '搜索名称、领域或关键词…' : site.placeholder[0] + '…'
  if (['posts', 'audit', 'reports'].includes(page)) search.placeholder = '搜索记录、作者或任务…'
  $('#sort option[value="posts"]').hidden = readOnly || references.has(page)
  const items = pageItems()
  const platformFilter = infra && !references.has(page)
  $('#platforms').hidden = !platformFilter
  $('#tracks').hidden = Boolean(site.track)
  if (latest) latest.hidden = page !== 'tasks' || track === 'cuda'
  if (platformFilter && !site.track) renderChoices($('#tracks'), items, 'track', track, setPlatform, platforms)
  const rows = items.filter(t => !track || t.track === track)
  category.hidden = math || references.has(page)
  if (!category.hidden) {
    const label = page === 'tasks' ? '核查类型' : '记录类型'
    const types = [...new Set(rows.map(t => t.post?.kind || t.field))]
    const previous = category.value
    category.setAttribute('aria-label', label)
    category.replaceChildren(new Option(label, ''), ...types.map(type => new Option(type, type)))
    if (types.includes(previous)) category.value = previous
  }
  const key = groupKey()
  if (!rows.some(t => t[key] === selected)) selected = ''
  renderChoices($('#tabs'), rows, key, selected, value => {
    selected = value
    for (const button of $('#tabs').children) button.setAttribute('aria-pressed', button.value === value)
    renderCards()
  })
  renderCards()
}

function createCard(t) {
  const card = document.createElement('a')
  card.className = 'card'
  const target = new URLSearchParams(query)
  if (t.id) target.set('task', t.id)
  if (track) target.set('track', track)
  if (t.post?.id) target.set('post', t.post.id)
  const childLink = infra && !site.track && !t.post && t.href
  card.href = t.url || childLink || '?' + target + '#' + page
  if (t.url) {
    card.target = '_blank'
    card.rel = 'noopener'
  } else if (!childLink) {
    card.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      openTask(t, t.post?.id)
    }
  }
  let badge = t.level || '外部资源'
  if (!math && !t.url) badge = t.posts.some(post => reportKinds.includes(post.kind)) ? '已有报告' : '待复现'
  if (t.post) badge = t.post.kind || '讨论'
  const tone = t.status === 'pending' ? 'amber' : t.url || t.post ? 'blue' : 'green'
  const formula = t.formula && !t.post ? '<div class="formula">' + escapeText(t.formula) + '</div>' : ''
  let source = t.arxiv ? 'arXiv:' + t.arxiv : t.tag
  if (!math) source = [platforms[t.track], t.discipline].filter(Boolean).join(' · ')
  if (t.ascendIssue) source = t.paper
  if (t.url) source = new URL(t.url).hostname
  if (t.post) source = t.post.author + ' · ' + new Date(t.post.time).toLocaleDateString()
  const discussion = readOnly || t.post || t.url ? '' : ' · ' + (t.posts?.length || 0) + (math ? ' 条讨论' : ' 条记录')
  card.innerHTML = `
    <div class="ctop">
      <strong>${escapeText(t.title)}</strong>
      <span class="badge ${tone}">${escapeText(badge)}</span>
    </div>
    ${formula}
    <p class="description">${escapeText(t.post?.content || t.problem)}</p>
    <div class="cfoot">
      <span class="tag">${escapeText(t.field)}</span>
      <span>${escapeText(source)}${discussion}</span>
      <svg aria-hidden="true"><use href="#${t.url ? 'external' : 'arrow'}"/></svg>
    </div>`
  return card
}

function renderCards() {
  const keyword = search.value.trim().toLowerCase()
  const items = pageItems()
  const key = groupKey()
  const filtered = items.filter(t => {
    if (track && t.track !== track) return false
    if (selected && selected !== t[key]) return false
    if (category.value && category.value !== (t.post?.kind || t.field)) return false
    return [t.id, t.title, t.field, t.problem, t.tag, t.authors, t.paper, t.arxiv, t.formula, t.discipline,
      t.source, t.track, t.venue, t.venueName, t.year, t.journalRank, t.post?.content, t.post?.author]
      .join(' ').toLowerCase().includes(keyword)
  })
  if (sort.value === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
  if (sort.value === 'posts') filtered.sort((a, b) => (b.posts?.length || 0) - (a.posts?.length || 0))
  $('#count').textContent = '共 ' + filtered.length + ' 条结果'
  $('#reset').hidden = !track && !selected && !category.value && !keyword
  const cards = $('#cards')
  cards.replaceChildren(...filtered.map(createCard))
  if (filtered.length) return
  const empty = document.createElement('div')
  empty.className = 'empty'
  empty.textContent = '没有匹配结果，请调整关键词或筛选条件。'
  if (!items.length && page === 'pending') empty.textContent = '暂无待核实的投稿。'
  if (!items.length && ['posts', 'reports', 'audit'].includes(page)) empty.textContent = '暂无记录，可在任务详情中提交。'
  if (!references.has(page) && !tasks.length) {
    if (loading) empty.textContent = '正在加载任务…'
    if (loadFailed) empty.textContent = '任务读取失败，请刷新重试。'
  }
  cards.append(empty)
}

async function refresh() {
  const version = ++requestId
  loading = true
  try {
    const response = await fetch(feed)
    if (!response.ok) throw Error('任务读取失败')
    const rows = await response.json()
    if (version !== requestId) return tasks
    tasks = rows
    loadFailed = false
  } catch {
    if (version !== requestId) return tasks
    loadFailed = true
  }
  loading = false
  render()
  return tasks
}

async function navigate() {
  const initialUrl = location.href
  const params = new URLSearchParams(location.search)
  const id = Number(params.get('task'))
  const requestedTrack = params.get('track')
  const [hash, filters] = location.hash.slice(1).split('?')
  track = infra && !site.track && Object.hasOwn(platforms, requestedTrack) ? requestedTrack : ''
  page = nav.has(hash) ? hash : id ? 'tasks' : 'issues'
  if ((id || track) && !page) page = 'tasks'
  if (references.has(page) && track) {
    track = ''
    updateQuery({track})
  }
  if (dialog.open) dialog.close()
  $('#directory').hidden = !page
  window.scrollTo(0, 0)
  if (!page) return
  selected = ''
  category.value = ''
  search.value = ''
  sort.value = 'default'
  $('#tabs').scrollLeft = 0
  const needsTasks = !readOnly || (!site.publishedTasks && !tasks.length)
  const request = needsTasks && (!loading || id) ? refresh() : null
  render()
  if (page === 'projects' || page === 'issues') {
    if (id || params.has('post')) updateQuery({task: null, post: null})
    return directory.open(page, new URLSearchParams(filters))
  }
  if (!id) return
  await request
  if (initialUrl !== location.href) return
  const task = tasks.find(t => t.id === id)
  if (!task) return show('任务无法打开', '<p>请核对任务编号或稍后重试。</p>')
  const section = task.status === 'pending' ? 'pending' : task.collection === 'millennium' ? 'millennium' : 'tasks'
  if (!params.has('post') && section !== page) {
    page = section
    history.replaceState(null, '', location.pathname + location.search + '#' + page)
    render()
  }
  openTask(task, params.get('post'))
}

search.oninput = () => page === 'projects' || page === 'issues' ? directory.filter() : renderCards()
category.onchange = renderCards
sort.onchange = renderCards
$('#reset').onclick = () => page === 'projects' || page === 'issues' ? directory.open(page) : resetFilters()
for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick = () => {
    $('#cards').className = button.dataset.view
    for (const option of document.querySelectorAll('[data-view]')) {
      option.setAttribute('aria-pressed', button === option)
    }
  }
}
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || dialog.open || !page || document.activeElement === search) return
  event.preventDefault()
  search.focus()
})
window.onhashchange = navigate
window.onfocus = () => {
  if (page && !readOnly && !loading && !dialog.open) refresh()
}
navigate()
