import {EditRateLimitError} from './podcast-upload-api';
/** Known failures are safe to explain; unknown responses may have committed and must not be retried blindly. */
export function editErrorMessage(error:unknown,fa:boolean):string {
 const code=error instanceof Error?error.message:'';
 switch(code) {
  case 'CONFLICT': return fa?'نسخه تغییر کرده یا ویرایشی در انتظار بررسی است؛ صفحه را تازه کن.':'The version changed or an edit is pending; refresh the page.';
  case 'RELATED_UNAVAILABLE': return fa?'یکی از پادکست‌های مرتبط دیگر در دسترس نیست؛ فهرست مرتبط‌ها را دوباره انتخاب کن.':'A related podcast is no longer available; select related podcasts again.';
  case 'MEDIA_UNAVAILABLE': return fa?'فایل صوتی یا کاور فعلی قابل دسترسی نیست. محل فایل‌ها را بررسی کن یا فایل معتبر جایگزین انتخاب کن.':'The current audio or cover is unavailable. Check storage or choose a valid replacement.';
  case 'INVALID': case 'CONFIRMATION': return fa?'اطلاعات یا عبارت تأیید معتبر نیست؛ عنوان، توضیحات و تگ‌ها را بررسی کن.':'The details or confirmation are invalid; check the title, description and tags.';
  case 'INVALID_UPLOAD': return fa?'اطلاعات یا فایل ارسالی معتبر نیست یا حجم آن بیش از حد مجاز است.':'The submitted data or file is invalid or exceeds the allowed size.';
  case 'PAYLOAD_TOO_LARGE': return fa?'حجم درخواست بیش از حد مجاز است؛ حجم کاور را بررسی کن.':'The request is too large; check the cover size.';
  case 'FORBIDDEN': return fa?'دسترسی یا نشست برای ویرایش تأیید نشد؛ دوباره وارد شو و مجوز را بررسی کن.':'Edit access or your session was denied; sign in and check your permission.';
  case 'NOT_FOUND': return fa?'پادکست یا فایل صوتی موقت پیدا نشد؛ فهرست را بررسی و در صورت نیاز صوت را دوباره انتخاب کن.':'The podcast or staged audio was not found; check the list and reselect audio if needed.';
  case 'BUSY': return fa?'ظرفیت پردازش پادکست موقتاً پر است؛ کمی بعد دوباره تلاش کن.':'Podcast processing capacity is temporarily full; please try again later.';
  case 'RATE_LIMITED': {if(error instanceof EditRateLimitError&&error.retryAfterSeconds){const minutes=Math.ceil(error.retryAfterSeconds/60);const n=new Intl.NumberFormat(fa?'fa':'en').format(minutes);return fa?`تعداد درخواست‌های ویرایش زیاد است؛ حدود ${n} دقیقه دیگر دوباره تلاش کن.`:`Too many edit requests; try again in about ${n} minute${minutes===1?'':'s'}.`}return fa?'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.':'Too many requests; try again later.';}
  case 'CSRF_UNAVAILABLE': return fa?'آماده‌سازی امن درخواست ممکن نشد؛ اتصال و نشست را بررسی کن.':'The secure request could not be prepared; check your connection and session.';
  default: return fa?'نتیجه ثبت مشخص نیست. پیش از تلاش دوباره، جزئیات و وضعیت پادکست را بررسی کن.':'The result is uncertain. Check the podcast details and status before retrying.';
 }
}
