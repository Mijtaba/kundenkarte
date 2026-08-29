# نصب TreuePass

1. فایل‌ها را روی هاستی با Node.js 20 یا بالاتر قرار دهید.
2. از `.env.production.example` یک فایل `.env` بسازید.
3. `APP_URL`، `DATA_FILE` و `SETUP_TOKEN` را تنظیم کنید.
4. برای فعال‌شدن ثبت‌نام مشتری، تنظیمات SMTP را وارد کنید.
5. `npm ci --omit=dev` و سپس `npm start` را اجرا کنید.

بعد از بازشدن سایت، راه‌اندازی اولیه یک Merchant و یک Platform Admin می‌سازد. ورود روزمره فقط با ایمیل و رمز عبور انجام می‌شود؛ `SETUP_TOKEN` فقط برای راه‌اندازی اولیه است.

راهنمای مخصوص Hostinger در `HOSTINGER-INSTALL-FA.md` قرار دارد.
