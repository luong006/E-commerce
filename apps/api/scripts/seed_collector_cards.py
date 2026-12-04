from __future__ import annotations

import os
import sys
from datetime import datetime, timezone

from dotenv import load_dotenv
from sqlalchemy import select
from sqlalchemy.orm import Session

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

import app.db.models  # noqa: F401
from app.db.models.blindbox import CollectorCardSet, CollectorCardTemplate
from app.db.session import get_engine


RARITIES = [
    ("normal", "Normal", 32, 500),
    ("rare", "Rare", 16, 250),
    ("legendary", "Legendary", 8, 125),
    ("ultra_legendary", "Ultra Legendary", 6, 93),
    ("secret", "Secret", 2, 32),
]

TITLES = [
    "Mầm Bình Yên","Ánh Dần Nở","Con Đường Riêng","Tâm Sáng","Nắng Sau Cơn Mưa","Nhịp Tim Nhẹ","Ngọn Gió Mới","Bình Minh Tức Thì","Khoảnh Khắc Tươi","Bản Thân Yên Ổn",
    "Dấu Chân Nhỏ","Điều Tốt Đang Về","Chạm Tay Ước Mơ","Làn Gió Dễ Thương","Cánh Chim Hơi Ấm","Giấc Mơ Thực Dụng","Một Bản Cũ Xinh","Ngày Mới Không Vội","Bông Hoa Kiên Trì","Đèn Trong Tim",
    "Đường Về Quê","Mặt Trời Lạ Lùng","Vì Sao Nhỏ","Nhạc Của Mây","Cá Chép Bản Lĩnh","Màu Xanh Hy Vọng","Dáng Đứng Của Gió","Câu Chuyện Màu Sáng","Túi Tâm Hồn","Tỏa Sáng Tự Tin",
    "Mượn Lại Bình Yên","Rời Bóng Có Nắng","Người Gieo Mầm","Tia Sáng Thần Kỳ","Về Phía Tích Cực","Cuộc Chơi May Mắn","Nắng Dưới Làn Tóc","Thì Ra Mình Đẹp","Cơ Hội Đến Chậm","Giữ Chỗ Cho Mơ",
    "Ngôi Sao Bản Lĩnh","Chìa Khóa Mở Đường","Chuyến Xe Cuối Ngày","Trái Tim Có Bản Đồ","Cánh Cửa Mỏng Manh","Giấc Ngủ Ngọt Ngào","Cầu Vồng Sau Lạnh","Khi Em Dám Tin","Trạng Thái Bình An","Con Sóng Không Lo",
    "Phượng Hoàng Nhỏ","Biên Niên Niềm Tin","Thả Bóng Mình Ra","Sức Mạnh Của Dịu Dàng","Mặt Trăng Dẫn Đường","Người Hóa Ánh Sáng","Ngọn Lửa Tĩnh Lặng","Kho Báu Năm Tháng","Vũ Trụ Đang Lắng Nghe","Tia Chớp Nhẹ Nhàng",
    "Màu Hoàng Hôn","Sự Tái Sinh Của Tâm Hồn","Lời Hẹn Với Chính Mình","Thời Gian Chọn Đúng","Hạt Sương Vĩnh Hằng","Thánh Thể May Mắn","Phúc Hậu Của Lòng Tin","Điều Vĩ Đại Trong Yên Ổn",
]

