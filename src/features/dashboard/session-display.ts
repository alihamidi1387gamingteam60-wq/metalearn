export function deviceName(agent: string | null, fa: boolean): string {
  if (!agent) return fa ? 'دستگاه نامشخص' : 'Unknown device';
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /SamsungBrowser\//.test(agent) ? 'Samsung Internet' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : (fa ? 'مرورگر نامشخص' : 'Unknown browser');
  const os = /Windows/i.test(agent) ? 'Windows' : /Android/i.test(agent) ? 'Android' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Macintosh/i.test(agent) ? 'macOS' : /Linux/i.test(agent) ? 'Linux' : (fa ? 'سیستم‌عامل نامشخص' : 'Unknown OS');
  return `${browser} · ${os}`;
}
export function formattedDate(value: string, language: string): string {
  const date = new Date(value); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '—';
}
