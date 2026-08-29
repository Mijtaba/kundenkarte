# نصب TreuePass روی Hostinger

این بسته از قبل build شده است. در hPanel نباید `vite build` اجرا شود.

1. فایل ZIP را در پوشه‌ی برنامه‌ی ساب‌دامین Extract کنید.
2. در بخش Node.js Application این مقادیر را بگذارید:

```text
Node.js: 20 یا بالاتر
Application root: پوشه‌ی Extract شده
Application startup file: app.js
Build command: npm run build
Start command: npm start
```

3. فایل `.env` را از `.env.production.example` بسازید و حداقل این مقادیر را تنظیم کنید:

```env
NODE_ENV=production
APP_ENV=production
APP_URL=https://subdomain.your-domain.com
DATA_FILE=./data/treuepass.json
SETUP_TOKEN=یک-مقدار-طولانی-و-تصادفی
SESSION_TTL_HOURS=168

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@your-domain.com
SMTP_PASS=رمز-صندوق-ایمیل
SMTP_FROM_EMAIL=your-email@your-domain.com
SMTP_FROM_NAME=TreuePass
```

مقادیر دقیق SMTP را از بخش Email Accounts و Configuration در hPanel بردارید. رمز SMTP هیچ‌وقت در پنل TreuePass وارد نمی‌شود و فقط در `.env` می‌ماند.

4. برنامه را Restart کنید و این آدرس را باز کنید:

```text
https://subdomain.your-domain.com/api/health
```

باید یک پاسخ JSON با `status: ok` بگیرید.

5. برای اولین راه‌اندازی، آدرس اصلی را باز کنید. `SETUP_TOKEN`، مشخصات فروشگاه، حساب Merchant و حساب Platform Admin را وارد کنید. پس از آن ورودهای جداگانه این‌ها هستند:

```text
/merchant/login
/admin/login
/customer/login
/join/<store-slug>
```

ابتدا با حساب Platform Admin وارد شوید و از بخش Transactional email یک ایمیل آزمایشی بفرستید. پس از موفقیت تست SMTP، لینک `/join/<store-slug>` را به مشتری بدهید تا ثبت‌نام و تایید ایمیل را تست کند.

Stripe، Apple Wallet و Google Wallet تا وقتی credentials رسمی‌شان در `.env` قرار نگیرند عمداً فعال نمی‌شوند.
