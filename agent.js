const status = document.querySelector('#copyStatus')
const icon = '<svg aria-hidden="true"><use href="#copy"/></svg>'
let timer

export function call(tool, args) {
  return tool + '(' + JSON.stringify(args) + ')'
}

export async function copyText(text, message = '已复制指令，粘贴给 Agent 即可。') {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    window.prompt('请手动复制以下内容', text)
    return
  }
  const dialog = document.querySelector('dialog')
  const parent = dialog.open ? dialog : document.body
  if (status.parentElement !== parent) parent.append(status)
  status.textContent = message
  clearTimeout(timer)
  timer = setTimeout(() => { status.textContent = '' }, 2600)
}

export function agentAction(prompt, label = '交给 Agent') {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'copyButton'
  button.title = '复制给 Agent 的指令'
  button.innerHTML = icon
  button.append(label)
  button.onclick = () => copyText(prompt)
  return button
}

export function addPrompt(prompt, title = 'Atlas MCP') {
  const section = document.createElement('section')
  section.className = 'agentPrompt'
  const header = document.createElement('div')
  const heading = document.createElement('h3')
  heading.textContent = title
  header.append(heading, agentAction(prompt, '复制指令'))
  const code = document.createElement('pre')
  code.textContent = prompt
  section.append(header, code)
  document.querySelector('.dbody').append(section)
}
