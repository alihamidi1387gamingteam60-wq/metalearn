'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { authGet, authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { useLocale } from '@/hooks/use-locale';
import { formatWalletDate } from './utils/format-wallet-date';
import './wallet.css';

type Entry = { id: string; amount: number; balanceAfter: number; createdAt: string };
type Wallet = { mode: 'demo'; balance: number; entries: Entry[]; nextCursor: string | null };
type Pending = { requestId: string; amount: number };
const presets = [50_000, 100_000, 200_000, 500_000, 1_000_000];
const MIN = 10_000, MAX = 10_000_000, PAGE_SIZE = 7;
function digits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) - (c >= '۰' && c <= '۹' ? 1776 : 1632))).replace(/[,٬\s]/g, '');
}
function storedPending(userId: string): Pending | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(`demo-wallet-pending:${userId}`) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const data = value as Partial<Pending>;
    return typeof data.requestId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId) && Number.isInteger(data.amount) && data.amount! >= MIN && data.amount! <= MAX ? data as Pending : null;
  } catch { return null; }
}
function persist(userId: string, pending: Pending | null) {
  try { if (pending) sessionStorage.setItem(`demo-wallet-pending:${userId}`, JSON.stringify(pending)); else sessionStorage.removeItem(`demo-wallet-pending:${userId}`); } catch { /* Retry remains available in the current page. */ }
}

