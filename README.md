# Nhịp Học 🌷

PWA thời gian biểu học tập cho 2 người, dùng chung trên iPhone, Android và laptop.

- Theo dõi **2 tuần** (tuần này + tuần sau), tự lùi khi sang tuần mới
- **Lịch trường** theo ca/tiết (5 ca × 3 tiết × 50 phút), lặp lại hằng tuần, có **nghỉ buổi** và **học bù**
- **Khối học ở nhà** 15/30/45/60 phút: chưa làm / đã xong / bị lỡ, kèm **ghi chú & nhận xét**
- Cảnh báo **trùng giờ**, **thống kê** theo môn, **AI Gemini** nhận xét tuần + gợi ý xếp lịch
- **Thông báo** trước giờ học/ôn 10 phút, **đồng bộ realtime** giữa hai người

## Kiến trúc

```
src/
  domain/      Logic thuần, không phụ thuộc framework (tiết/ca, lịch 2 tuần, trùng giờ, thống kê) + unit test
  data/        Supabase client + SpaceRepository (UI chỉ gọi repository, không gọi Supabase trực tiếp)
  services/    aiCoach (gọi Edge Function), push (Web Push)
  app/         AuthContext, SpaceContext (state + realtime)
  ui/          components/ (dùng chung) · features/ (form, sheet) · pages/ (màn hình)
  sw.ts        Service worker: offline cache + nhận thông báo
supabase/
  migrations/  Schema + Row Level Security
  functions/   ai-coach (Gemini proxy) · send-reminders (cron gửi thông báo)
```

Phụ thuộc chỉ đi một chiều: `ui → app → data/services → domain`. Edge Function nhắc lịch dùng
**chính** `src/domain` (được chép sang bằng `npm run sync:domain`) nên giờ nhắc luôn khớp với app.

## Cài đặt (làm một lần, ~20 phút)

### 1. Supabase (database + đăng nhập)
1. Tạo project miễn phí tại https://supabase.com (region Singapore).
2. **SQL Editor** → dán toàn bộ `supabase/migrations/20261207000000_init.sql` → Run.
3. **Authentication → Providers → Email**: tắt *Confirm email* cho tiện (hoặc giữ để xác nhận qua mail).
4. **Project Settings → API**: copy `Project URL` và `anon public key`.

### 2. Chạy thử trên laptop
```bash
cp .env.example .env        # điền VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev                 # mở http://localhost:5173
npm test                    # unit test phần domain
```

### 3. AI Gemini
1. Lấy key miễn phí: https://aistudio.google.com/apikey
2. Cài Supabase CLI (`npm i -g supabase`), rồi:
```bash
supabase login
supabase link --project-ref <project-ref>
supabase secrets set GEMINI_API_KEY=<key>
npm run sync:domain
supabase functions deploy ai-coach
```

### 4. Thông báo (tuỳ chọn)
```bash
npx web-push generate-vapid-keys            # ra Public Key + Private Key
supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> \
  VAPID_SUBJECT=mailto:<email-cua-ban> CRON_SECRET=<chuoi-ngau-nhien-dai> APP_TZ_OFFSET_MIN=420
supabase functions deploy send-reminders
```
Thêm `VITE_VAPID_PUBLIC_KEY=<public>` vào `.env`. Sau đó trong **SQL Editor** bật cron 5 phút/lần
(Database → Extensions: bật `pg_cron` và `pg_net` trước):
```sql
select cron.schedule('send-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
  );
$$);
```

### 5. Đưa lên mạng (Vercel, miễn phí)
1. Push thư mục này lên GitHub.
2. https://vercel.com → *Add New Project* → chọn repo (Vercel tự nhận Vite).
3. Thêm 3 biến môi trường `VITE_*` giống file `.env` → Deploy.

### 6. Cài lên điện thoại
- **iPhone**: mở link bằng **Safari** → nút Chia sẻ → *Thêm vào MH chính* → mở app từ màn hình chính
  → Cài đặt → Bật thông báo (cần iOS 16.4+).
- **Android**: mở bằng Chrome → menu ⋮ → *Cài đặt ứng dụng*.

### 7. Ghép lịch hai người
Mỗi người tạo tài khoản. Người A vào **Cài đặt** → gửi **mã 6 ký tự** cho người B → người B nhập mã → *Tham gia*.
Từ đó cả hai cùng xem và sửa một lịch.

## Dùng hằng ngày
- **Trường**: thêm môn (chạm chấm màu để đổi màu) → *+ Buổi học* → chọn *Theo ca* hoặc *Theo tiết*.
- **Lịch**: chạm vào chỗ trống để thêm khối học đúng giờ đó; chạm khối để đánh dấu xong/lỡ và để lại lời nhắn.
  Chạm buổi học trên trường → *Buổi này được nghỉ*. Học bù: tab Trường → *Học bù*.
- **AI**: *Nhận xét giúp mình* hoặc nhập mục tiêu → *Gợi ý khối học* → *Thêm* từng gợi ý muốn giữ.
