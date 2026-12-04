"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AnimatedModal,
  CollectibleCardMotion,
  EditorialReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore, type PolicyKey } from "@/components/store-context";
import { SITE_MEDIA, type MediaAsset } from "@/lib/catalog-media";

const JOURNAL_STORAGE_KEY = "h2h_journal_engagement_v1";

interface JournalArticle {
  id: string;
  issueNumber: string;
  category: string;
  title: string;
  excerpt: string;
  author: string;
  readTime: string;
  publishedAt: string;
  media: MediaAsset;
  paragraphs: string[];
  keyTakeaways: string[];
  initialViews: number;
  initialLikes: number;
}

interface JournalEngagementState {
  followed: boolean;
  views: Record<string, number>;
  likes: Record<string, number>;
  likedIds: string[];
}

const BASE_FOLLOWER_COUNT = 2840;

const JOURNAL_ARTICLES: readonly JournalArticle[] = [
  {
    id: "sneaker-authentication-vn",
    issueNumber: "NO. 01",
    category: "Đồ cũ tuyển chọn · Kiểm định",
    title:
      "Chuẩn Kiểm Định & Khử Khuẩn Đồ Cũ: Từ Phân Hạng Độ Mới Đến Thị Trường Thứ Cấp Việt Nam",
    excerpt:
      "Giải mã quy trình kiểm định 7 bước giúp đồ cũ tuyển chọn — từ sneaker, đồng hồ đến máy ảnh retro — giữ trọn niềm tin khi giao dịch C2C.",
    author: "Ban Kiểm Định Hype2Hand",
    readTime: "6 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[0],
    initialViews: 1420,
    initialLikes: 186,
    paragraphs: [
      "Thị trường đồ cũ sưu tầm tại Việt Nam đang chuyển dịch mạnh mẽ từ mô hình trao đổi tự phát trên mạng xã hội sang các sàn giao dịch tuyển chọn có kiểm định và làm sạch chuyên nghiệp. Khi giá trị một vật phẩm cổ điển hay phiên bản giới hạn nằm ở tình trạng bảo quản, niềm tin không thể chỉ dựa vào ảnh chụp thiếu sáng của người bán.",
      "Tại trạm tuyển chọn Hype2Hand, mọi vật phẩm 2Hand trước khi bước vào vòng đời mới đều trải qua làm sạch siêu âm, khử khuẩn UV-C 365nm/254nm và đối chiếu chi tiết vật lý: tem hộp, mã lô, mật độ đường khâu, cơ cấu máy hoặc dấu hiệu phục chế nguyên bản.",
      "Điểm khác biệt cốt lõi trong thương mại điện tử C2C bền vững nằm ở việc chuẩn hóa tình trạng vật phẩm. Thay vì dùng những cụm từ cảm tính như 'new 99%', mọi sản phẩm đều phải khai báo mã tình trạng (condition_code), phụ kiện đi kèm (included_items) và bảng mô tả khuyết điểm chi tiết (defects_disclosure).",
      "Khi hồ sơ kiểm định được số hóa và gắn với tem niêm phong bảo chứng, cả người mua lẫn người bán đều được bảo vệ khỏi tranh chấp hậu kiểm — tạo nền tảng cho thanh khoản lành mạnh trong cộng đồng sưu tầm đồ cũ Việt Nam.",
    ],
    keyTakeaways: [
      "Kiểm định đa tầng kết hợp vệ sinh siêu âm, khử khuẩn UV-C và soi chi tiết vật liệu.",
      "Chuẩn hóa condition_code và defects_disclosure giúp loại bỏ tranh chấp cảm tính.",
      "Tem niêm phong bảo chứng đi kèm hồ sơ ảnh lưu trữ trên hệ thống trước khi xuất kho.",
    ],
  },
  {
    id: "streetwear-archive-value",
    issueNumber: "NO. 02",
    category: "Tái chế · Upcycled Archive",
    title:
      "Thời Trang Vintage & Phụ Kiện Denim/Da Tái Chế: Vì Sao Độ Mới Cần Được Chuẩn Hóa?",
    excerpt:
      "Khi trang phục 2Hand tuyển chọn và túi da/denim tái sinh trở thành lựa chọn tiêu dùng bền vững, ngôn ngữ phân hạng minh bạch quyết định giá trị.",
    author: "Minh Khôi · Curatorial Desk",
    readTime: "5 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[1],
    initialViews: 1185,
    initialLikes: 142,
    paragraphs: [
      "Từ những chiếc áo khoác vintage đầu thập niên 2010 đến các mẫu túi chắp vá denim và da vụn tái chế, thời trang thứ cấp tại Hà Nội và TP.HCM đã bước qua giai đoạn mua sắm ngẫu hứng để hình thành thế hệ tiêu dùng bền vững có gu thẩm mỹ rõ rệt.",
      "Khác với hàng sản xuất hàng loạt, giá trị của đồ cũ tuyển chọn và sản phẩm upcycled phụ thuộc chặt chẽ vào chất lượng xử lý hậu thu mua: giặt enzyme sinh học, hấp hơi 120°C khử mùi ozone, dưỡng sáp ong tự nhiên cho đồ da và kiểm tra độ bền đường may.",
      "Trên Hype2Hand, nhóm sản phẩm thời trang và phụ kiện tái chế được phân tách rành mạch: các món độc bản giá trị cao đi qua hàng chờ kiểm duyệt Moderator để lên sàn đấu giá C2C, trong khi các lô tuyển chọn đồng đều về chất lượng được phân hạng độ mới (90–99%) để đóng gói thành Blindbox B2C.",
      "Chính sự minh bạch về tỷ lệ chất liệu tái chế (upcycled_ratio) và dấu hiệu thời gian (patina) giúp người mua tự tin đón nhận vòng đời thứ hai của mỗi món đồ mà không còn tâm lý e ngại hàng cũ.",
    ],
    keyTakeaways: [
      "Giặt enzyme, hấp hơi và dưỡng chất liệu tự nhiên đảm bảo tiêu chuẩn vệ sinh cho đồ 2Hand.",
      "Tiền kiểm của Moderator giúp loại bỏ listing C2C thiếu trung thực trước khi lên sàn.",
      "Công khai phân hạng độ mới và tỷ lệ tái chế tạo niềm tin cho mô hình kinh tế tuần hoàn.",
    ],
  },
  {
    id: "blindbox-b2c-transparency",
    issueNumber: "NO. 03",
    category: "Blindbox Đồ Cũ · B2C Studio",
    title:
      "HYPE2HAND RE-LOVED BLIND BOX: Biến Đồ Cũ Tuyển Chọn Thành Trải Nghiệm Mở Hộp Nguyên Seal",
    excerpt:
      "Từ khâu thu mua, vệ sinh khử khuẩn đến đóng hộp HYPE2HAND RE-LOVED BLIND BOX nguyên seal kèm 64 thẻ Lucky 64 minh bạch.",
    author: "Lan Phương · Curatorial & Packaging",
    readTime: "5 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[2],
    initialViews: 1960,
    initialLikes: 274,
    paragraphs: [
      "Blindbox đồ cũ tuyển chọn & tái chế là câu trả lời của Hype2Hand cho bài toán làm mới trải nghiệm mua sắm đồ second-hand. Thay vì bày bán rời rạc từng món đồ cũ nhỏ lẻ như trang sức tái chế, đồ chơi retro, gốm sứ decor hay băng đĩa cổ, chúng tôi tuyển chọn theo 10 danh mục chủ đề rõ ràng.",
      "Mỗi món đồ sau thu mua đều được làm sạch chuyên sâu, khử khuẩn UV-C 99.9%, phân hạng độ mới (Grade A/B, 90%–99%) và công khai thông số upcycled_ratio ngay trên thẻ sản phẩm trước khi đóng gói vào hộp bao bì tiêu chuẩn HYPE2HAND RE-LOVED BLIND BOX.",
      "Kênh B2C cam kết niêm phong nguyên seal tại xưởng đóng gói Hype2Hand sau kiểm định, công khai đầy đủ randomness_disclosure và khóa giữ chỗ tồn kho 30 phút trong phiên checkout VietQR hoặc COD để chống bán vượt tồn kho.",
      "Sau khi đơn hàng hoàn tất thanh toán hợp lệ, backend tự động cấp phát ngẫu nhiên 1 thẻ sưu tầm trong bộ Lucky 64 kèm lời chúc nguyên bản theo 5 bậc độ hiếm, đồng bộ ngay vào Phòng Mở Hộp 6 giai đoạn và Dashboard cá nhân của người mua.",
    ],
    keyTakeaways: [
      "10 danh mục đồ cũ & tái chế được vệ sinh khử khuẩn UV-C và phân hạng độ mới rõ ràng.",
      "Đóng gói nguyên seal chuẩn bao bì HYPE2HAND RE-LOVED BLIND BOX, giữ tồn kho 30 phút.",
      "Mỗi hộp đã thanh toán nhận thêm thẻ sưu tầm Lucky 64 do server cấp phát chống gian lận.",
    ],
  },
  {
    id: "c2c-auction-escrow",
    issueNumber: "NO. 04",
    category: "Đấu giá Đồ Cũ C2C · Ký quỹ",
    title:
      "Kiến Trúc Đấu Giá Đồ Cũ C2C Minh Bạch: Chống Thổi Giá & Ký Quỹ Bảo Vệ Người Thắng",
    excerpt:
      "Cơ chế bước giá chuẩn hóa, lịch sử đặt giá ẩn danh theo #sequence và quy trình ký quỹ 48 giờ cho vật phẩm đồ cũ độc bản.",
    author: "Trần Gia Bảo · Auction Ops",
    readTime: "7 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[3],
    initialViews: 1340,
    initialLikes: 165,
    paragraphs: [
      "Đấu giá trực tuyến là phương thức định giá công bằng nhất cho những món đồ cũ sưu tầm độc bản như máy ảnh phim Pentax cổ điển, máy chơi game handheld retro, đồng hồ cơ Seiko hay phụ kiện archive. Nhưng mô hình đấu giá qua bình luận livestream truyền thống thường thiếu cơ chế bảo vệ dòng tiền và dễ phát sinh 'bom hàng' hoặc quân xanh thổi giá.",
      "Kiến trúc phòng đấu giá đồ cũ C2C tại Hype2Hand áp dụng xác thực tài khoản trước khi tham gia đặt giá, khóa bước giá tối thiểu hợp lệ theo từng phiên và tự động ghi nhận lịch sử đặt giá theo thứ tự #sequence nhằm đảm bảo vừa minh bạch diễn biến giá, vừa bảo vệ danh tính người tham gia.",
      "Ngay khi phiên đấu giá kết thúc với người thắng hợp lệ, khoản thanh toán không chuyển thẳng tới người bán mà được giữ an toàn trong tài khoản ký quỹ (Escrow) của nền tảng.",
      "Người thắng phiên có trọn vẹn 48 giờ kể từ lúc nhận bưu kiện để đối chiếu thực tế với hồ sơ listing ban đầu. Tiền chỉ được giải ngân khi quá trình đối soát hoàn tất không có khiếu nại hợp lệ.",
    ],
    keyTakeaways: [
      "Mỗi lượt bid được kiểm tra tư cách thành viên và bước giá tối thiểu trên server.",
      "Hiển thị lịch sử bid theo #sequence bảo vệ quyền riêng tư của người sưu tầm.",
      "Cơ chế ký quỹ Escrow 48 giờ bảo vệ công bằng cho cả Buyer và Seller đồ cũ C2C.",
    ],
  },
  {
    id: "vn-digital-payments",
    issueNumber: "NO. 05",
    category: "Thanh toán số · Fintech VN",
    title:
      "Thanh Toán VietQR & COD Trong Thương Mại Đồ Cũ: Tối Ưu B2C & Ký Quỹ C2C",
    excerpt:
      "Hạ tầng thanh toán nội địa giúp xác nhận đơn Blindbox B2C tức thì trong cửa sổ 30 phút và kiểm soát rủi ro dòng tiền ký quỹ C2C.",
    author: "Hải Đăng · Fintech & E-Commerce",
    readTime: "6 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[4],
    initialViews: 1610,
    initialLikes: 209,
    paragraphs: [
      "Trong thương mại sưu tầm và đồ cũ tuyển chọn tại Việt Nam, tốc độ đối soát thanh toán quyết định trải nghiệm giữ hàng. Với các hộp Blindbox đồ cũ tái chế số lượng giới hạn chỉ giữ chỗ tồn kho trong 30 phút, người mua cần quy trình checkout gọn nhẹ nhưng chính xác tuyệt đối.",
      "VietQR chuyển khoản liên ngân hàng cho phép người mua quét mã thanh toán với nội dung đối soát tự động theo mã đơn hàng, kích hoạt ngay trạng thái đã thanh toán để mở hộp và nhận thẻ sưu tầm Lucky 64 trên hệ thống.",
      "Song song đó, tùy chọn Thanh toán khi nhận hàng (COD) mang lại sự an tâm quen thuộc cho người mua mới trải nghiệm sàn đồ cũ B2C lần đầu, trong khi các giao dịch đấu giá đồ cũ C2C giá trị cao được bảo vệ bởi cơ chế tạm giữ dòng tiền Escrow 48 giờ.",
      "Kết hợp linh hoạt giữa VietQR tức thì, COD có kiểm soát cho B2C và Escrow cho đấu giá C2C giúp Hype2Hand phục vụ đa dạng thói quen chi tiêu tại Việt Nam nhưng vẫn giữ kỷ luật an toàn tài chính.",
    ],
    keyTakeaways: [
      "VietQR xác nhận tức thì trong cửa sổ giữ tồn kho 30 phút và cấp thẻ sưu tầm ngay sau thanh toán.",
      "Tùy chọn COD minh bạch trên kênh Blindbox B2C phù hợp thói quen mua sắm nội địa.",
      "Cơ chế Escrow bảo vệ dòng tiền cho giao dịch đấu giá đồ cũ C2C giá trị cao.",
    ],
  },
];

