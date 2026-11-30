# Wisa — nghiên cứu phân phối global và bản nháp giới thiệu

Ngày nghiên cứu và triển khai: **2026-11-30**. Phạm vi: desktop AI developer tool, ưu tiên kênh miễn phí và người dùng có nhu cầu thật. Bảng 10 kênh bên dưới giữ kết quả nghiên cứu ban đầu; **trạng thái thực hiện mới nhất ở mục 7**.

Bản nghiên cứu ban đầu không đăng bài, tạo tài khoản hoặc mua placement. Sau đó đã xuất bản repo/Pages và gửi một PR liên quan tới MCP; không đồng nhất PR đang chờ duyệt với listing đã được chấp nhận.

## 1. Cơ sở và giới hạn

- Đã đọc [catalog sites.json của Backlink Launchpad](https://raw.githubusercontent.com/BoxiBoxi/backlink-launchpad/main/catalog/sites.json) và [hướng dẫn dự án](https://github.com/BoxiBoxi/backlink-launchpad#readme). README mô tả 414 địa điểm trong bảng tính năng, nhưng headline nói 500+; không dùng con số đó làm số kênh đã kiểm chứng.
- Launchpad là **campaign manager/posting assistant**, không tự submit, giải CAPTCHA hoặc tạo account. Danh mục chỉ là nguồn phát hiện kênh; các ghi chú phí, URL submit và luật có thể cũ.
- Đã đối chiếu 10 kênh bên dưới với nguồn chính chủ. `READ` nghĩa là đọc được nội dung trang; `PARTIAL` nghĩa là chỉ thấy kết quả tìm kiếm nguồn chính chủ hoặc trang submit bị chặn. Không coi search summary là chính sách đã xác minh đầy đủ.
- Tính phù hợp và thứ tự là đánh giá biên tập, **không phải số liệu traffic, keyword volume, SEO authority hay dự báo star**. Không hứa index, dofollow, ranking, acceptance, lượt tải hoặc doanh thu.
- Cơ sở mô tả sản phẩm: [README](../../README.md) và [phạm vi giấy phép](../../LICENSE-SCOPE.md). Tên công khai là **Wisa**; repo vẫn là `smokeyduck/wisa-studio`. Không đổi technical identity hoặc tự công bố AskWisa là tên mới của app.

### Những điều không được viết sai

- Wisa là ứng dụng desktop cho macOS, Windows và Linux, đóng gói coding agent dựa trên oh-my-pi; không phải chỉ một website chatbot/API.
- Có phiên song song, chia khung, công cụ file/shell, MCP và Skills. Phiên song song **không phải** OS security sandbox; không quảng cáo “fully sandboxed”, “zero-risk autonomous coding”.
- Có thể dùng provider được hỗ trợ; WISA gateway tại askwisa.com là lựa chọn, không phải bắt buộc. Không nói mọi model đều miễn phí, mọi hãng đều rẻ hơn, hay đã đo được tốc độ vượt đối thủ.
- Request mô hình đi đến provider được cấu hình; không viết “everything stays offline/private”. Không đưa key, đường dẫn cá nhân hoặc hội thoại thật vào demo.
- Không gọi toàn bộ app/repo là MIT hoặc OSI open source. Các phần đóng góp WinSell được chỉ định trong hai tệp SEO Audit có PolyForm Strict 1.0.0; giữ ghi công upstream MIT. Nếu form chỉ có nhãn `Open Source`/`Proprietary`, không tự chọn `Open Source`: đọc taxonomy và khai báo scope hoặc xin hướng dẫn.
- README hiện cảnh báo macOS ad-hoc/chưa notarize và Windows chưa ký. Trước launch kiểm tra lại đúng release; không hướng người đọc tắt bảo mật toàn hệ thống. Tải app không đồng nghĩa có model credits miễn phí.

## 2. Ma trận 10 kênh

`FREE` chỉ nói về thao tác publish/listing, không nói model usage của Wisa miễn phí. `NOT VERIFIED` là chưa đủ bằng chứng về điều kiện hiện hành. Các phí là quan sát công khai, không phải báo giá có hiệu lực; không mua gì.

| Kênh / mức ưu tiên | Phí và độ chắc chắn | Account / approval / điều kiện | Góc phù hợp và quyết định | Trạng thái |
| --- | --- | --- | --- | --- |
| **AlternativeTo — A, có điều kiện** | **FREE queue + PAID priority**; `READ`. FAQ không hứa free submission sẽ được xem. Phí priority hiện ra trước thanh toán, không mua approval/rank/likes. | Account + email verified; người duyệt xét app mới. English support bắt buộc. Bác thin AI wrappers, clone/rebundle; phải giải thích đóng góp thật và nguồn gốc omp. | Listing desktop coding-agent workspace, không gắn hàng loạt đối thủ chỉ để lấy traffic. Mô tả không chứa URL; Official Website không UTM. | **NOT SUBMITTED** |
| **Peerlist Launchpad — A, có gate hồ sơ** | Luồng launch công khai không nêu phí; **phí launch NOT VERIFIED**. Workplace verification **FREE**, identity verification có phí theo docs. Không khẳng định “free, no verification”. | Chỉ hồ sơ cá nhân có tên/ảnh thật và **Verified Profile**; project hoàn thành 100%; launch thứ Hai hoặc lên lịch. Guide nói project go live ngay sau launch; vẫn có thể bị gỡ. | Dev-tool audience phù hợp. Maker phải tự đứng tên; không SEO agency thay mặt. Cấm spam/DM xin vote. FAQ nói chỉ **top 5 tuần** được backlink — không phải mọi project. | **NOT SUBMITTED** |
| **Uneed — A, free queue chậm** | **FREE queue**, Fast-track **$19.99**, Skip line **$39.99** trên How it works; `READ`. Không dùng giá $14.99/$29.99 từ bài cũ. | Có thể bắt đầu form không account nhưng phải signup để lưu; submit **không** tự schedule. Free được moderation, có thể declined; dashboard chọn queue riêng. Ngày free tự gán, ít nhất 50 ngày theo trang hiện hành. | Tool/product launch, dùng category developer tools/AI nếu form có. Free score <10 bị trả về dashboard; 10–19 giữ page/nofollow; ≥20 giữ dofollow. Score không bằng số người vote. Không tổ chức vote để đạt ngưỡng. | **NOT SUBMITTED** |
| **Product Hunt — A về audience, HOLD xác minh** | **FREE theo kết quả tìm kiếm nguồn chính chủ**; `PARTIAL`. Bài help đầy đủ bị 403. Chưa xác minh toàn bộ luật hiện hành. | Catalog nói account maker cá nhân; account eligibility, field limits, scheduling và curation cần maker đọc lại help/form. Không coi submit là featured/approved. | Launch desktop developer tool, maker comment giải thích use case và giới hạn. Không mua vote, vote ring hoặc nhờ star đổi upvote. Có draft để review, chưa cleared để đăng. | **NOT SUBMITTED** |
| **Show HN — B, chỉ maker tự viết** | Không thấy phí trong luồng chính chủ; account submit; `READ` guidelines, chưa thao tác account. | Phải là thứ maker thực sự làm, người đọc thử được; không landing page/signup-only; maker ở lại thảo luận. Moderation cộng đồng/site. | Rất đúng audience kỹ thuật nhưng luật hiện hành **cấm generated text và AI-edited text**, cấm automated posting. **Không dùng bất kỳ draft AI nào trong tài liệu này cho HN.** Maker tự viết nguyên bản, không xin vote/comment và không delete/repost để đẩy bài. | **NOT SUBMITTED** |
| **DEV Community — B, bài kỹ thuật tự viết; không AI promo** | Luồng bài viết thường không yêu cầu phí trong help; paid services riêng; `READ`. | Account để đăng; editor publish trực tiếp nhưng spam filters/moderators có thể gỡ. Bài phải có nội dung đầy đủ, không link-only, không chủ đích tạo backlink. | Hợp cho tutorial có kiến thức thực. Tuy nhiên **AI-assisted articles không được quảng bá business, kể cả của mình**; disclosure không miễn trừ. Không chuyển draft promo dưới đây thành bài DEV. Nếu maker viết bài kỹ thuật độc lập thì xem lại cả Terms và AI policy. | **NOT SUBMITTED** |
| **Reddit r/SideProject — B, HOLD luật subreddit** | Organic posting không thấy phí trong chính sách spam; **luật/eligibility riêng NOT VERIFIED**, `PARTIAL`. | Reddit account; karma/age/flair và pre/post moderation của sub chưa xác minh vì rules page bị chặn. Không mặc định có quy tắc 9:1 áp dụng toàn Reddit. | Chia sẻ dự án và vấn đề cụ thể, maker disclosure. Global spam policy cấm repetitive/mass engagement kể cả thủ công. Chưa có clearance để post; không cross-post đồng loạt, DM hay vote manipulation. | **NOT SUBMITTED** |
| **SaaSHub — B, HOLD submit/pricing** | **NOT VERIFIED**, `PARTIAL`: catalog nói free + paid options nhưng form chính chủ bị 403; không lấy catalog làm xác nhận. | Account, moderation, owner verification và thời gian duyệt chưa xác minh đầy đủ. | Software alternatives có intent hợp. Lưu ý `/submit` hiện được search index mô tả là công cụ quảng bá tới directory, **không phải chắc chắn form tạo listing**; nguồn form riêng là `/services/submit`. Chỉ cân nhắc sau khi maker xem đúng luồng. | **NOT SUBMITTED** |
| **Toolify — C, ngoài kế hoạch free** | **PAID $99** trên submit page; `READ`. Không thấy free-with-badge như catalog nói. | Trang có My Orders; login requirement và exact review/refund terms chưa xác minh. Trang quảng cáo listing trong 48h, không coi là cam kết của Wisa. | AI directory có relevance nhưng rộng, phí và lợi ích chưa được chứng minh. Không mua, không trao backlink/badge ngầm, không lặp các lời hứa traffic/SEO của site. | **NOT SUBMITTED** |
| **TopAI.tools — C, HOLD pricing/terms** | **NOT VERIFIED**, `PARTIAL`: catalog ghi free/paid; search summary nguồn chính chủ nêu paid $47/$229, nhưng form bị 403. **Không có bằng chứng free hiện hành** và không dùng giá summary để quyết định chi. | Account/claim và editorial review chưa xác minh trên trang đầy đủ. | Có đúng nhóm AI coding nhưng chưa đủ lý do ưu tiên hơn free channels. Không đặt hàng hoặc nhập billing; cần đọc form/terms trước mọi quyết định. | **NOT SUBMITTED** |

### Nguồn chính chủ theo từng kênh

1. **AlternativeTo — đã đọc:** [FAQ và submission/review/license/link rules](https://alternativeto.net/faq/). Luồng submit trong menu User → Suggest new application; [manage-item](https://alternativeto.net/manage-item/) là URL discovery từ catalog, chưa thao tác. FAQ còn nói website links thường nofollow và không thể mua followed link.
2. **Peerlist — đã đọc:** [launch guide](https://help.peerlist.io/individual/launchpad/how-to-launch-a-project-on-peerlist-launchpad), [rules](https://help.peerlist.io/individual/launchpad/guidelines-faqs), [FAQ, gồm giới hạn backlink](https://help.peerlist.io/individual/launchpad/frequently-asked-questions-about-spotlight-by-peerlist), [verification và phí](https://help.peerlist.io/individual/peerlist-profile/verification). Điểm launch: [Peerlist Launchpad](https://peerlist.io/launchpad).
3. **Uneed — đã đọc:** [submit](https://www.uneed.best/submit-a-tool), [How it works hiện hành](https://www.uneed.best/how-it-works), [changelog](https://www.uneed.best/changelog), [bài đóng free queue có update mở lại](https://www.uneed.best/blog/the-free-waiting-line-is-closed). Ưu tiên How it works hiện hành hơn bài blog/changelog cũ nếu giá hoặc thời gian chờ khác nhau.
4. **Product Hunt — nguồn chính chủ tìm thấy qua search, full read bị 403:** [How Product Hunt works](https://help.producthunt.com/en/articles/17734306-1-how-product-hunt-works), [How to post a product](https://help.producthunt.com/en/articles/479557-how-to-post-a-product), [Build your product page](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page), [FAQ](https://help.producthunt.com/en/articles/17734646-8-launch-faq-and-myths). Luồng từ catalog: [posts/new](https://www.producthunt.com/posts/new). Search trích “Launching costs nothing”; các điều kiện khác vẫn cần đọc lại trực tiếp.
5. **Hacker News — đã đọc:** [Show HN Guidelines](https://news.ycombinator.com/showhn.html), [site guidelines: cấm generated/AI-edited text, automation và xin tương tác](https://news.ycombinator.com/newsguidelines.html). Luồng: [submit](https://news.ycombinator.com/submit).
6. **DEV — đã đọc:** [Terms §11 content policy](https://dev.to/terms), [AI-assisted article guidelines](https://dev.to/guidelines-for-ai-assisted-articles-on-dev), [account/getting started](https://dev.to/help/getting-started), [writing/canonical/scheduling](https://dev.to/help/writing-editing-scheduling). Luồng: [new](https://dev.to/new). Canonical chỉ dùng khi có bản gốc đúng bài đã xuất bản, không canonical bài về homepage; không lặp lời hứa SEO của help page.
7. **Reddit — đã đọc global policy, local rules bị chặn:** [Spam policy](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam), [r/SideProject rules](https://www.reddit.com/r/SideProject/about/rules/), [submit](https://www.reddit.com/r/SideProject/submit). Không suy diễn sub cho phép quảng bá chỉ vì tên sub.
8. **SaaSHub — nguồn chính chủ qua search, full read bị 403:** [Submit a Product](https://www.saashub.com/services/submit), [SaaSHub Submit marketing tool](https://www.saashub.com/submit). Chưa đủ chứng cứ để xác nhận phí listing hoặc SLA moderation.
9. **Toolify — đã đọc:** [Submit AI và giá hiển thị](https://www.toolify.ai/submit). Các con số audience/dofollow/traffic là lời quảng cáo của Toolify, chưa được kiểm chứng độc lập.
10. **TopAI.tools — trang bị 403, search chỉ hỗ trợ phát hiện:** [submit](https://topai.tools/submit). Không chuyển thông tin pricing từ search summary thành “verified”.

## 3. Từ khóa và thông điệp có thể dùng

Nghiên cứu volume và giới hạn dữ liệu nằm trong [seo-strategy.md](seo-strategy.md) và [keywords-us.csv](keywords-us.csv). Các cụm dưới đây là vocabulary mô tả sản phẩm, không phải bảo đảm traffic.

| Cụm English | Ý định / cách dùng | Hạn chế |
| --- | --- | --- |
| `desktop AI coding agent` | Primary category trong tagline, giới thiệu repo và listing. | Đừng đổi thành “autonomous software engineer” hoặc hứa thay lập trình viên. |
| `multi-provider coding workspace` | Phân biệt GUI workflow/provider choice với model riêng. | Nêu provider được hỗ trợ; không nói mọi model/provider đều tương thích. |
| `parallel AI coding sessions` | Use case thật: làm việc nhiều phiên, xem cạnh nhau. | Không suy diễn tự động chia việc, tự chọn model thông minh hoặc cách ly bảo mật. |
| `MCP desktop client` / `MCP-enabled coding agent` | Secondary tag nếu danh mục có; thu hút người cần tools/skills. | Wisa không chỉ là MCP client; tránh bỏ mất coding workflow. |
| `oh-my-pi desktop GUI` | Long-tail có nguồn gốc rõ, hợp dev audience. | Ghi công fork/upstream; không giả là ứng dụng chính thức của upstream. |
| `AI coding assistant for macOS, Windows and Linux` | Platform intent trong description. | Không hứa mọi OS/version/architecture đều đã test thực tế. |
| `Claude Code alternative` / `Cursor alternative` | Chỉ dùng ở comparison task-specific sau khi tự so sánh cùng workflow. | Không dùng làm headline mặc định; không tuyên bố drop-in replacement, benchmark hoặc endorsement. |
| `Wisa` / `Wisa Studio` | Brand anchor; giúp liên hệ tên app với repo hiện tại. | Không tự rename app thành AskWisa. `AskWisa / WISA gateway` chỉ dùng cho dịch vụ/provider tùy chọn. |

Anchor ưu tiên là **Wisa**, **GitHub repository**, **downloads**, **optional WISA gateway**. Tránh exact-match keyword anchors lặp đi lặp lại và footer/profile backlink farming. Không dùng `best`, `#1`, `100% open-source`, `free unlimited AI`, `fully private/offline`, `guaranteed stars`.

## 4. Links, UTM và đo lường trung thực

- Điểm tìm hiểu/download chính: `https://github.com/smokeyduck/wisa-studio` và `/releases`. Không gửi người muốn tải desktop app thẳng đến checkout API.
- Điểm chuyển đổi phụ: `https://askwisa.com/` cho gateway tùy chọn. Dùng `utm_campaign=global_launch`, `utm_medium=launch` cho launch platforms, `utm_content=maker_intro` cho link phụ. Không thêm email/user ID/secret vào URL.
- UTM mẫu chỉ dùng nếu platform chấp nhận: `https://askwisa.com/?utm_source=peerlist&utm_medium=launch&utm_campaign=global_launch&utm_content=maker_intro`.
- **AlternativeTo ngoại lệ bắt buộc:** Official Website dùng URL sạch, không UTM; description không URL. Đo bằng referrer nếu có, chấp nhận missing attribution, không né bằng redirect/shortener. Đây không chỉ là khuyến nghị của tài liệu này: chính FAQ trả lời “in general, no” khi được hỏi về UTM.
- Với PH/Peerlist/Uneed, chưa xác minh riêng quy định tracking links; maker phải xem form/policy trước. Nếu không chấp nhận UTM hoặc chỉ có một product link, giữ repo URL sạch và bỏ link gateway phụ, không lách luật.
- UTM không chứng minh thanh toán, tải thành công hay star do bài đó. GitHub star growth chỉ là chỉ số tổng hợp theo thời gian, không thể quy chắc từng star cho kênh từ UTM trên askwisa.com.
- Sau khi có phê duyệt đăng: ghi live URL, ngày, trạng thái moderation và link đích thật; chỉ đánh dấu `PUBLISHED` khi đã mở URL công khai và thấy nội dung. `SUBMITTED`, `APPROVED`, `PUBLISHED`, `LINK VERIFIED` là những trạng thái khác nhau.
- Đọc actual outbound link và `rel` trên bài live rồi mới ghi backlink hiện diện; không ghi dofollow từ catalog, lời hứa sales, hoặc chỉ vì vừa bấm submit. Theo dõi referral visits, lượt tới releases và gateway conversions nếu có analytics được phép; không tạo sao giả hoặc yêu cầu vote/star để đổi quà.

## 5. Bốn bản English để maker review

**DRAFT FOR REVIEW — NOT SUBMITTED.** Chọn bốn launch/listing surfaces dưới đây thay vì đưa AI-written promo lên HN/DEV. Product Hunt còn gate xác minh policy; AlternativeTo/Peerlist có rủi ro moderation/eligibility đã nêu. Không bản nào là cam kết được đăng hoặc được duyệt.

Trước khi dùng, Hưng phải kiểm tra từng claim với release/demo, sửa theo trải nghiệm thật, dùng account chính chủ đã được phép và tự quyết định đăng. Draft không thay cho đồng ý publish; không copy sang những kênh cấm AI-written content. Chuẩn bị logo/screenshot English không dữ liệu riêng và demo đúng bản đã phát hành; không ghi “tested on all platforms” khi chưa có bằng chứng.

### 5.1 AlternativeTo — factual listing

**Name:** Wisa

**Short description:** A desktop workspace for AI coding agents, with parallel sessions and provider choice.

**Description (không dán URL vào trường này):**

> Wisa is a desktop application for working with AI coding agents on macOS, Windows and Linux. It packages an oh-my-pi-based agent with a graphical workspace for parallel sessions, split views, project files, MCP tools and Skills.
>
> Users can configure supported model providers rather than being tied to one gateway. The optional WISA gateway is available for users who prefer that route; model access and usage costs depend on the provider they choose.
>
> Wisa builds on MIT-licensed upstream software. Licensing is not uniformly MIT: specified WinSell contributions to two SEO Audit files use PolyForm Strict 1.0.0. The repository documents the exact license scope. Agent sessions are not operating-system security sandboxes.

**Creator/contributor disclosure** (ghi trong trường hoặc note dành cho reviewer, không giả làm independent review):

> I’m Hưng, the maker of Wisa and founder of WinSell. I’m submitting the product I work on, not an independent review.

**URL fields:** Official Website: `https://github.com/smokeyduck/wisa-studio`; Creator Website, nếu đúng ngữ nghĩa field và được chấp nhận: `https://askwisa.com/`. Không UTM. Tags đề xuất: AI Coding Assistant, Developer Tools, MCP nếu taxonomy có. Không tự đánh dấu toàn bộ Open Source; đọc licensing choices trước. Nếu gắn alternative, chỉ gắn app có cùng main task/focus, không hàng loạt chatbot/IDE không tương đương.

### 5.2 Peerlist — builder project launch

**Name:** Wisa

**Tagline:** A desktop workspace for parallel AI coding sessions

**Project description / maker introduction:**

> Hi, I’m Hưng, the maker of Wisa and founder of WinSell.
>
> Wisa is a desktop workspace for developers who want to work with AI coding agents without managing each session in a separate terminal window. It packages an oh-my-pi-based agent for macOS, Windows and Linux, with parallel sessions, split views, project files, MCP and Skills in one interface.
>
> You can configure supported model providers. The WISA gateway is optional, and model usage depends on your provider’s pricing and terms.
>
> This builds on upstream work, not a new foundation model. The repository explains the MIT upstream and the limited PolyForm Strict license scope. Sessions are not OS security sandboxes, and requests go to the model provider you configure.
>
> I’d value feedback on the workflow: when would you want two agent sessions side by side, and what would make provider setup clearer?
>
> Repository and downloads: https://github.com/smokeyduck/wisa-studio
>
> Optional WISA gateway: https://askwisa.com/?utm_source=peerlist&utm_medium=launch&utm_campaign=global_launch&utm_content=maker_intro

**Gate:** chỉ maker với Verified Profile; project 100%, demo link thực và cover image trước launch. Workplace verification là luồng free được docs nêu; không yêu cầu nhân viên đưa ID/email công việc vào tài liệu này. Bỏ link phụ/UTM nếu form không cho. Không xin upvote; không hứa backlink cho mọi launch.

### 5.3 Uneed — product listing và launch comment

**Name:** Wisa

**Tagline:** Multi-provider AI coding sessions in a desktop workspace

**Description / maker comment:**

> I’m Hưng, the maker of Wisa and founder of WinSell.
>
> Wisa brings an oh-my-pi-based coding agent into a desktop workspace for macOS, Windows and Linux. It is designed for working across projects and parallel agent sessions, with split views, project files, MCP tools and Skills available through the interface.
>
> Wisa supports provider choice: the optional WISA gateway is one route, not a requirement. Model access may incur charges from your configured provider. Requests are not guaranteed to stay offline, and sessions are not OS security sandboxes.
>
> The code builds on MIT-licensed upstream work, with specified WinSell SEO Audit contributions under PolyForm Strict 1.0.0. Please check the repository’s license scope and installation notes before using it.
>
> If you try Wisa, I’d appreciate feedback on first-run setup and switching between sessions.
>
> Product, installation notes and downloads: https://github.com/smokeyduck/wisa-studio
>
> Optional WISA gateway: https://askwisa.com/?utm_source=uneed&utm_medium=launch&utm_campaign=global_launch&utm_content=maker_intro

**Gate:** free submission phải qua moderation và chọn free queue riêng; không nhầm “save product” với launch scheduled. Không mua Fast-track để đạt mục tiêu của tài liệu; không vận động vote để qua retention threshold. Bỏ UTM nếu policy/form không chấp nhận. Không tick Open Source cho toàn bộ sản phẩm.

### 5.4 Product Hunt — listing và maker first comment

**Name:** Wisa

**Tagline:** A desktop workspace for multi-provider AI coding agents

**Short description:**

> Work with an oh-my-pi-based coding agent in a desktop workspace for macOS, Windows and Linux. Run parallel sessions, use split views, and configure supported providers, MCP tools and Skills. The WISA gateway is optional; model usage depends on your provider.

**Maker first comment:**

> Hi Product Hunt, I’m Hưng, the maker of Wisa and founder of WinSell.
>
> Wisa is for developers who want a graphical workspace around their coding agent: multiple sessions, project files, split views and provider configuration in one desktop application.
>
> It builds on oh-my-pi and upstream GUI work. I want to be clear about the boundaries: Wisa is not a new model, its sessions are not OS security sandboxes, and the repository is not uniformly MIT-licensed. Specified WinSell contributions use PolyForm Strict 1.0.0; the repository explains the scope.
>
> You can choose supported providers instead of using the optional WISA gateway. Provider usage can cost money. Please also read the installation notes, including the current macOS and Windows signing limitations.
>
> I’d welcome specific feedback on onboarding and managing parallel sessions. What part of your coding-agent workflow is hardest to keep organized?
>
> Repository and downloads: https://github.com/smokeyduck/wisa-studio
>
> Optional WISA gateway: https://askwisa.com/?utm_source=producthunt&utm_medium=launch&utm_campaign=global_launch&utm_content=maker_intro

**Gate HOLD:** chưa đọc được full current help vì 403; maker phải xác minh account eligibility, content/AI policy, field lengths, curation và UTM trước khi dùng. Không tự coi `maxLength: 500` trong catalog là limit của mọi field Product Hunt. Không nhờ hunter/vote service, không xin upvote hoặc “star to support this launch”.

## 6. Thứ tự thực hiện sau khi được phép

1. Chốt product facts, license/pricing classification và demo dùng được từ release thật. Public repo/website phải giải thích gateway tùy chọn và chi phí model, không ép mua API chỉ để xem sản phẩm.
2. Ưu tiên AlternativeTo nếu maker chấp nhận free backlog không SLA; chuẩn bị khác biệt thật so với rebundle. Không trả phí chỉ để “có backlink”.
3. Chuẩn bị Peerlist chỉ khi maker đã có hoặc tự nguyện hoàn tất verified profile hợp lệ. Nếu chưa đáp ứng thì bỏ qua, không tạo identity giả hoặc thu thập giấy tờ.
4. Uneed free queue là chiến dịch dài hạn; ghi đúng ngày được dashboard gán sau submission được phép. Không hứa launch trong tuần hoặc backlink vĩnh viễn.
5. Product Hunt chỉ sau gate policy được gỡ và maker sẵn sàng trả lời. Các bài post phải được điều chỉnh theo kênh, không rải cùng một bản đồng loạt.
6. HN chỉ do maker tự viết nguyên bản; DEV chỉ bài kỹ thuật đáp ứng cả content và AI policies. Reddit/SaaSHub/TopAI giữ HOLD tới khi đọc được luật/form. Toolify paid ngoài phạm vi ngân sách free.
7. Sau mỗi lần đăng được phê duyệt, trả lời câu hỏi thật, ghi nhận vấn đề và theo dõi tín hiệu hữu ích. Không mua star, thuê bình luận, đổi vote, spam DM hoặc tự tăng lượt truy cập để báo thành tích.

**Sổ trạng thái nghiên cứu ban đầu:** 10 kênh được đánh giá; 4 bản English để review. Kết quả thực hiện cập nhật bên dưới; không suy ra từ nghiên cứu hoặc việc submit rằng repo đã tăng star/traffic/chuyển đổi.

## 7. Trạng thái thực hiện đã xác minh

### Repo và website

- [English landing](https://smokeyduck.github.io/wisa-studio/en/), [MCP guide](https://smokeyduck.github.io/wisa-studio/en/mcp/) và [workflow guide](https://smokeyduck.github.io/wisa-studio/en/workflows/) đã xuất bản từ [commit 0bdc755290](https://github.com/smokeyduck/wisa-studio/commit/0bdc7552909fce3c527455e5c8c364414e34b95d).
- [Pages run 46368250612](https://github.com/smokeyduck/wisa-studio/actions/runs/46368250612) thành công, gồm site tests và build. Landing đã mở trong browser thật; release resolver hiển thị đủ sáu lựa chọn tải v1.1.12.
- GitHub About dùng mô tả English, homepage trỏ vào English landing, 13 topics đúng category. Không gắn `claude-code` hoặc claim toàn app là OSI open source.

### Phân phối ngoài repo

| Kênh | Trạng thái xác minh | URL / điều kiện còn thiếu |
| --- | --- | --- |
| punkpeye/awesome-mcp-clients | **SUBMITTED — PR OPEN**, chưa accepted/merged | [PR #448](https://github.com/punkpeye/awesome-mcp-clients/pull/448). Khai báo tài khoản maintainer, AI assistance, mixed license và chi phí provider; thêm đúng mục W, không sửa các client khác. |
| AlternativeTo | **BLOCKED — security verification** | Browser hiện Cloudflare tại `https://alternativeto.net/manage-item/`; chưa submit, không vượt challenge. |
| Product Hunt | **BLOCKED — security verification** | Browser hiện Cloudflare tại `https://www.producthunt.com/posts/new`; chưa submit. |
| SaaSHub | **BLOCKED — security verification** | Browser hiện Cloudflare tại `https://www.saashub.com/services/submit`; chưa submit. |
| Uneed | **PREVIEW ONLY — account required** | Form đã đọc English landing và tạo preview Wisa đúng title/description. Phải đăng nhập hoặc tạo tài khoản mới lưu và chọn free queue; chưa lưu, chưa schedule, chưa có public listing. |
| Peerlist | **BLOCKED — login/profile eligibility** | Launchpad hiện Log in/Create Profile, chưa có phiên maker đã xác thực; chưa launch. |
| Glama MCP Clients | **BLOCKED — account, CAPTCHA and terms** | Add Client mở signup với CAPTCHA và điều khoản; chưa tạo tài khoản hoặc submit. |
| HN / DEV | **NOT SUBMITTED — content-policy exclusion** | Không đăng AI-written/AI-assisted promo trái chính sách đã nêu ở mục 2. |
| Reddit | **NOT SUBMITTED — rules not cleared** | Không cross-post hoặc dùng tài khoản chưa được cho phép. |
| Toolify / TopAI.tools | **NOT SUBMITTED — no verified free route** | Không mua placement hoặc nhập thông tin thanh toán. |

**Kết quả:** 1 public PR đang chờ maintainer; 0 directory listings được chấp nhận/xác minh; 0 tài khoản mới; 0 paid placements. Link trong PR là link submission công khai, không phải bằng chứng index, dofollow, referral traffic hoặc endorsement. GitHub fork dùng để đóng góp PR, không tính là người dùng/fork hữu cơ của Wisa.

**Phạm vi tiếp theo:** maker tự submit thủ công bằng danh sách Excel bàn giao. Agent chỉ tối ưu repo/Pages; không gửi thêm bài, PR listing, đăng ký tài khoản hoặc đặt mua placement.

Không có số tăng trưởng sau chiến dịch đủ cơ sở để công bố. Baseline owner analytics giữ ngoài repo; khi đối chiếu phải dùng cùng cửa sổ ngày, tách view/unique/star/download và ghi nhận lượt kiểm tra của maker/CI.

