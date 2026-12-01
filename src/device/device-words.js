import { deviceLabels, languageColumns } from './device-labels.js';

const locales = new Map(languageColumns.map((locale, index) => [locale, index]));
const weekdays = '日一二三四五六';
const units = {'秒': 'second', '分钟': 'minute', '天': 'day'};
const formats = new Map();

// The frame renderer requests the same time and duration labels on each tick.
function formatter(key, create) {
  if (!formats.has(key)) formats.set(key, create());
  return formats.get(key);
}

function quantity(number, unit, locale) {
  const format = formatter(locale + '/' + unit, () => new Intl.NumberFormat(locale, {
    style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 3
  }));
  return format.format(number);
}

export function localizeDevice(text, locale) {
  const value = String(text);
  const index = locales.get(locale);
  if (index === undefined) return value;
  if (Object.hasOwn(deviceLabels, value)) return deviceLabels[value][index];

  // These separators delimit independently changeable controls and values.
  if (value.includes(' · ')) {
    return value.split(' · ').map(part => localizeDevice(part, locale)).join(' · ');
  }
  if (locale === 'zh-Hans') return value;

  const day = /^(● |○ )?星期([日一二三四五六])$/u.exec(value);
  if (day) {
    const date = new Date(Date.UTC(2026, 0, 4 + weekdays.indexOf(day[2]))); // Sunday, 4 Jan.
    const format = formatter(locale + '/weekday', () => new Intl.DateTimeFormat(locale, {
      weekday: 'long', timeZone: 'UTC'
    }));
    return (day[1] || '') + format.format(date);
  }

  const duration = /^(\d+(?:\.\d+)?) (秒|分钟|天)$/u.exec(value);
  if (duration) return quantity(Number(duration[1]), units[duration[2]], locale);

  const sleep = /^(\d+) 分钟后$/u.exec(value);
  if (sleep) {
    const format = formatter(locale + '/relative', () => new Intl.RelativeTimeFormat(locale, {
      numeric: 'always', style: 'short'
    }));
    return format.format(Number(sleep[1]), 'minute');
  }

  const hold = /^按住约 ([\d,.]+) 秒待机$/u.exec(value);
  if (hold) {
    const seconds = Number(hold[1].replaceAll(',', ''));
    return deviceLabels['按住约 {duration} 待机'][index].replace('{duration}', quantity(seconds, 'second', locale));
  }

  const photo = /^照片 (\d+)$/u.exec(value);
  if (photo) return deviceLabels['照片 {number}'][index].replace('{number}', photo[1]);
  return value;
}
