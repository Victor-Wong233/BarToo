import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { deviceLabels, languageColumns } from '../src/device/device-labels.js';
import { localizeDevice } from '../src/device/device-words.js';
import { textWidth } from '../src/device/lcd-text.js';
import { DeviceModel, menu, modules, confirmKinds, lightColorNames, effects, presets, works } from '../src/device/model.js';

const spec = JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url), 'utf8'));
const autonyms = new Set(spec.behavior.locales.map(item => item.label));
const personalMedia = new Set(works.flat());
const han = /\p{Script=Han}/u;
const nonHanLocales = languageColumns.filter(locale => !['zh-Hans', 'zh-Hant', 'ja'].includes(locale));

test('every device label supplies a value in every registered locale', () => {
  assert.deepEqual(languageColumns, spec.behavior.locales.map(item => item.id));
  for (const [key, row] of Object.entries(deviceLabels)) {
    assert.equal(row.length, languageColumns.length, key);
    languageColumns.forEach((locale, i) => {
      assert.ok(row[i].trim(), key + '/' + locale);
      assert.equal(localizeDevice(key, locale), row[i], key + '/' + locale);
      if (nonHanLocales.includes(locale)) assert.doesNotMatch(row[i], han, key + '/' + locale);
    });
  }
});

const pages = [
  'setupLanguage', 'faces', 'clockMenu', 'clockSettings', 'timeWheel', 'dateWheel',
  'photoMenu', 'browseAlbums', 'photoGrid',
  'photoSettings', 'photoSpeed', 'albums', 'pixelMenu',
  'pixelDuration', 'pixelBorder', 'works', 'themes', 'preset',
  'calibrate', 'hour', 'minute', 'powerOnTimer', 'powerOffTimer', 'days',
  'settings', 'bluetooth', 'language', 'about', 'photoView', 'quick',
  ...Object.keys(confirmKinds).map(key => 'confirm:' + key)
];

test('actual menu titles, content rows and alternate states have device translations', () => {
  const model = new DeviceModel(Date.UTC(2026, 10, 30), spec);
  const state = model.state;
  const labels = new Set(Object.values(modules));
  for (const changed of [false, true]) {
    Object.assign(state, {
      playing: changed, photoPaused: changed, muted: changed, lightOn: changed, use24: changed,
      btConnected: changed, displayTimeout: changed ? 30 : 0, lightMode: changed ? 1 : 0,
      category: changed ? 1 : 0, language: 'English'
    });
    for (const page of pages) {
      for (const moduleName of page === 'quick' ? ['clock', 'photo', 'pixel', 'lyrics'] : ['settings']) {
        state.module = moduleName;
        if (page === 'settings') state.stack = [];
        else if (page.startsWith('confirm:')) state.stack = [{page: 'confirm', key: page.slice(8)}];
        else state.stack = ['days', 'hour', 'minute'].includes(page) ? [{page: 'powerOnTimer'}, {page}] : [{page}];
        const current = menu(state);
        labels.add(current.title);
        for (const row of current.rows) labels.add(row);
        for (const control of current.controls ?? []) {
          for (const value of [control.label, control.value, ...(control.options ?? [])]) if (typeof value === 'string' && !control.raw) labels.add(value);
        }
      }
    }
  }
  for (const raw of labels) {
    if (!han.test(raw) || autonyms.has(raw) || personalMedia.has(raw)) continue;
    for (const locale of nonHanLocales) {
      assert.doesNotMatch(localizeDevice(raw, locale), han, raw + '/' + locale);
    }
  }
});

test('settings, light, EQ and source copy fits the device in all 19 languages', () => {
  const keys = ['关于','自动连接','断开连接','取消配对','已取消配对','确认','切换','保留配对记录','需要重新配对','将清除设备设置',
    '固件版本','剩余空间','总空间','恢复出厂','灯带亮度','屏幕亮度','静态灯光','动态灯效',
    '最高亮度','最低亮度','滑动或旋转调节','灯带已关闭','均衡器','音源','USB 未连接','蓝牙未连接',
    ...lightColorNames.map(name => name + '色'), ...effects, ...presets];
  for (const key of keys) assert.ok(deviceLabels[key], key);
  for (const locale of languageColumns) {
    for (const key of ['USB 音频（短）','USB 未连接（短）','蓝牙','蓝牙未连接（短）']) {
      const label = localizeDevice(key, locale);
      assert.ok(deviceLabels[key] && textWidth(label) <= 70, locale + '/' + label);
    }
  }
});

test('Bluetooth link and pairing states stay distinct and fit their 100 px status column', () => {
  const states = ['未连接','已断开','未配对','已取消配对'];
  for (const locale of languageColumns) {
    const labels = states.map(key => localizeDevice(key, locale));
    assert.equal(new Set(labels).size, states.length, locale);
    for (const [i, label] of labels.entries()) {
      assert.ok(deviceLabels[states[i]] && textWidth(label) <= 100, locale + '/' + label);
    }
  }
  assert.equal(localizeDevice('断开连接', 'zh-Hans'), '断开设备');
  assert.equal(localizeDevice('断开连接？', 'zh-Hans'), '断开设备？');
  assert.equal(localizeDevice('取消配对', 'zh-Hans'), '取消配对');
  assert.equal(localizeDevice('取消配对？', 'zh-Hans'), '取消配对？');
});

test('hardware feedback, empty states and native preset names follow the selected locale', () => {
  const messages = ['已静音','已恢复声音','灯带已熄灭','已恢复灯光','亮度 · 75','按住约 1 秒待机',
    '无天气数据','示例天气','去 App 添加照片','在 App 添加作品','当前音源暂无歌词','无可用媒体会话',
    '已同步模拟主机时间','模拟手机已连接','已断开蓝牙','音乐已播放','音乐已暂停','息屏','已唤醒设备'];
  for (const raw of messages) {
    for (const locale of nonHanLocales) assert.doesNotMatch(localizeDevice(raw, locale), han, raw + '/' + locale);
  }
  assert.equal(localizeDevice('显示天气 · 关闭', 'en'), 'Show Weather · Off');
  assert.equal(localizeDevice('大字横排', 'ja'), '大きな数字');
  assert.equal(localizeDevice('音量 · 7', 'zh-Hant'), '音量 · 7');
  assert.equal(localizeDevice('试听 · Outdoor', 'zh-Hans'), '试听 · 户外');
  for (const face of spec.behavior.watchfaces) assert.ok(deviceLabels[face.title], face.id);
});

test('quantities, repeat days and feedback durations use the language of the device', () => {
  assert.equal(localizeDevice('照片 3', 'en'), 'Photo 3');
  assert.equal(localizeDevice('● 星期二', 'de'), '● Dienstag');
  assert.equal(localizeDevice('○ 星期日', 'fr'), '○ dimanche');
  assert.match(localizeDevice('30 分钟后', 'en'), /in 30 min/i);
  const seconds = new Intl.NumberFormat('fr', {style:'unit', unit:'second', unitDisplay:'short'}).format(1.5);
  assert.equal(localizeDevice('按住约 1.5 秒待机', 'fr'), 'Maintenir ' + seconds + ' pour la veille');
  assert.equal(localizeDevice('重复日 · 5 天', 'pl'), deviceLabels['重复日'][18] + ' · ' +
    new Intl.NumberFormat('pl', {style:'unit', unit:'day', unitDisplay:'short'}).format(5));
  for (const locale of languageColumns) {
    for (const name of autonyms) assert.equal(localizeDevice(name, locale), name);
    for (const name of ['归途', '晚风经过窗边', ...personalMedia]) assert.equal(localizeDevice(name, locale), name);
  }
});
