# Sprite worldmap theo bộ Solomon

Mặc món **Body** của bộ nào thì nhân vật trên worldmap đổi sang hình bộ đó.
Worldmap chỉ di chuyển A → B; dáng skill thuộc Battle.

Mỗi bộ có 1 thư mục `<id>/` gồm 2 hình:
- `front.png`: mặt trước, quay xuống-trái → dùng khi đi Tây Nam; lật ngang khi đi Đông Nam.
- `back.png`: sau lưng, quay lên-phải → dùng khi đi Đông Bắc; lật ngang khi đi Tây Bắc.

| Bộ | Món Body | Thư mục |
|---|---|---|
| Bael | solomon-bael-body | bael/ |
| Paimon | solomon-paimon-body | paimon/ |
| Astaroth | solomon-astaroth-body | astaroth/ |
| Asmoday | solomon-asmoday-body | asmoday/ |
| Stolas | solomon-stolas-body | stolas/ |
| Orobas | solomon-orobas-body | orobas/ |
| Valac | solomon-valac-body | valac/ |
| Andras | solomon-andras-body | andras/ |
| Decarabia | solomon-decarabia-body | decarabia/ |
| Dantalion | solomon-dantalion-body | dantalion/ |

- Pixel art cao 64 px (+ viền 1 px), chân đặt sát đáy, điểm giữa chân nằm giữa ngang hình.
- Nguồn: bảng "Hướng chuyển 2D Isometric" của từng con. `front` lấy ô trên-trái, `back` lấy ô dưới-trái.
  Nhãn hướng trên bảng gốc không khớp với hướng trên màn hình, nên gán theo hình.
- Thiếu file hoặc chưa mặc Body Solomon thì dùng `assets/map/mecha-idle.png`.
