export const statusNames = {
  documented: '资料明确',
  proposed: '原型假设',
  pending: '待产品确认',
}

export function flatten(spec) {
  return spec.groups.flatMap(group => group.features.map(feature => ({ ...feature, group })))
}

// The discussion register can change without changing a device rule.
export function readDiscussionQuestions(markdown) {
  const questions = []
  const fields = { '现状': 'current', '建议': 'recommended', '另一种做法': 'alternative' }
  let question
  for (const raw of markdown.split(/\r?\n/)) {
    const english = /^\*\*(.+?)\*\* (.+?) Suggested: (.+?) Alternative: (.+)$/.exec(raw)
    if (english && question) question.en = {title:english[1],current:english[2],recommended:english[3],alternative:english[4]}
    const heading = /^### (D\d+)\s+(.+)$/.exec(raw)
    if (heading) {
      question = {id:heading[1], title:heading[2], featureIds:[]}
      questions.push(question)
    } else if (/^#/.test(raw)) {
      question = null
    } else if (question) {
      const field = /^- (关联|现状|建议|另一种做法)[：:]\s*(.+)$/.exec(raw)
      if (!field) continue
      if (field[1] === '关联') question.featureIds = [...field[2].matchAll(/`([a-z][a-z0-9.-]+)`/g)].map(match=>match[1])
      else question[fields[field[1]]] = field[2]
    }
  }
  return questions
}

export function checkKey(feature, check, behavior) {
  return JSON.stringify([feature.id, feature.status, feature.description, feature.checks, feature.sourceIds, behavior, check])
}

const topics = [
  { cue: /首启|首次开机|首次使用|语言|first run|language|setup/i, hints: ['写明使用的语言和被截断的页面文字', '核对选语言后进入的表盘，以及刷新后保留的选择'], en: ["Name the language and the text that gets cut off", "Check the landing face after language selection and the saved choice on refresh"] },
  { cue: /画框|草图|热区|sketch|template|wireframe|hit area/i, hints: ['指定草图中的页面和要调整的区域', '记录点在两项之间时应看到的反馈'], en: ["Name the wireframe page and region to adjust", "Describe feedback when tapping between two items"] },
  { cue: /音量|静音|音效|分贝|音频|volume|mute|sound|audio/i, hints: ['补上静音后再次旋转旋钮的预期反馈', '补上最低和最高音量的边界表现'], en: ["Specify what turning VOL while muted should do", "Define behavior at minimum and maximum volume"] },
  { cue: /灯光|灯带|rgb|亮度|熄灯|light|brightness|strip/i, hints: ['比较熄灯前后及恢复时的亮度', '说明调整灯带时屏幕是否同步提示'], en: ["Compare lighting brightness before turning off and after restoring it", "Describe LCD feedback while adjusting the strip"] },
  { cue: /待机|电源|开机|唤醒|熄屏|standby|power|wake|sleep/i, hints: ['区分运行、熄屏和待机时的同一操作', '补上短按与长按临界点的预期行为'], en: ["Compare the same action while running, screen off and in standby", "Specify the boundary between a short press and a hold"] },
  { cue: /蓝牙|usb|音源|连接|断连|bluetooth|source|connect/i, hints: ['补上切换音源时的断连场景', '明确重连后的屏幕和播放状态'], en: ["Include a disconnect while switching sources", "Specify screen and playback state after reconnection"] },
  { cue: /歌词|功能配置|lyrics|profile/i, hints: ['分别描述歌词配置与基础配置的入口', '补上没有歌词数据时的屏幕反馈'], en: ["Describe the entry for each capability profile", "Include feedback for missing lyrics"] },
  { cue: /滑动|手势|返回|长按|模块|导航|swipe|gesture|back|hold|module|navigation/i, hints: ['明确触发区域和返回层级', '补上首末页和连续操作的边界'], en: ["Identify the touch region and the destination of Back", "Check both ends of the list and repeated input"] },
  { cue: /照片|像素|表盘|上传|相册|photo|pixel|face|upload|album/i, hints: ['补上没有内容时的引导', '检查更新内容后返回原页面的表现'], en: ["Include guidance for empty content", "Check the return path after updating content"] },
]

export function suggestions(text, feature, locale = 'zh-Hans') {
  const topic = topics.find(item => item.cue.test(text)) ?? topics.find(item => item.cue.test(feature.title))
  const en = locale !== 'zh-Hans'
  const options = [...((en ? topic?.en : topic?.hints) ?? (en ? ['Describe the starting state and resulting screen', 'Include an error or empty state'] : ['写明操作前的状态与操作后的画面', '补上一种异常或空内容场景']))]
  if (feature.status !== 'documented') options.push(en ? 'Identify the assumption that needs review' : '标出这条假设需要产品确认的部分')
  else if (feature.checks.length) options.push((en ? 'Acceptance check: ' : '验收时检查：') + feature.checks[0])
  return [...new Set(options)].filter(option => !text.includes(option)).slice(0, 3)
}

export function findFeatures(features, query) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  return features.filter(f => {
    const content = [f.id, f.title, f.description, f.group.title, statusNames[f.status]].join(' ').toLocaleLowerCase()
    return terms.every(term => content.includes(term))
  })
}

export function operationRoot(spec) {
  if (spec.operationMap) return spec.operationMap
  // Previous versions only stored the feature hierarchy.
  return {
    id: 'bartoo', label: 'BarToo 电竞音响',
    children: spec.groups.map(g => ({
      id: g.id, label: g.title,
      children: g.features.map(f => ({ id: f.id, label: f.title, featureId: f.id })),
    })),
  }
}

export function findMapResults(root, features, query) {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const featureResult = f => ({ label: f.title, context: f.group.title, featureId: f.id })
  const exact = features.find(f => f.id === needle)
  if (exact) return [featureResult(exact)]

  const terms = needle.split(/\s+/)
  const matches = []
  function visit(node, ancestors) {
    const label = node.label.toLowerCase()
    const context = ancestors.join(' › ')
    const path = context.toLowerCase() + ' ' + label
    if (terms.some(t => label.includes(t)) && terms.every(t => path.includes(t))) {
      matches.push({ label: node.label, context, nodeId: node.id, featureId: node.featureId })
    }
    for (const child of node.children ?? []) visit(child, [...ancestors, node.label])
  }
  for (const entry of root.children) visit(entry, [])
  const matchedIds = new Set(matches.map(result => result.featureId))
  for (const feature of findFeatures(features, query)) {
    if (!matchedIds.has(feature.id)) matches.push(featureResult(feature))
  }
  return matches
}

export function readSaved(storage, key, fallback) {
  try {
    const value = JSON.parse(storage.getItem(key))
    return value && Array.isArray(value) === Array.isArray(fallback) && typeof value === typeof fallback ? value : fallback
  } catch { return fallback }
}
