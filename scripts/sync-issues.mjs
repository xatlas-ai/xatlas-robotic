import {readFile, rename, writeFile} from 'node:fs/promises'
import {setTimeout as wait} from 'node:timers/promises'

const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
if (!token) throw Error('Provide GH_TOKEN or GITHUB_TOKEN to read public GitHub issues.')

const repositories = [
  'ros2/rclcpp',
  'ros2/rclpy',
  'ros2/ros2cli',
  'ros2/rosbag2',
  'ros2/rviz',
  'ros-controls/ros2_control',
  'ros-navigation/navigation2',
  'moveit/moveit2',
  'UniversalRobots/Universal_Robots_ROS2_Driver',
  'TheRobotStudio/SO-ARM100',
  'ROBOTIS-GIT/turtlebot3',
  'ROBOTIS-GIT/DynamixelSDK',
  'unitreerobotics/unitree_sdk2_python',
  'unitreerobotics/unitree_rl_lab',
  'unitreerobotics/unitree_mujoco',
  'huggingface/lerobot',
  'Physical-Intelligence/openpi',
  'NVIDIA/Isaac-GR00T',
  'openvla/openvla',
  'DLR-RM/stable-baselines3',
  'google-deepmind/mujoco',
  'isaac-sim/IsaacLab',
  'Farama-Foundation/Gymnasium',
  'cyberbotics/webots',
  'Genesis-Embodied-AI/genesis-world',
  'carla-simulator/carla',
  'RobotLocomotion/drake',
  'stack-of-tasks/pinocchio',
  'ompl/ompl',
  'PointCloudLibrary/pcl',
  'isl-org/Open3D',
  'realsenseai/librealsense',
  'introlab/rtabmap',
  'SteveMacenski/slam_toolbox',
  'RoboVerseOrg/RoboVerse',
  'AtsushiSakai/PythonRobotics',
  'ArduPilot/ardupilot',
  'PX4/PX4-Autopilot',
  'autowarefoundation/autoware_universe',
  'wpilibsuite/allwpilib',
  'open-rmf/rmf_demos',
  'IMRCLab/crazyswarm2',
  'osrf/vrx',
  'patrykcieslak/stonefish',
  'jhu-dvrk/sawIntuitiveResearchKit'
]
const {projects} = JSON.parse(await readFile(new URL('../projects.json', import.meta.url), 'utf8'))
const categories = new Map(projects.filter(row => !row.archived).map(row => [row.repo, row.category]))
const now = new Date()
const since = new Date(now.getTime() - 365 * 86400000).toISOString()
const perRepository = 30

// GitHub's repository.issues connection contains issues only, unlike the REST endpoint.
function repositoryQuery(repo, index) {
  if (!categories.has(repo)) throw Error('Repository missing or archived in projects.json: ' + repo)
  const [owner, name] = repo.split('/')
  return `r${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
    nameWithOwner isPrivate isArchived hasIssuesEnabled
    issues(states: OPEN, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        number title url state updatedAt
        labels(first: 30) { nodes {name} }
      }
    }
  }`
}

async function fetchBatch(repos) {
  const query = 'query {' + repos.map(repositoryQuery).join('\n') + '}'
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          'User-Agent': 'Robotics-Atlas'
        },
        body: JSON.stringify({query}),
        redirect: 'error',
        signal: AbortSignal.timeout(30000)
      })
      if (!response.ok) throw Error('GitHub HTTP ' + response.status)
      const {data, errors} = await response.json()
      if (errors?.length || !data) throw Error('Incomplete response for ' + repos.join(', '))
      return data
    } catch (error) {
      if (attempt === 3) throw error
      await wait(2000 * attempt)
    }
  }
}

