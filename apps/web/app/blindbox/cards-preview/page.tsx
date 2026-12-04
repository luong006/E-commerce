import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Bộ sưu tập Lucky 64 · H2H Mall",
  description: "Thiết kế 64 thẻ may mắn Hype2Hand theo độ hiếm.",
};

const TIERS = [
  { key: "normal", label: "NORMAL", count: 32, percent: "50%", number: "01", title: "Mầm Bình Yên", wish: "Hôm nay, mỗi bước nhỏ của bạn đều đang đưa bạn đến gần điều tốt đẹp.", serial: "N-001", symbol: "✦", palette: "emerald" },
  { key: "rare", label: "RARE", count: 16, percent: "25%", number: "33", title: "Người Gieo Mầm", wish: "Hạt mầm nhỏ nhất cũng mang được cả một khu rừng trong tương lai.", serial: "R-033", symbol: "❖", palette: "sapphire" },
  { key: "legendary", label: "LEGENDARY", count: 8, percent: "12.5%", number: "49", title: "Cầu Vồng Sau Lạnh", wish: "Cầu vồng không giận khi trời lạnh; nó chỉ chờ đúng lúc để xuất hiện.", serial: "L-049", symbol: "☼", palette: "gold" },
  { key: "ultra", label: "ULTRA LEGENDARY", count: 6, percent: "9.375%", number: "57", title: "Phượng Hoàng Nhỏ", wish: "Mỗi lần bắt đầu lại, bạn mang theo cả một phần rực rỡ hơn.", serial: "U-057", symbol: "♛", palette: "violet" },
  { key: "secret", label: "SECRET", count: 2, percent: "3.125%", number: "63", title: "Thánh Thể May Mắn", wish: "May mắn tìm đến người biết trân trọng điều họ đang nhận.", serial: "S-063", symbol: "◈", palette: "obsidian" },
] as const;

export default function BlindboxCardsPreviewPage() {
  return (
    <section className="lucky-page">
      <header className="lucky-heading">
        <Link className="lucky-back" href="/blindbox">← Trở lại H2H Mall</Link>
        <span className="h2h-eyebrow">H2H COLLECTOR SERIES · 2026</span>
        <h1>Lucky 64</h1>
        <p>64 lời chúc nguyên bản · càng hiếm càng sâu sắc · 1 thẻ sau mỗi Blindbox đủ điều kiện</p>
      </header>

      <div className="lucky-rarity-bar" aria-label="Tỷ lệ rơi 64 thẻ">
        {TIERS.map((tier) => (
          <div className={`lucky-rarity-cell lucky-rarity-${tier.key}`} key={tier.key}>
            <span>{tier.label}</span>
            <strong>{tier.percent}</strong>
            <small>{tier.count} thẻ · từ #{tier.number}</small>
          </div>
        ))}
      </div>

      <div className="lucky-gallery">
        {TIERS.map((tier) => (
          <article className={`lucky-card lucky-card-${tier.key}`} key={tier.key}>
            <div className="lucky-card-shadow" />
            <div className="lucky-card-face">
              <div className="lucky-card-foil" />
              <header>
                <span>HYPE2HAND</span>
                <span>{tier.serial}</span>
              </header>
              <div className="lucky-card-orbit" aria-hidden="true">
                <span>{tier.symbol}</span>
              </div>
              <div className="lucky-card-copy">
                <span className="lucky-card-rarity">{tier.label}</span>
                <h2>{tier.title}</h2>
                <p>“{tier.wish}”</p>
              </div>
              <footer>
                <span>{tier.percent} DROP RATE</span>
                <span>{tier.count} / 64</span>
              </footer>
            </div>
          </article>
        ))}
      </div>

      <aside className="lucky-note">
        <strong>LUẬT SƯU TẬP</strong>
        <p>Thiết kế chỉ mang tính preview. Kết quả thẻ thực tế chỉ được cấp bởi backend sau khi đơn thanh toán hợp lệ và không thể đổi hoặc trùng bằng thao tác frontend.</p>
      </aside>
    </section>
  );
}