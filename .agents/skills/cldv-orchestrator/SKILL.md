---
name: cldv-orchestrator
description: Điều phối chuẩn mọi yêu cầu sửa hoặc thêm tính năng cho dự án Web Đánh giá CLDV (qlcldv/form). Tự động phân loại công việc theo 3 mức (Nhỏ / Trung bình / Lớn - tự kích hoạt Swarm), bảo vệ Quy tắc vàng trong GEMINI.md và bắt buộc kiểm tra cú pháp JS + chạy thử trình duyệt trước khi đẩy lên GitHub.
---

# CLDV Orchestrator — Quy Trình Điều Phối Chuẩn Cho Dự Án CLDV

Luôn đọc và áp dụng quy trình này trước khi chỉnh sửa bất kỳ file nào của dự án **Web Đánh giá CLDV** (`qlcldv/form`).

## Bước 0: Nạp Quy Tắc Vàng & Đảm Bảo Nhánh Git An Toàn

1. Đọc file `GEMINI.md` ở thư mục gốc để nắm chắc:
   - Bản đồ file (`index.html`, `css/01..04`, `js/01..06`).
   - Danh sách khóa IndexedDB và `localStorage` **CẤM đổi tên**.
   - Quy tắc bảo mật Repo Public (không lưu mật khẩu chữ thuần, không lưu GitHub Token, không tự ý sửa/ghi đè `config.json` hay ảnh mẫu).
2. Kiểm tra nhánh Git hiện tại (`git branch --show-current`):
   - Nếu đang ở `main`, **PHẢI tạo nhánh mới an toàn** (ví dụ: `feat/<ten-ngan>` hoặc `fix/<ten-ngan>`) trước khi sửa bất kỳ file nào.

---

## Bước 1: Tự Động Phân Loại Yêu Cầu Thành 3 Mức

Đánh giá phạm vi công việc theo số lượng file và độ phức tạp, rồi chọn đúng chiến lược thực thi:

### Mức 1 — Nhỏ (Tác động 1–2 file, thay đổi cục bộ)
- **Ví dụ**: Đổi nhãn chữ, tinh chỉnh màu/khoảng cách CSS trong 1 file, sửa 1 lỗi nhỏ hoặc thêm 1 nút tiện ích đơn giản trong 1–2 file.
- **Cách thực hiện**:
  1. Tra bản đồ file trong `GEMINI.md` để mở đúng 1–2 file cần sửa.
  2. Tự thực hiện chỉnh sửa trực tiếp, giữ nguyên `id`, `onclick` và khóa lưu trữ cũ.
  3. Chuyển sang **Bước 2 (Kiểm tra bắt buộc)**.

### Mức 2 — Trung bình (Tác động 3–4 file hoặc liên quan nhiều luồng logic)
- **Ví dụ**: Thêm tùy chọn mới cho Biên bản A4 (chạm `index.html` + `css/04-report-print.css` + `js/06-export-startup.js`), hoặc thêm bộ lọc/tính điểm mới kết nối giữa `js/03-criteria-stages.js` và `js/05-scoring-sync.js`.
- **Cách thực hiện**:
  1. **Pha tra cứu (Model `flash`)**: Gọi `invoke_subagent` với `TypeName: "research"` và `Model: "flash"` để quét nhanh các hàm, `id`, event handler và tác động phụ trên các file liên quan.
  2. **Pha lập trình (Model `pro`)**: Dựa trên báo cáo tra cứu, thực hiện chỉnh sửa bằng model `pro` (nếu agent hiện tại không phải `pro`, có thể ủy quyền worker `self` với `Model: "pro"` khi được phép; nếu đang chạy `pro`, thực hiện trực tiếp).
  3. Chuyển sang **Bước 2 (Kiểm tra bắt buộc)**.

