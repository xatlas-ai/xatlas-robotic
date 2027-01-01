const $ = selector => document.querySelector(selector)
const pageSize = 24
const compare = {
  stars: (a, b) => (b.stars ?? -1) - (a.stars ?? -1),
  pushed: (a, b) => (b.pushed || '').localeCompare(a.pushed || ''),
  repo: (a, b) => a.repo.localeCompare(b.repo)
}

export function createProjects({show, escapeText, externalLink, onLoad}) {
  const filters = $('#projectFilters')
  const fields = [...filters.querySelectorAll('select')]
  const facets = fields.filter(field => field.name !== 'sort')
  const sort = filters.querySelector('[name=sort]')
  const search = $('#q')
  const cards = $('#cards')
  const pager = $('#projectPager')
  const page = $('#projectPage')
  let catalog
  let loading = false
  let params
  let matches = []

  function detail(project) {
    const rows = [
      ['分类', project.category],
      ['编程语言', project.language],
      ['许可证', project.license],
      ['许可依据', project.licenseSource === 'GitHub' ? 'GitHub 识别' : project.licenseSource],
      ['GitHub Stars', project.stars?.toLocaleString()],
      ['最近推送', project.pushed],
      ['ROS 收录记录', project.ros?.join(' · ')],
      ['标签', [...(project.tags || []), ...(project.topics || [])].join(' · ')]
    ]
    const info = rows.filter(([, value]) => value).map(([key, value]) =>
      `<dt>${key}</dt><dd>${escapeText(value)}</dd>`).join('')
    show(project.repo, `
      ${project.archived ? '<span class="badge amber">已归档</span>' : ''}
      <p>${escapeText(project.description)}</p>
      <dl class="projectInfo">${info}</dl>
      ${externalLink(project.url, '打开 GitHub 仓库')}`)
  }

  function card(project) {
    const element = document.createElement('article')
    element.className = 'card projectCard'
    const [owner, name] = project.repo.split('/')
    const stars = project.stars == null ? '' : '★ ' + project.stars.toLocaleString()
    const metric = sort.value === 'pushed' ? project.pushed : stars
    const metadata = [project.language, project.license].filter(Boolean).join(' · ')
    element.innerHTML = `
      <div class="ctop">
        <button><span>${escapeText(owner)}/</span><strong>${escapeText(name)}</strong></button>
        <span class="metric">${escapeText(metric || '')}</span>
      </div>
      <p class="description">${escapeText(project.description)}</p>
      <div class="cfoot">
        <span class="tag">${escapeText(project.category)}</span>
        ${project.archived ? '<span class="badge amber">已归档</span>' : ''}
        <span>${escapeText(metadata)}</span>
        ${externalLink(project.url, 'GitHub')}
      </div>`
    element.querySelector('button').onclick = () => detail(project)
    return element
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
    cards.replaceChildren(...matches.slice(start, start + pageSize).map(card))
    if (!matches.length) cards.innerHTML = '<div class="empty">没有匹配的项目，请调整关键词或筛选条件。</div>'

    const query = new URLSearchParams()
    if (search.value.trim()) query.set('q', search.value.trim())
    for (const field of fields) {
      if (field.selectedIndex > 0) query.set(field.name, field.value)
    }
    $('#reset').hidden = !query.size
    if (current > 1) query.set('page', current)
    history.replaceState(null, '', query.size ? '#projects?' + query : '#projects')
  }

  function filter(number = 1) {
    if (!catalog) return
    const keywords = search.value.toLowerCase().split(/\s+/).filter(Boolean)
    matches = catalog.projects.filter(project =>
      facets.every(field => !field.value || field.value === project[field.name]) &&
      keywords.every(word => project.searchText.includes(word)))
    matches.sort(compare[sort.value])
    $('#count').textContent = '共 ' + matches.length.toLocaleString() + ' 个项目'
    displayPage(number)
  }

  function turn(number) {
    displayPage(number)
    $('.catalog').scrollIntoView()
  }

  filters.onchange = () => filter()
  $('#previousPage').onclick = () => turn(Number(page.value) - 1)
  $('#nextPage').onclick = () => turn(Number(page.value) + 1)
  page.onchange = () => turn(Number(page.value))

  async function load() {
    const response = await fetch('./projects.json')
    if (!response.ok) throw Error('项目目录读取失败')
    const data = await response.json()
    for (const project of data.projects) {
      project.searchText = [project.repo, project.description, project.category, project.language,
        project.license, project.tags, project.topics, project.ros].join(' ').toLowerCase()
    }
    for (const field of facets) {
      const names = new Set(data.projects.map(project => project[field.name]).filter(Boolean))
      const options = [...names].sort((a, b) => a.localeCompare(b, 'zh-CN'))
      field.replaceChildren(field.options[0], ...options.map(name => new Option(name, name)))
    }
    catalog = data
    onLoad(data.projects.length)
  }

  async function open(initial = new URLSearchParams()) {
    params = initial
    search.value = params.get('q') || ''
    $('#notice').innerHTML = `
      <span></span>
      ${externalLink('https://github.com/xatlas-ai/xatlas-robotic/blob/main/sources.md', '数据来源')}
      <a href="./projects.json" download>下载 JSON</a>`
    if (!catalog) {
      $('#count').textContent = '正在读取项目目录…'
      $('#reset').hidden = true
      cards.replaceChildren()
      for (const field of fields) field.disabled = true
      if (loading) return
      loading = true
      try {
        await load()
      } catch {
        if (filters.hidden) return
        $('#count').textContent = '项目目录读取失败'
        cards.innerHTML = '<div class="empty"><button class="outline">重新加载</button></div>'
        cards.querySelector('button').onclick = () => open(params)
        return
      } finally {
        loading = false
      }
    }
    if (filters.hidden) return
    if (catalog.updated) $('#notice span').textContent = '收录于 ' + catalog.updated
    for (const field of fields) {
      field.disabled = false
      field.value = params.get(field.name)
      if (field.selectedIndex < 0) field.selectedIndex = 0
    }
    filter(parseInt(params.get('page'), 10) || 1)
  }

  return {open, filter}
}
