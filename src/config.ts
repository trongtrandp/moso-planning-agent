export const CONFIG = {
  model: "google/gemini-3-flash-preview",
  target: "https://moso.vn",
  seedPaths: [
    "/", // trang chủ — tổng quan
    "/mua-ban-nha-dat", // danh sách/tìm kiếm mua bán
    "/tim-kiem-du-an", // tìm kiếm dự án
    "/moi-gioi-nha-dat", // cổng môi giới
    "/quyen-loi-moi-gioi", // quyền lợi + hoa hồng môi giới
    "/ban-nha-mat-tien-bui-thi-xuan-quan-1-tphcm-8-phong-ngu-gia-78-ty", // chi tiết nhà bán
    "/cho-thue-phong-tro-huong-lo-2-quan-binh-tan-tphcm-1-phong-ngu-gia-35-trieu-j3evk7", // chi tiết cho thuê
    "/the-emerald-golf-view", // chi tiết dự án
    "/tin-tuc-bat-dong-san", // tin tức/wiki
    "/chinh-sach-bao-mat", // chính sách (lộ data thu thập)
    "/tai-ung-dung", // mobile app
  ],
  maxPages: 15,
  // Giới hạn ký tự text mỗi trang khi nạp vào Analyst (kiểm soát token).
  pageCharLimit: 6000,
  paths: { pages: ".cache/pages", agents: ".cache/agents", out: "output" },
} as const;
