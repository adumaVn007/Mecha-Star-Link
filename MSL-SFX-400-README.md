# Mecha Star Link • Vân Giáp
## Bộ âm thanh 400 kỹ năng

Giải nén rồi mở **Nghe-thu.html** trong trình duyệt. Tìm theo ID, tên tiếng Việt có dấu hoặc không dấu, tên tiếng Anh hay nhánh. Có thể nhấn tên từng kỹ năng để nghe lại.

| Thành phần | Mục đích |
|---|---|
| WAV/ | 400 bản phối PCM 24-bit, stereo, 48 kHz để biên tập |
| assets/audio/skills/ | 400 MP3 stereo 48 kHz, LAME VBR chất lượng 0 cho game |
| extra/ | Bản một phát của CMB_031 và MCH_030, mỗi bản có cả hai định dạng |
| skills.json | Tra cứu theo skills[skillId], đường dẫn tương đối từ thư mục giải nén |
| skills.csv | Bảng tra cứu UTF-8, có tên Việt và Anh, mốc thời gian và mức đỉnh |
| SHA256SUMS.txt | Mã kiểm tra 804 tệp âm thanh |

### Cách ghép vào game

Gói tài nguyên độc lập. Chưa sửa game, chưa triển khai lên GitHub. Khi tích hợp, chỉ cần đưa thư mục assets vào thư mục gốc game và dùng đường dẫn theo ID. Nếu dùng skills.json, lấy trường mp3. Các file WAV phục vụ hậu kỳ, có thể giữ ngoài bản web. Đọc đúng chữ hoa và số 0 đầu. ID có khoảng trống trong dữ liệu, không sinh ID bằng số thứ tự.

- Mỗi skill chủ động có một bản phối hoàn chỉnh. Phát một lần khi bắt đầu hiệu ứng. Mảng cueMs ghi mốc bắt đầu lớp âm chính theo mili giây, tính từ đầu file. 29 skill có số hit cố định lớn hơn 1 đã có đủ các nhịp trong bản phối. Tránh phát lại cả file cho từng hit.
- 134 nội tại có âm báo ngắn. Chỉ phát khi nội tại kích hoạt hoặc khi người chơi chủ động nghe thử. Với nội tại cộng chỉ số liên tục, tránh phát khi tính lại stat.
- CMB_031 có dmg.hits bằng 1, mô tả ghi 2–5 phát. Bản đầy đủ minh họa 4 phát. MCH_030 lấy số lần từ droneHangar, bản đầy đủ minh họa 3 drone. Để khớp trận thực tế, dùng singleShot.mp3 trong JSON cho mỗi phát ở hai ID này và mang theo thư mục extra/mp3. Chỉ dùng một trong hai cách phát.
- Tải âm của các skill đã trang bị trước trận. Cho phép phát âm sau tương tác của người chơi. Dùng kênh SFX và tùy chọn tắt âm của game. Kiểm tra lại mốc va chạm trong animation khi nối runtime.

### Nguồn và kiểm tra

Danh sách gốc [database/skill-items.json](https://github.com/adumaVn007/Mecha-Star-Link/blob/main/database/skill-items.json) với Git blob 44a24e3cfebb13bd6b4b12a2a8dba522151ca71e. Đối chiếu thêm vg-skillrun.js cho cơ chế drone. Không điều chỉnh dữ liệu chiến đấu.

Âm thanh do OpenAI Sound tạo riêng cho bộ này. Đã chọn 121 đoạn từ 20 bản nguồn stereo 48 kHz PCM 16-bit. Từng ID có công thức phối riêng gồm âm mở đầu, lực tác động và âm đuôi. Các skill có thể dùng chung âm thành phần. Đã cắt, chỉnh tốc độ, lọc, đặt vị trí stereo, phối lớp, xử lý đỉnh và cân âm trước khi xuất 24-bit. Độ sâu 24-bit dành cho bản phối sau xử lý. Không dùng nhạc nền, thoại hay âm thanh trích từ game khác.

Trong JSON, layers ghi tên lớp và mili giây bắt đầu. db250 là mức lớn nhất trong cửa sổ 250 ms có trọng số K, dùng để cân tương quan giữa các âm ngắn. dbtp là đỉnh ước lượng bằng nội suy 4 lần. Đã giải mã hai định dạng, đối chiếu số mẫu có xét phần đệm MP3, kiểm tra đỉnh, khoảng lặng, ID và tệp trùng. Chưa thử trong trận thật.
