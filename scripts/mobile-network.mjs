import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { resolve, sep } from 'node:path'
import { promisify } from 'node:util'

export const mobileIdentity = root => createHash('sha256').update(resolve(root) + sep).digest('hex').slice(0, 16)

export function isLanAddress(ip) {
  return /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)
}

export async function lanAddress(preferredHost) {
  const locals = Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
    addresses.filter(a => !a.internal && a.family === 'IPv4' && isLanAddress(a.address))
      .map(a => ({ name, address: a.address })))
  if (preferredHost) {
    if (!locals.some(a => a.address === preferredHost)) throw Error('--host 必须是本机网卡已有的局域网 IPv4 地址')
    return preferredHost
  }
  if (process.platform === 'win32') {
    const command = [
      '$ErrorActionPreference="Stop"',
      '$active = @(Get-NetAdapter -Physical | Where-Object Status -eq Up)',
      '$candidates = foreach ($nic in $active) {',
      '  $cfg = Get-NetIPConfiguration -InterfaceIndex $nic.ifIndex',
      '  foreach ($ip in $cfg.IPv4Address) {',
      '    [pscustomobject]@{ Address=$ip.IPAddress; Gateway=[int][bool]$cfg.IPv4DefaultGateway; Metric=$cfg.NetIPv4Interface.InterfaceMetric }',
      '  }',
      '}',
      '$candidates | Sort-Object @{Expression="Gateway";Descending=$true},Metric | ForEach-Object Address'
    ].join('\n')
    try {
      const { stdout } = await promisify(execFile)('powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', command], {windowsHide:true, timeout:15000})
      const address = stdout.trim().split(/\s+/).find(ip => locals.some(item => item.address === ip))
      if (address) return address
    } catch { /* Fall back to common Ethernet and Wi-Fi interface names. */ }
  }
  const candidates = locals.filter(({name}) => !/virtual|vbox|hyper-v|docker|wsl|tun|vpn|clash|vmnet|veth|bridge|tailscale|zerotier/i.test(name))
  const preferred = candidates.find(({name}) => /^(?:wi-?fi|无线|wlan|eth\d+|en\d+|en[ops]\w+|ethernet|以太网)$/i.test(name))
  if (preferred) return preferred.address
  if (candidates.length === 1) return candidates[0].address
  throw Error('未能选定局域网。请使用 --host 指定手机可达的本机网卡 IPv4 地址。')
}
