# Quy Tắc Vàng Dự Án Web Đánh Giá CLDV (`qlcldv/form`)

Tài liệu này là **bộ quy tắc bắt buộc** cho mọi AI Agent khi làm việc trên dự án **Web Đánh Giá Chất Lượng Dịch Vụ (CLDV)** chạy trực tiếp trên **GitHub Pages** (`https://qlcldv.github.io/form/`).

---

## 1. Phong Cách Giao Tiếp (Dành Cho Người Không Chuyên Code / Vibecoding)

- **Luôn dùng tiếng Việt ngắn gọn, rõ ràng, dễ hiểu.**
- Tránh lạm dụng thuật ngữ lập trình phức tạp; nếu cần nhắc tới khái niệm kỹ thuật, hãy giải thích kèm ý nghĩa thực tế (ví dụ: *"tách file để web gọn nhẹ, dễ sửa sau này"*).
- Trước khi gộp (merge) bất kỳ thay đổi nào vào nhánh `main` (làm cập nhật web thật), **luôn dừng lại báo cáo kết quả và hỏi người dùng xác nhận**.

---

## 2. Kích Hoạt Quy Trình Chuẩn Trước Khi Sửa Code

- **BẮT BUỘC**: Trước khi sửa, nâng cấp hoặc thêm bất kỳ tính năng nào, luôn đọc và kích hoạt skill **`cldv-orchestrator`** tại `.agents/skills/cldv-orchestrator/SKILL.md`.
- Luôn làm việc trên **nhánh Git riêng** (ví dụ: `feat/...`, `fix/...`, `setup/...`), tuyệt đối không sửa trực tiếp và đẩy thẳng lên nhánh `main` khi chưa kiểm tra và chưa có xác nhận.

---

## 3. Bản Đồ File Dự Án (Sửa Gì Mở File Nào?)

Dự án chạy **thuần HTML/CSS/JS tĩnh trực tiếp trên GitHub Pages** (không dùng npm/webpack/build step). Mọi đường dẫn nạp file trong `index.html` dùng đường dẫn tương đối (`./css/...`, `./js/...`).

### File chính & Tài nguyên cố định
| File | Vai trò | Lưu ý |
| :--- | :--- | :--- |
| `index.html` | Trang mở web chính (`https://qlcldv.github.io/form/`), chứa khung HTML, các ID và nút bấm `onclick` | **KHÔNG đổi tên file** để giữ nguyên đường link web hiện tại |
| `Logo.png`, `Header.jpg`, `1. Bảo vệ chuẩn'.png` | Ảnh logo, ảnh tiêu đề biên bản A4 và ảnh mẫu gốc | **KHÔNG tự ý sửa, ghi đè hoặc xóa** |
| `config.json` *(nếu tồn tại trên `main`)* | File cấu hình đồng bộ từ Trung tâm Quản trị Admin trên GitHub | **KHÔNG tự ý tạo, sửa hoặc ghi đè** bằng tay hay qua script |

### Thư mục `css/` (Nạp đúng thứ tự 01 → 04)
| Thứ tự | File | Phụ trách giao diện nào? |
| :---: | :--- | :--- |
| 1 | `css/01-base-layout.css` | Biến màu `:root`, font chữ, khung trang `.app-container`, thanh Topbar V2, hộp thông tin ĐVKD, thanh tìm kiếm |
| 2 | `css/02-audit-flow.css` | Luồng chấm điểm 5 Khu vực / 7 Chặng, Bản đồ hành trình V2, Chế độ 1 Thẻ tập trung, dòng tiêu chí, Tab 6 Nhân sự & CSVC, thanh đáy FAB |
| 3 | `css/03-admin-modals.css` | Màn hình Đăng nhập, Sảnh khởi tạo (Start Hub), Trung tâm Quản trị Admin (5 tabs), Giỏ hồ sơ ĐVKD, Modal xem ảnh mẫu / khoanh đỏ / chữ ký, Bottom Sheet ghi lỗi, thông báo Toast |
| 4 | `css/04-report-print.css` | Màn hình Xem trước Biên bản A4, bảng KPI, phụ lục ảnh minh chứng phóng to, tối ưu xem A4 trên điện thoại và định dạng In PDF (`@media print`) |