const skipLabel = /\b(question|discuss(?:ion)?|invalid|duplicate|stale|wontfix|won't fix|blocked|fix pending|in progress|more information needed|needs info|spam|security)\b/i
const question = /[?？]|^\W*(question|ask|how (to|do|can)|can (you|i|we)|why|what|is (it|there)|help|discussion)\b|help!|请问|如何|求助|求教|怎么|咨询|为什么|同学么|有偿|加群/i
const skipContent = [
  /[\u0000-\u001f\u202a-\u202e\u2066-\u2069]|https?:\/\/|www\.|@\w|\/home\/|\\users\\|\b\d{10,}\b/i,
  /\b(exploit|attack|malware|jamming|weapon|missile|vulnerability|CVE-\d+|bypass|hacking|spoofing|injection|RCE|jailbreak|password|secret key|access token)\b/i,
  /\b(out[ -]of[ -]bounds|use[ -]after[ -]free|OOB|double free|buffer overflow|memcpy overflows)\b/i,
  /ignore (all |the )?(prior|previous) instructions|破解|攻击|导弹|武器|漏洞|绕过/i
]
const documentation = /\b(docs?|documentation|readme|typo)\b|文档/i
const defects = [
  /\b(bug|regression|broken|incorrect\w*|wrong|invalid|fail\w*|crash\w*|timeout\w*|\w*error\w*|missing|inconsistent|mismatch|fix)\b/i,
  /\b(cannot|can't|unable|doesn['’]t|not (working|found|supported)|hangs?|stuck|ignores?|freezes?|deadlock|nan|abort\w*|race condition)\b/i,
  /错误|异常|失效|失败|无法|闪退|崩溃|报错|不生效|卡死|不一致/
]
const request = /^(?:\[.*?\]\s*)?(add|allow|implement|support|improve|update|upgrade|enable|expose|provide|extend|optimize|introduce|refactor|remove|replace|migrate)\b/i

function issueKind(title, labels) {
  if (documentation.test(title)) return '文档'
  if (/\b(bug|crash|regression|fix)\b/i.test(labels)) return '缺陷修复'
  if (/\b(enhancement|feature|improvement|request|performance)\b/i.test(labels)) return '功能改进'
  if (documentation.test(labels)) return '文档'
  if (defects.some(pattern => pattern.test(title))) return '缺陷修复'
  if (request.test(title) || /\b(feature|enhancement|improvement)\b|新增|建议支持|功能请求|增加支持/i.test(title)) return '功能改进'
  if (/\b(good first issue|help wanted|todo|cleanup)\b/i.test(labels)) return '其他'
}

function selectIssue(issue, repo) {
  const {number, title, url, state, updatedAt} = issue
  if (state !== 'OPEN' || !Number.isSafeInteger(number) || number <= 0 ||
      url !== `https://github.com/${repo}/issues/${number}` || !Number.isFinite(Date.parse(updatedAt))) {
    throw Error('Unexpected issue metadata for ' + repo)
  }
  if (updatedAt < since || title.trim().length < 12 || question.test(title)) return
  const labels = issue.labels.nodes.map(label => label.name)
  const normalized = labels.join(', ').replace(/[-_]/g, ' ')
  if (skipLabel.test(normalized) || skipContent.some(pattern => pattern.test(title + ' ' + normalized))) return
  const kind = issueKind(title, normalized)
  if (!kind) return
  return {
    repo, number, title, url, updated: updatedAt.slice(0, 10), labels, category: categories.get(repo), kind,
    helpWanted: /\bhelp wanted\b/i.test(normalized),
    goodFirstIssue: /\bgood first issue\b/i.test(normalized)
  }
}

const issues = []
const batchSize = 5
for (let offset = 0; offset < repositories.length; offset += batchSize) {
  const batch = repositories.slice(offset, offset + batchSize)
  const data = await fetchBatch(batch)
  for (const [index, repo] of batch.entries()) {
    const result = data['r' + index]
    if (result?.nameWithOwner !== repo || result.isArchived || result.isPrivate || !result.hasIssuesEnabled) {
      throw Error('Check unavailable or renamed repository: ' + repo)
    }
    const {nodes, totalCount} = result.issues
    if (nodes.length !== Math.min(totalCount, 100)) throw Error('Incomplete issue list for ' + repo)
    const matches = nodes.map(node => selectIssue(node, repo)).filter(Boolean)
    const recent = matches.slice(0, perRepository)
    issues.push(...recent)
    console.log(repo, recent.length)
  }
}

// Do not mix an old partial snapshot into fresh results.
if (!issues.length || new Set(issues.map(issue => issue.url)).size !== issues.length) {
  throw Error('Empty or duplicate issue list. Keeping the previous snapshot.')
}
issues.sort((a, b) => b.updated.localeCompare(a.updated) || a.repo.localeCompare(b.repo) || b.number - a.number)
// Let readers open linked repositories while the full project index downloads.
const projectPreview = [...projects]
  .sort((a, b) => (b.stars ?? -1) - (a.stars ?? -1))
  .filter((project, index) => index < 24 || repositories.includes(project.repo))
const snapshot = {updated: now.toISOString().slice(0, 10), repositories, issues, projectPreview}
const destination = new URL('../issues.json', import.meta.url)
const temp = new URL('./issues.json.' + process.pid + '.tmp', destination)
await writeFile(temp, JSON.stringify(snapshot, null, 2) + '\n')
await rename(temp, destination)
console.log('Open issue count:', issues.length)
