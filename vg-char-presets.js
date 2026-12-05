/* Diện mạo nhân vật (Pilot): ảnh 2D vẽ sẵn; độc lập với xuất thân, chỉ số, kỹ năng.
   img = toàn thân nền trong suốt, av = avatar mặt (assets/pilot/). Thêm nhân vật: bỏ 2 ảnh vào assets/pilot/ rồi thêm 1 dòng vào list. */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {};
  function P(id, gender, number, name, desc, color) {
    return { id: id, gender: gender, number: number, style: 'art', name: name, desc: desc,
      img: 'assets/pilot/' + id + '.webp', av: 'assets/pilot/' + id + '_av.webp?v=2', colors: { primary: color, secondary: '#243549', accent: '#d6b778', hair: '#1c1a20', skin: '#e8d3c4' } };
  }
  var list = [
    P('nam_01', 'nam', 1, 'Bạch Y', 'Nam trưởng thành, trường bào trắng giản dị, búi tóc cài trâm. Mộc mạc, thuần hậu.', '#e6e6e6'),
    P('nam_02', 'nam', 2, 'Mặc Vân', 'Nam trưởng thành, giáp vải xanh than thêu sóng mây, ngọc bội, tay đặt chuôi kiếm. Trầm ổn.', '#5a6b80'),
    P('nam_03', 'nam', 3, 'Hàn Kiếm', 'Nam trưởng thành, trường bào xanh thép, hộ uyển da, kiếm đã rút khỏi vỏ. Sắc lạnh.', '#6f9aa0'),
    P('nu_01', 'nu', 1, 'Xích Phiến', 'Nữ trưởng thành, hồng y thêu hạc vàng, tay cầm quạt giấy vẽ mai. Đài các, ung dung.', '#c8553d'),
    P('nu_02', 'nu', 2, 'Thanh Kiếm', 'Nữ trưởng thành, võ phục xanh ngọc khoác áo chàm, hộ uyển da, tay nắm trường kiếm. Quả quyết.', '#7fae98'),
    P('nu_03', 'nu', 3, 'Mặc Long', 'Nữ trưởng thành, cung trang xanh mực thêu rồng vàng, viền đỏ son. Uy nghi, kiêu sa.', '#2f5a55'),
    P('nu_04', 'nu', 4, 'Huyết Nguyệt', 'Nữ trưởng thành, xiêm y đỏ rượu khoác sa tím than, đai đồng chạm hoa. Lạnh lùng, bí ẩn.', '#8e2c3e'),
    P('nu_05', 'nu', 5, 'Băng Hạc', 'Nữ trưởng thành, bạch y lam nhạt thêu hạc, dải lụa mỏng bay quanh người, tay cầm quạt. Thanh khiết.', '#8fa9d6'),
    P('nu_06', 'nu', 6, 'U Lan', 'Nữ trưởng thành, sa y đỏ thẫm phủ lam đen, dải lụa tung bay, ngọc bội xanh. Phiêu dật.', '#5b2a3a'),
    P('nu_07', 'nu', 7, 'Thư Ngọc', 'Nữ trưởng thành, bạch y học giả, đeo kính bạc, tay cầm sách. Điềm tĩnh, uyên bác.', '#c9d2dc')
  ];

  VG.charPresets = {
    version: 2,
    list: list,
    find: function (id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },
    forGender: function (gender) {
      return list.filter(function (preset) { return preset.gender === gender; });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