const INITIAL_ENGAGEMENT: JournalEngagementState = {
  followed: false,
  views: Object.fromEntries(
    JOURNAL_ARTICLES.map((article) => [article.id, article.initialViews])
  ),
  likes: Object.fromEntries(
    JOURNAL_ARTICLES.map((article) => [article.id, article.initialLikes])
  ),
  likedIds: [],
};

interface PolicyTabMeta {
  key: PolicyKey;
  shortLabel: string;
  eyebrow: string;
  title: string;
  subtitle: string;
}

const POLICY_TABS: readonly PolicyTabMeta[] = [
  {
    key: "inspection",
    shortLabel: "Kiểm định & Khử khuẩn",
    eyebrow: "BẢO CHỨNG CHẤT LƯỢNG",
    title: "Quy trình Kiểm định 7 bước, Khử khuẩn & Bảo mật Giao dịch",
    subtitle:
      "Áp dụng đồng bộ cho Blindbox đồ cũ tuyển chọn & tái chế B2C (HYPE2HAND RE-LOVED BLIND BOX) và các lô đấu giá đồ cũ C2C trước khi bàn giao.",
  },
  {
    key: "privacy",
    shortLabel: "Bảo mật Dữ liệu",
    eyebrow: "QUYỀN RIÊNG TƯ THÀNH VIÊN",
    title: "Chính sách Bảo mật Dữ liệu Người dùng",
    subtitle:
      "Bảo vệ danh tính nhà sưu tầm, thông tin vận chuyển và lịch sử đặt giá theo chuẩn bảo mật hiện hành.",
  },
  {
    key: "returns",
    shortLabel: "Đổi trả & Hoàn tiền",
    eyebrow: "MINH BẠCH B2C & C2C",
    title: "Chính sách Đổi trả & Hoàn tiền",
    subtitle:
      "Phân tách rõ quyền lợi và điều kiện áp dụng giữa Blindbox đồ cũ tuyển chọn & tái chế B2C và Đấu giá đồ cũ C2C.",
  },
  {
    key: "disputes",
    shortLabel: "Tranh chấp & Ký quỹ",
    eyebrow: "CƠ CHẾ ESCROW 48 GIỜ",
    title: "Quy tắc Giải quyết Tranh chấp & Ký quỹ C2C",
    subtitle:
      "Tạm giữ dòng tiền an toàn và đối soát công bằng bởi đội ngũ Moderator độc lập.",
  },
];

