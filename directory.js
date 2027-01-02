import {call, copyText} from './agent.js'
import {createIssues} from './issues.js?v=issues3'
import {createProjects} from './projects.js?v=issues2'

const $ = selector => document.querySelector(selector)
const pageSize = 24
const compare = {
  stars: (a, b) => (b.stars ?? -1) - (a.stars ?? -1),
  pushed: (a, b) => (b.pushed || '').localeCompare(a.pushed || ''),
  repo: (a, b) => a.repo.localeCompare(b.repo)
}
const issueTabs = [['', '全部任务'], ['goodFirstIssue', '新手友好'], ['helpWanted', '需要协助']]
const topics = ['ROS2', 'VLA', 'SLAM', 'Unitree', 'LeRobot', 'MuJoCo', '机械臂']
const issueUrl = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)\/?(?:[?#].*)?$/i

export function createDirectory(ui, onLoad) {
  const issues = createIssues(ui)
  const projects = createProjects(ui, issues)
  const search = $('#q')
  const archived = $('#hideArchived input')
  const cards = $('#cards')
  const page = $('#projectPage')
  const shortcuts = $('#shortcuts')
  const modes = $('#catalogModes')
  const pager = $('#projectPager')
  let route
  let entries
  let fields
  let selected = ''
  let matches
  let revision = 0
  let canPreview = false

  function query() {
    const args = {}
    const term = search.value.trim()
    if (term) args.q = term
    for (const field of fields) {
      if (field.selectedIndex > 0) args[field.name] = field.value
    }
    if (route === 'issues' && selected) args[selected] = true
    if (route === 'projects' && archived.checked) args.archived = false
    return args
  }

  function displayPage(number) {
    const total = Math.ceil(matches.length / pageSize)
    const current = Math.max(1, Math.min(number, total))
    pager.hidden = total <= 1
    if (page.length !== total) {
      page.replaceChildren(...Array.from({length: total}, (_, index) =>
        new Option(`第 ${index + 1} / ${total} 页`, index + 1)))
    }
    page.value = current
    $('#previousPage').disabled = current === 1
    $('#nextPage').disabled = current === total
    const start = (current - 1) * pageSize
    const card = route === 'issues' ? issues.card : projects.card
    cards.replaceChildren(...matches.slice(start, start + pageSize).map(card))
    if (!matches.length) cards.innerHTML = '<div class="empty">没有匹配结果，请调整关键词或筛选条件。</div>'

    const params = new URLSearchParams(query())
    $('#reset').hidden = !params.size
    if (current > 1) params.set('page', current)
    history.replaceState(null, '', '#' + route + (params.size ? '?' + params : ''))
  }

  function showPreview() {
    if (!canPreview || entries) return
    const {projectPreview} = issues
    const repo = search.value.trim().toLowerCase()
    const rows = repo
      ? projectPreview.filter(project => project.repo.toLowerCase() === repo)
      : projectPreview.slice(0, pageSize)
    cards.replaceChildren(...rows.map(projects.card))
  }

  function filter(number = 1) {
    if (!entries) return showPreview()
    const issue = route === 'issues'
    const pasted = issue && search.value.trim().match(issueUrl)
    if (pasted) {
      const repo = fields.find(field => field.name === 'repo')
      const choice = [...repo.options].find(o => o.value.toLowerCase() === pasted[1].toLowerCase())
      if (choice) {
        repo.value = choice.value
        search.value = '#' + pasted[2]
      }
    }
    const args = query()
    const words = (args.q || '').toLowerCase().split(/\s+/).filter(Boolean)
    const facets = fields.filter(field => field.value && field.name !== 'sort')
    const base = entries.filter(row =>
      facets.every(field => field.value === row[field.name]) &&
      (args.archived !== false || !row.archived) &&
      words.every(word => issue && /^#\d+$/.test(word) ? word === '#' + row.number : row.searchText.includes(word)))
    matches = selected ? base.filter(row => row[selected]) : base
    if (!issue) matches.sort(compare[args.sort || 'stars'])
    for (const button of shortcuts.children) {
      const key = button.value
      if (issue) {
        const count = key ? base.filter(item => item[key]).length : base.length
        button.querySelector('span').textContent = count
      }
      button.setAttribute('aria-pressed', key === (issue ? selected : search.value))
    }
    $('#count').textContent = '共 ' + matches.length.toLocaleString() + (issue ? ' 条任务' : ' 个项目')
    displayPage(number)
  }

  function setShortcuts(issue) {
    const options = issue ? issueTabs : topics.map(word => [word, word])
    shortcuts.replaceChildren(...options.map(([key, title]) => {
      const button = document.createElement('button')
      button.value = key
      button.textContent = title
      if (issue) button.append(document.createElement('span'))
      button.onclick = () => {
        if (issue) selected = key
        else search.value = search.value === key ? '' : key
        filter()
      }
      return button
    }))
    shortcuts.scrollLeft = 0
  }

  function turn(number) {
    displayPage(number)
    $('.catalog').scrollIntoView()
  }

  $('#previousPage').onclick = () => turn(Number(page.value) - 1)
  $('#nextPage').onclick = () => turn(Number(page.value) + 1)
  page.onchange = () => turn(Number(page.value))
  archived.onchange = () => filter()
  $('#copySearch').onclick = () => {
    const offset = Math.max(0, Number(page.value) - 1) * pageSize
    const args = {...query(), limit: pageSize, offset}
    copyText(call('search_robotics_' + route, args), '已复制本页 MCP 查询')
  }

  function close() {
    revision++
    entries = null
    canPreview = false
    modes.hidden = pager.hidden = true
    $('#projectFilters').hidden = $('#issueFilters').hidden = true
  }

  async function open(name, params = new URLSearchParams()) {
    close()
    const current = revision
    route = name
    const issue = route === 'issues'
    const group = issue ? $('#issueFilters') : $('#projectFilters')
    group.hidden = false
    group.onchange = () => filter()
    fields = [...group.querySelectorAll('select')]
    search.value = (params.get('q') || '').slice(0, search.maxLength)
    search.placeholder = issue ? '搜索任务、仓库、#编号或 Issue 链接…' : '搜索仓库、标签或 ROS 版本…'
    $('#notice').replaceChildren()
    $('#count').textContent = issue ? '正在读取开源任务…' : '正在加载全部项目…'
    $('#reset').hidden = true
    cards.replaceChildren()
    for (const field of fields) {
      field.selectedIndex = 0
      field.disabled = true
    }
    canPreview = !issue && [...params.keys()].every(key => key === 'q')
    showPreview()
    let data
    try {
      data = await (issue ? issues.load() : projects.load())
    } catch {
      if (current !== revision) return
      $('#count').textContent = '目录读取失败'
      const retry = document.createElement('button')
      retry.className = 'outline'
      retry.textContent = '重新加载'
      $('#notice').replaceChildren(retry)
      retry.onclick = () => {
        params.set('q', search.value)
        open(name, params)
      }
      return
    }
    if (current !== revision) return
    entries = data.entries
    onLoad(route, entries.length)
    for (const field of fields) {
      if (field.name !== 'sort') {
        const names = new Set(entries.map(row => row[field.name]).filter(Boolean))
        const options = [...names].sort((a, b) => a.localeCompare(b, 'zh-CN'))
        field.replaceChildren(field.options[0], ...options.map(value => new Option(value, value)))
      }
      field.disabled = false
      field.value = params.get(field.name) || ''
      if (field.selectedIndex < 0) field.selectedIndex = 0
    }
    selected = issue ? issueTabs.find(([key]) => key && params.get(key) === 'true')?.[0] || '' : ''
    archived.checked = !issue && params.get('archived') === 'false'
    $('#hideArchived').hidden = issue
    modes.hidden = false
    setShortcuts(issue)
    const sources = 'https://github.com/xatlas-ai/xatlas-robotic/blob/main/sources.md'
    $('#notice').innerHTML = `
      <span>${issue ? 'GitHub 同步于' : '收录于'} ${ui.escapeText(data.updated)}</span>
      ${ui.externalLink(sources, '数据来源')}
      <a href="./${route}.json" download>下载 JSON</a>`
    filter(parseInt(params.get('page'), 10) || 1)
  }

  // Reuse the same request for the hero count and the per-project issue links.
  issues.load().then(data => {
    showPreview()
    if (route === 'issues' && !modes.hidden) return
    onLoad('issues', data.entries.length)
    if (route === 'projects' && entries) displayPage(Number(page.value))
  }).catch(() => onLoad('issues', '—'))
  return {open, filter, close}
}
