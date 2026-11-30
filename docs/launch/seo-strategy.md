# Wisa — khả năng khám phá repo, traffic và chuyển đổi thành người dùng

Ngày đánh giá: **2026-11-30**. Phạm vi ưu tiên theo yêu cầu: **repo Wisa và GitHub Pages**. `askwisa.com` có bản chưa commit/deploy và nằm ngoài đánh giá hiện tại; không dùng audit bản public để kết luận về bản sắp triển khai. Phân biệt dữ liệu quan sát, đề xuất và trạng thái triển khai; không cam kết ranking, AI citation, star, lượt tải hay doanh thu.

## 1. Quyết định thương hiệu được đề xuất

- **AskWisa** làm thương hiệu đứng sau và tên dịch vụ web/gateway; **Wisa** giữ tên desktop app. Cách giới thiệu thống nhất: **Wisa — desktop AI agent workspace by AskWisa**.
- Đây là khuyến nghị, không phải một lần đổi tên ứng dụng đã được phê duyệt. Giữ `wisa-studio`, bundle IDs, profile/config, provider IDs, `window.omp`, scheme và tên artifacts. Không tạo migration chỉ để làm SEO.
- Google khuyên tên riêng, ngắn và nhất quán; không có bằng chứng ở đây rằng AskWisa đã được bảo hộ hoặc không trùng nhãn hiệu. Chưa kiểm tra trademark.
- GitHub Pages hiện nằm dưới `/wisa-studio/`. Google **không hỗ trợ site name độc lập ở subdirectory**; WebSite JSON-LD vẫn mô tả entity, nhưng không bảo đảm tên hiển thị tìm kiếm. Không đặt canonical về askwisa.com nếu đó không phải cùng nội dung đã thực sự xuất bản.

