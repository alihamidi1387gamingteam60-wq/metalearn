/** TEMPORARY TEST ONLY: remove after FarazSMS end-to-end verification. */
export function localFakeSmsEnabled(env: NodeJS.ProcessEnv, origins: readonly string[]): boolean {
  const flag = env.AUTH_LOCAL_FAKE_SMS;
  if (flag === undefined || flag === '' || flag === 'false') return false;
  if (flag !== 'true' || env.NODE_ENV !== 'development' ||
      !['localhost', '127.0.0.1'].includes(env.DB_HOST ?? '') ||
      !/^metalearn_test_[a-z0-9_]{1,40}$/.test(env.DB_NAME ?? '') ||
      !origins.length || origins.some(origin => {
        try { const url = new URL(origin); return url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname); }
        catch { return true; }
      })) {
    throw new Error('Local fake SMS requires development, loopback origins and a local metalearn_test_* database.');
  }
  return true;
}