WISHES = [
    "Hôm nay, mỗi bước nhỏ của bạn đều đang đưa bạn đến gần điều tốt đẹp.","Đừng hoảng sợ với tốc độ của mình; nảy mầm cũng cần thời gian.","Con đường riêng đáng tin vì ở đó dấu chân vẫn còn nguyên vẹn.","Một trái tim dịu lại có thể nhìn thấy điều sáng hơn.","Cơn mưa rồi sẽ qua, còn nắng sẽ nhớ tìm đến bạn.","Nhịp sống chậm lại không nghĩa là bạn đang đứng yên.","Tết này và mọi ngày sau, hãy để gió mới khơi thông đám mây.","Bình minh không hứa điều lớn; nó chỉ hứa bạn có thể bắt đầu lại.","Hãy lưu giữ khoảnh khắc đang ấm và chia nó cho một người.","Bạn không cần hoàn hảo để xứng đáng có một ngày an ổn.",
    "Dấu chân nhỏ hôm nay có thể trở thành con đường lớn mai sau.","Điều tốt đẹp không bao giờ đến muộn; nó đến đúng lúc bạn sẵn sàng.","Ước mơ chỉ cần hai bàn tay cùng tin vào nó.","Lòng tốt là một thứ may mắn luôn mang theo được.","Sự ấm áp không nhất thiết đến từ lửa mà từ cách ta nhìn nhau.","Giấc mơ thực tế cũng là giấc mơ, miễn nó vẫn khiến bạn muốn lớn lên.","Trò chuyện với quá khứ nhưng đừng quên mua vé cho tương lai.","Ngày mới hãy đi nhẹ, để thấy đời vẫn có màu.","Kiên trì là khi hoa nở không làm ầm ĩ mà chỉ tiếp tục sống.","Ngọn đèn trong tim không bao giờ cần thành phố để sáng.",
    "Về nhà trong lòng mình, bạn sẽ không bao giờ lạc.","Mặt trời có thể trễ nhưng ánh sáng chưa từng quên bạn.","Cứ là vì sao nhỏ; trong bóng tối vẫn có người cần bạn lấp lánh.","Mây cũng biết đổi nhạc, vì sao bạn không cho mình một sáng tác mới.","Tính bền bỉ thắng mọi may rủi trong cuộc đời.","Xanh hy vọng không phai chỉ vì một ngày xám.","Gió thổi không báo trước, nhưng dáng đứng có thể dịu dàng.","Mỗi câu chuyện đều đáng kể nếu bạn kể bằng sự chân thật.","Tâm hồn không có túi nhưng luôn chứa đủ điều thân thương.","Tự tin bắt đầu khi bạn thôi xin phép người khác để là chính mình.",
    "Bình yên có thể mượn một lát nhưng phải tự nuôi nó mỗi ngày.","Khi bóng tối rút lui, ánh nắng không ồn ào mà tự tới.","Hạt mầm nhỏ nhất cũng mang được cả một khu rừng.","Tia sáng thần kỳ đôi khi chính là một câu hỏi đúng.","Điều tích cực không hại; nó khiến bạn có thêm đường.","May mắn ủng hộ người không ngần ngại thử lại.","Nắng dưới tóc là cách thế giới nhắc bạn bạn đang được yêu thương.","Bạn đẹp nhất trong khoảnh khắc biết mình đủ.","Cơ hội đôi khi đến chậm vì nó đang chuẩn bị sân khấu đúng.","Mơ vừa đủ xa để thấy, vừa đủ gần để bắt đầu.",
    "Bản lĩnh là phép màu của những người chịu đứng dậy sau rơi.","Chìa khóa của cánh cửa mới có thể nằm trong câu chuyện cũ.","Cuối ngày, nhịp xe vẫn sẽ đưa bạn về một điều đáng trông đợi.","Trái tim có bản đồ riêng; hãy tin các điểm dừng của nó.","Cánh cửa mỏng manh vẫn mở nếu bạn có can đảm gõ.","Giấc ngủ là cách cơ thể ôm lấy những điều chưa thành lời.","Cầu vồng không giận khi trời lạnh; nó chỉ chờ đúng lúc.","Niềm tin bắt đầu khi một người vẫn tin mình sau khi trời tối.","Bình an là trạng thái có thể nuôi, không cần mua.","Con sóng không lo biển mênh mông; nó chỉ đủ sức trong một nhịp.",
    "Phượng hoàng không quay lại nguyên vẹn; nó trở thành một bản thân rực rỡ hơn.","Niềm tin không viết thành kịch bản mà thành từng trang vượt qua.","Khi bạn thả bóng mình ra, thế giới mới thấy bạn là ai.","Dịu dàng cũng là sức mạnh vì nó không đập tan mà giữ lại.","Đêm không đen khi mặt trăng còn nhớ dẫn đường.","Người hóa ánh sáng trước hết đã tự nhận ra mình đang cháy.","Ngọn lửa tĩnh lặng đủ sức nấu chín ước mơ.","Kho báu nằm trong năm tháng bạn không buông.","Vũ trụ lắng nghe nhưng đôi khi mong bạn nói với chính mình trước.","Tia chớp nhanh qua mà để lại một khoảnh khắc không ai quên.",
    "Hoàng hôn không kết thúc, nó chỉ trao cho đêm một lời chào.","Tâm hồn tái sinh mỗi lần bạn chọn tha thứ cho chính mình.","Lời hẹn với mình là lời hứa an toàn nhất.","Thời gian chưa bao giờ sai người; nó chỉ giúp người ta đủ chín.","Hạt sương nhỏ nhưng mang đầy trời mây trong mình.","May mắn gặp người biết giữ trọn điều mình nhận.","Lòng tin có thể gieo phúc, không chỉ mong phước.","Trong yên ổn có những điều vĩ đại đang lớn lên bằng sự bền lâu.",
]


def main() -> int:
    engine = get_engine()
    changed = 0
    with Session(engine) as db:
        card_set = db.execute(select(CollectorCardSet).where(CollectorCardSet.slug == "h2h-lucky-64")).scalar_one_or_none()
        if card_set is None:
            card_set = CollectorCardSet(
                name="H2H Lucky 64",
                slug="h2h-lucky-64",
                description="Bộ 64 thẻ may mắn Hype2Hand với lời chúc và thiết kế khác nhau theo độ hiếm.",
                total_cards=64,
                status="active",
            )
            db.add(card_set)
            db.flush()
            changed += 1

        number = 1
        for rarity_code, rarity_name, count, tier_permille in RARITIES:
            tier_weight = tier_permille // count
            for _ in range(count):
                existing = db.execute(
                    select(CollectorCardTemplate).where(
                        CollectorCardTemplate.card_set_id == card_set.id,
                        CollectorCardTemplate.card_number == number,
                    )
                ).scalar_one_or_none()
                if existing is None:
                    template = CollectorCardTemplate(
                        card_set_id=card_set.id,
                        card_number=number,
                        title=TITLES[number - 1],
                        wish_message=WISHES[number - 1],
                        rarity=rarity_code,
                        serial_prefix={"normal":"N","rare":"R","legendary":"L","ultra_legendary":"U","secret":"S"}[rarity_code],
                        weight_permille=max(1, tier_weight),
                    )
                    db.add(template)
                    changed += 1
                number += 1
        db.commit()
    print(f"collector card seed complete: changes={changed}")
    return changed


if __name__ == "__main__":
    main()
