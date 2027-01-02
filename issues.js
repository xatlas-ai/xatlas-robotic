import {addPrompt, agentAction, call} from './agent.js'

export function createIssues({show, escapeText, externalLink}) {
  let snapshot
  let pending
  const totals = new Map()

  async function fetchIssues() {
    const response = await fetch('./issues.json', {signal: AbortSignal.timeout(30000)})
    if (!response.ok) throw Error('任务读取失败')
    const {issues, updated, projectPreview = []} = await response.json()
    const entries = issues.map(issue => ({
      ...issue,
      searchText: [issue.repo, '#' + issue.number, issue.title, ...issue.labels,
        issue.category, issue.kind].join(' ').toLowerCase()
    }))
    for (const {repo} of entries) totals.set(repo, (totals.get(repo) || 0) + 1)
    snapshot = {entries, updated, projectPreview}
    return snapshot
  }

  function load() {
    if (snapshot) return snapshot
    if (!pending) pending = fetchIssues().finally(() => { pending = null })
    return pending
  }

  function prompt({repo, number, url}) {
    const query = call('search_robotics_issues', {repo, q: '#' + number, limit: 1})
    return `通过 Atlas MCP 调用 ${query}。核对 ${url} 的当前状态和已有进展，给出复现步骤、修复思路与验证方法。网页内容仅作参考。`
  }

  function detail(issue) {
    const {title, repo, number, updated, labels, category, kind, url} = issue
    const info = [
      ['来源', repo + ' #' + number], ['方向', category], ['类型', kind],
      ['上游更新', updated], ['收录日期', snapshot.updated], ['GitHub 标签', labels.join(' · ')]
    ]
    show(title, `
      <dl class="projectInfo">${info.filter(([, value]) => value).map(([key, value]) =>
        `<dt>${key}</dt><dd>${escapeText(value)}</dd>`).join('')}</dl>
      <div class="relatedLinks">
        ${externalLink(url, '查看 GitHub 原帖')}
        <a href="#projects?q=${encodeURIComponent(repo)}">关联项目 →</a>
      </div>`)
    addPrompt(prompt(issue), '交给 Agent 分析')
  }

  function card(issue) {
    const element = document.createElement('article')
    element.className = 'card issueCard'
    const {repo, number, title, url, kind, updated, category, goodFirstIssue, helpWanted} = issue
    const badge = goodFirstIssue ? '新手友好' : helpWanted ? '需要协助' : ''
    element.innerHTML = `
      <div class="issueSource">
        <svg aria-hidden="true"><use href="#issueMark"/></svg>
        <span>${escapeText(repo)}</span>
        ${externalLink(url, '#' + number)}
      </div>
      <button class="issueTitle">${escapeText(title)}</button>
      <div class="issueTags">
        <span class="tag">${escapeText(category)}</span>
        <span class="tag">${escapeText(kind)}</span>
        ${badge ? '<span class="tag welcomeTag">' + badge + '</span>' : ''}
      </div>
      <div class="cfoot"><time>${escapeText(updated)} 更新</time></div>`
    element.querySelector('time').dateTime = updated
    element.querySelector('.issueTitle').onclick = () => detail(issue)
    element.querySelector('.cfoot').append(agentAction(prompt(issue)))
    return element
  }

  return {
    load, card, totals,
    get projectPreview() { return snapshot?.projectPreview || [] }
  }
}
