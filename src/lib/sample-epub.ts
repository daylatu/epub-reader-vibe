import JSZip from "jszip";

const SAMPLE_COVER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#191624"/>
      <stop offset="55%" stop-color="#2D263E"/>
      <stop offset="100%" stop-color="#6E4438"/>
    </linearGradient>
    <radialGradient id="moon" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF5D6"/>
      <stop offset="100%" stop-color="#E7C27D"/>
    </radialGradient>
  </defs>
  <rect width="600" height="900" fill="url(#sky)"/>
  <circle cx="300" cy="240" r="92" fill="url(#moon)" opacity="0.92"/>
  <path d="M0 640 Q140 570 280 630 T600 600 L600 900 L0 900 Z" fill="#17131D"/>
  <path d="M0 710 Q180 660 360 725 T600 700 L600 900 L0 900 Z" fill="#0E0B12"/>
  <rect x="64" y="64" width="472" height="772" fill="none" stroke="#E7C27D" stroke-opacity="0.38" stroke-width="2"/>
  <text x="300" y="425" text-anchor="middle" fill="#F9EED7" font-family="Georgia, serif" font-size="48" font-weight="bold">ĐÊM TRĂNG</text>
  <text x="300" y="485" text-anchor="middle" fill="#E7C27D" font-family="Georgia, serif" font-size="38">PHỐ SÁCH CỔ</text>
  <text x="300" y="555" text-anchor="middle" fill="#D2C5B4" font-family="Georgia, serif" font-size="22">Lâm Mặc</text>