### Thư mục `js/` (Nạp đúng thứ tự 01 → 06 — KHÔNG ĐẢO THỨ TỰ)
| Thứ tự | File | Phụ trách tính năng nào? |
| :---: | :--- | :--- |
| 1 | `js/01-data-storage.js` | Danh sách ĐVKD mặc định, tài khoản mặc định (đã băm SHA-256), biến trạng thái toàn cục, các khóa lưu trữ, hệ thống **IndexedDB**, hàm mã hóa SHA-256, xử lý ngày giờ VN, lưu/đọc ảnh mẫu, hộp thoại xác nhận chung, danh bạ Trưởng ĐVKD & nhân sự |
| 2 | `js/02-auth-admin-github.js` | Đăng nhập, Phân quyền (RBAC), Sảnh khởi tạo (Start Hub), quản lý phiên & bản nháp theo user, Menu tiện ích Mobile, Trung tâm Quản trị Admin (5 tabs: User, Tiêu chí, Cài đặt, ĐVKD, Nhật ký), **Đồng bộ cấu hình qua GitHub API** |
| 3 | `js/03-criteria-stages.js` | Khởi tạo giao diện 5 Khu vực tiêu chí + 13 vị trí bàn, gập/mở nhóm con, tìm kiếm/lọc, đánh dấu đã kiểm tra, chấm nhanh hàng loạt, điều hướng 9 Chặng, **Bản đồ hành trình V2** và **Chế độ 1 Thẻ tập trung** |
| 4 | `js/04-issue-media-sign.js` | **Bottom Sheet ghi nhận lỗi & chụp ảnh**, xem Ảnh mẫu & Lightbox, nén ảnh & đóng dấu Watermark (ĐVKD + ngày giờ), **công cụ vẽ khoanh đỏ/mũi tên trên Canvas** (có Undo), **Chữ ký điện tử** |
| 5 | `js/05-scoring-sync.js` | Chấm điểm tiêu chí (`setRate`), tính điểm tuân thủ động, đồng bộ 2 chiều giữa dòng tiêu chí ↔ Tab 6 (Lỗi CSVC & Nhân sự), **lưu/khôi phục bản nháp (Draft)** và **Giỏ hồ sơ nhiều ĐVKD (Basket)** |
| 6 | `js/06-export-startup.js` | **LUÔN NẠP CUỐI CÙNG**: Export Hub (Bước 4), xuất Excel (`.csv` UTF-8 BOM), sao lưu/nạp JSON Giỏ hồ sơ, copy báo cáo Zalo, xóa nháp/reset, xem trước & in Biên bản A4 PDF, sự kiện khởi động `DOMContentLoaded` và `resize` |

---

## 4. CẤM Đổi Tên Khóa Dữ Liệu Trình Duyệt (Bảo Toàn Dữ Liệu Người Dùng)

Người dùng đang có sẵn bản nháp, giỏ hồ sơ, ảnh mẫu và cấu hình lưu trên trình duyệt. **TUYỆT ĐỐI CẤM đổi tên, xóa hoặc thay đổi cấu trúc không tương thích ngược** đối với toàn bộ các khóa sau:

### IndexedDB
- Tên Database: **`VAB_CLDV_AuditDB_2026`**
- Tên Object Store: **`kv_store`**
- Key bản đồ ảnh mẫu: **`cldv_sample_map_v2026`**
- Key bản nháp (theo user): **`cldv_form_draft_v2026`** (và dạng `cldv_form_draft_v2026_<username>`)
- Key giỏ hồ sơ ĐVKD: **`cldv_unit_basket_v2026`**

### `localStorage`
- **`cldv_users_db_v2026_2`** — Danh sách tài khoản & phân quyền
- **`cldv_active_session_v2026`** — Phiên đăng nhập hiện hành
- **`cldv_custom_criteria_v2026`** — Tiêu chí thêm/sửa/xóa/ẩn nút Mẫu
- **`cldv_sys_settings_v2026`** — Cài đặt thang điểm & cấu hình hệ thống
- **`cldv_custom_units_v2026`** — Danh sách ĐVKD tùy chỉnh
- **`cldv_audit_logs_v2026`** — Nhật ký thao tác Admin
- **`cldv_github_sync_settings_v2026`** — Thiết lập kết nối đồng bộ GitHub
- **`cldv_sample_*`** — Toàn bộ khóa ảnh mẫu theo từng tiêu chí (tương thích ngược)
- **`cldv_unit_directory_v2026`** — Danh bạ Trưởng ĐVKD & lịch sử nhân sự theo đơn vị
- **`cldv_form_draft_v2026`** / **`cldv_unit_basket_v2026`** — Bản dự phòng bản nháp & giỏ hồ sơ

---

## 5. Bảo Mật Repo Public & Quy Chuẩn Kỹ Thuật

1. **Repo là Public (`qlcldv/form`)**:
   - **KHÔNG BAO GIỜ** lưu mật khẩu chữ thuần (plaintext) trong mã nguồn. Mọi mật khẩu mặc định hoặc mật khẩu mới đều phải mã hóa một chiều bằng **SHA-256** (`sha256Hex` / `hashPassword`).
   - **KHÔNG BAO GIỜ** viết cứng (hardcode) hoặc commit GitHub Token (`ghp_...`, `github_pat_...`) vào bất kỳ file nào.
   - **KHÔNG tự ý tạo/ghi đè `config.json`** hay ảnh mẫu (`Logo.png`, `Header.jpg`, `1. Bảo vệ chuẩn'.png`).
2. **Tương thích tuyệt đối GitHub Pages**:
   - Chỉ dùng HTML/CSS/JS thuần, đường dẫn tương đối (`./css/...`, `./js/...`), không dùng ES Module `import/export` nếu làm gãy các hàm `onclick="..."` trong `index.html`.
   - Giữ nguyên toàn bộ `id`, tên hàm `onclick`/`onchange`/`oninput`, và thứ tự nạp 6 file `js/*.js` (đặc biệt `js/06-export-startup.js` luôn đứng cuối).
3. **Kiểm tra trước khi hoàn thành**:
   - Chạy `node --check` trên toàn bộ `js/*.js` phải đạt 0 lỗi cú pháp.
   - Mở chạy thử web trên trình duyệt kiểm tra 0 lỗi console, đăng nhập và các luồng chính hoạt động mượt mà như bản gốc.