const INSPECTION_STEPS = [
  {
    step: "01",
    tag: "Thu mua & Tiền kiểm",
    title: "Tuyển chọn đồ cũ & đối chiếu hồ sơ tình trạng",
    detail:
      "Đội ngũ tuyển chọn đánh giá nguồn gốc đồ cũ/tái chế B2C và Moderator rà soát condition_code, included_items, defects_disclosure của listing C2C trước khi lên sàn.",
  },
  {
    step: "02",
    tag: "Vệ sinh & Khử khuẩn",
    title: "Làm sạch chuyên sâu & khử khuẩn UV-C 99.9%",
    detail:
      "Tùy chất liệu (siêu âm kim loại/đồng hồ, giặt enzyme trang phục vintage, lau cồn IPA bo mạch, dưỡng sáp đồ da/denim tái chế) đều được vệ sinh, khử mùi và tiệt trùng UV-C.",
  },
  {
    step: "03",
    tag: "Phân hạng & Tái chế",
    title: "Chấm điểm độ mới & công khai tỷ lệ tái chế",
    detail:
      "Mỗi lô Blindbox B2C được phân hạng độ mới (condition_grade 90%–99%) và công khai thông số sanitization, upcycled_ratio trong randomness_disclosure.",
  },
  {
    step: "04",
    tag: "Bao bì & Seal",
    title: "Đóng gói nguyên seal HYPE2HAND RE-LOVED BLIND BOX",
    detail:
      "Đồ cũ B2C sau kiểm định được đóng gói lại nguyên seal kèm thẻ Lucky 64; sản phẩm C2C được kiểm tra phụ kiện và niêm phong trước khi giao nhận.",
  },
  {
    step: "05",
    tag: "Khuyết điểm ẩn",
    title: "Công bố minh bạch dấu hiệu thời gian",
    detail:
      "Mọi vết xước vi mô, patina tự nhiên của đồ cổ điển hoặc dấu hiệu tái chế thủ công đều được chụp cận cảnh và công bố rõ ràng.",
  },
  {
    step: "06",
    tag: "Niêm phong bảo chứng",
    title: "Gắn tem bảo chứng Hype2Hand & lưu ảnh đối soát",
    detail:
      "Vật phẩm đạt chuẩn được gắn tem chống tháo gỡ mang mã tham chiếu riêng và lưu ảnh đóng gói vào nhật ký đơn hàng.",
  },
  {
    step: "07",
    tag: "Bảo mật giao dịch",
    title: "Khóa tồn kho 30 phút (B2C) & Ký quỹ Escrow (C2C)",
    detail:
      "Đơn Blindbox đồ cũ B2C giữ chỗ tồn kho 30 phút khi thanh toán VietQR/COD; giao dịch đấu giá đồ cũ C2C được tạm giữ tiền 48 giờ sau khi nhận hàng.",
  },
] as const;