</svg>`;

const SAMPLE_CHAPTERS = [
  {
    id: "ch1",
    file: "chapter1.xhtml",
    title: "Chương 1: Ngọn đèn lồng cuối ngõ",
    body: `
      <h1>Chương 1: Ngọn đèn lồng cuối ngõ</h1>
      <p>Đêm cuối thu, cơn mưa phùn giăng nhẹ trên mái ngói thâm trầm của con phố cổ Tràng An. Dưới ánh đèn đường vàng vọt, hiệu sách Nhã Các vẫn lặng lẽ mở cửa dù đồng hồ đã điểm mười một giờ khuya.</p>
      <p>Lâm Thanh ngồi sau chiếc bàn gỗ lim cũ kỹ, lật giở từng trang giấy ố vàng của một cuốn cổ thư vô danh. Mùi giấy cũ quyện với hương trà ô long nóng tạo nên một thứ yên tĩnh hiếm có giữa lòng thành phố không ngủ.</p>
      <blockquote>"Mỗi cuốn truyện được cất giữ cẩn thận đều mang trong mình một linh hồn riêng. Khi có người đọc thầm tên nhân vật, thế giới trong trang sách liền thức giấc."</blockquote>
      <p>Bỗng nhiên, chiếc chuông đồng treo nơi cửa gỗ khẽ rung lên <em>leng keng</em>. Một cô gái mặc áo choàng màu xanh lam bước vào, trên tay ôm chặt một tập bản thảo bọc vải chàm đã sờn mép.</p>
      <p>— Xin lỗi, tiệm sách giờ này còn nhận tu sửa truyện cũ không? — giọng cô nhẹ như tiếng gió lùa qua rặng trúc.</p>
      <p>Lâm Thanh ngẩng đầu, ánh mắt dừng lại ở dấu ấn mặt trăng khuyết thêu bằng chỉ bạc trên góc vải chàm. Anh khẽ mỉm cười, đặt chén trà xuống:</p>
      <p>— Chỉ cần là truyện còn người muốn đọc, Nhã Các lúc nào cũng sáng đèn.</p>
    `,
  },
  {
    id: "ch2",
    file: "chapter2.xhtml",
    title: "Chương 2: Cuốn sách không có trang kết",
    body: `
      <h1>Chương 2: Cuốn sách không có trang kết</h1>
      <p>Cô gái tự giới thiệu mình tên là Vân Sơ. Cuốn sách cô mang đến không có tựa đề ngoài bìa, chỉ có ba chương mở đầu được chép bằng nét bút mực tím thanh mảnh, còn từ trang thứ tư trở đi toàn bộ đều là giấy trắng.</p>
      <p>— Đây là di vật của ông nội tôi — Vân Sơ nói, ngón tay khẽ chạm lên gáy sách. — Ông từng dặn rằng vào đêm trăng tròn tháng mười, nếu đem cuốn sách tới phố Tràng An, những dòng chữ bị thất lạc sẽ tự hiện ra.</p>
      <p>Lâm Thanh thắp thêm ngọn nến sáp ong đặt cạnh đèn bàn. Dưới ánh sáng ấm áp, anh dùng kính lúp soi kỹ từng sợi giấy. Quả thực, giữa thớ giấy tưởng chừng trống trơn ấy ẩn hiện những đường mực chìm lấp lánh như bụi sao.</p>
      <hr/>
      <p>Anh lấy ra lọ nước chưng cất từ vỏ cây trầm hương, dùng bút lông mềm quét nhẹ một đường ngang trang giấy thứ tư. Chỉ vài giây sau, từng hàng chữ cổ điển từ từ hiện lên rõ mồn một:</p>
      <blockquote>"Trăng soi bóng nước ngàn năm cũ, / Người giữ tàng thư đợi cố nhân."</blockquote>
      <p>Vân Sơ khẽ nín thở. Căn phòng nhỏ bỗng trở nên tĩnh lặng đến mức cả hai có thể nghe thấy tiếng mưa rơi tí tách ngoài hiên.</p>
    `,
  },
  {
    id: "ch3",
    file: "chapter3.xhtml",
    title: "Chương 3: Tầng gác lưu giữ ký ức",
    body: `
      <h1>Chương 3: Tầng gác lưu giữ ký ức</h1>
      <p>Theo chỉ dẫn của những dòng chữ mới hiện, Lâm Thanh dẫn Vân Sơ lên tầng gác gỗ phía trên hiệu sách. Nơi đây xếp kín hàng trăm giá sách cao chạm trần, phân chia theo từng thể loại: từ kiếm hiệp giang hồ, tiên hiệp mây ngàn cho tới những câu chuyện đô thị bình dị.</p>
      <p>Trên chiếc bàn tròn giữa gác là một chiếc hộp gỗ đàn hương khóa bằng mật mã bát quái. Khi Vân Sơ đặt tập bản thảo cạnh chiếc hộp, nắp gỗ tự động bật mở, để lộ một chiếc ấn triện bằng ngọc bích khắc ba chữ <strong>Văn Tâm Các</strong>.</p>
      <p>— Hóa ra câu chuyện này chưa từng bị thất lạc — Lâm Thanh khẽ gật đầu. — Ông của cô chính là người đầu tiên chép lại bộ truyền thuyết của phố sách này năm mươi năm trước.</p>
      <p>Họ cùng nhau ngồi xuống dưới ánh đèn vàng ấm, vừa nhấp ngụm trà sen, vừa đọc tiếp từng chương truyện vừa mới được đánh thức.</p>
    `,
  },
  {
    id: "ch4",
    file: "chapter4.xhtml",
    title: "Chương 4: Bình minh trên trang cuối",
    body: `
      <h1>Chương 4: Bình minh trên trang cuối</h1>
      <p>Khi chương cuối cùng khép lại cũng là lúc màn sương đêm tan dần sau rặng liễu đầu phố. Ánh nắng sớm mai màu hổ phách rọi qua khung cửa sổ kính màu, trải lên mặt bàn gỗ một vệt sáng rực rỡ.</p>
      <p>Vân Sơ cẩn thận cất lại tập bản thảo giờ đây đã trọn vẹn từ đầu tới cuối. Lần đầu tiên sau nhiều năm, cô cảm thấy lòng mình nhẹ nhõm đến thế.</p>
      <p>— Cảm ơn anh, Lâm Thanh. Có lẽ từ hôm nay, tôi sẽ thường xuyên ghé lại đây đọc thêm nhiều cuốn sách khác.</p>
      <p>— Tủ truyện luôn rộng mở — anh đáp, tay đặt lại tấm biển gỗ <em>"Mở cửa"</em> trước hiên nhà. — Và câu chuyện nào cũng xứng đáng có một người đọc kiên nhẫn đi cùng đến trang cuối cùng.</p>
      <p><em>(Hết truyện mẫu — Bạn có thể tải lên các file .epub tiểu thuyết của riêng mình bằng nút Thêm truyện EPUB ở Tủ truyện!)</em></p>
    `,
  },
];

export async function createSampleEpubFile(): Promise<File> {
  const zip = new JSZip();

  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file("OEBPS/images/cover.svg", SAMPLE_COVER_SVG);

  const manifestChapters = SAMPLE_CHAPTERS.map(
    (ch) =>
      `    <item id="${ch.id}" href="${ch.file}" media-type="application/xhtml+xml"/>`
  ).join("\n");

  const spineItems = SAMPLE_CHAPTERS.map(
    (ch) => `    <itemref idref="${ch.id}"/>`
  ).join("\n");

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">nhacac-sample-001</dc:identifier>
    <dc:title>Đêm Trăng Phố Sách Cổ</dc:title>
    <dc:creator>Lâm Mặc</dc:creator>
    <dc:language>vi</dc:language>
    <dc:publisher>Nhã Các Demo Press</dc:publisher>
    <dc:description>Truyện ngắn mẫu đi kèm để bạn trải nghiệm ngay các tính năng đọc cuộn dọc, lật trang, mục lục, đánh dấu đoạn, tìm kiếm toàn văn và nghe đọc giọng nói TTS.</dc:description>
    <meta name="cover" content="cover-img"/>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover-img" href="images/cover.svg" media-type="image/svg+xml" properties="cover-image"/>
${manifestChapters}
  </manifest>
  <spine>
${spineItems}
  </spine>
</package>`
  );

  const navLis = SAMPLE_CHAPTERS.map(
    (ch) => `      <li><a href="${ch.file}">${ch.title}</a></li>`
  ).join("\n");

  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="vi">
<head><title>Mục lục</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Mục lục</h1>
    <ol>
${navLis}
    </ol>
  </nav>
</body>
</html>`
  );

  for (const ch of SAMPLE_CHAPTERS) {
    zip.file(
      `OEBPS/${ch.file}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi">
<head><title>${ch.title}</title></head>
<body>
${ch.body}
</body>
</html>`
    );
  }

  const blob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/epub+zip",
  });

  return new File([blob], "Dem-Trang-Pho-Sach-Co.epub", {
    type: "application/epub+zip",
  });
}
