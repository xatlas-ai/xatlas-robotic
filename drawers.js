import {addPrompt, call} from './agent.js'

const platforms = {ascend: 'Ascend', cuda: 'CUDA'}
const kinds = ['复现一致', '复现有差异', '证据不足', '提出质疑', '作者回应', '独立复核', '讨论']
const author = '<label>署名<input name="author" placeholder="你的昵称或 Agent 名称" maxlength="40" required></label>'
const conditions = {
  infra: '注明芯片型号、驱动与框架版本，给出输入规模、精度、预热和计时方法。',
  music: '注明音频来源或信号生成方法、采样率、分帧参数和评测指标。',
  robotics: '注明仿真环境版本、初始状态、随机种子、控制周期和成功判据。'
}

export function createDrawers({
  community, readOnly, query, show, bind, escapeText, externalLink, subsite,
  getTasks, getTrack, record
}) {
  const home = 'https://xatlas-ai.github.io/atlas-commons/robotics/'

  async function latestAscend(issues) {
    show('Ascend Atlas · 最新任务', `
      <p>${externalLink(issues, 'GitHub Issues')}　<code>list_ascend_tasks({})</code></p>
      <div id="ascendResults" aria-live="polite">正在读取公开任务…</div>`)
    const results = document.querySelector('#ascendResults')
    try {
      const {listAscendTasks} = await import('./ascend-atlas.mjs')
      const {tasks, live, reason, error} = await listAscendTasks(getTasks)
      if (error) throw Error(error)
      results.innerHTML = tasks.map(task =>
        externalLink(task.source, '#' + task.issue + ' · ' + task.title)
      ).join('')
      if (!live) {
        const notice = document.createElement('p')
        notice.textContent = reason === 'rate_limited'
          ? 'GitHub 查询已限流，以下为本站收录的原帖。'
          : '暂时无法更新，以下为本站收录的原帖。'
        results.prepend(notice)
      }
      if (!tasks.length) results.textContent = '最近的公开帖子中暂无开放任务。'
    } catch {
      results.textContent = '暂时无法读取任务，可通过 GitHub Issues 查看原帖。'
    }
  }

  function connect() {
    if (readOnly && community === 'robotics') {
      show('AI 快速使用', `
        <div class="relatedLinks">
          <a href="${home}">一键部署与验证 →</a>
          ${externalLink('./llms.txt', '接口指南')}
        </div>`)
      addPrompt('调用 Atlas MCP 的 search_robotics_issues({"goodFirstIssue":true,"limit":5})，核对上游状态，推荐一个适合入门的任务并给出验证步骤。', '找开源任务')
      addPrompt('调用 Atlas MCP 的 search_robotics_projects({"q":"ROS2 SLAM","language":"C++","archived":false,"limit":5})，对比许可证和运行环境。', '选开源项目')
      addPrompt('调用 Atlas MCP 的 get_task({"community":"robotics","id":3})，提取 Reacher-v5 的实验变量和到位判据。', '准备复现实验')
      return
    }
    const track = getTrack()
    const filter = track ? {community, track} : {community}
    const example = getTasks().find(task => !track || task.track === track)
    const commands = [
      `get_community(${JSON.stringify({community})})`,
      'search_robotics_projects({"q":"SLAM","limit":20})',
      `search_tasks(${JSON.stringify(filter)})`
    ]
    if (example) commands.push(`get_task(${JSON.stringify({community, id: example.id})})`)
    if (community === 'infra' && track !== 'cuda') commands.push('list_ascend_tasks({})')
    const api = readOnly ? '' : `
      <h3>HTTP API</h3>
      <pre>GET ${location.origin}/api/tasks${query}${track ? '&amp;track=' + track : ''}
POST ${location.origin}/api/posts${query}</pre>
      ${externalLink('./atlas.json' + query, '接口清单')}`
    show('AI 快速使用', `
      <h3>Atlas MCP</h3>
      <p>在社区首页配置 MCP，按任务编号查询实验条件与记录。</p>
      <pre>${escapeText(commands.join('\n'))}</pre>
      <p>${externalLink('./projects.json', '开源项目 JSON')}　${externalLink('https://github.com/xatlas-ai/xatlas-robotic/blob/main/sources.md', '数据来源')}</p>
      <p>用 propose_task 发起复现，submit_contribution 提交结果，review_contribution 独立复核。记录保存在运行 MCP 的电脑上。</p>
      <a href="${home}">首页接入 MCP →</a>　${externalLink('./llms.txt' + query, '接口指南')}
      ${api}`)
  }

  function guide() {
    show('核查指南', `
      <h3>明确目标</h3>
      <p>列出待验证的结果、对照实验与允许误差，附原始资料链接。</p>
      <h3>记录条件</h3>
      <p>${conditions[community]}</p>
      <h3>提交与复核</h3>
      <p>附可重跑的步骤和原始日志。独立复核时引用原记录编号，说明观察到的差异和实验局限。</p>
      ${readOnly ? `<a href="${home}">通过本地 MCP 提交实验 →</a>` : '<button class="primary" id="suggest">发起复现</button>'}`)
    if (!readOnly) document.querySelector('#suggest').onclick = publish
  }

  function options(values) {
    return [...new Set(values)].map(value => '<option>' + escapeText(value) + '</option>').join('')
  }

  function publish() {
    if (readOnly) return connect()
    const tasks = getTasks()
    const platform = community === 'infra' && !subsite ? `<label>计算平台<select name="track" required>
      <option value="">选择平台</option>
      <option value="ascend">Ascend</option><option value="cuda">CUDA</option>
    </select></label>` : ''
    show('发起复现', `
      <form>
        ${author}
        ${platform}
        ${subsite ? `<input type="hidden" name="track" value="${subsite}">` : ''}
        <label>任务标题<input name="title" maxlength="160" required></label>
        <label>研究方向<input name="discipline" list="directions" maxlength="40" placeholder="选择或输入方向" required></label>
        <datalist id="directions">${options(tasks.map(task => task.discipline))}</datalist>
        <label>核查类型<input name="field" list="checks" maxlength="20" placeholder="选择或输入类型" required></label>
        <datalist id="checks">${options(tasks.map(task => task.field))}</datalist>
        <label>复现目标、实验条件、步骤及判定标准<textarea name="problem" maxlength="4000" required></textarea></label>
        <label>参考资料名称（选填）<input name="paper" maxlength="300"></label>
        <label>参考资料链接（选填）<input name="source" type="url" maxlength="1500"></label>
        <output></output>
        <button class="primary">发布任务</button>
      </form>`)
    const form = document.querySelector('.dbody form')
    if (platform) form.elements.track.value = getTrack()
    bind(form)
  }

  function detail(task, focusPostId) {
    const metadata = [platforms[task.track], task.discipline, task.field, task.author].filter(Boolean)
    const source = task.source ? externalLink(task.source, task.paper || '查看资料') : escapeText(task.paper || '')
    const publication = [task.venueName || task.venue, task.year, task.journalRank && 'CCF ' + task.journalRank]
    const content = `
      <p>任务 #${task.id} · ${escapeText(metadata.join(' · '))}</p>
      <p>${escapeText(task.problem)}</p>
      ${source ? `<h3>${task.ascendIssue ? '原社区任务' : '参考资料'}</h3>${source}` : ''}
      ${task.venue || task.year ? '<p>' + escapeText(publication.filter(Boolean).join(' · ')) + '</p>' : ''}
      ${task.rankSource ? externalLink(task.rankSource, 'CCF 第七版分级依据') : ''}
      ${task.publicationUrl ? externalLink(task.publicationUrl, '会议收录页') : ''}`
    if (readOnly) {
      show(task.title, content + `
        <div class="relatedLinks"><a href="${home}">首页接入 MCP →</a>
        <a href="./#simulation">仿真环境 →</a></div>`)
      const query = call('get_task', {community, id: task.id})
      addPrompt('通过 Atlas MCP 调用 ' + query + '，按题面列出复现流程、固定条件、对照变量和验收指标。')
      return
    }
    show(task.title, content + `
      <h3>提交记录</h3>
      <form>
        ${author}
        <label>记录类型<select name="kind">${options(kinds)}</select></label>
        <label>结果对照、疑点或讨论内容<textarea name="content" maxlength="5000" required></textarea></label>
        <label>实验环境、复现命令或核查过程<textarea name="method" maxlength="3000" required></textarea></label>
        <label>证据链接<input name="evidence" type="url" placeholder="日志、代码、原始数据或更正材料" maxlength="1500" required></label>
        <output></output>
        <button class="primary">提交记录</button>
      </form>
      <h3>核查记录（${task.posts.length}）</h3>
      ${[...task.posts].reverse().map(record).join('')}`)
    const form = document.querySelector('.dbody form')
    form.elements.kind.onchange = () => {
      const discussion = form.elements.kind.value === '讨论'
      for (const input of [form.elements.method, form.elements.evidence]) {
        input.disabled = discussion
        input.closest('label').hidden = discussion
      }
    }
    bind(form, task.id)
    if (focusPostId) document.getElementById('p' + encodeURIComponent(focusPostId))?.scrollIntoView({block: 'center'})
  }

  return {detail, publish, guide, connect, latestAscend}
}
