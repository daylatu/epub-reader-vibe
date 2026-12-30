# Nhã Các — Website Đọc Tiểu Thuyết EPUB

Ứng dụng web đọc tiểu thuyết định dạng `.epub` chạy hoàn toàn trên trình duyệt bằng **Next.js + React + Tailwind CSS**, lưu trữ truyện và tiến độ đọc cục bộ qua **IndexedDB** (miễn phí 100%, không cần cấu hình Database hay API key khi deploy lên Vercel).

## Tính năng chính

- **Tủ truyện cá nhân (Library):**
  - Kéo thả hoặc tải lên nhiều file `.epub` cùng lúc, tự động tách ảnh bìa, mục lục, tên tác giả và các chương truyện.
  - Có sẵn nút **Tải truyện mẫu đọc thử** để trải nghiệm ngay.
  - Phân loại theo trạng thái (*Chưa đọc / Đang đọc / Hoàn thành*), *Yêu thích*, lọc theo thể loại/nhãn, tìm kiếm nhanh, xem dạng lưới bìa sách hoặc danh sách, chỉnh sửa thông tin truyện.
  - **Sao lưu & Đồng bộ thủ công:** Xuất toàn bộ tủ truyện kèm file `.epub` thành 1 tệp `.zip` để chuyển qua điện thoại / trình duyệt khác, hoặc xuất tệp `.json` nhẹ chỉ lưu tiến độ & đánh dấu.
- **Trình đọc tiểu thuyết chuyên sâu:**
  - **2 chế độ đọc linh hoạt:**
    - *Cuộn dọc theo chương* (kiểu web truyện TruyenFull / Tàng Thư Viện).
    - *Lật trang ngang* (kiểu Kindle / sách giấy, hỗ trợ chạm trái/phải, vuốt cảm ứng và phím mũi tên).
  - **5 giao diện màu nền:** Giấy Trắng, Vàng Giấy Cổ (Sepia), Xanh Dịu Mắt, Đêm Dịu, Đen Tuyền (AMOLED).
  - **Tùy chỉnh chữ đầy đủ:** 6 phông chữ tối ưu dấu tiếng Việt (*Lora, Noto Serif, Merriweather, Be Vietnam Pro, Georgia, JetBrains Mono*), cỡ chữ, giãn dòng, khoảng cách đoạn, độ rộng khung đọc, căn trái/căn đều, thụt đầu dòng, làm gọn text converter.
  - **Mục lục phân cấp & Tìm kiếm toàn văn:** Lọc nhanh tên chương trong bộ truyện dài hàng nghìn chương; tìm từ khóa xuyên suốt toàn bộ các chương.
  - **Đánh dấu & Ghi chú:** Nhấp đúp vào đoạn văn bất kỳ hoặc bấm nút Đánh dấu để lưu trích dẫn kèm ghi chú màu sắc.
  - **Nghe đọc truyện (Text-to-Speech):** Đọc bằng giọng nói ngay trên trình duyệt, tự tách đoạn để không bị ngắt giữa chừng, chỉnh tốc độ `0.75x – 2.0x`, chọn giọng đọc, tự động cuộn/lật trang theo câu đang đọc và tự qua chương mới.

---

## 1. Chạy thử trên máy tính (tùy chọn)

Nếu bạn muốn chạy thử ngay trên máy Windows trước khi đẩy lên GitHub:

1. Cài **Node.js LTS** (bạn có thể chạy lệnh sau trong PowerShell hoặc tải từ https://nodejs.org):
   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```
   *(Mở lại cửa sổ Terminal/VS Code sau khi cài xong để nhận lệnh `node` và `npm`.)*

2. Cài thư viện và chạy server phát triển:
   ```powershell
   npm install
   npm run dev
   ```
3. Mở trình duyệt truy cập `http://localhost:3000`.

---

## 2. Đưa dự án lên GitHub

1. Truy cập https://github.com/new và tạo một repository mới (ví dụ tên `epub-novel-reader`, có thể để **Public** hoặc **Private**). **Không** cần tích chọn thêm `README` hay `.gitignore` vì trong project đã có sẵn.
2. Mở Terminal tại thư mục dự án `epub-novel-reader` và cấu hình tên/email Git (nếu máy bạn chưa từng cấu hình):
   ```powershell
   git config user.name "Ten Cua Ban"
   git config user.email "email-github-cua-ban@example.com"
   ```
3. Commit toàn bộ mã nguồn và đẩy lên GitHub (thay `<username>` và `<ten-repo>` bằng thông tin của bạn):
   ```powershell
   git add .
   git commit -m "feat: initial EPUB novel reader web app"
   git branch -M main
   git remote add origin https://github.com/<username>/<ten-repo>.git
   git push -u origin main
   ```

---

## 3. Deploy thành Website lên Vercel (Miễn phí)

1. Truy cập https://vercel.com và bấm **Sign Up / Log In** bằng tài khoản **Continue with GitHub**.
2. Tại trang Dashboard của Vercel, bấm **Add New... -> Project**.
3. Trong mục **Import Git Repository**, tìm repository `epub-novel-reader` bạn vừa đẩy lên và bấm **Import**.
4. Ở màn hình cấu hình:
   - **Framework Preset:** Vercel tự nhận diện **Next.js**.
   - **Build Command / Output Directory:** Giữ nguyên mặc định.
   - **Environment Variables:** Không cần thêm biến môi trường nào.
5. Bấm **Deploy** và đợi khoảng 1–2 phút. Sau khi xong, Vercel sẽ cấp cho bạn đường dẫn website dạng `https://ten-du-an.vercel.app`.

Từ nay, mỗi khi bạn chỉnh sửa code và chạy `git push`, Vercel sẽ tự động build và cập nhật website mới nhất!
