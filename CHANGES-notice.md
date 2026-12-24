# Thông báo toàn máy chủ
Chép đè vào gốc repo, giữ nguyên thư mục.

1. Đặt khóa (chỉ 1 lần, tối thiểu 12 ký tự, không ghi vào GitHub):
   Cloudflare → Workers & Pages → msl → Settings → Variables and Secrets → Add → Secret, tên ADMIN_KEY.
2. Deploy lại Worker (thư mục worker/, có thêm msl-notice.js): npx wrangler deploy
3. Đẩy các file còn lại lên GitHub.
4. Gửi tin: AdminNotice.html
