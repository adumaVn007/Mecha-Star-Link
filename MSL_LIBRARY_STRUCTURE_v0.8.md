# MSL Library Structure — v0.8

## Mục tiêu
Tách riêng trang truy cập, dữ liệu model, concept art và công cụ phát triển để tránh nhầm concept-only với model có thể dùng trong game.

## Sơ đồ thư viện
1. `mecha-library.html`: trang điều hướng trung tâm, chia theo chức năng.
2. `mecha-studio.html`: Mecha Studio dùng chung.
3. Prime Mecha:
   - `prime-mecha-lab.html`: thử nghiệm/lắp ghép.
   - `prime-mecha-library.html`: thư viện tra cứu.
4. Solomon model:
   - `solomon-hangar.html`: Hangar 3D modular.
   - `solomon-isometric-gallery.html`: đọc trực tiếp `database/solomon-mecha.json`.
   - `database/solomon-mecha.json`: nguồn dữ liệu duy nhất cho roster GLB/2.5D hiện tại.
5. Solomon concept-only:
   - `solomon-concept-gallery-02.html`
   - `solomon-concept-gallery-03.html`
   - `solomon-concept-gallery-02-part-2.html`
   - `database/solomon-concept-02-part-2.json`: nguồn dữ liệu riêng của concept #35–#44.

## Quy tắc quan trọng
- Không nhập concept-only vào `database/solomon-mecha.json` khi chưa có GLB và metadata model hợp lệ.
- Không tự tạo model playable chỉ vì đã có concept image.
- `solomon-isometric-gallery.html` phải đọc database bằng `fetch("database/solomon-mecha.json")`; không hard-code card model trong HTML.
- Concept gallery phần tiếp đọc manifest bằng `fetch("database/solomon-concept-02-part-2.json")`.
- Khi thêm model GLB mới: thêm asset, cập nhật DB, kiểm tra đường dẫn `glb`, `preview`, `sheet`, `isometric_board`; Hangar và Isometric Gallery sẽ dùng cùng DB.
- Khi thêm concept-only: thêm ảnh và manifest, cập nhật concept gallery; không sửa gameplay, combat, trang bị hay save.
- Không ghi đè file code/gameplay mới hơn bằng một ZIP local cũ. Dùng patch có danh sách file rõ ràng.

## Kiểm tra v0.8
- 10 model trong `database/solomon-mecha.json`.
- 10 concept trong manifest #35–#44.
- Hai nguồn dữ liệu độc lập.
- Gallery 2.5D được render từ database.
- Concept gallery phần tiếp được render từ manifest.

## Ảnh và GLB (cập nhật cho GitHub Pages)
Ảnh/GLB không đưa lên thư mục `assets/` mà nhúng sẵn (WebP) trong các file `msl-*-embed.js`; các trang chỉ nạp 1 dòng `<script>`. Dữ liệu văn bản (JSON trong `database/`) vẫn đọc trực tiếp từ repo, nếu sửa JSON thì trang cập nhật ngay.
- `msl-solomon-embed.js`: 10 model Solomon (GLB, preview, sheet 4 hướng, pixel sheet, bảng 2.5D)
- `msl-prime-embed.js`: Prime Mecha (GLB, concept, preview)
- `msl-concept02-embed.js`: Concept Set 02 + phần tiếp #35–#44
- `msl-concept03-embed.js`: Concept Set 03
Manifest concept: `database/solomon-concept-02.json`, `database/solomon-concept-set-03.json`, `database/solomon-concept-02-part-2.json`.