const PRIVACY_PILLARS = [
  {
    badge: "Xác thực & Phiên",
    title: "Bảo vệ tài khoản & Bearer Token",
    points: [
      "Mật khẩu được băm một chiều trước khi lưu trữ, không lưu dưới dạng văn bản thuần.",
      "Phiên đăng nhập sử dụng Bearer Token có thời hạn và có thể thu hồi tức thì khi người dùng đăng xuất.",
    ],
  },
  {
    badge: "Đấu giá Ẩn danh",
    title: "Hiển thị lịch sử bid theo #sequence",
    points: [
      "Trên bảng diễn biến đấu giá công khai, người tham gia được định danh theo số thứ tự phiên (#sequence), không lộ email hay số điện thoại.",
      "Chỉ người thắng phiên và hệ thống vận hành mới được cấp quyền truy cập thông tin bàn giao cần thiết.",
    ],
  },
  {
    badge: "Dữ liệu Giao nhận",
    title: "Giới hạn mục đích xử lý địa chỉ",
    points: [
      "Họ tên, số điện thoại và địa chỉ nhận hàng chỉ phục vụ đóng gói, tạo vận đơn và đối soát khiếu nại vận chuyển.",
      "Không chia sẻ, mua bán dữ liệu thành viên cho bên thứ ba ngoài đơn vị vận chuyển và cổng thanh toán được chỉ định.",
    ],
  },
  {
    badge: "Tuân thủ Pháp lý",
    title: "Quyền kiểm soát dữ liệu cá nhân",
    points: [
      "Tuân thủ nguyên tắc bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP tại Việt Nam.",
      "Thành viên có quyền yêu cầu kiểm tra, cập nhật hoặc đóng tài khoản thông qua bộ phận hỗ trợ Hype2Hand.",
    ],
  },
] as const;

const DISPUTE_TIMELINE = [
  {
    phase: "Bước 01 · Tạm giữ Escrow",
    title: "Thanh toán được khóa an toàn trên nền tảng",
    desc: "Sau khi người mua thắng đấu giá hoặc chốt đơn C2C và thanh toán qua VietQR/MoMo/VNPay/BNPL, khoản tiền được giữ tại quỹ Escrow, chưa giải ngân ngay cho Seller.",
  },
  {
    phase: "Bước 02 · Cửa sổ 48 Giờ",
    title: "Mở hộp có video quay liền mạch khi nhận hàng",
    desc: "Trong vòng 48 giờ kể từ thời điểm bưu kiện giao thành công, Buyer kiểm tra ngoại quan, tem niêm phong và đối chiếu với hồ sơ listing đã duyệt.",
  },
  {
    phase: "Bước 03 · Phân xử Moderator",
    title: "Đối chiếu chứng cứ độc lập từ 2 phía",
    desc: "Nếu phát sinh khiếu nại sai lệch condition_code hoặc thiếu phụ kiện, Moderator đối chiếu video unbox của Buyer với ảnh kiểm định và log đóng gói ban đầu.",
  },
  {
    phase: "Bước 04 · Quyết định & Chế tài",
    title: "Hoàn tiền 100% hoặc giải ngân kèm xử lý vi phạm",
    desc: "Trường hợp Seller mô tả sai sự thật, hệ thống hoàn tiền từ Escrow cho Buyer. Tài khoản gian lận hoặc cố tình tráo hàng sẽ bị đình chỉ vĩnh viễn.",
  },
] as const;

function formatCount(value: number): string {
  return String(Math.max(0, Math.floor(value))).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    "."
  );
}

function parseStoredEngagement(raw: string | null): JournalEngagementState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<JournalEngagementState>;
    const views: Record<string, number> = { ...INITIAL_ENGAGEMENT.views };
    const likes: Record<string, number> = { ...INITIAL_ENGAGEMENT.likes };

    if (parsed.views && typeof parsed.views === "object") {
      for (const article of JOURNAL_ARTICLES) {
        const val = parsed.views[article.id];
        if (typeof val === "number" && Number.isFinite(val) && val >= article.initialViews) {
          views[article.id] = Math.floor(val);
        }
      }
    }

    if (parsed.likes && typeof parsed.likes === "object") {
      for (const article of JOURNAL_ARTICLES) {
        const val = parsed.likes[article.id];
        if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
          likes[article.id] = Math.floor(val);
        }
      }
    }

    const validIds = new Set(JOURNAL_ARTICLES.map((a) => a.id));
    const likedIds = Array.isArray(parsed.likedIds)
      ? parsed.likedIds.filter(
          (id): id is string => typeof id === "string" && validIds.has(id)
        )
      : [];

    return {
      followed: Boolean(parsed.followed),
      views,
      likes,
      likedIds,
    };
  } catch {
    return null;
  }
}

