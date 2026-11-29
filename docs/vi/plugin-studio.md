# Xưởng gói Agent: tự tạo và chia sẻ gói mở rộng Agent

## Wisa đã có gì?

Wisa có trang **Gói Agent**, danh mục nguồn, quản lý cài đặt/bật/tắt và cấu hình gói. OMP Core được ghim trong `sidecar-source.json` sở hữu discovery, skills, prompt commands, agents, hooks, MCP, extensions và theme tokens. Xưởng gói Agent bổ sung luồng **tạo bản nháp → xem nguồn → áp dụng → chia sẻ**, không thay plugin loader của Core.

**Gói Agent không phải Plugin giao diện Wisa.** Gói có thể chứa mã extension thực thi để thêm tool, lệnh hoặc hooks của Agent; xưởng này không đăng ký panel, mục sidebar hay component Studio. Lệnh tác giả là `/customize-agent-pack`, tool là `customize_agent_pack`; định dạng gói bên dưới giữ nguyên. Muốn tạo Plugin giao diện bằng SDK `window.wisa`, dùng `/customize-plugin` và xem [SDK Plugin Wisa](app-plugins.md).

## Kết quả nghiên cứu

Các nguồn chính thức được đọc ngày 2026-11-29:

| Sản phẩm | Đơn vị mở rộng và cách phát triển | Điều Wisa học theo |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/plugins/create) | Plugin directory, `.claude-plugin/plugin.json`, skills/agents/hooks/MCP; `plugin-dev:create-plugin`; `/reload-plugins` | Tạo bằng agent, định dạng nguồn rõ ràng, kiểm tra trước khi cài |
| [Codex / ChatGPT](https://developers.openai.com/plugins/concepts/plugins) | Skills + MCP, UI tùy chọn qua MCP Apps; [plugin-creator và packaging](https://developers.openai.com/plugins/build/plugins) | Dùng thành phần native thay vì phát minh lại tool runtime; một package có thể chia sẻ |
| [Antigravity](https://antigravity.google/docs/build-plugins) | Manifest, skills, MCP, agents, rules, hooks; validate/install local; phân phối repository/marketplace | Vòng lặp local trước, community sau; đơn vị cài đặt có phiên bản |
| [Devin](https://docs.devin.ai/cli/extensibility/plugins/overview) | Skills cùng rules/hooks/MCP/subagents; local folder/Git; quyền và thành phần tùy surface | Phải nói rõ thành phần nào thực sự chạy ở host, không hứa mọi plugin tương thích mọi app |
| [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/extension-cookbook.md) | Plugin mã thực thi qua Cordis: đăng ký tool, can thiệp lifecycle/policy, UI, protocol driver và các contribution point | Đây là mô hình mở rộng nền tảng, rộng hơn kho gói Agent hiện tại. Không tuyên bố Wisa đã có cùng SDK hoặc HMR |

Các định dạng không tương đương hoàn toàn. Wisa không tự động chạy plugin của sản phẩm khác chỉ vì tên manifest giống nhau. Marketplace native hiện có tiếp tục chịu trách nhiệm nhập các nguồn nó hỗ trợ.

## Dùng ngay

Trong tab Agent hoặc Làm việc:

```text
/customize-agent-pack
```

Lệnh này cấp công cụ `customize_agent_pack` **chỉ cho phiên hiện tại**, rồi mở Xưởng gói Agent. Đóng cửa sổ và mô tả gói muốn tạo; hoặc gửi cả ý tưởng trong một lệnh:

```text
/customize-agent-pack Tạo gói Agent tổng hợp bàn giao dự án: quyết định, tệp đã sửa, kiểm tra đã chạy và rủi ro còn lại.
```

Agent lưu nguồn thành bản nháp, không tự cài. Mở **Gói Agent → Tạo gói Agent** hoặc chạy lại `/customize-agent-pack`, chọn bản nháp và đọc từng tệp. Bấm **Áp dụng**, rồi xác nhận hộp thoại native ghi đúng gói, revision, tệp và phạm vi hồ sơ người dùng.

- `on`: bật công cụ và mở Studio.
- `off`: thu hồi công cụ ngay; không gỡ gói đã cài.
- Đổi phiên, đóng tab hoặc khởi động lại sidecar thu hồi quyền tác giả.
- Phiên chat không có công cụ không được bật công cụ tác giả/cài gói.
- Không cài khi agent đang chạy, compact hoặc còn công việc bất đồng bộ.

**Ví dụ không cần gọi mô hình:** trong xưởng, tạo ví dụ Quick Brief, xem `commands/quick-brief.md`, áp dụng, rồi gõ `/quick-brief:quick-brief`. Core đặt namespace theo tên gói để tránh xung đột. Đây là prompt native để tạo bản bàn giao dựa trên ngữ cảnh thật; không chạy hook hoặc cài dependency. Việc Agent viết bản bàn giao vẫn dùng nhà cung cấp mô hình đã cấu hình.

## Nạp vào Agent đang mở

Áp dụng dùng RPC marketplace/reload chính thức của Core, không sửa registry bằng tay, không chạy trình quản lý gói và không cần đóng Wisa. Prompt commands/skills được nạp lại; thay đổi có mã thực thi dùng cơ chế restart Agent của thẻ khi Core yêu cầu, giữ phiên hội thoại. Đây **không phải** HMR không gián đoạn cho mọi loại mã mở rộng.

Gói được cài trong hồ sơ Wisa của người dùng, dùng được giữa các dự án; không phải chỉ một thẻ. Những thẻ khác đã chạy không tự bị khởi động lại. Trang Gói Agent quản lý bật/tắt/gỡ và cấu hình. Xóa **bản nháp** trong xưởng không gỡ gói đang dùng.

## Export / import cộng đồng

**Export** lưu tệp `*.wisa-plugin.json` qua hộp thoại hệ điều hành. Gói chứa đúng source của revision đã chọn, không chứa lịch sử hội thoại, runtime state hay hồ sơ agent. Không có upload/publish tự động.

**Import** chọn gói đó để tạo bản nháp mới. Nhập không thực thi hoặc cài mã. ID đã có sẽ bị từ chối, không ghi đè. Sau khi nhập, đọc nguồn rồi áp dụng với xác nhận riêng. Có thể gửi tệp cho người khác hoặc đặt nó trên repository cộng đồng; không cần tài khoản marketplace.

```json
{
  "format": "wisa-plugin",
  "version": 1,
  "id": "my-plugin",
  "files": {
    ".claude-plugin/plugin.json": "{\"name\":\"my-plugin\",\"version\":\"1.0.0\",\"description\":\"My workflow\"}",
    "commands/my-workflow.md": "---\ndescription: Summarize current work\n---\nSummarize decisions and verified checks from the current conversation."
  }
}
```

Phần `files` chính là cây source native. Có thể tách nó thành thư mục để phân phối bằng marketplace native; wrapper JSON là định dạng trao đổi của Studio, không phải manifest universal mới.

## Phạm vi tùy biến và an toàn

- Hỗ trợ thành phần native: prompt commands, skills, agents, hooks, MCP, self-contained extensions và theme token JSON qua `package.json` → `omp.gui.theme`.
- Không có SDK trong xưởng để thêm panel/sidebar/component Studio; không inject JavaScript tùy ý vào React renderer của Wisa. HTML mini-app desktop dùng luồng `/customize-notch` riêng, có sandbox và SDK riêng.
- Native extensions/hooks/MCP **không có sandbox**: có thể chạy mã với quyền tài khoản người dùng. Cảnh báo và xác nhận cài đặt không biến mã đó thành an toàn; approvals của agent không phải sandbox cho extension.
- Skills và prompt commands cũng có thể tác động hành vi Agent. Mọi nguồn nhập và output gói đều là dữ liệu không đáng tin, không tự cấp quyền.
- Chỉ bundle source tự chứa và tài nguyên UTF-8; không `node_modules`, package scripts, dependency installation hoặc thông tin đăng nhập. Không có npm install/build tùy ý sau import.
- Kiểm tra đường dẫn traversal, symlink, tên trùng trên hệ thống không phân biệt hoa thường, xung đột file/thư mục và một số mẫu credential phổ biến. Bộ dò credential không phải chứng nhận source không chứa bí mật; tác giả vẫn phải kiểm tra trước export.
- Tối đa 128 tệp, 512 KiB/tệp và 2 MiB source. 32 drafts, 32 revisions/draft, store 32 MiB; immutable prepared snapshots giới hạn 128 bản/64 MiB. Chạm trần báo lỗi, không âm thầm xóa lịch sử.
- Save dùng revision đối chiếu để tránh đè bản sửa khác. Rollback đổi bản nháp về source cũ; phải Apply riêng để đổi bản cài.
- Source đã áp dụng nằm trong snapshot riêng. Sửa draft chưa Apply không đổi source gói đang chạy. Version materialized có hậu tố hash để không tái sử dụng cache source cũ; source export không bị đổi version.
- Store hỏng được giữ nguyên và báo lỗi, không tự reset hoặc fallback vào hồ sơ thật.
