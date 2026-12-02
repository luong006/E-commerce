const sections = [
  {
    id: "blindbox",
    number: "01",
    title: "Blindbox",
    type: "Hype2Hand shop · B2C",
    description: "Khám phá hộp sưu tầm còn nguyên niêm phong từ các bộ sưu tập chính hãng.",
    action: "Khám phá Blindbox",
  },
  {
    id: "auctions",
    number: "02",
    title: "Phiên đấu giá",
    type: "Marketplace · C2C",
    description: "Tìm món đồ đã qua sử dụng, xem rõ tình trạng và tham gia phiên đang mở.",
    action: "Xem phiên đấu giá",
  },
];

export default function HomePage() {
  return (
    <main>
      <header className="topbar">
        <a aria-label="Hype2Hand trang chủ" className="wordmark" href="#home">HYPE<span>2</span>HAND</a>
        <nav aria-label="Điều hướng chính" className="navigation">
          <a href="#blindbox">Blindbox</a>
          <a href="#auctions">Đấu giá</a>
          <a href="#seller">Kênh người bán</a>
        </nav>
      </header>

      <section aria-labelledby="hero-title" className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="status-dot" /> NƠI ĐỒ SƯU TẦM TIẾP TỤC HÀNH TRÌNH</p>
          <h1 id="hero-title">Mở hộp.<br /><em>Chuyển tay.</em></h1>
          <p className="hero-description">
            Tìm Blindbox mới niêm phong hoặc săn món đồ sưu tầm tiếp theo qua những phiên đấu giá cộng đồng.
          </p>
          <div className="hero-actions">
            <a className="button button-dark" href="#blindbox">Khám phá cửa hàng <span aria-hidden="true">↗</span></a>
            <a className="text-link" href="#auctions">Đang có gì lên sàn? <span aria-hidden="true">→</span></a>
          </div>
        </div>
        <div aria-label="Minh họa Blindbox và đồ sưu tầm chuyển nhượng" className="hero-art" role="img">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="collectible collectible-box"><span>H2H</span><strong>OPEN<br />THE<br />ODD</strong><small>SEALED SERIES 01</small></div>
          <div className="collectible collectible-tag"><span className="tag-star">✳</span><strong>PRE-LOVED<br />FINDS</strong><small>BID WITH CARE</small></div>
          <span className="art-caption">FIND YOUR NEXT<br />FAVOURITE THING</span>
        </div>
      </section>

      <section aria-label="Chọn hành trình" className="pathways">
        <div className="section-heading">
          <p className="eyebrow">HAI CÁCH KHÁM PHÁ</p>
          <p className="section-note">Chọn một lối đi để bắt đầu.</p>
        </div>
        <div className="pathway-grid">
          {sections.map((section) => (
            <article className="pathway" id={section.id} key={section.id}>
              <div className="pathway-meta"><span>{section.number} / 02</span><span>{section.type}</span></div>
              <h2>{section.title}</h2>
              <p>{section.description}</p>
              <a className="pathway-link" href="#seller">{section.action}<span aria-hidden="true">↗</span></a>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer" id="seller">
        <span>HYPE2HAND © 2026</span>
        <span>COLLECT WITH INTENTION.</span>
        <a href="#home">Bắt đầu bán đồ cũ <span aria-hidden="true">↑</span></a>
      </footer>
    </main>
  );
}