function persistEngagement(state: JournalEngagementState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export interface JournalPageViewProps {
  headingLevel?: "h1" | "h2";
}

export function JournalPageView({
  headingLevel = "h1",
}: JournalPageViewProps = {}) {
  const { notify } = useStore();

  // Always start with deterministic SSR-safe defaults; hydrate from localStorage after mount.
  const [engagement, setEngagement] =
    useState<JournalEngagementState>(INITIAL_ENGAGEMENT);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const stored = parseStoredEngagement(
        window.localStorage.getItem(JOURNAL_STORAGE_KEY)
      );
      if (stored) {
        setEngagement(stored);
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  const selectedArticleIndex = useMemo(
    () => JOURNAL_ARTICLES.findIndex((item) => item.id === selectedArticleId),
    [selectedArticleId]
  );

  const selectedArticle =
    selectedArticleIndex >= 0 ? JOURNAL_ARTICLES[selectedArticleIndex] : null;

  const followerDisplayCount =
    BASE_FOLLOWER_COUNT + (engagement.followed ? 1 : 0);

  function openArticle(article: JournalArticle) {
    setSelectedArticleId(article.id);
    setEngagement((prev) => {
      const next: JournalEngagementState = {
        ...prev,
        views: {
          ...prev.views,
          [article.id]: (prev.views[article.id] ?? article.initialViews) + 1,
        },
      };
      persistEngagement(next);
      return next;
    });
  }

  function toggleLike(articleId: string) {
    setEngagement((prev) => {
      const alreadyLiked = prev.likedIds.includes(articleId);
      const currentLikes = prev.likes[articleId] ?? 0;
      const next: JournalEngagementState = {
        ...prev,
        likedIds: alreadyLiked
          ? prev.likedIds.filter((id) => id !== articleId)
          : [...prev.likedIds, articleId],
        likes: {
          ...prev.likes,
          [articleId]: alreadyLiked
            ? Math.max(0, currentLikes - 1)
            : currentLikes + 1,
        },
      };
      persistEngagement(next);
      return next;
    });
  }

  function toggleFollowJournal() {
    const nextFollowed = !engagement.followed;
    setEngagement((prev) => {
      const next: JournalEngagementState = {
        ...prev,
        followed: nextFollowed,
      };
      persistEngagement(next);
      return next;
    });
    notify(
      nextFollowed ? "success" : "info",
      nextFollowed
        ? "Đã theo dõi Hype2Hand Journal — Bạn sẽ nhận cập nhật số tạp chí mới."
        : "Đã bỏ theo dõi Hype2Hand Journal."
    );
  }

  const leadArticle = JOURNAL_ARTICLES[0];
  const secondaryArticles = JOURNAL_ARTICLES.slice(1);
  const TitleTag = headingLevel;

  return (
    <>
      <section className="h2h-section h2h-section-ivory" id="journal">
        <div className="h2h-container">
          <EditorialReveal>
            <div className="h2h-section-header">
              <div>
                <span className="h2h-eyebrow">
                  HYPE2HAND JOURNAL · 05 CHUYÊN ĐỀ ĐẶC BIỆT
                </span>
                <TitleTag className="h2h-section-title">
                  Góc Nhìn Văn Hóa Sưu Tầm &amp; Thị Trường Việt Nam
                </TitleTag>
                <p className="h2h-section-subtitle">
                  Chuyên luận chuyên sâu về kiểm định &amp; khử khuẩn đồ cũ tuyển chọn,
                  thời trang tái chế, Blindbox B2C nguyên seal, Đấu giá đồ cũ C2C ký
                  quỹ và hạ tầng thanh toán số tại Việt Nam.
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    padding: "8px 14px",
                    borderRadius: "var(--radius-pill)",
                    border: "1px solid var(--color-sand)",
                    background: "var(--color-warm-cream)",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "var(--color-deep-brown)",
                  }}
                >
                  {formatCount(followerDisplayCount)} người theo dõi
                </div>

                <LuxuryButtonMotion>
                  <button
                    type="button"
                    className={`h2h-btn ${
                      engagement.followed
                        ? "h2h-btn-champagne"
                        : "h2h-btn-obsidian"
                    }`}
                    onClick={toggleFollowJournal}
                    aria-pressed={engagement.followed}
                  >
                    {engagement.followed
                      ? "✓ Đang theo dõi Journal"
                      : "+ Theo dõi Hype2Hand Journal"}
                  </button>
                </LuxuryButtonMotion>
              </div>
            </div>
          </EditorialReveal>

          {/* Lead Editorial Feature (Article 01) */}
          <EditorialReveal delay={0.05}>
            <CollectibleCardMotion>
              <article
                className="h2h-card"
                style={{
                  marginBottom: "var(--space-24)",
                  background: "var(--color-warm-cream)",
                }}
              >
                <div className="h2h-grid-2" style={{ gap: 0 }}>
                  <div
                    style={{
                      position: "relative",
                      minHeight: "340px",
                      background: "var(--color-obsidian)",
                      overflow: "hidden",
                    }}
                  >
                    <Image
                      src={leadArticle.media.src}
                      alt={leadArticle.media.alt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      style={{ objectFit: "cover" }}
                    />
                    <span
                      className="h2h-badge h2h-badge-limited"
                      style={{
                        position: "absolute",
                        top: "16px",
                        left: "16px",
                        background: "rgba(20, 17, 15, 0.84)",
                        color: "var(--color-champagne)",
                        borderColor: "rgba(182, 152, 115, 0.55)",
                      }}
                    >
                      {leadArticle.issueNumber} · TIÊU ĐIỂM
                    </span>
                  </div>

                  <div
                    className="h2h-card-body"
                    style={{
                      padding: "clamp(24px, 3vw, 40px)",
                      justifyContent: "space-between",
                      gap: "16px",
                    }}
                  >
                    <div style={{ display: "grid", gap: "12px" }}>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                        }}
                      >
                        <span className="h2h-eyebrow">
                          {leadArticle.category}
                        </span>
                        <span
                          style={{
                            fontSize: "12px",
                            color: "var(--color-taupe)",
                          }}
                        >
                          {leadArticle.readTime} · {leadArticle.publishedAt}
                        </span>
                      </div>

                      <h3
                        className="h2h-serif"
                        style={{
                          margin: 0,
                          fontSize: "clamp(22px, 2.5vw, 30px)",
                          lineHeight: 1.22,
                          color: "var(--color-obsidian)",
                        }}
                      >
                        {leadArticle.title}
                      </h3>

                      <p
                        style={{
                          margin: 0,
                          fontSize: "15px",
                          lineHeight: 1.65,
                          color: "var(--color-deep-brown)",
                        }}
                      >
                        {leadArticle.excerpt}
                      </p>

                      <p
                        style={{
                          margin: 0,
                          fontSize: "13px",
                          color: "var(--color-taupe)",
                        }}
                      >
                        Tác giả: <strong>{leadArticle.author}</strong>
                      </p>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        paddingTop: "16px",
                        borderTop: "1px solid var(--color-sand)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "var(--color-taupe)",
                          }}
                          title="Lượt xem bài viết"
                        >
                          👁{" "}
                          {formatCount(
                            engagement.views[leadArticle.id] ??
                              leadArticle.initialViews
                          )}{" "}
                          lượt xem
                        </span>

                        <button
                          type="button"
                          className={`h2h-pill ${
                            engagement.likedIds.includes(leadArticle.id)
                              ? "h2h-pill-active"
                              : ""
                          }`}
                          onClick={() => toggleLike(leadArticle.id)}
                          aria-pressed={engagement.likedIds.includes(
                            leadArticle.id
                          )}
                          aria-label={`Thích bài viết ${leadArticle.title}`}
                        >
                          {engagement.likedIds.includes(leadArticle.id)
                            ? "♥"
                            : "♡"}{" "}
                          {formatCount(
                            engagement.likes[leadArticle.id] ??
                              leadArticle.initialLikes
                          )}
                        </button>
                      </div>

                      <LuxuryButtonMotion>
                        <button
                          type="button"
                          className="h2h-btn h2h-btn-obsidian"
                          onClick={() => openArticle(leadArticle)}
                        >
                          Đọc chuyên đề đầy đủ →
                        </button>
                      </LuxuryButtonMotion>
                    </div>
                  </div>
                </div>
              </article>
            </CollectibleCardMotion>
          </EditorialReveal>

          {/* Secondary Editorial Grid (Articles 02 - 05) */}
          <div className="h2h-grid-2">
            {secondaryArticles.map((article, idx) => {
              const isLiked = engagement.likedIds.includes(article.id);
              const viewCount =
                engagement.views[article.id] ?? article.initialViews;
              const likeCount =
                engagement.likes[article.id] ?? article.initialLikes;

              return (
                <EditorialReveal key={article.id} delay={0.05 * (idx + 1)}>
                  <CollectibleCardMotion>
                    <article
                      className="h2h-card"
                      style={{ height: "100%" }}
                    >
                      <div
                        style={{
                          position: "relative",
                          aspectRatio: "16 / 10",
                          background: "var(--color-warm-cream)",
                          overflow: "hidden",
                        }}
                      >
                        <Image
                          src={article.media.src}
                          alt={article.media.alt}
                          fill
                          sizes="(max-width: 768px) 100vw, 50vw"
                          style={{ objectFit: "cover" }}
                        />
                        <span
                          className="h2h-badge h2h-badge-new"
                          style={{
                            position: "absolute",
                            top: "14px",
                            left: "14px",
                            background: "rgba(250, 247, 242, 0.92)",
                          }}
                        >
                          {article.issueNumber}
                        </span>
                      </div>

                      <div
                        className="h2h-card-body"
                        style={{
                          justifyContent: "space-between",
                          gap: "12px",
                        }}
                      >
                        <div style={{ display: "grid", gap: "8px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span className="h2h-eyebrow">
                              {article.category}
                            </span>
                            <span
                              style={{
                                fontSize: "12px",
                                color: "var(--color-taupe)",
                              }}
                            >
                              {article.readTime}
                            </span>
                          </div>

                          <h3
                            className="h2h-serif"
                            style={{
                              margin: 0,
                              fontSize: "21px",
                              lineHeight: 1.28,
                              color: "var(--color-obsidian)",
                            }}
                          >
                            {article.title}
                          </h3>

                          <p
                            style={{
                              margin: 0,
                              fontSize: "14px",
                              lineHeight: 1.6,
                              color: "var(--color-deep-brown)",
                            }}
                          >
                            {article.excerpt}
                          </p>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            paddingTop: "12px",
                            marginTop: "4px",
                            borderTop: "1px solid var(--color-sand)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "var(--color-taupe)",
                              }}
                            >
                              👁 {formatCount(viewCount)}
                            </span>
                            <button
                              type="button"
                              className={`h2h-pill ${
                                isLiked ? "h2h-pill-active" : ""
                              }`}
                              onClick={() => toggleLike(article.id)}
                              aria-pressed={isLiked}
                              aria-label={`Thích bài viết ${article.title}`}
                              style={{ padding: "5px 11px", fontSize: "12px" }}
                            >
                              {isLiked ? "♥" : "♡"} {formatCount(likeCount)}
                            </button>
                          </div>

                          <button
                            type="button"
                            className="h2h-btn h2h-btn-outline"
                            style={{ minHeight: "38px", padding: "8px 16px" }}
                            onClick={() => openArticle(article)}
                          >
                            Đọc bài →
                          </button>
                        </div>
                      </div>
                    </article>
                  </CollectibleCardMotion>
                </EditorialReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* MODAL ĐỌC BÀI EDITORIAL CHI TIẾT (AnimatedModal)                   */}
      {/* ------------------------------------------------------------------ */}
      <AnimatedModal
        open={Boolean(selectedArticle)}
        onClose={() => setSelectedArticleId(null)}
        className="h2h-modal-card h2h-modal-card-wide"
        ariaLabel={selectedArticle?.title || "Bài viết Hype2Hand Journal"}
      >
        {selectedArticle && (
          <div>
            <div className="h2h-modal-header">
              <div>
                <span className="h2h-eyebrow">
                  {selectedArticle.issueNumber} · {selectedArticle.category}
                </span>
                <h2 className="h2h-modal-title">{selectedArticle.title}</h2>
                <p className="h2h-modal-subtitle">
                  {selectedArticle.author} · {selectedArticle.readTime} ·{" "}
                  {selectedArticle.publishedAt}
                </p>
              </div>
              <button
                type="button"
                className="h2h-close-btn"
                onClick={() => setSelectedArticleId(null)}
                aria-label="Đóng bài viết"
              >
                ×
              </button>
            </div>

            <div
              style={{
                position: "relative",
                aspectRatio: "16 / 9",
                marginTop: "var(--space-24)",
                borderRadius: "var(--radius-md)",
                overflow: "hidden",
                border: "1px solid var(--color-sand)",
              }}
            >
              <Image
                src={selectedArticle.media.src}
                alt={selectedArticle.media.alt}
                fill
                sizes="(max-width: 860px) 100vw, 800px"
                style={{ objectFit: "cover" }}
              />
            </div>

            <p
              className="h2h-serif"
              style={{
                margin: "var(--space-24) 0 var(--space-16)",
                fontSize: "19px",
                lineHeight: 1.55,
                fontStyle: "italic",
                color: "var(--color-deep-brown)",
              }}
            >
              {selectedArticle.excerpt}
            </p>

            <div style={{ display: "grid", gap: "14px" }}>
              {selectedArticle.paragraphs.map((paragraph, pIdx) => (
                <p
                  key={pIdx}
                  style={{
                    margin: 0,
                    fontSize: "15px",
                    lineHeight: 1.78,
                    color: "var(--color-obsidian)",
                  }}
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div
              style={{
                marginTop: "var(--space-24)",
                padding: "20px",
                borderRadius: "var(--radius-md)",
                background: "var(--color-warm-cream)",
                border: "1px solid var(--color-sand)",
              }}
            >
              <span className="h2h-eyebrow">ĐIỂM NHẤN CHUYÊN ĐỀ</span>
              <ul
                style={{
                  margin: "10px 0 0",
                  paddingLeft: "18px",
                  display: "grid",
                  gap: "8px",
                  fontSize: "14px",
                  lineHeight: 1.6,
                  color: "var(--color-deep-brown)",
                }}
              >
                {selectedArticle.keyTakeaways.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>

            <div
              style={{
                marginTop: "var(--space-24)",
                paddingTop: "var(--space-16)",
                borderTop: "1px solid var(--color-sand)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "var(--color-taupe)",
                  }}
                >
                  👁{" "}
                  {formatCount(
                    engagement.views[selectedArticle.id] ??
                      selectedArticle.initialViews
                  )}{" "}
                  lượt xem
                </span>

                <button
                  type="button"
                  className={`h2h-pill ${
                    engagement.likedIds.includes(selectedArticle.id)
                      ? "h2h-pill-active"
                      : ""
                  }`}
                  onClick={() => toggleLike(selectedArticle.id)}
                  aria-pressed={engagement.likedIds.includes(
                    selectedArticle.id
                  )}
                >
                  {engagement.likedIds.includes(selectedArticle.id)
                    ? "♥ Đã thích"
                    : "♡ Thích bài viết"}{" "}
                  ({formatCount(
                    engagement.likes[selectedArticle.id] ??
                      selectedArticle.initialLikes
                  )}
                  )
                </button>

                <button
                  type="button"
                  className={`h2h-pill ${
                    engagement.followed ? "h2h-pill-active" : ""
                  }`}
                  onClick={toggleFollowJournal}
                  aria-pressed={engagement.followed}
                >
                  {engagement.followed
                    ? "✓ Đang theo dõi Journal"
                    : "+ Theo dõi Journal"}
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {selectedArticleIndex > 0 && (
                  <button
                    type="button"
                    className="h2h-btn h2h-btn-outline"
                    onClick={() =>
                      openArticle(JOURNAL_ARTICLES[selectedArticleIndex - 1])
                    }
                  >
                    ← Bài trước
                  </button>
                )}
                {selectedArticleIndex < JOURNAL_ARTICLES.length - 1 && (
                  <button
                    type="button"
                    className="h2h-btn h2h-btn-outline"
                    onClick={() =>
                      openArticle(JOURNAL_ARTICLES[selectedArticleIndex + 1])
                    }
                  >
                    Bài tiếp →
                  </button>
                )}
                <button
                  type="button"
                  className="h2h-btn h2h-btn-obsidian"
                  onClick={() => setSelectedArticleId(null)}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatedModal>
    </>
  );
}

export interface PoliciesPageViewProps {
  initialTab?: PolicyKey;
  headingLevel?: "h1" | "h2";
  syncQuery?: boolean;
}

export function PoliciesPageView({
  initialTab = "inspection",
  headingLevel = "h1",
  syncQuery = true,
}: PoliciesPageViewProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [prevInitialTab, setPrevInitialTab] = useState<PolicyKey>(initialTab);
  const [selectedPolicyTab, setSelectedPolicyTab] =
    useState<PolicyKey>(initialTab);

  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setSelectedPolicyTab(initialTab);
  }

  const activePolicyMeta = useMemo(
    () =>
      POLICY_TABS.find((tab) => tab.key === selectedPolicyTab) || POLICY_TABS[0],
    [selectedPolicyTab]
  );

  function handleSelectPolicyTab(tab: PolicyKey) {
    setSelectedPolicyTab(tab);
    if (syncQuery) {
      router.replace(`${pathname}?tab=${tab}`, { scroll: false });
    }
  }

  const TitleTag = headingLevel;

  return (
    <section className="h2h-section h2h-section-cream" id="policies">
      <div className="h2h-container">
        <EditorialReveal>
          <div className="h2h-section-header">
            <div>
              <span className="h2h-eyebrow">
                BẢO CHỨNG HYPE2HAND · CHUẨN MỰC GIAO DỊCH
              </span>
              <TitleTag className="h2h-section-title">
                Kiểm Định 7 Bước &amp; Bộ Chính Sách Nền Tảng
              </TitleTag>
              <p className="h2h-section-subtitle">
                Khung kiểm định, khử khuẩn và bảo vệ toàn diện cho người mua Blindbox
                đồ cũ tuyển chọn &amp; tái chế B2C và các nhà sưu tầm Đấu giá đồ cũ C2C
                tại Việt Nam.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
                alignItems: "center",
              }}
            >
              <Link href="/blindbox" className="h2h-btn h2h-btn-outline">
                Sàn Blindbox →
              </Link>
              <Link href="/auctions" className="h2h-btn h2h-btn-obsidian">
                Sàn Đấu giá →
              </Link>
            </div>
          </div>
        </EditorialReveal>

        {/* Policy Tabs synced with PolicyKey & ?tab=... */}
        <div
          className="h2h-pill-row"
          role="tablist"
          aria-label="Danh mục chính sách Hype2Hand"
          style={{ marginBottom: "var(--space-24)" }}
        >
          {POLICY_TABS.map((tab) => {
            const isSelected = selectedPolicyTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`h2h-pill ${isSelected ? "h2h-pill-active" : ""}`}
                onClick={() => handleSelectPolicyTab(tab.key)}
                style={{ padding: "10px 18px" }}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Active Policy Panel */}
        <div
          role="tabpanel"
          aria-label={activePolicyMeta.title}
          className="h2h-card"
          style={{
            padding: "clamp(24px, 3vw, 36px)",
            background: "var(--color-ivory)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: "16px",
              paddingBottom: "var(--space-24)",
              borderBottom: "1px solid var(--color-sand)",
              marginBottom: "var(--space-24)",
            }}
          >
            <div>
              <span className="h2h-eyebrow">{activePolicyMeta.eyebrow}</span>
              <h2
                className="h2h-serif"
                style={{
                  margin: "8px 0 6px",
                  fontSize: "clamp(22px, 2.4vw, 30px)",
                  lineHeight: 1.2,
                }}
              >
                {activePolicyMeta.title}
              </h2>
              <p
                style={{
                  margin: 0,
                  color: "var(--color-taupe)",
                  fontSize: "14px",
                  maxWidth: "680px",
                }}
              >
                {activePolicyMeta.subtitle}
              </p>
            </div>
            <span className="h2h-badge h2h-badge-limited">
              Áp dụng chính thức 2026
            </span>
          </div>

          {selectedPolicyTab === "inspection" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
                gap: "16px",
              }}
            >
              {INSPECTION_STEPS.map((item) => (
                <div
                  key={item.step}
                  style={{
                    padding: "20px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <span
                      className="h2h-serif"
                      style={{
                        fontSize: "24px",
                        fontWeight: 700,
                        color: "var(--color-champagne)",
                        lineHeight: 1,
                      }}
                    >
                      {item.step}
                    </span>
                    <span className="h2h-badge h2h-badge-new">{item.tag}</span>
                  </div>
                  <h3
                    style={{
                      margin: "4px 0 0",
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "var(--color-obsidian)",
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "13px",
                      lineHeight: 1.6,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          )}

          {selectedPolicyTab === "privacy" && (
            <div className="h2h-grid-2">
              {PRIVACY_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  style={{
                    padding: "22px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                    display: "grid",
                    gap: "10px",
                  }}
                >
                  <div>
                    <span className="h2h-badge h2h-badge-limited">
                      {pillar.badge}
                    </span>
                    <h3
                      className="h2h-serif"
                      style={{
                        margin: "10px 0 0",
                        fontSize: "19px",
                        color: "var(--color-obsidian)",
                      }}
                    >
                      {pillar.title}
                    </h3>
                  </div>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: "18px",
                      display: "grid",
                      gap: "8px",
                      fontSize: "14px",
                      lineHeight: 1.6,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    {pillar.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {selectedPolicyTab === "returns" && (
            <div className="h2h-grid-2">
              <div
                style={{
                  padding: "24px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-warm-cream)",
                  border: "1px solid var(--color-sand)",
                  display: "grid",
                  gap: "12px",
                  alignContent: "start",
                }}
              >
                <span className="h2h-badge h2h-badge-live">
                  Kênh B2C · Blindbox Đồ Cũ &amp; Tái Chế
                </span>
                <h3
                  className="h2h-serif"
                  style={{ margin: 0, fontSize: "20px" }}
                >
                  Quy định Đổi mới &amp; Cam kết Độ mới Hộp Nguyên Seal
                </h3>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: "18px",
                    display: "grid",
                    gap: "10px",
                    fontSize: "14px",
                    lineHeight: 1.65,
                    color: "var(--color-deep-brown)",
                  }}
                >
                  <li>
                    <strong>Hỗ trợ đổi mới 1-1:</strong> Áp dụng khi hộp{" "}
                    <code>HYPE2HAND RE-LOVED BLIND BOX</code> còn nguyên seal nhưng bị
                    móp vỡ nghiêm trọng hoặc giao sai danh mục (yêu cầu video unbox
                    liên tục từ lúc mở thùng carton).
                  </li>
                  <li>
                    <strong>Cam kết kiểm định &amp; vệ sinh:</strong> Hoàn tiền hoặc đổi
                    hộp nếu vật phẩm bên trong sai lệch rõ rệt so với phân hạng{" "}
                    <code>condition_grade</code> hoặc chưa đạt chuẩn khử khuẩn{" "}
                    <code>sanitization</code> trong vòng 48 giờ kể từ khi nhận kiện.
                  </li>
                  <li>
                    <strong>Không áp dụng hoàn trả:</strong> Với hộp Blindbox đã bóc
                    seal chỉ vì lý do món đồ cũ/tái chế hoặc thẻ sưu tầm Lucky 64 mở ra
                    không đúng mẫu mong muốn.
                  </li>
                </ul>
              </div>

              <div
                style={{
                  padding: "24px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-obsidian)",
                  color: "var(--color-ivory)",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  display: "grid",
                  gap: "12px",
                  alignContent: "start",
                }}
              >
                <span
                  className="h2h-badge h2h-badge-limited"
                  style={{
                    color: "var(--color-champagne)",
                    borderColor: "rgba(182, 152, 115, 0.55)",
                  }}
                >
                  Kênh C2C · Đấu giá Đồ Cũ &amp; Pre-Loved
                </span>
                <h3
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "20px",
                    color: "var(--color-ivory)",
                  }}
                >
                  Hoàn tiền 100% Khi Sai Lệch Kiểm Định
                </h3>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: "18px",
                    display: "grid",
                    gap: "10px",
                    fontSize: "14px",
                    lineHeight: 1.65,
                    color: "var(--color-sand)",
                  }}
                >
                  <li>
                    <strong>Sai lệch tình trạng:</strong> Hoàn tiền toàn bộ từ
                    quỹ ký quỹ Escrow nếu thực tế khác với{" "}
                    <code>condition_code</code> hoặc xuất hiện lỗi ẩn không được
                    khai báo trong <code>defects_disclosure</code>.
                  </li>
                  <li>
                    <strong>Thiếu phụ kiện cam kết:</strong> Tự động giữ lại
                    khoản thanh toán nếu thiếu dây phụ, hộp gốc hoặc thẻ đi kèm
                    ghi trong mục <code>included_items</code>.
                  </li>
                  <li>
                    <strong>Miễn trừ thay đổi ý định:</strong> Giao dịch đấu giá
                    C2C đã chốt thắng hợp lệ và giao đúng mô tả sẽ không hỗ trợ
                    hủy ngang vì lý do đổi ý.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {selectedPolicyTab === "disputes" && (
            <div className="h2h-grid-2">
              {DISPUTE_TIMELINE.map((item) => (
                <div
                  key={item.phase}
                  style={{
                    padding: "22px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                    display: "grid",
                    gap: "8px",
                  }}
                >
                  <span className="h2h-eyebrow">{item.phase}</span>
                  <h3
                    className="h2h-serif"
                    style={{
                      margin: 0,
                      fontSize: "19px",
                      color: "var(--color-obsidian)",
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      lineHeight: 1.65,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function JournalAndPoliciesSection() {
  const { activePolicyKey } = useStore();

  return (
    <>
      <JournalPageView headingLevel="h2" />
      <PoliciesPageView
        initialTab={activePolicyKey || "inspection"}
        headingLevel="h2"
        syncQuery={false}
      />
    </>
  );
}
