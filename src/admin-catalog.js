import { t } from './admin-i18n.js'
import workflow from '../docs/workflow.md?raw'
import evidence from '../docs/product-evidence.md?raw'
import memory from '../docs/power-state-memory.md?raw'
import review from '../docs/framework-review-2026-11-26.md?raw'
import governance from '../docs/admin.md?raw'

// These excerpts are supporting references. The editable rules are read
// from the active feature specification's standardTexts at display time.
function document(title, path, markdown, heading) {
  if (!heading) return {title:t(title), path, body: markdown.trim()}
  const section = markdown.split(/^## /m).find(part => part.startsWith(heading + '\n') || part.startsWith(heading + '\r\n'))
  if (!section) throw new Error('规范手册缺少章节 ' + path + ' / ' + heading)
  return {title: t(title) + ' · ' + t(heading), path, body: ('## ' + section).trim()}
}

const sourceIndex = document('产品资料', 'docs/product-evidence.md', evidence, '证据索引')
const sourcePolicy = document('产品资料', 'docs/product-evidence.md', evidence, '规格维护')
const screenReview = document('工作流程', 'docs/workflow.md', workflow, '在显示器上核对屏幕大小')
const checks = document('工作流程', 'docs/workflow.md', workflow, '检查范围')
const trace = document('工作流程', 'docs/workflow.md', workflow, '从一句需求到可验收改动')
const powerReview = document('电源与状态记忆确认表', 'docs/power-state-memory.md', memory)
const mediaReview = document('产品评审议题', 'docs/framework-review-2026-11-26.md', review, '二 音源 媒体与 App 联动')
const productReview = document('产品评审议题', 'docs/framework-review-2026-11-26.md', review, '三 日常操作 内容与外观')
const adminGuide = document('规范后台使用说明', 'docs/admin.md', governance)

const core = t('核心规范'), engineering = t('工程扩展')
export const adminCatalog = [
  {
    id: 'typography', group: core, title: t('字体与文字'),
    summary: t('核对原生点阵字库、文字进宽、数值排版与桌面同源字体。'),
    aliases: ['BarToo Pixel', t('字库'), t('字号'), t('文字'), t('点阵'), t('字体规范')], document: screenReview,
    references: ['docs/product-evidence.md', 'docs/workflow.md'],
    featureIds: ['hardware.font', 'hardware.screen', 'module.clock'],
    consumers: ['public/fonts/bartoo-lcd-12.bin', 'public/fonts/bartoo-lcd-12-zh-hant.bin', 'public/fonts/bartoo-lcd-12-ja.bin', 'public/fonts/bartoo-lcd-10.bin', 'public/fonts/bartoo-pixel-16.bin', 'src/device/lcd-text.js', 'public/fonts/typography.css', 'scripts/build-ui-font.py'],
    commands: ['npm run verify:lcd', 'npm run check']
  },
  {
    id: 'color', group: core, title: t('颜色与对比度'),
    summary: t('追踪屏幕强调色、菜单勾选、灯带色块和显示亮度。'),
    aliases: [t('色彩'), t('主题'), t('亮度'), 'RGB', t('灯色')], document: productReview,
    references: ['docs/product-evidence.md', 'docs/workflow.md'],
    featureIds: ['settings.rgb', 'settings.display', 'control.light', 'control.volume'],
    consumers: ['src/device/screen.js', 'src/device/model.js', 'src/device/device.css', 'src/studio.css'],
    commands: ['npm run verify:controls', 'npm run verify:lcd']
  },
  {
    id: 'components', group: core, title: t('公共组件与状态'),
    summary: t('查阅两处 LCD 共用的列表行、快捷层、量表和返回入口。'),
    aliases: [t('组件'), t('模板'), t('列表'), t('快捷层'), t('确认框')], document: checks,
    references: ['docs/workflow.md', 'docs/product-evidence.md'],
    featureIds: ['nav.touch', 'nav.quick', 'overlay.feedback', 'settings.sound', 'settings.system'],
    consumers: ['src/device/screen.js', 'src/device/index.js', 'src/device/model.js'],
    commands: ['npm run verify:touch', 'npm run verify:controls']
  },
  {
    id: 'icons', group: core, title: t('图标与语义'),
    summary: t('对照机身丝印、喇叭、灯光和静音标记的操作含义。'),
    aliases: [t('图示'), t('丝印'), t('静音图标'), t('音量图标'), t('图标规范')], document: sourceIndex,
    references: ['docs/product-evidence.md', 'docs/workflow.md'],
    featureIds: ['hardware.face', 'control.volume', 'control.light', 'control.source'],
    consumers: ['src/device/screen.js', 'src/device/index.js', 'scripts/check-control-feedback.mjs'],
    commands: ['npm run verify:controls']
  },
  {
    id: 'feedback', group: core, title: t('提示与反馈'),
    summary: t('核对数值浮层、常驻静音标记、电源进度和连续调节。'),
    aliases: [t('浮层'), 'toast', t('反馈'), t('提示条'), 'VOL', 'LIGHT'], document: checks,
    references: ['docs/product-evidence.md', 'docs/power-state-memory.md'],
    featureIds: ['overlay.feedback', 'control.volume', 'control.light', 'control.power', 'review.sleep-power'],
    consumers: ['src/device/model.js', 'src/device/screen.js', 'src/device/lcd-raster.js'],
    commands: ['npm run verify:controls', 'npm run verify:touch']
  },
  {
    id: 'layout', group: core, title: t('画布与页面布局'),
    summary: t('核对有效显示区、整数倍率、实物校准、窄屏和触摸坐标。'),
    aliases: [t('画布'), t('几何'), t('尺寸'), t('倍率'), t('校准'), t('屏幕布局')], document: screenReview,
    references: ['docs/workflow.md', 'docs/product-evidence.md'],
    featureIds: ['hardware.screen', 'hardware.face', 'hardware.wireframe', 'nav.touch'],
    consumers: ['src/device/lcd-preview.js', 'src/device/device.css', 'src/device/lcd-raster.js'],
    commands: ['npm run verify:lcd', 'npm run verify:touch']
  },
  {
    id: 'motion', group: core, title: t('动效与轮播'),
    summary: t('检查轮播、提示淡出、长按进度及动态灯效的起止条件。'),
    aliases: [t('动画'), t('时序'), t('淡出'), t('进度'), t('轮播间隔')], document: checks,
    references: ['docs/workflow.md', 'docs/power-state-memory.md'],
    featureIds: ['module.photos', 'module.lyrics', 'settings.rgb', 'overlay.feedback', 'control.power', 'review.thresholds'],
    consumers: ['src/device/model.js', 'src/device/lcd-raster.js', 'src/device/device.css'],
    commands: ['npm run verify:controls', 'npm run check']
  },
  {
    id: 'input-focus', group: engineering, title: t('输入、命中与焦点'),
    summary: t('检查实体输入、触屏命中、键盘焦点与工作台输入之间的边界。'),
    aliases: [t('手势'), t('误触'), t('键盘'), t('滚轮'), t('按键'), t('旋钮')], document: checks,
    references: ['docs/workflow.md', 'docs/framework-review-2026-11-26.md'],
    featureIds: ['nav.touch', 'control.previous', 'control.next', 'control.source', 'control.power', 'control.volume', 'control.light', 'review.thresholds'],
    consumers: ['src/device/index.js', 'src/map-viewport.js', 'scripts/check-touch-hit.mjs'],
    commands: ['npm run verify:touch', 'npm run verify:controls', 'npm run verify:workbench']
  },
  {
    id: 'states', group: engineering, title: t('状态与保存'),
    summary: t('区分运行状态、唤醒路径、浏览器草稿和仍待实测的掉电记忆。'),
    aliases: [t('保存'), t('记忆'), t('待机'), t('息屏'), t('定时开机'), t('断电'), t('恢复出厂')], document: powerReview,
    references: ['docs/power-state-memory.md', 'docs/workflow.md'],
    featureIds: ['screen.sleep', 'settings.time', 'settings.system', 'review.wake-memory', 'review.sleep-power', 'review.drafts'],
    consumers: ['src/device/model.js', 'src/device/lcd-preview.js', 'src/workbench.js', 'src/main.js'],
    commands: ['npm run verify:wake', 'npm run verify:workbench', 'npm run check']
  },
  {
    id: 'localization', group: engineering, title: t('配置、语言与格式'),
    summary: t('核对两种配置的模块、语言偏好、日期格式及长标签。'),
    aliases: [t('语言'), t('本地化'), t('配置 B'), t('配置 A'), t('时间制'), t('日期')], document: productReview,
    references: ['docs/product-evidence.md', 'docs/workflow.md'],
    featureIds: ['nav.onboarding', 'settings.language', 'nav.modules', 'settings.time', 'settings.system', 'module.clock', 'hardware.font'],
    consumers: ['src/device/model.js', 'src/device/lcd-text.js', 'src/device/screen.js'],
    commands: ['npm run check', 'npm run verify:lcd']
  },
  {
    id: 'assets', group: engineering, title: t('素材来源与交付'),
    summary: t('追溯公开参考图、上游字库、网页字体和屏幕证据。'),
    aliases: [t('资源'), t('原图'), t('字库文件'), t('素材库'), t('图文资料'), t('文件摘要')], document: sourcePolicy,
    references: ['docs/product-evidence.md', 'docs/delivery.md'],
    featureIds: ['hardware.face', 'hardware.ports', 'hardware.font', 'module.photos', 'module.pixel', 'photos.app'],
    consumers: ['public/spec/features.json', 'public/fonts/bartoo-pixel-16.bin', 'scripts/build-ui-font.py', 'docs/product-evidence.md'],
    commands: ['npm run check', 'npm run verify:lcd']
  },
  {
    id: 'device-data', group: engineering, title: t('设备与数据接口'),
    summary: t('追踪媒体会话、音源、相簿和场景数据，以及 App 与样机的接入范围。'),
    aliases: [t('接口'), t('数据'), 'USB', t('蓝牙'), 'App', t('固件'), t('样机')], document: mediaReview,
    references: ['docs/delivery.md', 'docs/power-state-memory.md'],
    featureIds: ['media.session', 'settings.connection', 'photos.app', 'prototype.fixtures', 'review.hardware', 'review.integration'],
    consumers: ['src/device/model.js', 'src/device/index.js', 'scripts/verify-release.mjs'],
    commands: ['npm run check', 'npm run verify:wake', 'npm run verify:controls']
  },
  {
    id: 'validation', group: engineering, title: t('验收与变更治理'),
    summary: t('从来源、功能 ID 和变更批次追踪到验证记录、恢复及发布。'),
    aliases: [t('发布'), t('历史'), t('证据'), t('审计'), t('自查'), t('候选'), t('回滚')], document: adminGuide,
    references: ['docs/admin.md', 'docs/delivery.md', 'docs/roadmap.md'],
    featureIds: ['review.admin', 'review.drafts', 'review.thresholds', 'review.hardware', 'review.integration'],
    consumers: ['scripts/spec.mjs', 'scripts/verify-release.mjs', 'public/spec/features.json'],
    commands: ['npm run check', 'npm run verify:admin', 'npm run verify:workbench', 'npm run verify:release']
  },
  {
    id: 'spatial-atlas', group: engineering, title: t('空间与交互图谱'),
    summary: t('沿机身控件、屏幕模块与整机导图定位操作、反馈及返回。'),
    aliases: [t('交互图谱'), t('空间图谱'), t('思维导图'), 'XMind', t('页面层级'), t('操作路径')], document: trace,
    references: ['docs/workflow.md', 'docs/product-evidence.md'],
    featureIds: ['hardware.wireframe', 'review.map-canvas', 'nav.modules', 'nav.quick', 'module.settings', 'control.volume', 'control.light'],
    consumers: ['public/spec/features.json', 'src/operation-map.js', 'src/map-viewport.js', 'src/outline.js'],
    commands: ['npm run verify:workbench', 'npm run map:export']
  }
]