Nguồn: [Google site names](https://developers.google.com/search/docs/appearance/site-names), [localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions), [repo và mô tả sản phẩm](../../README.md).

## 2. Tệp người dùng và điểm khác biệt

Ưu tiên developers, indie makers và người dùng coding agent muốn GUI desktop, provider choice, nhiều phiên và kiểm tra tool/context/cost. Không cố tranh mọi truy vấn chatbot hoặc IDE ngay từ đầu.

- [Cline](https://github.com/cline/cline) tự mô tả là coding agent dạng SDK, IDE extension hoặc CLI. Không gọi Wisa là lựa chọn duy nhất có provider choice hoặc MCP.
- [OpenHands](https://github.com/OpenHands/OpenHands) tự định vị AI-driven development. Chưa chạy benchmark đối chứng hoặc audit toàn bộ tính năng; không tuyên bố Wisa nhanh hơn, tốt hơn hoặc thay thế hoàn toàn.
- Góc riêng cần trình diễn bằng workflow: **standalone desktop workspace + parallel sessions/split panes + model/tool/context visibility**, có browser và native desktop tools theo quyền. Đây là định vị, không phải chứng minh tính độc quyền của từng tính năng.
- Gói cài không cần người dùng cài Node/Bun/omp CLI, nhưng server MCP riêng có thể cần runtime. Request vẫn đến provider; không quảng cáo hoàn toàn offline, OS sandbox hoặc free unlimited AI.
- Mixed licensing và macOS chưa notarize/Windows unsigned là friction thật cần nói rõ. Không đổi license hoặc lờ cảnh báo để được directory gắn nhãn open source.

## 3. Keyword Planner: dữ liệu và cách dùng

SERPUpdate **request #329**, trạng thái READY, LIVE; market **United States, English, search partners=true**. Seed: desktop AI agent, AI coding agent GUI, MCP client, multi agent coding, AI coding assistant, Claude Code GUI.

Backend trả **64 dòng**; chuẩn hóa trim/lowercase còn **59 từ khóa duy nhất**. Có các cặp hoa/thường trùng số liệu; không dùng tổng volume của response làm quy mô thị trường. `competition_index` là tín hiệu cạnh tranh quảng cáo, **không phải SEO keyword difficulty**. Dữ liệu Mỹ không đại diện mọi quốc gia.

| Keyword | Search volume backend báo | Vai trò / quyết định |
| --- | ---: | --- |
| AI coding assistant | 14.800 | Intent rộng; chỉ mô tả category, không nhồi vào mọi heading. |
| MCP client | 1.300 | Hợp cho hướng dẫn cài và chẩn đoán MCP, nhưng Wisa không chỉ là MCP client. |
| Claude Code GUI | 880 | Có intent GUI; chưa tạo trang so sánh vì chưa kiểm tra workflow tương đương và Wisa không phải GUI chính thức của Claude Code. |
| AI coding agent GUI | thiếu metric | Long-tail mô tả đúng sản phẩm; thiếu số liệu không có nghĩa volume=0. |
| desktop AI agent | chưa có bằng chứng metric riêng trong kết quả đã dùng | Dùng theo product fit, không bịa search volume. |
| oh-my-pi desktop GUI | chưa có metric được xác minh | Nguồn gốc kỹ thuật rõ; không tự nhận được upstream bảo trợ. |

Bảng từ khóa chuẩn hóa kèm theo: [keywords-us.csv](keywords-us.csv). Đây là snapshot nghiên cứu, không phải danh sách thứ hạng. Không lấy volume của broad term để dự báo lượt tải.

### Content map đã triển khai trong checkout

| Surface | Intent và nội dung |
| --- | --- |
| README.md | English overview: sản phẩm là gì, ảnh, download, provider choice, giới hạn và contribution CTA. |
| site/en/ | English product landing với tính năng, nguồn tải, setup, FAQ và gateway tùy chọn. |
| site/en/mcp/ | Cài MCP, transport/auth, xác minh live tools và xử lý lỗi. |
| site/en/workflows/ | Review ở phiên riêng, browser research có nguồn, monitoring local read-only. |
| site/ | Bản tiếng Việt với language links và cùng identity. |
| llms.txt / llms-full.txt | Facts ngắn, nguồn và giới hạn; không phải API để ép AI đề xuất sản phẩm. |

Không sinh hàng loạt comparison pages hoặc bài viết từ keyword variants. Ưu tiên câu trả lời kiểm chứng được, ví dụ prompt và output cần người dùng kiểm tra. Không bịa benchmark, review/rating hoặc số người dùng.

## 4. Repo hiện tại: điểm nghẽn có thể kiểm tra

[GitHub repository API](https://api.github.com/repos/smokeyduck/wisa-studio) trước xuất bản trả **1 star, 0 fork**, `homepage=null`, description bằng tiếng Việt. Đây là baseline trước thay đổi, không phải số tăng trưởng tạo bởi chiến dịch.

- **Global discovery:** About đã chuyển sang English và liên kết English landing sau khi Pages deploy thành công; 13 topics đúng category đã áp dụng.
- **Thông điệp:** dùng một task entry rõ ràng — parallel coding sessions trong desktop workspace — thay vì yêu cầu người mới hiểu mọi tính năng ngay lập tức.
- **Thử sản phẩm:** download, screenshot, provider choice và một task nhỏ phải dễ tìm trước tài liệu development dài. README mới dùng English overview; hướng dẫn VI/EN/中文 vẫn có link.
- **Từ quan tâm đến sử dụng:** hai hướng dẫn đã có bước chuẩn bị, prompt mẫu, output cần kiểm tra và giới hạn. Chúng không thay thế demo thực tế hay chứng minh benchmark.
- **Licensing:** GitHub tự nhận diện LICENSE gốc là MIT; điều đó không thay thế LICENSE-SCOPE.md. README/site giải thích mixed scope, không sửa/xóa MIT grants để thay badge tự động.
- **Tín hiệu cần đo:** GitHub views/uniques, external referrers, release downloads và phản hồi có thể tái hiện. Clone/download counts có thể gồm CI, kiểm tra release và tác giả; không gọi chúng là active users.

Số liệu traffic xác thực tài khoản được giữ trong artifact riêng, không đưa raw owner analytics vào tài liệu public. Chưa có cửa sổ sau xuất bản đủ dài để đánh giá tăng trưởng.

## 5. SERP/GEO/AEO cho repo: giới hạn bằng chứng

- Keyword Planner #329 là dữ liệu nghiên cứu intent, **không phải thứ hạng GitHub hoặc traffic của Wisa**.
- Google AI Overview US qua SERPUpdate trả `validation_failed`, location đang được cập nhật. Không có AI visibility baseline; không suy ra “0 mentions”.
- Không tạo thêm check, backlink project hoặc lịch chạy cho gateway sau khi người dùng yêu cầu tập trung repo. Không dùng báo giá chưa thực hiện làm kết quả nghiên cứu backlink.
- GEO/AEO nền tảng cho repo là README dễ trích dẫn, identity/nguồn rõ, hướng dẫn crawlable và ví dụ kiểm tra được. JSON-LD/llms.txt trên Pages không phải một cách ép GitHub xếp hạng hay model giới thiệu Wisa.
- Với thử nghiệm GEO được cho phép sau này, giữ cùng prompt/engine/market/date và URL được cite; phân biệt nhắc tên app, trích repo và recommendation thật. Không mạo danh nhiều người hoặc spam prompt để báo tăng trưởng.

## 6. Backlink Launchpad và phân phối

[GitHub API của Backlink Launchpad](https://api.github.com/repos/BoxiBoxi/backlink-launchpad) trong lần đọc báo **12 stars, 11 forks**; repo tạo 2026-11-24. Snapshot này **không chứng minh viral**, không có lịch sử tăng trưởng hoặc attribution cho nguồn sao.

Điểm đáng học là định vị hẹp “plan, write and track launch posts/backlinks” và công việc cụ thể. Với Wisa nhiều tính năng hơn, cần một entry workflow rõ thay vì hero liệt kê mọi thứ. Không suy luận nhiều tính năng sẽ tự mang lại nhiều star.

[distribution.md](distribution.md) đã có 10 kênh và 4 bản English để review. Ưu tiên AlternativeTo có điều kiện, Peerlist khi có hồ sơ verified, Uneed free queue; Product Hunt giữ gate policy. HN cấm AI-generated/AI-edited text; DEV không cho AI-assisted business promo. Không dùng những bản nháp này cho hai kênh đó. Toolify hiện paid; không coi mọi mục trong catalog là free.

Đã gửi [PR #448 tới awesome-mcp-clients](https://github.com/punkpeye/awesome-mcp-clients/pull/448), trạng thái OPEN; chưa có directory listing được chấp nhận. Maker tự submit các kênh tiếp theo bằng Excel bàn giao; Agent chỉ tối ưu repo/Pages, không gửi thêm submission. Gate tài khoản, security verification và content policy được ghi trong [distribution.md, mục 7](distribution.md#7-trạng-thái-thực-hiện-đã-xác-minh).

## 7. Funnel repo và đo lường

1. **Discover:** About/topics, search, bài chia sẻ phù hợp dẫn tới repo hoặc English product landing.
2. **Understand:** người xem biết đây là desktop AI agent workspace, khác web chatbot và không bắt buộc gateway.
3. **Try:** tải đúng release, kết nối provider và hoàn thành một task nhỏ có thể kiểm tra. Giữ signing caveats và chi phí model rõ ràng.
4. **Return/contribute:** star để lưu, báo lỗi có thể tái hiện, chia sẻ workflow thật hoặc gửi contribution. Không xin star/vote đổi quà hay nhắn hàng loạt.

Ưu tiên 30 ngày là **thử nghiệm**, không phải forecast: publish entry pages đã QA; chọn một kênh phù hợp và được phép; đối chiếu GitHub traffic window, referrers, release downloads và phản hồi trước/sau. Giữ ngày đăng và live URL để biết sự kiện nào thực sự xảy ra. Không đặt mục tiêu sao bằng con số tùy ý khi chưa có distribution baseline.

Views khác unique visitors; stars khác activation; clones và downloads không chứng minh người dùng thật. Public download counts có thể chứa lượt kiểm tra của maker/CI; API traffic hiện có độ trễ. Không chia số star toàn thời gian cho unique visitors của một cửa sổ khác rồi gọi là conversion rate.

AskWisa chỉ là lựa chọn provider phụ, không phải conversion goal chính của đợt tối ưu repo này. Chưa thêm analytics/tracker. Nếu dùng UTM cho liên kết được platform chấp nhận, campaign thống nhất `global_launch`; AlternativeTo dùng clean URL theo FAQ.

**GitHub About đã áp dụng:**

- Description: `Desktop AI agent workspace for macOS, Windows and Linux. Parallel sessions, MCP, browser tools and your choice of model provider. By AskWisa.`
- Website: `https://smokeyduck.github.io/wisa-studio/en/` — đã deploy, HTTP 200 và mở được trong browser thật.
- Topics: `ai-agent`, `coding-agent`, `desktop-app`, `developer-tools`, `mcp`, `electron`, `multi-provider`, `browser-automation`, `macos`, `windows`, `linux`, `oh-my-pi`, `wisa`.
- Không gắn `mit`/`open-source` cho toàn app khi license scope không hỗ trợ claim đó. Đã bỏ topic `claude-code`: Wisa không phải Claude Code GUI chính thức.

## 8. Phạm vi bàn giao

Website/docs đã commit và push lên `main` tại [0bdc755290](https://github.com/smokeyduck/wisa-studio/commit/0bdc7552909fce3c527455e5c8c364414e34b95d); [Pages deploy](https://github.com/smokeyduck/wisa-studio/actions/runs/46368250612) thành công. Không thay bản release 1.1.12 hoặc source gateway. Các submission tiếp theo thuộc phần maker làm thủ công; không tính preview hoặc PR chưa merge là listing đã được chấp nhận.
