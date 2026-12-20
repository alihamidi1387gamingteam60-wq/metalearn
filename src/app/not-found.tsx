import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="route-status">
      <div className="route-status__card">
        <h1 className="route-status__title">صفحه پیدا نشد</h1>
        <p className="route-status__text">آدرس مورد نظر در دسترس نیست.</p>
        <Link className="route-status__action" href="/">
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </main>
  );
}
