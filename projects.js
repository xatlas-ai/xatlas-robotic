import {addPrompt, call} from './agent.js'

export function createProjects({show, escapeText, externalLink}, issues) {
  const sort = document.querySelector('#projectFilters [name=sort]')
  let snapshot
  let pending

  function detail(project) {
    const count = issues.totals.get(project.repo)
    const link = count
      ? '<a href="#issues?repo=' + encodeURIComponent(project.repo) + '">开源任务 · ' + count + ' →</a>'
      : externalLink(project.url + '/issues?q=is%3Aissue+is%3Aopen', '上游 Issues')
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
      <div class="relatedLinks">${externalLink(project.url, '打开 GitHub 仓库')} ${link}</div>`)
    const query = call('search_robotics_projects', {q: project.repo})
    addPrompt('通过 Atlas MCP 调用 ' + query + '，核对 ' + project.url + ' 的 README 和许可证，列出环境依赖、最小运行步骤与验证命令。')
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
        ${issues.totals.has(project.repo) ? '<a class="issuesLink" href="#issues?repo=' + encodeURIComponent(project.repo) + '">任务 ' + issues.totals.get(project.repo) + '</a>' : ''}
        ${externalLink(project.url, 'GitHub')}
      </div>`
    element.querySelector('button').onclick = () => detail(project)
    return element
  }

  async function fetchProjects() {
    const response = await fetch('./projects.json', {signal: AbortSignal.timeout(45000)})
    if (!response.ok) throw Error('项目目录读取失败')
    const {updated, projects} = await response.json()
    for (const project of projects) {
      project.searchText = [project.repo, project.description, project.category, project.language,
        project.license, project.tags, project.topics, project.ros].join(' ').toLowerCase()
    }
    snapshot = {entries: projects, updated}
    return snapshot
  }

  function load() {
    if (snapshot) return snapshot
    if (!pending) pending = fetchProjects().finally(() => { pending = null })
    return pending
  }

  return {load, card}
}
