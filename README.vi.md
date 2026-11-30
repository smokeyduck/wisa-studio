# Wisa

**Bản desktop dựa trên oh-my-pi (MIT), do WISA phát triển.**

GUI desktop tiếng Việt cho oh-my-pi (omp) — trình coding agent cài một lần là chạy, nhiều phiên làm việc song song trong một cửa sổ, có sẵn cổng WISA để một API key dùng được mọi mô hình. Electron, cho macOS, Windows và Linux.

<img src="docs/screenshots/vi/01-conversation.png" alt="Wisa với một phiên làm việc tiếng Việt và tab Tổng quan" width="100%">

## Tải về

| Nền tảng | Gói |
|---|---|
| macOS Apple Silicon | `wisa-studio-1.1.12-arm64.dmg` — [trang phát hành](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.12) |
| macOS Intel | `wisa-studio-1.1.12-x64.dmg` — [trang phát hành](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.12) |
| Windows x64 | [`wisa-studio-1.1.12-setup.exe`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio-1.1.12-setup.exe) |
| Linux x64 | [`wisa-studio-1.1.12.AppImage`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio-1.1.12.AppImage) |

[Tất cả bản phát hành](https://github.com/smokeyduck/wisa-studio/releases) · [Hướng dẫn cài đặt](docs/vi/cai-dat.md)

Bản macOS được ký ad-hoc (chưa notarize) và bản Windows chưa ký, nên lần chạy đầu có thể phải xác nhận: macOS → chuột phải → **Open**, hoặc System Settings → Privacy & Security → **Open Anyway**; Windows → **More info** → **Run anyway**.

**Yêu cầu Windows:** Windows 10 x64 phiên bản 1809 (build 17763) trở lên, bao gồm Windows 11, và CPU x86-64-v2 có SSE4.2. Mức tối thiểu này dựa trên yêu cầu của Electron, Bun và native addon; không có nghĩa bản phát hành đã được kiểm thử trên máy Windows 10 thực tế.

### Có gì mới trong 1.1.12

MCP nhận cấu hình và OAuth mới ngay trong phiên đang chạy, reconnect theo cấu hình hiện tại và hiển thị nguyên nhân lỗi thực. Cài đặt và Tổng quan đồng bộ trạng thái cùng số công cụ. Sidebar làm rõ phân cấp dự án–phiên với hàng phiên thụt vào và hẹp hơn. NotchIsland mặc định tắt khi chưa lưu lựa chọn; onboarding giải thích nạp theo nhu cầu, không tự gia hạn. Giữ Core ổn định 19.3.0 với các bản vá Wisa. Xem [changelog](CHANGELOG.md#1112---2026-11-30).

## Lấy API key

Wisa tạo sẵn nhà cung cấp `wisa` trỏ tới `https://api.askwisa.com/v1`. Một key dùng cho mọi mô hình mà cổng phục vụ, danh sách mô hình được lấy tự động sau khi lưu key.

**[Lấy API key tại askwisa.com →](https://askwisa.com/?utm_source=github&utm_medium=readme)**

Không bắt buộc: bạn vẫn có thể dùng Anthropic, OpenAI, DeepSeek, OpenRouter, Gemini… như upstream hỗ trợ. Xem [hướng dẫn cấu hình provider](docs/vi/nha-cung-cap-wisa.md) và [FAQ](docs/vi/faq.md).

<div align="center">

[![Release](https://img.shields.io/github/v/release/smokeyduck/wisa-studio?style=flat&colorA=222222&colorB=3FB950)](https://github.com/smokeyduck/wisa-studio/releases)
[![Downloads](https://img.shields.io/github/downloads/smokeyduck/wisa-studio/total?style=flat&colorA=222222&colorB=3FB950)](https://github.com/smokeyduck/wisa-studio/releases)
[![Giấy phép: MIT + PolyForm Strict](https://img.shields.io/badge/license-MIT%20%2B%20PolyForm%20Strict-BE185D?style=flat)](./LICENSE-SCOPE.md)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-222222?style=flat)
[![Electron](https://img.shields.io/badge/Electron-desktop-47848F?style=flat&logo=electron&logoColor=white)](https://www.electronjs.org/)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white)

[English overview](README.md) · [English guide](README.en.md) · [Tiếng Việt](README.vi.md) · [中文](README.zh.md)

</div>

---

## WISA STUDIO khác omp ở đâu

Phần đọc file, chạy lệnh, sửa mã, gọi tool, MCP và Skills do agent oh-my-pi đảm nhiệm. WISA STUDIO đóng gói agent từ commit của fork WISA ghi trong [`sidecar-source.json`](sidecar-source.json); fork có các thay đổi dành cho ứng dụng. Bản desktop còn có:

- **Tên và nhận diện:** WISA STUDIO thay cho tên cũ trong tiêu đề cửa sổ, tray, hộp thoại cấp quyền của macOS, tên file cài đặt.
- **10 ngôn ngữ:** Tiếng Việt, English, 中文, Русский, ไทย, 日本語, 한국어, Français, Deutsch và Español. Mặc định **Tự phát hiện** theo ngôn ngữ hệ thống được hỗ trợ đầu tiên; lựa chọn thủ công đã lưu vẫn được giữ nguyên.
- **Cổng WISA:** provider `wisa` được tạo sẵn, xuất hiện đầu tiên trong onboarding.
- **Bản phát hành:** trỏ về repo này.

Dữ liệu của WISA STUDIO nằm riêng ở `~/.wisa-studio/agent` (không phải `~/.omp`), nên phiên và cấu hình không dùng chung với omp CLI.

## Giao diện có gì

- **Phiên song song:** mỗi tab là một tiến trình agent riêng, công việc nền chạy tiếp khi bạn chuyển tab; tab được khôi phục chỉ khởi động khi mở.
- **Lịch sử hội thoại:** dùng bản ghi hiển thị đầy đủ của Core trên nhánh đang mở. Cuộn lên để đọc tin nhắn trước compact/handoff ngay trong hội thoại, không cần tải một bản xem trước riêng. Nén ngữ cảnh cho mô hình không cắt phần lịch sử hiển thị của phiên.
- **Chia đôi và nhiều cửa sổ:** đặt hai phiên cạnh nhau hoặc trên/dưới, kéo vách ngăn, khôi phục bố cục sau khi khởi động lại.
- **Không gian làm việc:** cây thư mục, tab file, sửa và lưu bằng `⌘S`, xem Markdown ở dạng nguồn hoặc đã render, xem diff và log.
- **Tác vụ định kỳ:** cron hoặc interval, chạy nền, có lịch sử chạy, báo cáo và bước xác minh.
- **Tổng quan phiên:** ngữ cảnh theo nhóm, chi phí, cache, tốc độ, subagent và MCP server đang chạy.
- **MCP, Skills, gói Agent, hook:** quản lý trong Cài đặt, không cần sửa JSON bằng tay.
- **Phân công mô hình không cần Jev:** gán mô hình cố định cho Tác vụ con, Nhanh, Suy luận và các vai trò khác trong **Vai trò mô hình**. **Chưa gán riêng** nghĩa là Core dùng cấu hình Agent, ưu tiên từ danh mục hoặc mô hình của phiên tùy tính năng, không phải AI tự chọn cho mỗi yêu cầu. Vai trò chỉ áp dụng khi được gọi; không buộc mô hình chính tự chia việc hay gọi tác nhân con.
- **Jev / TypeSafe:** kết nối TypeSafe hoặc nhập API key ngay trong **Vai trò mô hình**, chọn Judge gốc từ danh mục rồi bấm **Bật định tuyến Jev**. Core định tuyến tác nhân con chưa ghim mô hình giữa các model chat đã được cho phép; không thay model chat/Default. Bật tùy chọn sẽ gửi một đoạn mô tả công việc đến TypeSafe, không gửi lịch sử hội thoại hay ngữ cảnh chung. Tắt định tuyến vẫn giữ key và vai trò Judge.
- **SSH host, theme tuỳ chỉnh, command palette, chế độ giọng nói, cộng tác qua relay.**
- **Chế độ Làm việc:** có công cụ tệp, shell, eval, tìm kiếm, theo dõi tác vụ và điều khiển màn hình; ưu tiên công cụ trực tiếp cho việc không cần GUI. Cài đặt **Máy tính** dùng chung và yêu cầu phê duyệt thao tác vẫn áp dụng. Chi tiết ở mục Công cụ trong Work và Coding bên dưới.

Giới hạn cần biết: các tab không phải ranh giới bảo mật của hệ điều hành; chia đôi là hai khung, không phải lưới vô hạn; phê duyệt và quét bảo mật không thay cho sandbox. Request mô hình vẫn đi tới nhà cung cấp bạn cấu hình.

### Hình nền và hướng dẫn lần đầu

Nút **Hình nền** ở góc trái dưới khung soạn hiện tên khi rê chuột hoặc dùng bàn phím. Chọn ảnh hoặc video cục bộ để phủ liền vùng hội thoại, hai bên và phía sau khung soạn. Video tự lặp, tắt tiếng; có nút tạm dừng và khôi phục nền mặc định. Tệp được sao chép vào hồ sơ ứng dụng, không tải lên nhà cung cấp; video tạm dừng khi vùng hội thoại không hiển thị và mặc định không tự phát nếu hệ thống bật Giảm chuyển động.

Sau khi kiểm tra kết nối có nhà cung cấp dùng được và ít nhất một model, Wisa mở tour 24 bước trên giao diện thật: làm tối toàn cửa sổ, khoanh sáng từng tính năng và đặt lời giải thích cạnh nó. Mục lục chia nhóm workspace, hội thoại, kiến thức, tự động hóa và tùy chỉnh; có thể nhảy thẳng tới Skills, bộ nhớ, ngữ cảnh, Goal, Loop hoặc TypeSafe/Jev. Tour chỉ điều hướng giao diện, không gửi tin nhắn, đổi model hay bật tính năng; đóng sẽ khôi phục trang trước đó. Hoàn tất hoặc bỏ qua được ghi nhớ riêng với trạng thái kết nối; nhấn Escape chỉ đóng lần này. Mở lại bất kỳ lúc nào bằng `/tutorial` hoặc tìm hướng dẫn trong bảng lệnh `Cmd+K`.

Tên hiển thị mới là **Wisa** (`Wisa.app` trên macOS, `Wisa.exe` trên Windows). `appId`, thư mục hồ sơ, deep link, tên sidecar và tên tệp phát hành `wisa-studio-*` không đổi. Khi nâng cấp từ WISA STUDIO trên macOS, xóa bản ứng dụng cũ sau khi xác nhận Wisa mở đúng dữ liệu để tránh hai biểu tượng cùng tồn tại; không xóa thư mục hồ sơ.

### Tai thỏ và chạy nền

**Cài đặt → Tai thỏ** có trang riêng bằng cả năm ngôn ngữ. macOS dùng giao diện native tùy biến từ [Notch Island](https://github.com/MANISH007700/notch-island), mã nguồn MIT tại commit `6217ed2360ad4c0887abc725f9cd9e6e2ea02427`; Windows/Linux dùng thanh nổi Electron riêng. Không tải hoặc chạy bản cập nhật Notch độc lập.

Tai thỏ mặc định theo dõi từng phiên Wisa, tách rõ **nguồn phiên** với **nhà cung cấp/mô hình** thực tế (kể cả qua gateway). Phiên cần phản hồi và phiên lỗi lên trước; đang chạy, thử lại, nén ngữ cảnh, hoàn tất và đang nghỉ có trạng thái riêng. Thẻ hiện dự án, hoạt động hoặc lỗi gần nhất và thời gian chạy khi có dữ liệu; bấm **Mở phiên** để trở lại đúng tab. Tổng quan dùng số phiên/mô hình thực, không giả lập quota của Claude/Codex hay suy đoán provider từ tên mô hình.

Trình thiết kế cho thêm/xóa/sắp xếp tiện ích **Phiên, Đồng hồ, Ghi chú, Hoạt động**, chỉnh tiêu đề/nội dung, màu nền/chữ/nhấn, chiều rộng, độ đục, bo góc, số thẻ hiển thị và hành vi rê chuột/phê duyệt/âm thanh/phím tắt. Chỉnh sửa là bản nháp cho tới khi bấm **Lưu cấu hình**; có thể bỏ thay đổi. Xem trước chỉ mô tả bố cục, không tạo dữ liệu phiên giả. Yêu cầu duyệt vẫn truy cập được khi bố cục không có tiện ích Phiên.

**Xuất mẫu / Nhập mẫu** dùng JSON `wisa-notch` phiên bản 1, tối đa 64 KiB. Mẫu chỉ chứa giao diện/hành vi và lựa chọn agent hiển thị; không chứa token, đường dẫn bridge, hook đã cài hoặc quyền. Nhập cần xác nhận thay cấu hình và không tự kết nối agent.

Gõ **`/customize-notch`** trong phiên Agent để bật công cụ `notch_app` cùng hướng dẫn SDK cho riêng phiên đó. Sau đó yêu cầu một mini-app HTML/CSS/JavaScript bất kỳ: trò chơi, đồng hồ, bảng phiên hoặc giao diện riêng, không giới hạn vào các tiện ích có sẵn. Agent lưu mã nguồn thành phiên bản, mở xem trước rồi đề nghị áp dụng; hộp thoại Wisa xác nhận đúng app/phiên bản trước khi thay Tai thỏ. `/customize-notch off`, đổi phiên hoặc khởi động lại sidecar thu hồi công cụ, không xóa app đã lưu. **Cài đặt → Tai thỏ → Mini-app** quản lý phiên bản, xem trước, áp dụng/khôi phục và dừng để trở về Tai thỏ mặc định. App được áp dụng tự khôi phục khi mở Wisa.

Mini-app chạy trong sandbox riêng, không có Node/Electron, tệp, mạng hay quyền hệ thống mặc định. SDK cung cấp kho trạng thái riêng và các yêu cầu qua cầu nối Wisa; đọc phiên, clipboard, thông báo, mở URL hoặc chạy chương trình hệ thống phải xác nhận từng thao tác cụ thể. Quyền không đi theo mã HTML hoặc phiên bản đã lưu. Dùng `notch_app` với `read` để lấy toàn bộ mã nguồn/SDK và `save` để nhập lại thành phiên bản mới; không đưa khóa hoặc dữ liệu bí mật vào HTML chia sẻ.

Wisa có sẵn cầu nối phiên và yêu cầu tương tác. Claude Code/Codex có hook phê duyệt `allow/deny`; Cursor, Gemini CLI, Copilot và OpenCode chỉ gửi hoạt động/thông báo, quyền vẫn ở agent gốc. Bấm **Kết nối** và xác nhận đúng agent/đường dẫn để cài hook hoặc plugin; **Ngắt kết nối** chỉ gỡ phần Wisa, giữ cấu hình khác và sao lưu trước khi sửa. Không tự bật trust hoặc policy hooks. Hook dùng thư mục mặc định trong home; hồ sơ agent có đường dẫn tùy chỉnh cần adapter riêng. Với **Tác nhân tùy chỉnh**, kết nối tạo metadata giao thức tại đường dẫn hiển thị; adapter dùng lệnh được cung cấp hoặc HTTP loopback xác thực. Không chia sẻ `bridge.json` hay token. Timeout, mất kết nối hoặc phản hồi không hợp lệ không cấp quyền: agent phải dùng prompt gốc. Không thực thi lệnh terminal hoặc tự cấp quyền từ nội dung hook.

Phản hồi thuộc đúng request/phiên; trả lời ở nơi khác hủy bản sao còn lại. Đăng nhập, trình sửa và biểu mẫu không hỗ trợ vẫn ở Wisa. Nút mở phiên ngoài chỉ đưa Wisa ra trước, không chạy lệnh hoặc tự nhảy vào terminal bên ngoài. Tai thỏ không có nút dừng/gửi prompt mới cho mọi agent. Phím tắt duyệt native: `⌘Y`/`⌘N`; thanh nổi: `Ctrl+Alt+Y`/`Ctrl+Alt+N` (chỉ khi bật và có yêu cầu hợp lệ).

Đóng cửa sổ giữ tab, draft và sidecar chạy nền. Mở lại bằng Dock, tray/menu bar hoặc phím tắt hiện/ẩn. **Thoát Wisa** mới kết thúc ứng dụng và vẫn xác nhận nếu có công việc hoặc file chưa lưu. Nếu không có tray/Dock để mở lại, ứng dụng giữ cửa sổ thay vì làm nó biến mất. Không tự thêm vào khởi động cùng hệ điều hành.

Trên macOS, `bun run dev` dựng helper nếu thiếu hoặc nguồn đã đổi; cần Xcode Command Line Tools. `bun run build:notch-island` dựng helper universal Apple Silicon/Intel. Mã nguồn và giấy phép ở `native/notch-island/`; binary ở `resources/notch-island/` không commit.

### Chia khung cho hai phiên Agent

Mở hai tab Agent trong cùng workspace, bấm chuột phải lên một tab rồi chọn chia sang phải hoặc chia xuống dưới. Với cửa sổ hẹp, Studio xếp hai khung theo chiều dọc mà không đổi bố cục đã lưu. Bạn có thể yêu cầu một phiên xem trạng thái hoặc gửi lời nhắn bàn giao qua `workspace_peer`. Lời nhắn nằm trong bộ nhớ và chỉ được đọc khi phiên nhận gọi `receive`; nó không bắt đầu hay ngắt lượt đang chạy. Bỏ chia khung, chuyển phiên hoặc đóng tab sẽ xóa lời nhắn chưa đọc.

Thanh bên phải phủ lên khung đang chọn. **Shift+Tab** đổi chế độ Kế hoạch tại ô soạn mà không mở thanh bên. Nút **Terminal** trên thanh bên mở terminal của hệ điều hành tại workspace của tab đang chọn. Lệnh tương tác do agent chạy vẫn dùng bảng terminal của Studio.

### Công cụ trong Work và Coding

Coding dùng cấu hình công cụ và `edit.mode` / `edit.modelVariants` của Core. Studio không còn đọc tùy chọn Hồ sơ công cụ cũ của GUI. Work có các công cụ đọc/sửa/ghi tệp, `bash`, `eval`, tìm kiếm và `computer`: ưu tiên công cụ tệp và lệnh cho xử lý dữ liệu, chạy chương trình và công việc không cần giao diện; dùng computer use cho tương tác ứng dụng, điều khiển GUI và kiểm tra trực quan. Work bật `computer` mặc định nhưng không bắt buộc dùng nó; `computer.enabled: false`, yêu cầu phê duyệt và `--no-tools` vẫn có hiệu lực.

Computer trong Wisa dùng chế độ phê duyệt chung: mặc định **Full access**, không hỏi lại cho từng thao tác đọc, click, gõ hay sửa giao diện, kể cả lời gọi qua bridge hoặc Agent con. Cấu hình phê duyệt/chặn do người dùng đặt, thư mục hạn chế, giới hạn công cụ, quyền hệ điều hành và xác nhận an toàn bắt buộc của nhà cung cấp vẫn có hiệu lực.

`task.judgeRouting` tắt mặc định. Khi bật, Judge native đã cấu hình có thể nhận một đoạn trích giới hạn của từng nhiệm vụ subagent chưa ghim, không nhận bản ghi hội thoại cha. Judge chỉ được chọn tuyến đã cấp quyền. Lựa chọn ghim và cách phân giải mặc định của Core vẫn có hiệu lực.

### Kiến thức dự án trong Obsidian

Trong Memory → Kiến thức dự án, bật `vault.enabled` rồi chọn một Obsidian Vault có sẵn. Ghi chú và bài học đã duyệt của dự án được lưu thành Markdown trong vault, không ghi thêm một bản vào Memory cục bộ. Nếu vault bị tắt hoặc không truy cập được, Studio báo lỗi thay vì tự đổi nguồn. Memory tự động vẫn hoạt động riêng; chọn vault không sao chép hay xóa dữ liệu cũ.

### Nhập chính tả và đọc to tiếng Việt

Studio mặc định dùng Whisper Small cục bộ với tiếng Việt nếu bạn chưa chọn mô hình hoặc ngôn ngữ. Chỉ dùng dịch vụ nhập chính tả đám mây khi bạn chọn rõ mô hình đám mây; lỗi cục bộ không làm bản ghi bị gửi lên dịch vụ.

Vào Cài đặt → Nhà cung cấp → Dịch vụ, chọn **Giọng đọc tiếng Việt** rồi bấm **Nghe thử**. VAIS-1000 là giọng Bắc, có thể cần tải mô hình một lần; văn bản được tổng hợp tại máy. Tùy chọn giọng hệ thống dùng giọng tiếng Việt đã cài hoặc báo thiếu. Đọc to phát tin nhắn mới theo thứ tự, có thể dừng cho lượt đang chạy, và không đọc lại lịch sử đã tải.

### Duyệt web bằng Browser Use

Nhập yêu cầu trong tab Agent, ví dụ: “Dùng `browser_use` mở https://example.com và cho tôi biết tiêu đề trang.” Agent gọi công cụ `browser_use` của OMP; không còn nút quả địa cầu hay cửa sổ Trình duyệt WISA tích hợp.

Browser Use luôn chạy bằng cửa sổ trình duyệt đầy đủ, không có chế độ headless; bạn có thể theo dõi và tự thao tác. Kiểm tra gói khi cập nhật cũng mở cửa sổ hiển thị với hồ sơ tạm riêng, rồi đóng sau khi kiểm tra xong.

Studio đi kèm gói Python chính thức [Browser Use](https://github.com/browser-use/browser-use) và Chromium cục bộ. Khi agent bắt đầu duyệt, Chromium mở một cửa sổ riêng; bạn có thể bấm, gõ và chuyển tab trực tiếp. Browser Use dùng một hồ sơ bền vững riêng của Studio tại `<userData>/browser-use/profile`, dùng chung giữa các tab Agent tương tác. Cookies, lịch sử, local storage và dữ liệu trình duyệt đã lưu được giữ qua đổi phiên và khởi động lại app. Các tab trình duyệt cũng dùng chung khi app đang chạy; các lệnh phải chạy tuần tự. Studio không nhập hồ sơ Chrome cá nhân hay dữ liệu Trình duyệt WISA cũ, và không xóa hồ sơ này khi đóng phiên. Hồ sơ chứa dữ liệu đăng nhập nhạy cảm: không chia sẻ hoặc commit thư mục này. Chromium dùng mock keychain trên macOS và password-store basic trên Linux như launcher Browser Use chính thức: không coi dữ liệu lưu tại đây là được mã hóa an toàn; cần bảo vệ tài khoản OS và ổ đĩa. Chức năng lưu mật khẩu phụ thuộc Chromium, không phải kho mật khẩu của Studio.

Nếu máy đã cài Google Chrome, Browser Use ưu tiên executable Chrome chính thức và dùng hồ sơ riêng tại `<userData>/browser-use/chrome-profile`; không kết nối Chrome cá nhân đang mở, không sao chép cookies/mật khẩu và không dùng chung hồ sơ với Chromium đóng gói. Nếu chưa có Chrome, Studio dùng Chromium đi kèm. Có thể chọn rõ bằng `WISA_BROWSER_USE_BROWSER=chrome` hoặc `WISA_BROWSER_USE_BROWSER=chromium` khi mở Studio; chọn Chrome mà chưa cài sẽ báo lỗi, không âm thầm đổi engine sau lỗi đăng nhập. Đổi engine không di chuyển dữ liệu giữa hai hồ sơ. Luồng Google/SSO phải được kiểm chứng bằng đăng nhập thật do người dùng thao tác; kiểm thử local không chứng minh đăng nhập Google thành công.

Agent ưu tiên Browser Use, không bắt buộc dùng độc quyền: có thể chọn Playwright MCP hoặc công cụ khác đang có khi phù hợp, theo quyền được cấp và yêu cầu của bạn. Nhãn “Test Browser” không phải nguyên nhân duy nhất khiến Gmail từ chối: [Google có thể chặn trình duyệt được điều khiển bằng phần mềm](https://support.google.com/accounts/answer/7675428). Hồ sơ bền vững giữ đăng nhập được chấp nhận nhưng không bảo đảm Google cho đăng nhập mới. Không giả mạo trình duyệt hoặc né kiểm tra bảo mật; khi bị chặn, dùng trình duyệt được Google hỗ trợ hoặc kết nối Gmail được cấp quyền riêng.

Studio kiểm tra bản ổn định mới nhất của gói Python Browser Use trên GitHub khi mở app và mỗi ngày app còn chạy. Nếu cài đặt và kiểm thử Chromium thành công, lần mở trình duyệt sau khi trình duyệt hiện tại đã thoát dùng gói mới; trình duyệt đang mở tiếp tục dùng gói cũ. Kiểm thử cập nhật dùng hồ sơ tạm, không chạm hồ sơ đã lưu. Cập nhật này không thay phiên bản Chromium đóng gói; Chromium được cập nhật cùng bản Studio. Không cần cài Python hay tải Chromium ở lần chạy đầu. Nếu mất mạng hoặc bản mới lỗi, Studio giữ nguyên bản đang hoạt động.

Để chạy ngoại tuyến hoặc kiểm thử với phiên bản cố định, mở Studio với `WISA_BROWSER_USE_AUTO_UPDATE=0`. Thiết lập này chỉ tắt cập nhật Browser Use, không tắt công cụ duyệt web.

### Plugin mở rộng giao diện Wisa

**Plugin** thêm panel bên cạnh cuộc hội thoại, mục sidebar, view riêng và component vào các vị trí `workspace.header`, `workspace.footer`, `sidebar.footer`. Đây là SDK giao diện của Wisa, tách biệt với **Gói Agent** bên dưới.

Mở **Danh mục công cụ → Plugin** để nhập gói `.wisa-app-plugin.json`, xem quyền mạng, bật/tắt hoặc gỡ. Các mục giao diện do Plugin đã bật đóng góp cũng nằm trong danh mục này. Cài, cập nhật và bật lại cần xác nhận; tắt sẽ thu hồi bridge ngay. Plugin không nhận API key, lịch sử trò chuyện, công cụ Agent hay quyền truy cập file của Studio. Dữ liệu riêng không được mã hóa; chỉ cài mã bạn tin cậy.

Gõ `/customize-plugin <ý tưởng>` trong thẻ Agent/Làm việc để nhờ tạo **Plugin giao diện**. Không có ý tưởng kèm theo thì lệnh mở trình quản lý và bật công cụ tạo Plugin cho phiên đó; `off` thu hồi công cụ. Agent chỉ lưu bản nháp: bạn xem manifest/HTML, chọn cài và xác nhận native. Có thể tạo ví dụ Quick notes và xuất gói nguồn ngay trong trình quản lý. Luồng Gói Agent dùng lệnh riêng `/customize-agent-pack`.

Xem [SDK Plugin và hướng dẫn tạo gói](docs/vi/app-plugins.md), [kiểu TypeScript](sdk/app-plugins/index.d.ts) và [ví dụ Workbench Notes](examples/plugins/workbench).

### Tự tạo và chia sẻ gói Agent

**Gói Agent** chứa Skills, MCP, lệnh, agent, hooks hoặc mã extension chạy trong Core. **Xưởng gói Agent** cho phép tạo bản nháp có phiên bản, xem từng tệp nguồn, áp dụng cho Agent và xuất/nhập gói cộng đồng. Đây không phải SDK plugin mở rộng giao diện Wisa: không đăng ký panel, mục sidebar hay component Studio.

- `/customize-agent-pack`: bật công cụ soạn gói Agent cho phiên hiện tại và mở xưởng.
- `/customize-agent-pack <ý tưởng>`: bật công cụ và gửi yêu cầu tạo bản nháp cho Agent.
- `/customize-agent-pack off`: thu hồi công cụ; không gỡ gói đã cài.
- **Gói Agent → Tạo gói Agent → Tạo ví dụ**: tạo Quick Brief, xem nguồn, áp dụng rồi dùng `/quick-brief:quick-brief`.

Agent không tự áp dụng bản nháp. Apply cần xác nhận native; extensions/hooks/MCP có thể chạy với quyền tài khoản người dùng, **không phải sandbox**. Các thành phần khai báo được nạp lại bằng Core; mã thực thi có thể cần restart Agent của thẻ, không cần khởi động lại Wisa. Export chỉ lưu source qua hộp thoại hệ điều hành; import chỉ tạo bản nháp chưa thực thi. Định dạng gói tương thích giữ nguyên; lệnh tác giả là `/customize-agent-pack`. Xem [hướng dẫn và giới hạn gói Agent](docs/vi/plugin-studio.md).

## Cài đặt

Tải gói ở trên, mở lên, dán API key (hoặc chọn provider khác) là dùng được. Không cần cài Node, Bun hay omp CLI — agent đã nằm trong gói.

Chi tiết theo từng nền tảng, cách đặt lại dữ liệu và xử lý lỗi khi mở app: [docs/vi/cai-dat.md](docs/vi/cai-dat.md).

### Nhập dữ liệu Claude và ChatGPT

Mở chức năng nhập dữ liệu, chọn bản xuất chính thức và mở tệp ZIP hoặc JSON đã tải về. Xem trước hội thoại, lọc, chọn từng cuộc hoặc toàn bộ rồi nhập; hội thoại đã nhập có thể tiếp tục trong WISA. Claude Code và Codex là các nguồn phiên cục bộ riêng, không phải lịch sử từ ứng dụng Claude hay ChatGPT.

- Claude: vào **Settings → Privacy → Export data**; xem [hướng dẫn chính thức](https://support.claude.com/en/articles/9450526-export-your-claude-data).
- ChatGPT: vào **Settings → Data controls → Export data**; xem [hướng dẫn chính thức](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data).
- Nhập chạy cục bộ, không cần cookie hay đăng nhập tài khoản nguồn. WISA giữ nguyên tệp nguồn, lưu bản sao riêng trong profile agent và cung cấp thư mục tham chiếu cho project, tài liệu, tệp cùng metadata có trong gói. Cấu hình, bộ nhớ và hướng dẫn từ nguồn không tự trở thành cấu hình hay quyền của WISA.
- Đây không phải chuyển nguyên tài khoản: Anthropic không đưa tệp gốc đã tải lên vào bản xuất Claude. JSON riêng lẻ cũng không chứa các tệp nằm bên cạnh nó. Dữ liệu không chuyển thành chat được giữ để tham chiếu và báo rõ; WISA không khôi phục tệp vắng mặt. Khi tiếp tục hội thoại, nội dung gửi mô hình vẫn đi tới nhà cung cấp bạn đã cấu hình.

## Vị trí dữ liệu và cùng tồn tại

WISA STUDIO giữ dữ liệu riêng và không đọc hay ghi `~/.omp`. Không có di chuyển dữ liệu tự động từ bản cũ.

| Dữ liệu | macOS | Windows | Linux |
|---|---|---|---|
| Cài đặt app, tab, lịch tác vụ, chỉ mục hội thoại, `logs/gui-runtime.jsonl` | `~/Library/Application Support/wisa-studio` | `%APPDATA%\wisa-studio` | `~/.config/wisa-studio` |
| Cấu hình agent: `models.yml`, MCP, skills, phiên | `~/.wisa-studio/agent` | `%USERPROFILE%\.wisa-studio\agent` | `~/.wisa-studio/agent` |
| Nhật ký agent | `~/.wisa-studio/logs` | `%USERPROFILE%\.wisa-studio\logs` | `~/.wisa-studio/logs` |
| Cấu hình dự án (trong thư mục làm việc) | `.wisa-studio/` | `.wisa-studio\` | `.wisa-studio/` |

Chạy phát triển (`bun run dev`) dùng `wisa-studio-dev` và `~/.wisa-studio-dev/agent`. Thư mục tạm của agent là `~/.wisa-studio-dev/tmp`.

Kiểm thử và tự động hóa có thể đặt `WISA_PROFILE_ROOT` (đường dẫn tuyệt đối) để chuyển toàn bộ dữ liệu trên sang `<root>/appData/wisa-studio` và `<root>/.wisa-studio/agent`. Đây là biến dành cho kiểm thử, không phải cách chọn thư mục dữ liệu tùy ý.

Các bản cũ lưu dữ liệu ở `…/omp` (userData) và `~/.omp` (agent). WISA STUDIO không sao chép, di chuyển hay xoá dữ liệu đó. API key đã lưu phải dán lại trong bản mới.

Cùng tồn tại:

- Với bản upstream `omp` (`productName: omp`, `appId: sh.omp.gui`) bản mới cài riêng: khác thư mục cài và định danh.
- Bản WISA STUDIO cũ (`appId: sh.omp.gui`) dùng `WISA STUDIO.app`; bản mới dùng tên hiển thị Wisa và `Wisa.app`. Thư mục dữ liệu cũ không bị đụng tới; hai tệp ứng dụng có thể cùng tồn tại nhưng không dùng chung định danh hoặc hồ sơ.
- Bản WISA cũ đọc cùng feed phát hành, nên trình tự cập nhật có thể cài bản mới tại chỗ. Cập nhật đó không mang theo dữ liệu: ứng dụng mở trên thư mục dữ liệu mới, còn key và quyền macOS gắn với định danh cũ không đi theo.
- Bản upstream `nornzach/oh-my-pi-gui` đọc feed riêng, không nhận bản WISA.
- WISA STUDIO không phải sandbox. Agent chạy với môi trường shell đăng nhập, PATH, cấu hình Git và SSH, và các thư mục làm việc bạn mở. Những thứ này được dùng chung có chủ ý.

## Phát triển

Repo này là GUI repo. Agent trong monorepo OMP Core được biên dịch thành sidecar. Chạy các lệnh sau từ `packages/gui` trong monorepo; với checkout GUI độc lập, đặt `WISA_CORE_ROOT` thành đường dẫn tuyệt đối tới checkout Core khi dựng sidecar hoặc chạy `scripts/sync-upstream.sh`:

```bash
bun install
bun run build:omp          # → resources/omp (arm64)
bun run build:omp:x64      # → resources/omp.x64 (Intel)
bun run build:omp:win      # → resources/omp.exe
bun run build              # → out/
bun run dev                # HMR; dùng resources/omp[.exe], OMP_BUNDLED_OMP hoặc build từ mã nguồn
bun run dev --stop         # từ terminal khác: dừng GUI dev, Vite và sidecar của phiên đó
```

Kiểm tra trước khi gửi PR:

```bash
bunx vitest run
bun run check:types
bunx biome check .
bun run check:locale       # ru + vi phủ đủ mọi setting mà sidecar cung cấp
bun run build
```

`bun run dev` chạy tách biệt với bản đã cài: userData `wisa-studio-dev`, profile agent `~/.wisa-studio-dev/agent`, không đăng ký URL scheme với hệ điều hành, không chiếm phím tắt toàn cục.

Main và preload cũng được theo dõi thay đổi; khi chúng được dựng lại, Electron khởi động lại hoặc tải lại cửa sổ để giữ IPC đồng bộ với renderer. Nếu một phiên dev cũ báo cần khởi động lại, thoát và chạy lại `bun run dev` một lần; chỉ tải lại cửa sổ không cập nhật main process.

`bun run dev --stop` chỉ dừng tiến trình do `bun run dev` của checkout và profile hiện tại khởi động, không tắt bản đã cài. Nếu lúc khởi động có đặt `WISA_PROFILE_ROOT`, dùng cùng giá trị khi dừng. Lệnh này ngắt cả tác vụ dev đang chạy.

Giao diện dùng vật liệu Liquid Glass từ [OpenGlass UI](https://github.com/moekoelueker/open-glass-ui) (MIT, ghim phiên bản trong `package.json`). `src/renderer/lib/liquid-glass.ts` tạo token một lần lúc khởi động; `src/renderer/styles/liquid-glass.css` ánh xạ chúng vào design system chung. Thêm màn hình bằng các primitive/class hiện có, không thêm blur theo từng hàng. Màu theo theme hiện tại; chế độ giảm độ trong suốt và tương phản cao dùng vật liệu đặc, không blur.

Ghi đè chỉ dành cho phát triển, chỉ với bản chưa đóng gói: `OMP_BUNDLED_OMP=<path>` chạy binary đó thay cho `resources/omp`, và `OMP_SIDECAR=source` chạy mã nguồn coding-agent của monorepo qua bun. Bản đóng gói bỏ qua cả hai. App không kiểm tra rằng bản ghi đè hiểu `PI_CONFIG_SOURCES` / `PI_PROJECT_CONFIG_DIR` hay profile cách ly; dùng chúng là trách nhiệm của bạn.

### Website sản phẩm

`site/` là mã nguồn landing page tĩnh. Chạy `bun run build:site` để dựng `dist/site/`, rồi phục vụ thư mục đó bằng HTTP để xem thử. Không mở trực tiếp HTML nguồn: GSAP được bundle và token OpenGlass, ảnh tối ưu cùng font Inter cục bộ được tạo ở bước build. `bun test site/site.test.js` kiểm tra cách chọn đúng tệp tải từ GitHub Releases; thiếu API hoặc JavaScript vẫn có liên kết tới Releases.

Workflow Pages dựng và xuất bản `dist/site/`; không đưa mã test hay dependencies lên website. Metadata, FAQ có dữ liệu cấu trúc, `sitemap.xml`, `llms.txt` và `llms-full.txt` dùng cùng thông tin sản phẩm. Các tệp này không bảo đảm xếp hạng hoặc xuất hiện trong câu trả lời AI. `robots.txt` dưới project path chỉ mang tính tham khảo vì crawler đọc robots ở gốc host; trang điều khiển điện thoại có `noindex` riêng.


## Đóng gói và phát hành

Chạy `bun run build:browser-use` trên đúng hệ điều hành và kiến trúc đích trước khi đóng gói hoặc thử công cụ duyệt web ở chế độ phát triển. Lệnh này chuẩn bị gói Python chính thức và bản Chromium mã nguồn mở đã ghim trong `resources/browser-use`.

```bash
bun run package:mac:arm64 -- --publish never   # dist/wisa-studio-<ver>-arm64.dmg
bun run package:mac:x64   -- --publish never   # dist/wisa-studio-<ver>-x64.dmg
bun run package:win       -- --publish never   # NSIS + portable
bun run package:linux     -- --publish never   # AppImage + deb
```

Quy trình phát hành đầy đủ, gồm thứ tự build sidecar và kiểm tra gói, nằm trong [AGENTS.md](AGENTS.md) — đọc trước khi cắt bản. Định danh đóng gói và các bước cutover nằm trong [docs/vi/appid-va-cap-nhat.md](docs/vi/appid-va-cap-nhat.md).

Mỗi push `main` (trừ thay đổi chỉ trong `site/**`) dựng và kiểm chứng candidate đầy đủ trên Windows, Linux, macOS arm64/Intel, nhưng không có quyền ghi release. Chốt version và Core pin trước khi push; đợi cả ba workflow thành công, rồi gắn tag đúng commit đó. Dispatch thủ công chỉ promote các byte đã kiểm chứng nếu trùng toàn bộ GUI/Core SHA: kiểm lại provenance, digest artifact, SHA-256 installer và SHA-512/size của feed; không build lại và không ghi đè asset. Candidate giữ bảy ngày; thiếu/hết hạn thì build và kiểm chứng đầy đủ, candidate sai hash thì dừng. Override nguồn luôn chạy đường build đầy đủ. Mục tiêu 2–3 phút là độ trễ promote khi candidate đã sẵn sàng, không phải tổng thời gian từ thay đổi source tới installer; chưa có số đo CI xác nhận mục tiêu này. Cache dependency/Browser Use/native addon vẫn hỗ trợ đường cold, không thay thế native runtime gate.

## Giấy phép và ghi công

Từ v0.9.55, phần đóng góp của WinSell trong đúng hai tệp SEO Audit được cấp theo PolyForm Strict 1.0.0; xem [phạm vi giấy phép](LICENSE-SCOPE.md). [Giấy phép MIT](LICENSE), thông báo bản quyền gốc và các quyền đã được cấp theo MIT vẫn được giữ.

- oh-my-pi (upstream): https://github.com/can1357/oh-my-pi
- Lớp GUI gốc mà bản này dựa trên (MIT), cùng bản quyền gốc: xem [NOTICE](NOTICE).
- Những người đóng góp cho WISA STUDIO: [lịch sử ghi công trên GitHub](https://github.com/smokeyduck/wisa-studio/graphs/contributors). Bạn có thể [báo lỗi hoặc đề xuất cải tiến](https://github.com/smokeyduck/wisa-studio/issues) và [gửi pull request](https://github.com/smokeyduck/wisa-studio/pulls).

WISA STUDIO không liên kết, không được bảo trợ bởi Anthropic, OpenAI, Google hay bất kỳ nhà cung cấp mô hình nào. Xem [NOTICE](NOTICE).
