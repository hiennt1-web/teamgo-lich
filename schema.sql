CREATE TABLE IF NOT EXISTS registrations (
  date TEXT PRIMARY KEY,        -- YYYY-MM-DD (mỗi Chủ nhật tuần 2 và 4 chỉ có một chủ nhà)
  name TEXT NOT NULL,
  thon TEXT NOT NULL,
  area TEXT NOT NULL,
  time TEXT NOT NULL,
  token_hash TEXT NOT NULL,     -- băm của mã bí mật lưu trong trình duyệt chủ nhà, dùng để tự hủy
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