### Mức 3 — Lớn (Tác động từ 5 file trở lên, thiết kế lại giao diện hoặc thêm phân hệ mới)
- **Ví dụ**: Tái thiết kế giao diện đa màn hình, thêm hệ thống báo cáo/biểu đồ mới xuyên suốt nhiều module CSS/JS, hoặc nâng cấp lớn đồng bộ nhiều phần.
- **Cách thực hiện — TỰ ĐỘNG KÍCH HOẠT SWARM (KHÔNG CẦN NGƯỜI DÙNG GÕ `/swarm`)**:
  1. Gọi ngay tool `swarm` với `action: "title"` đặt tên ngắn gọn cho đợt nâng cấp (ví dụ: `"CLDV - Nang cap ..."`) và `action: "add"` để tạo đội worker có **ranh giới file rạch ròi** (không bao giờ để 2 worker cùng sửa 1 file):
     - **Worker `ui-css`**: Chỉ sở hữu các file trong `css/` (`01-base-layout.css`, `02-audit-flow.css`, `03-admin-modals.css`, `04-report-print.css`).
     - **Các Worker JS (chia theo từng file `js/` cụ thể)**:
       - Ví dụ `js-storage-auth` sở hữu `js/01-data-storage.js` và/hoặc `js/02-auth-admin-github.js`.
       - `js-stages-media` sở hữu `js/03-criteria-stages.js` và/hoặc `js/04-issue-media-sign.js`.
       - `js-scoring-export` sở hữu `js/05-scoring-sync.js` và/hoặc `js/06-export-startup.js`.
       - *(Chỉ kích hoạt đúng các worker tương ứng những file cần sửa; nếu cần sửa `index.html`, chỉ định duy nhất 1 worker hoặc điều phối viên sở hữu `index.html` để tránh xung đột).*
     - **Worker `verifier` (chế độ đọc/kiểm thử)**: Độc lập rà soát toàn bộ thay đổi sau khi các worker lập trình báo xong, đối chiếu nghiêm ngặt từng mục trong **Quy tắc vàng `GEMINI.md`** và chạy **Bước 2 (Kiểm tra bắt buộc)**.
  2. Điều phối viên tổng hợp kết quả, xử lý mọi lỗi mà `verifier` phát hiện rồi mới báo cáo cho người dùng.

---

## Bước 2: Kiểm Tra Bắt Buộc Trước Khi Đẩy Lên GitHub (Pre-Push Gate)

**KHÔNG ĐƯỢC bỏ qua bước này ở bất kỳ mức độ nào (Nhỏ / Trung bình / Lớn):**

1. **Kiểm tra cú pháp toàn bộ file JavaScript**:
   ```bash
   for f in js/*.js; do node --check "$f" || exit 1; done
   ```
   Tất cả 6 file `js/*.js` phải vượt qua với **0 lỗi cú pháp**.

2. **Kiểm tra toàn vẹn cấu trúc & Quy tắc vàng `GEMINI.md`**:
   - Đảm bảo `index.html` vẫn nạp đủ 4 file `./css/01..04` và 6 file `./js/01..06` theo đúng thứ tự (`js/06-export-startup.js` **luôn nạp cuối**).
   - Xác nhận không có khóa IndexedDB (`VAB_CLDV_AuditDB_2026`, `kv_store`, `cldv_sample_map_v2026`) hay `localStorage` (`cldv_*`) nào bị đổi tên.
   - Rà soát `git status` và `git diff`:
     - Không có mật khẩu chữ thuần hay GitHub Token (`ghp_`, `github_pat_`) trong diff.
     - Không sửa/tạo/ghi đè `config.json` hoặc các ảnh mẫu (`Logo.png`, `Header.jpg`, `1. Bảo vệ chuẩn'.png`).
     - Không đổi tên file `index.html`.

3. **Kiểm tra giao diện thực tế trên trình duyệt**:
   - Khởi chạy máy chủ tĩnh cục bộ (ví dụ: `python3 -m http.server`) và mở thử trang web trên trình duyệt.
   - Xác nhận:
     - **0 lỗi Console (JavaScript Error / 404 thiếu file CSS/JS)**.
     - Màn hình đăng nhập hiển thị đúng, đăng nhập được vào Sảnh khởi tạo (Start Hub) và vào được giao diện chấm điểm chính hoạt động ổn định.

---

## Bước 3: Báo Cáo Dễ Hiểu & Xin Xác Nhận Trước Khi Gộp Vào `main`

- Trình bày kết quả bằng **tiếng Việt ngắn gọn, dễ hiểu** cho người không chuyên code:
  - Đã làm gì, sửa những file nào (nêu rõ lợi ích/tác dụng).
  - Kết quả kiểm tra cú pháp & chạy thử trên trình duyệt.
  - Tên nhánh Git đang chứa bản mới.
- **Dừng lại hỏi người dùng xác nhận** trước khi gộp (merge) vào nhánh `main` để cập nhật web chính thức trên GitHub Pages.
