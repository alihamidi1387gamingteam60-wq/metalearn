/** A MySQL DATETIME has no timezone. Preserve its recorded wall-clock values. */
export function formatStoredDateTime(value: string, language: 'fa' | 'en', style: 'standard' | 'long' = 'standard'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?$/.exec(value);
  if (!match) return language === 'fa' ? 'زمان نامشخص' : 'Time unavailable';
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const instant = new Date(0);
  instant.setUTCFullYear(year, month - 1, day);
  instant.setUTCHours(hour, minute, second, 0);
  if (instant.getUTCFullYear() !== year || instant.getUTCMonth() !== month - 1 || instant.getUTCDate() !== day || instant.getUTCHours() !== hour || instant.getUTCMinutes() !== minute || instant.getUTCSeconds() !== second) return language === 'fa' ? 'زمان نامشخص' : 'Time unavailable';
  const locale = language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US';
  if (style === 'long') {
    const date = new Intl.DateTimeFormat(locale, { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(instant);
    const time = new Intl.DateTimeFormat(locale, { hour:'numeric', minute:'2-digit', hourCycle:'h23', timeZone:'UTC' }).format(instant);
    return language === 'fa' ? `${date}، ساعت ${time}` : `${date}, at ${time}`;
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC', hourCycle: 'h23'
  }).format(instant);
}