export function WalletPage() {
  const { language } = useLocale();
  const fa = language === 'fa';
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [pages, setPages] = useState<Wallet[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [userId, setUserId] = useState('');
  const [amount, setAmount] = useState('100000');
  const [pending, setPending] = useState<Pending | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const format = (n: number) => new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(n);
  const money = (n: number) => `${format(n)} ${fa ? 'تومان' : 'toman'}`;
  const refresh = useCallback(async () => {
    const [user, response] = await Promise.all([currentUser(), authGet<{ data: Wallet }>(`wallet?limit=${PAGE_SIZE}`)]);
    if (!user || response.data.mode !== 'demo') throw new Error('Wallet unavailable');
    setUserId(user.id); setWallet(response.data); setPages([response.data]); setPageIndex(0);
    const old = storedPending(user.id);
    setPending(old); if (old) setAmount(String(old.amount));
  }, []);
  useEffect(() => {
    let active = true;
    // Guard state changes from a stale request on unmount.
    void (async () => {
      try {
        const [user, response] = await Promise.all([currentUser(), authGet<{ data: Wallet }>(`wallet?limit=${PAGE_SIZE}`)]);
        if (!user || response.data.mode !== 'demo') throw new Error('Wallet unavailable');
        if (!active) return;
        setUserId(user.id); setWallet(response.data); setPages([response.data]); setPageIndex(0);
        const old = storedPending(user.id); setPending(old); if (old) setAmount(String(old.amount));
      } catch { if (active) setError('load'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);
  const history = pages[pageIndex];
  const numeric = /^\d+$/.test(amount) ? Number(amount) : NaN;
  const valid = Number.isSafeInteger(numeric) && numeric >= MIN && numeric <= MAX;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !valid || !userId || !wallet) return;
    let request = pending;
    if (!request) {
      if (!globalThis.crypto?.randomUUID) { setError('unavailable'); return; }
      request = { requestId: globalThis.crypto.randomUUID(), amount: numeric };
      setPending(request); persist(userId, request);
    }
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await authPost('wallet/demo-top-up', request);
      persist(userId, null); setPending(null);
      try { await refresh(); setNotice('success'); }
      catch { setError('refresh'); }
    } catch (failure) {
      // The server may have committed despite a lost response; keep the same request ID for retry.
      if (failure instanceof AuthApiError && failure.status === 409 && (failure.code === 'CONFLICT' || failure.code === 'LIMIT')) { persist(userId, null); setPending(null); setError('conflict'); }
      else setError('retry');
    } finally { lock.current = false; setBusy(false); }
  }
  async function nextPage() {
    const current = pages[pageIndex];
    if (!current?.nextCursor || lock.current) return;
    if (pages[pageIndex + 1]) { setPageIndex(pageIndex + 1); setError(''); return; }
    lock.current = true; setBusy(true); setError('');
    try {
      const response = await authGet<{ data: Wallet }>(`wallet?limit=${PAGE_SIZE}&before=${encodeURIComponent(current.nextCursor)}`);
      setPages(previous => [...previous, response.data]);
      setPageIndex(previous => previous + 1);
    } catch { setError('more'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function retryLoad() {
    setLoading(true); setError('');
    try { await refresh(); } catch { setError('load'); } finally { setLoading(false); }
  }
  return <div className="wallet-page">
    {loading ? <div className="wallet-state" role="status">{fa ? 'در حال دریافت کیف پول…' : 'Loading your wallet…'}</div> : !wallet ? <div className="wallet-state" role="alert"><p>{fa ? 'دریافت کیف پول ممکن نشد. اتصال، فعال بودن محیط توسعه و migration را بررسی کن.' : 'Wallet unavailable. Check the connection, development mode and migration.'}</p><button type="button" className="wallet-retry" onClick={() => void retryLoad()}>{fa ? 'تلاش دوباره' : 'Try again'}</button></div> : <>
      <section className="wallet-card wallet-balance" aria-labelledby="wallet-balance-title"><div className="wallet-balance__top"><div><h1 id="wallet-balance-title">{fa ? 'موجودی فعلی' : 'Current balance'}</h1><strong dir="auto">{money(wallet.balance)}</strong></div><span className="wallet-icon"><DashboardIcon name="wallet" /></span></div><p className="wallet-balance__caption">{fa ? 'موجودی آزمایشی تو، آماده برای تست.' : 'Your demo balance, ready for testing.'}</p><div className="wallet-decoration" aria-hidden="true" /></section>
      <section className="wallet-card wallet-charge" aria-labelledby="wallet-charge-title"><div className="wallet-card__heading"><span className="wallet-small-icon" aria-hidden="true"><DashboardIcon name="plus" /></span><div><h2 id="wallet-charge-title">{fa ? 'شارژ کیف پول' : 'Add demo credit'}</h2><p>{fa ? 'مبلغ دلخواهت رو انتخاب یا وارد کن.' : 'Choose or enter an amount.'}</p></div></div>
        <form onSubmit={submit} noValidate><div className="wallet-presets" aria-label={fa ? 'مبالغ پیشنهادی' : 'Suggested amounts'}>{presets.map(value => <button key={value} type="button" aria-pressed={numeric === value} disabled={busy || Boolean(pending)} onClick={() => setAmount(String(value))}>{money(value)}</button>)}</div>
          <label className="wallet-label" htmlFor="wallet-amount">{fa ? 'مبلغ دلخواه (تومان)' : 'Custom amount (toman)'}</label><div className="wallet-input-wrap"><input id="wallet-amount" type="text" inputMode="numeric" dir="ltr" value={amount} disabled={busy || Boolean(pending)} onChange={event => { setAmount(digits(event.target.value)); setNotice(''); }} aria-invalid={amount !== '' && !valid} aria-describedby="wallet-amount-hint" maxLength={12} placeholder="100000" /><span>{fa ? 'تومان' : 'toman'}</span></div><p id="wallet-amount-hint" className="wallet-hint">{fa ? 'حداقل ۱۰٬۰۰۰ و حداکثر ۱۰٬۰۰۰٬۰۰۰ تومان' : 'From 10,000 to 10,000,000 toman'}</p>
          {pending ? <p className="wallet-pending" role="status">{fa ? 'نتیجه درخواست قبلی مشخص نیست؛ برای جلوگیری از شارژ تکراری، همان درخواست را دوباره بررسی کن.' : 'The previous result is unknown. Retry the same request to avoid duplicate credit.'}</p> : null}
          {error && error !== 'load' ? <p className="wallet-error" role="alert">{error === 'conflict' ? (fa ? 'درخواست قابل ثبت نیست؛ با پشتیبانی تماس بگیر.' : 'Request could not be completed; contact support.') : error === 'refresh' ? (fa ? 'شارژ ثبت شد، اما دریافت اطلاعات جدید ناموفق بود؛ صفحه را تازه کن.' : 'Credit was recorded, but refresh failed; reload the page.') : error === 'more' ? (fa ? 'دریافت تراکنش‌های بیشتر ممکن نشد.' : 'Could not load more transactions.') : (fa ? 'ارتباط کامل نشد؛ دوباره تلاش کن.' : 'The request could not be completed. Please retry.')}</p> : null}
          {notice ? <p className="wallet-success" role="status">{fa ? 'شارژ آزمایشی با موفقیت ثبت شد.' : 'Demo credit added successfully.'}</p> : null}
          <div className="wallet-actions"><button className="wallet-submit" type="submit" disabled={busy || !valid}>{busy ? (fa ? 'در حال ثبت…' : 'Processing…') : pending ? (fa ? 'بررسی دوباره شارژ' : 'Retry credit') : (fa ? 'شارژ آزمایشی' : 'Add demo credit')} <DashboardIcon name="arrow" /></button></div>
        </form>
      </section>
      <section className="wallet-card wallet-history" aria-labelledby="wallet-history-title"><div className="wallet-card__heading"><span className="wallet-small-icon"><DashboardIcon name="clock" /></span><div><h2 id="wallet-history-title">{fa ? 'گردش حساب' : 'Activity'}</h2><p>{fa ? 'تاریخچه شارژهای آزمایشی' : 'Demo credit history'}</p></div></div>
        {history?.entries.length ? <ul className="wallet-list">{history.entries.map(item => <li key={item.id}><span className="wallet-entry-icon" aria-hidden="true"><DashboardIcon name="plus" /></span><div className="wallet-entry-text"><strong>{fa ? 'شارژ آزمایشی' : 'Demo credit'}</strong><time dateTime={item.createdAt}>{formatWalletDate(item.createdAt, fa ? 'fa' : 'en')}</time></div><div className="wallet-entry-amount"><strong dir="auto">+ {money(item.amount)}</strong><small>{fa ? 'موجودی پس از شارژ:' : 'Balance after:'} {money(item.balanceAfter)}</small></div></li>)}</ul> : <div className="wallet-empty"><span><DashboardIcon name="clock" /></span><strong>{fa ? 'هنوز تراکنشی نداری' : 'No activity yet'}</strong><p>{fa ? 'بعد از اولین شارژ، گردش حساب اینجا نمایش داده می‌شه.' : 'Your activity will appear here after your first demo credit.'}</p></div>}
        {history && (pageIndex > 0 || history.nextCursor) ? <nav className="wallet-pagination" aria-label={fa ? 'صفحه‌بندی گردش حساب' : 'Activity pagination'}>
          <button type="button" disabled={busy || pageIndex === 0} onClick={() => { setPageIndex(pageIndex - 1); setError(''); }}>{fa ? 'قبلی' : 'Previous'}</button>
          <span aria-live="polite">{fa ? `صفحه ${format(pageIndex + 1)}` : `Page ${format(pageIndex + 1)}`}</span>
          <button type="button" disabled={busy || !history.nextCursor} onClick={() => void nextPage()}>{fa ? 'بعدی' : 'Next'}</button>
        </nav> : null}
      </section>
    </>}
  </div>;
}
