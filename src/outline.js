const xml = value => String(value).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]
)).replaceAll('\n', '&#10;')

function operationAttributes(node) {
  let attrs = 'text="' + xml(node.label) + '" _opId="' + xml(node.id) + '"'
  if (node.kind) attrs += ' _kind="' + xml(node.kind) + '"'
  if (node.featureId) attrs += ' _note="' + xml(node.featureId) + '"'
  return attrs
}

function appendOperation(rows, node, indent) {
  const tag = indent + '<outline ' + operationAttributes(node)
  if (!node.children?.length) {
    rows.push(tag + '/>')
    return
  }
  rows.push(tag + '>')
  for (const child of node.children) appendOperation(rows, child, indent + '  ')
  rows.push(indent + '</outline>')
}

export function toOutline(spec, locale = 'zh-Hans') {
  const en = locale !== 'zh-Hans'
  const status = en ? {documented:"Documented",proposed:"Prototype assumption",pending:"Pending review"} : { documented: '资料明确', proposed: '原型假设', pending: '待产品确认' }
  const sources = new Map(spec.sources.map(source => [source.id, source.title]))
  const rows = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0"><head><title>BarToo ' + (en ? 'operation map ' : '功能导图 ') + xml(spec.version) + '</title></head><body>',
    '<outline ' + (spec.operationMap ? operationAttributes(spec.operationMap) : 'text="BarToo 电竞音响"') + '>']
  if (spec.operationMap) {
    for (const child of spec.operationMap.children ?? []) appendOperation(rows, child, '  ')
    rows.push('  <outline text="' + (en ? 'Rules and acceptance' : '功能规则与验收') + '" _section="features">')
  }
  const indent = spec.operationMap ? '    ' : '  '
  for (const group of spec.groups) {
    rows.push(indent + '<outline text="' + xml(group.title) + '">')
    for (const f of group.features) {
      rows.push(indent + '  <outline text="' + xml(f.title) + '" _note="' + xml(f.id + ' · ' + status[f.status] + '\n' + f.description) + '">')
      rows.push(indent + '    <outline text="' + (en ? 'Description' : '功能说明') + '" _note="' + xml(f.description) + '"/>')
      rows.push(indent + '    <outline text="' + xml((en ? 'Sources · ' : '来源 · ') + f.sourceIds.map(id => sources.get(id)).join(en ? ', ' : '、')) + '"/>')
      rows.push(indent + '    <outline text="' + (en ? 'Acceptance criteria' : '验收条件') + '">')
      for (const rule of f.checks) rows.push(indent + '      <outline text="' + xml(rule) + '"/>')
      rows.push(indent + '    </outline>', indent + '  </outline>')
    }
    rows.push(indent + '</outline>')
  }
  if (spec.operationMap) rows.push('  </outline>')
  rows.push('</outline></body></opml>')
  return rows.join('\n') + '\n'
}

