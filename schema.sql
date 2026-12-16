CREATE TABLE IF NOT EXISTS registrations (
  date TEXT PRIMARY KEY,        -- YYYY-MM-DD (mỗi ngày chỉ có một chủ nhà)
  name TEXT NOT NULL,
  thon TEXT NOT NULL,
  area TEXT NOT NULL,
  time TEXT NOT NULL,
  wish TEXT NOT NULL DEFAULT '',  -- mong muốn cần huynh đệ tháo gỡ
  token_hash TEXT NOT NULL,     -- băm của mã bí mật lưu trong trình duyệt chủ nhà, dùng để tự hủy
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS participants (
  date TEXT NOT NULL,           -- buổi TeamGo (trùng registrations.date)
  pkey TEXT NOT NULL,           -- tên chuẩn hóa + số điện thoại, để không đăng ký trùng một buổi
  name TEXT NOT NULL,
  thon TEXT NOT NULL,
  token_hash TEXT NOT NULL,     -- băm mã bí mật trong trình duyệt người đăng ký, dùng để tự hủy
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  phone TEXT NOT NULL DEFAULT '',   -- chỉ Ban tổ chức xem được
  origin TEXT NOT NULL DEFAULT '',  -- địa điểm xuất phát, để sắp xếp xe
  PRIMARY KEY (date, pkey)
);
