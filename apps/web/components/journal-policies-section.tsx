"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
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
    category: "Sneakers · Kiểm định",
    title:
      "Nghệ thuật Legit Check Sneaker: Từ Tem Hộp UV đến Thị Trường Thứ Cấp Việt Nam",
    excerpt:
      "Giải mã 7 điểm kiểm định vật lý giúp đôi giày giới hạn giữ trọn giá trị sưu tầm khi chuyển nhượng C2C.",
    author: "Ban Kiểm Định Hype2Hand",
    readTime: "6 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[0],
    initialViews: 1420,
    initialLikes: 186,
    paragraphs: [
      "Thị trường sneaker thứ cấp tại Việt Nam đang chuyển dịch mạnh mẽ từ mô hình trao đổi tự phát trên mạng xã hội sang các sàn giao dịch tuyển chọn có kiểm định. Khi giá trị một phiên bản collab giới hạn có thể dao động từ vài triệu đến hàng chục triệu đồng, niềm tin không thể chỉ dựa vào ảnh chụp thiếu sáng của người bán.",
      "Tại phòng lab Hype2Hand, quy trình kiểm định vật lý bắt đầu từ tem hộp và mã lô sản xuất dưới đèn UV bước sóng 365nm, sau đó đi sâu vào mật độ đường khâu đế trong (insole stitching), cấu trúc lót gót, độ đàn hồi của bộ đệm và mùi keo nguyên bản đặc trưng của từng nhà máy.",
      "Điểm khác biệt cốt lõi trong thương mại điện tử C2C bền vững nằm ở việc chuẩn hóa tình trạng vật phẩm. Thay vì dùng những cụm từ cảm tính như 'new 99%', mọi sản phẩm đều phải khai báo mã tình trạng (condition_code), phụ kiện đi kèm (included_items) và bảng mô tả khuyết điểm chi tiết (defects_disclosure).",
      "Khi hồ sơ kiểm định được số hóa và gắn với tem niêm phong chống giả, cả người mua lẫn người bán đều được bảo vệ khỏi tranh chấp hậu kiểm — tạo nền tảng cho thanh khoản lành mạnh trong cộng đồng sưu tầm Việt Nam.",
    ],
    keyTakeaways: [
      "Kiểm tra đa tầng: tem hộp UV, chỉ khâu đế trong, cấu trúc midsole và phụ kiện đi kèm.",
      "Chuẩn hóa condition_code và defects_disclosure giúp loại bỏ tranh chấp cảm tính.",
      "Tem niêm phong bảo chứng đi kèm hồ sơ ảnh lưu trữ trên hệ thống trước khi xuất kho.",
    ],
  },
  {
    id: "streetwear-archive-value",
    issueNumber: "NO. 02",
    category: "Streetwear · Archive",
    title:
      "Văn Hóa Streetwear & Archive Fashion: Vì Sao Độ Mới Cần Được Chuẩn Hóa?",
    excerpt:
      "Khi áo khoác collab và phụ kiện giới hạn trở thành tài sản văn hóa, ngôn ngữ mô tả minh bạch quyết định thanh khoản.",
    author: "Minh Khôi · Curatorial Desk",
    readTime: "5 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[1],
    initialViews: 1185,
    initialLikes: 142,
    paragraphs: [
      "Từ những chiếc hoodie box-logo đầu thập niên 2010 đến các mẫu áo khoác kỹ thuật collab hiếm gặp, streetwear tại Hà Nội và TP.HCM đã bước qua giai đoạn chạy theo xu hướng nhất thời để hình thành lớp nhà sưu tầm Archive thực thụ.",
      "Khác với hàng tiêu dùng thông thường, giá trị của trang phục Archive phụ thuộc chặt chẽ vào lịch sử phát hành, tem giặt nguyên bản (wash tag), khóa kéo kim loại khắc chìm và trạng thái bảo quản bề mặt vải. Chỉ một vết rạn in nhỏ hoặc thiếu tag phụ cũng làm thay đổi đáng kể mức định giá.",
      "Trên kênh C2C của Hype2Hand, mọi listing streetwear trước khi hiển thị công khai đều đi qua hàng chờ kiểm duyệt của Moderator. Người bán có trách nhiệm cung cấp ảnh cận cảnh chất liệu và trung thực ghi nhận các dấu hiệu đã qua sử dụng.",
      "Chính sự minh bạch ngay từ khâu niêm yết giúp người sưu tầm tự tin đưa ra mức giá xứng đáng cho những món đồ mang dấu ấn lịch sử, đồng thời hạn chế tối đa tỷ lệ hoàn trả vì sai lệch kỳ vọng.",
    ],
    keyTakeaways: [
      "Wash tag, phông chữ tem cổ và chi tiết kim loại là bộ ba dấu hiệu nhận diện cốt lõi.",
      "Tiền kiểm của Moderator giúp loại bỏ listing thiếu thông tin trước khi lên sàn.",
      "Minh bạch dấu hiệu thời gian (patina) nâng cao uy tín dài hạn của người bán C2C.",
    ],
  },
  {
    id: "blindbox-b2c-transparency",
    issueNumber: "NO. 03",
    category: "Blindbox · B2C Studio",
    title:
      "Tâm Lý Học Sưu Tầm Blindbox & Chuẩn Minh Bạch Tỷ Lệ Secret Tại Việt Nam",
    excerpt:
      "Điều gì khiến khoảnh khắc bóc seal hộp mù trở thành nghi thức cảm xúc — và cách kênh B2C bảo vệ sự công bằng.",
    author: "Lan Phương · Art Toy Culture",
    readTime: "5 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[2],
    initialViews: 1960,
    initialLikes: 274,
    paragraphs: [
      "Sự bùng nổ của Designer Toys và Blindbox trong giới trẻ Việt Nam không đơn thuần là trào lưu mua sắm nhất thời. Đó là sự giao thoa giữa nghệ thuật điêu khắc thu nhỏ, yếu tố bất ngờ có kiểm soát và niềm vui hoàn thiện bộ sưu tập theo từng series.",
      "Tuy nhiên, nỗi lo lớn nhất của người chơi khi mua hộp mù trực tuyến là tình trạng hộp bị cân trọng lượng, bóc seal trước để lọc nhân vật hiếm (Secret) hoặc bán vượt tồn kho trong các đợt mở bán giới hạn.",
      "Mô hình B2C của Hype2Hand giải quyết triệt để điểm nghẽn này bằng 3 cam kết vận hành: niêm yết nguyên seal 100%, công khai bảng tỷ lệ rơi từng nhân vật (1/12 thường, 1/72 hoặc 1/144 Secret) ngay trước bước thanh toán, và khóa giữ chỗ tồn kho 30 phút trong phiên checkout.",
      "Sau khi đơn hàng hoàn tất thanh toán số, người mua có thể kích hoạt trải nghiệm mở hộp trực quan 6 bước để ghi nhận nhân vật vào tủ sưu tầm cá nhân với lịch sử đối soát minh bạch.",
    ],
    keyTakeaways: [
      "Công khai xác suất nhân vật thường và Secret trước khi xác nhận giỏ hàng.",
      "Cơ chế giữ chỗ tồn kho 30 phút ngăn ngừa oversell khi có nhiều người mua cùng lúc.",
      "Hộp nguyên seal B2C đi kèm quy trình đổi mới nếu hư hại ngoại quan khi vận chuyển.",
    ],
  },
  {
    id: "c2c-auction-escrow",
    issueNumber: "NO. 04",
    category: "Đấu giá C2C · Ký quỹ",
    title:
      "Kiến Trúc Đấu Giá C2C Minh Bạch: Chống Thổi Giá & Ký Quỹ Bảo Vệ Người Thắng",
    excerpt:
      "Cơ chế bước giá chuẩn hóa, lịch sử đặt giá ẩn danh theo #sequence và quy trình ký quỹ 48 giờ cho vật phẩm độc bản.",
    author: "Trần Gia Bảo · Auction Ops",
    readTime: "7 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[3],
    initialViews: 1340,
    initialLikes: 165,
    paragraphs: [
      "Đấu giá trực tuyến là phương thức định giá công bằng nhất cho những vật phẩm sưu tầm khan hiếm như máy ảnh phim cổ điển, console retro nguyên hộp hay sneaker sample. Nhưng mô hình đấu giá qua bình luận livestream truyền thống thường thiếu cơ chế bảo vệ dòng tiền và dễ phát sinh 'bom hàng' hoặc quân xanh thổi giá.",
      "Kiến trúc phòng đấu giá C2C tại Hype2Hand áp dụng xác thực tài khoản trước khi tham gia đặt giá, khóa bước giá tối thiểu hợp lệ theo từng phiên và tự động ghi nhận lịch sử đặt giá theo thứ tự #sequence nhằm đảm bảo vừa minh bạch diễn biến giá, vừa bảo vệ danh tính người tham gia.",
      "Ngay khi phiên đấu giá kết thúc với người thắng hợp lệ, khoản thanh toán không chuyển thẳng tới người bán mà được giữ an toàn trong tài khoản ký quỹ (Escrow) của nền tảng.",
      "Người thắng phiên có trọn vẹn 48 giờ kể từ lúc nhận bưu kiện để đối chiếu thực tế với hồ sơ listing ban đầu. Tiền chỉ được giải ngân khi quá trình đối soát hoàn tất không có khiếu nại hợp lệ.",
    ],
    keyTakeaways: [
      "Mỗi lượt bid được kiểm tra tư cách thành viên và bước giá tối thiểu trên server.",
      "Hiển thị lịch sử bid theo #sequence bảo vệ quyền riêng tư của người sưu tầm.",
      "Cơ chế ký quỹ Escrow 48 giờ bảo vệ công bằng cho cả Buyer và Seller C2C.",
    ],
  },
  {
    id: "vn-digital-payments",
    issueNumber: "NO. 05",
    category: "Thanh toán số · Fintech VN",
    title:
      "Thanh Toán Số Việt Nam Trong Thương Mại Sưu Tầm: VietQR, MoMo, VNPay & BNPL",
    excerpt:
      "Hạ tầng thanh toán nội địa giúp tối ưu chuyển đổi B2C tức thì và kiểm soát rủi ro dòng tiền ký quỹ C2C.",
    author: "Hải Đăng · Fintech & E-Commerce",
    readTime: "6 phút đọc",
    publishedAt: "Tháng 03, 2026",
    media: SITE_MEDIA.journals[4],
    initialViews: 1610,
    initialLikes: 209,
    paragraphs: [
      "Trong bối cảnh thương mại điện tử Việt Nam tăng trưởng nhanh, thanh toán số đóng vai trò cầu nối quyết định giữa ý định sưu tầm và giao dịch thành công. Với các đợt phát hành Blindbox giới hạn chỉ giữ tồn kho trong 30 phút, tốc độ xác nhận thanh toán là yếu tố sống còn.",
      "VietQR (Napas 24/7) cho phép người mua quét mã chuyển khoản liên ngân hàng với thông tin đối soát tự động theo mã đơn hàng, gần như loại bỏ sai sót nhập tay. Trong khi đó, ví điện tử MoMo và cổng VNPay mang lại trải nghiệm một chạm quen thuộc cho tệp khách hàng trẻ Gen Z và Millennials.",
      "Đối với các vật phẩm giá trị cao ở phân khúc Sneaker Archive hoặc phiên đấu giá di sản, giải pháp Trả góp 0% / Mua trước trả sau (BNPL) giúp người sưu tầm phân bổ dòng tiền linh hoạt mà người bán vẫn được bảo đảm thanh toán đủ qua quỹ ký quỹ.",
      "Kết hợp linh hoạt giữa thanh toán số tức thì cho đơn B2C, Escrow cho đấu giá C2C và tùy chọn COD có giới hạn mức trần cho phép Hype2Hand phục vụ đa dạng thói quen chi tiêu tại Việt Nam nhưng vẫn giữ kỷ luật an toàn tài chính.",
    ],
    keyTakeaways: [
      "VietQR & Ví điện tử MoMo/VNPay xác nhận tức thì trong cửa sổ giữ tồn kho 30 phút.",
      "BNPL hỗ trợ tiếp cận các vật phẩm sưu tầm giá trị cao mà không gián đoạn dòng tiền.",
      "Thanh toán số tích hợp Escrow là điều kiện tiên quyết cho giao dịch C2C an toàn.",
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
    shortLabel: "Kiểm định 7 bước",
    eyebrow: "BẢO CHỨNG CHÍNH HÃNG",
    title: "Quy trình Kiểm định 7 bước & Bảo mật Giao dịch",
    subtitle:
      "Áp dụng đồng bộ cho Sneakers, Streetwear, Blindbox nguyên seal và các lô đấu giá C2C trước khi bàn giao.",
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
      "Phân tách rõ quyền lợi và điều kiện áp dụng giữa Blindbox B2C nguyên seal và vật phẩm Đấu giá C2C.",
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
    tag: "Hồ sơ & Tiền kiểm",
    title: "Đối chiếu hồ sơ listing & khai báo tình trạng",
    detail:
      "Moderator rà soát tên vật phẩm, danh mục, condition_code, phụ kiện đi kèm (included_items) và defects_disclosure trước khi mở bán hoặc mở phiên đấu giá.",
  },
  {
    step: "02",
    tag: "Bao bì & Seal",
    title: "Kiểm tra nguyên vẹn hộp ngoài & niêm phong",
    detail:
      "Blindbox B2C được xác nhận còn nguyên màng co/seal nhà sản xuất; hộp Sneakers kiểm tra mã lô, phông chữ nhãn hộp và dấu hiệu cạy mở.",
  },
  {
    step: "03",
    tag: "Soi UV & Vật liệu",
    title: "Kiểm định vật lý dưới đèn UV 365nm & kính lúp",
    detail:
      "Đối chiếu mực phản quang UV, mật độ chỉ khâu đế trong Sneakers, wash tag / đường may Streetwear và độ sắc nét khuôn đúc Art Toy.",
  },
  {
    step: "04",
    tag: "Phụ kiện & Serial",
    title: "Xác thực phụ kiện đi kèm & thẻ nhân vật",
    detail:
      "Kiểm đếm dây phụ, dustbag, hóa đơn/COA (nếu có) hoặc thẻ sưu tầm để đảm bảo khớp 100% với cam kết trên trang sản phẩm.",
  },
  {
    step: "05",
    tag: "Khuyết điểm ẩn",
    title: "Công bố minh bạch các dấu hiệu bảo quản",
    detail:
      "Mọi vết xước vi mô, ố đế theo thời gian (aging) hoặc móp góc hộp vận chuyển được chụp cận cảnh và cập nhật công khai.",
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
      "Đơn Blindbox B2C giữ chỗ tồn kho 30 phút khi thanh toán; giao dịch C2C được tạm giữ tiền 48 giờ sau khi nhận hàng để bảo vệ hai phía.",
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

export function JournalAndPoliciesSection() {
  const { activePolicyKey, setActivePolicyKey, notify } = useStore();

  // Always start with deterministic SSR-safe defaults; hydrate from localStorage after mount.
  const [engagement, setEngagement] =
    useState<JournalEngagementState>(INITIAL_ENGAGEMENT);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    null
  );
  const [selectedPolicyTab, setSelectedPolicyTab] =
    useState<PolicyKey>("inspection");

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

  useEffect(() => {
    if (!activePolicyKey) return;
    const frameId = window.requestAnimationFrame(() => {
      setSelectedPolicyTab(activePolicyKey);
      const section = document.getElementById("policies");
      section?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [activePolicyKey]);

  const selectedArticleIndex = useMemo(
    () => JOURNAL_ARTICLES.findIndex((item) => item.id === selectedArticleId),
    [selectedArticleId]
  );

  const selectedArticle =
    selectedArticleIndex >= 0 ? JOURNAL_ARTICLES[selectedArticleIndex] : null;

  const activePolicyMeta = useMemo(
    () =>
      POLICY_TABS.find((tab) => tab.key === selectedPolicyTab) || POLICY_TABS[0],
    [selectedPolicyTab]
  );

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

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* 1. HYPE2HAND EDITORIAL JOURNAL (#journal)                          */}
      {/* ------------------------------------------------------------------ */}
      <section className="h2h-section h2h-section-ivory" id="journal">
        <div className="h2h-container">
          <EditorialReveal>
            <div className="h2h-section-header">
              <div>
                <span className="h2h-eyebrow">
                  HYPE2HAND JOURNAL · 05 CHUYÊN ĐỀ ĐẶC BIỆT
                </span>
                <h2 className="h2h-section-title">
                  Góc Nhìn Văn Hóa Sưu Tầm &amp; Thị Trường Việt Nam
                </h2>
                <p className="h2h-section-subtitle">
                  Chuyên luận chuyên sâu về kiểm định Sneaker, Streetwear Archive,
                  Blindbox B2C minh bạch, Đấu giá C2C ký quỹ và hạ tầng thanh
                  toán số tại Việt Nam.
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
      {/* 2. BẢO CHỨNG KIỂM ĐỊNH & BỘ CHÍNH SÁCH (#policies)                 */}
      {/* ------------------------------------------------------------------ */}
      <section className="h2h-section h2h-section-cream" id="policies">
        <div className="h2h-container">
          <EditorialReveal>
            <div className="h2h-section-header">
              <div>
                <span className="h2h-eyebrow">
                  BẢO CHỨNG HYPE2HAND · CHUẨN MỰC GIAO DỊCH
                </span>
                <h2 className="h2h-section-title">
                  Kiểm Định 7 Bước &amp; Bộ Chính Sách Nền Tảng
                </h2>
                <p className="h2h-section-subtitle">
                  Khung bảo vệ toàn diện cho người mua Blindbox B2C nguyên seal
                  và các nhà sưu tầm giao dịch C2C tại Việt Nam.
                </p>
              </div>

              <button
                type="button"
                className="h2h-btn h2h-btn-outline"
                onClick={() => setActivePolicyKey(selectedPolicyTab)}
              >
                Mở bản tóm tắt nhanh
              </button>
            </div>
          </EditorialReveal>

          {/* Policy Tabs synced with PolicyKey */}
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
                  onClick={() => setSelectedPolicyTab(tab.key)}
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
                <h3
                  className="h2h-serif"
                  style={{
                    margin: "8px 0 6px",
                    fontSize: "clamp(22px, 2.4vw, 30px)",
                    lineHeight: 1.2,
                  }}
                >
                  {activePolicyMeta.title}
                </h3>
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
                      <span className="h2h-badge h2h-badge-new">
                        {item.tag}
                      </span>
                    </div>
                    <h4
                      style={{
                        margin: "4px 0 0",
                        fontSize: "15px",
                        fontWeight: 700,
                        color: "var(--color-obsidian)",
                      }}
                    >
                      {item.title}
                    </h4>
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
                      <h4
                        className="h2h-serif"
                        style={{
                          margin: "10px 0 0",
                          fontSize: "19px",
                          color: "var(--color-obsidian)",
                        }}
                      >
                        {pillar.title}
                      </h4>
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
                    Kênh B2C · Blindbox Nguyên Seal
                  </span>
                  <h4
                    className="h2h-serif"
                    style={{ margin: 0, fontSize: "20px" }}
                  >
                    Quy định Đổi mới &amp; Miễn trừ Bóc Seal
                  </h4>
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
                      <strong>Hỗ trợ đổi mới 1-1:</strong> Áp dụng khi hộp còn
                      nguyên seal nhà sản xuất nhưng bị móp vỡ nghiêm trọng hoặc
                      giao nhầm series (yêu cầu video unbox liên tục từ lúc mở
                      thùng carton).
                    </li>
                    <li>
                      <strong>Lỗi sản xuất bên trong hộp:</strong> Hỗ trợ đối
                      soát phụ kiện thiếu/gãy do nhà sản xuất trong vòng 48 giờ
                      kể từ khi nhận kiện.
                    </li>
                    <li>
                      <strong>Không áp dụng hoàn trả:</strong> Với hộp Blindbox
                      đã bóc seal chỉ vì lý do nhân vật mở ra không trúng mẫu
                      Secret mong muốn.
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
                    Kênh C2C · Auction &amp; Pre-Loved
                  </span>
                  <h4
                    className="h2h-serif"
                    style={{
                      margin: 0,
                      fontSize: "20px",
                      color: "var(--color-ivory)",
                    }}
                  >
                    Hoàn tiền 100% Khi Sai Lệch Kiểm Định
                  </h4>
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
                      <code>condition_code</code> hoặc xuất hiện lỗi ẩn không
                      được khai báo trong <code>defects_disclosure</code>.
                    </li>
                    <li>
                      <strong>Thiếu phụ kiện cam kết:</strong> Tự động giữ lại
                      khoản thanh toán nếu thiếu dây phụ, hộp gốc hoặc thẻ đi
                      kèm ghi trong mục <code>included_items</code>.
                    </li>
                    <li>
                      <strong>Miễn trừ thay đổi ý định:</strong> Giao dịch đấu
                      giá C2C đã chốt thắng hợp lệ và giao đúng mô tả sẽ không
                      hỗ trợ hủy ngang vì lý do đổi ý.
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
                    <h4
                      className="h2h-serif"
                      style={{
                        margin: 0,
                        fontSize: "19px",
                        color: "var(--color-obsidian)",
                      }}
                    >
                      {item.title}
                    </h4>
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

      {/* ------------------------------------------------------------------ */}
      {/* 3. MODAL ĐỌC BÀI EDITORIAL CHI TIẾT (AnimatedModal)                */}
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
