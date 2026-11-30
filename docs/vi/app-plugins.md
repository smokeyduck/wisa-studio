# SDK Plugin giao diện Wisa

Plugin mở rộng **cửa sổ Wisa**, không phải môi trường Agent. Dùng Gói Agent nếu bạn cần kỹ năng, MCP, hook hay lệnh của Core; xem [hướng dẫn Gói Agent](plugin-studio.md).

## Tạo Plugin bằng Agent

Trong thẻ Agent hoặc Làm việc:

```text
/customize-plugin Tạo một bảng ghi chú ở sidebar và panel bên cạnh cuộc hội thoại.
```

Lệnh bật riêng công cụ `customize_plugin` cho phiên gốc và gửi yêu cầu tạo **Plugin giao diện Wisa**, không tạo Gói Agent. Agent đọc SDK từ mô tả tool, lưu `AppPluginPackage` vào bản nháp có revision; không tự cài hoặc thực thi. Mở **Plugin → Bản nháp Plugin → Xem mã nguồn**, kiểm tra manifest, HTML và origin mạng rồi chọn **Cài phiên bản này**. Xác nhận native là bước riêng; đổi bản nháp trong lúc xem sẽ vô hiệu hóa nguồn/revision cũ.

- `/customize-plugin` hoặc `/customize-plugin on`: bật công cụ và mở trình quản lý.
- `/customize-plugin off`: thu hồi công cụ tạo Plugin, không gỡ Plugin đã cài.
- Đổi phiên, đóng thẻ hoặc khởi động lại sidecar thu hồi quyền tác giả.
- **Tạo ví dụ** tạo bản nháp Quick notes dùng được mà không cần gọi mô hình; vẫn phải xem nguồn và xác nhận cài.
- **Xuất gói mã nguồn** lưu đúng revision được xem qua hộp thoại hệ điều hành; không tự publish.
- Phiên chat không có công cụ hoặc phiên bị hạn chế không được tự cấp quyền tác giả.

Luồng tạo kỹ năng/MCP/hooks/Gói Agent dùng lệnh riêng `/customize-agent-pack`, tool `customize_agent_pack`.

## Chạy ví dụ

Từ checkout Wisa đã cài dependencies:

```sh
bun run plugin:pack examples/plugins/workbench /tmp/workbench.wisa-app-plugin.json
```

Trên Windows, thay `/tmp/workbench.wisa-app-plugin.json` bằng đường dẫn đầu ra phù hợp. Trong Wisa, mở **Plugin → Nhập tệp JSON**, chọn tệp, đọc tên/tác giả/phiên bản/vị trí giao diện/quyền mạng rồi xác nhận. Workbench Notes xuất hiện ở sidebar, có view bảng ghi chú, panel cạnh cuộc hội thoại và ba component. Ghi chú được giữ qua reload và lần mở Wisa sau, không gửi cho Agent.

Nguồn ví dụ: [`examples/plugins/workbench`](../../examples/plugins/workbench). Kiểu TypeScript: [`sdk/app-plugins/index.d.ts`](../../sdk/app-plugins/index.d.ts). Nếu dùng TypeScript, thêm đường dẫn tệp khai báo này vào `include` của dự án Plugin; bundle mã thành HTML tự chứa trước khi đóng gói. SDK được Wisa nạp trước mã của bạn; không cần nhúng thư viện runtime.

## Danh mục Plugin

**Đã cài** hiển thị Plugin đã nhập hoặc đã tạo. Mở một thẻ để xem quyền, bật/tắt, mở giao diện hoặc gỡ Plugin. **Cộng đồng** là danh mục tuyển chọn cho Plugin giao diện Wisa; không lấy mục từ danh mục Kỹ năng hay Gói Agent. Mở một thẻ rồi chọn **Xem trên GitHub** để đọc mã nguồn, hoặc chọn **Cài đặt**. Workbench Notes là ví dụ chính thức đi kèm Wisa nên cài được cả khi ngoại tuyến. Xác nhận cài chỉ lưu gói ở trạng thái tắt; chọn **Bật** trong **Đã cài** khi muốn chạy.

## Nhập từ GitHub

Mở **Plugin → Nhập từ GitHub** và dán một liên kết HTTPS công khai:

- Repo `https://github.com/chủ-sở-hữu/tên-repo` (có thể có đuôi `.git`): Wisa chỉ đọc `<tên-repo>.wisa-app-plugin.json` ở thư mục gốc nhánh mặc định. Tên tệp phân biệt chữ hoa và chữ thường.
- Liên kết tới tệp `*.wisa-app-plugin.json` đã đóng gói trên GitHub (`blob` hoặc URL raw), hoặc liên kết tải trực tiếp tới asset `*.wisa-app-plugin.json` của một release có phiên bản cụ thể.

Wisa không clone repo, không build và không cài dependencies. Sau khi bạn xác nhận, Plugin được lưu ở trạng thái tắt. Để chạy, chọn **Bật** và kiểm tra lại các quyền trong hộp thoại. Nếu repo không cung cấp gói Plugin Wisa, kiểm tra README của dự án; nếu dự án cung cấp MCP, hãy làm theo hướng dẫn MCP riêng của dự án.

## Manifest và gói nguồn

Thư mục nguồn có `manifest.json` và một hoặc nhiều tệp HTML tự chứa:

```json
{
  "apiVersion": 1,
  "id": "my-workbench",
  "name": "My Workbench",
  "version": "1.0.0",
  "description": "A workspace inside Wisa",
  "author": "Your name",
  "permissions": { "network": ["https://api.example.com"] },
  "contributes": [
    { "id": "notes", "title": "Notes", "kind": "sidebar", "entry": "index.html" },
    { "id": "board", "title": "Board", "kind": "view", "entry": "index.html" },
    { "id": "details", "title": "Details", "kind": "panel", "entry": "index.html" },
    { "id": "status", "title": "Status", "kind": "component", "slot": "workspace.footer", "height": 72, "entry": "status.html" }
  ]
}
```

- `sidebar`: đăng ký mục điều hướng; bấm để mở nội dung trong khu vực chính.
- `view`: thay vùng nội dung chính khi mở, không hủy DOM cuộc hội thoại phía sau.
- `panel`: mở cạnh cuộc hội thoại; đóng bằng nút trở lại hoặc `wisa.ui.close()`.
- `component`: tự gắn vào `workspace.header`, `workspace.footer` hoặc `sidebar.footer`. Chiều cao khai báo từ 48 đến 320 px.

Mỗi Plugin có tối đa 32 contributions và 32 tệp HTML; tổng gói JSON tối đa 8 MiB. ID Plugin và surface phải khớp `^[a-z][a-z0-9-]{0,63}$`, surface ID không trùng nhau. Đường dẫn entry tương đối chỉ dùng chữ/số, `_`, `-`, `/` và đuôi `.html`; không dùng `..`. CSS/JS nằm inline trong HTML; ảnh/font/media dùng data URL hoặc blob. Bundle React/Vue hoặc thư viện khác vào HTML của bạn, không tải script CDN lúc chạy.

Lệnh đóng gói kiểm tra cùng validator với ứng dụng. Tệp đầu ra có cấu trúc:

```json
{
  "format": "wisa-app-plugin",
  "manifest": { "apiVersion": 1, "id": "..." },
  "files": { "index.html": "<!doctype html>..." }
}
```

Đây là minh họa cấu trúc, không phải manifest hợp lệ đầy đủ; dùng manifest phía trên hoặc ví dụ Workbench Notes để tạo gói cài được. Wisa lưu bản nguồn đã duyệt; sửa thư mục gốc không tự đổi mã đang chạy. Đóng gói và nhập lại cùng ID để cập nhật; Wisa yêu cầu xác nhận lại và giữ dữ liệu riêng của Plugin.

## API `window.wisa`

```js
await wisa.ready;
const context = await wisa.context.get();
// context: apiVersion, pluginId, surfaceId, surface, language, theme
const previous = await wisa.storage.get("draft"); // null nếu chưa có
await wisa.storage.set("draft", { text: "My note" });
const unsubscribe = wisa.onContextChanged(next => {
  document.documentElement.lang = next.language;
});
await wisa.ui.open("details"); // chỉ surface của chính Plugin này
// await wisa.ui.close();
// unsubscribe();
```

Mỗi iframe có một bridge riêng. `context.surface` cho biết contribution đang chạy; cùng một entry có thể dùng cho nhiều surface. `language` là ngôn ngữ giao diện đã resolve; Plugin tự dịch nội dung của mình. Theme tự cập nhật qua các biến CSS:

```css
body { background: var(--wisa-background); color: var(--wisa-foreground); }
button { border-color: var(--wisa-border); color: var(--wisa-accent); }
p { color: var(--wisa-muted); }
```

`storage` chỉ nhận giá trị JSON hữu hạn, tối đa 1 MiB cho toàn bộ dữ liệu mỗi Plugin, dùng chung giữa các surface của Plugin đó. Không ghi token, mật khẩu hay thông tin nhạy cảm: dữ liệu không được mã hóa. Gỡ Plugin xóa cả nguồn và dữ liệu sau xác nhận.

### Mạng có quyền rõ ràng

```js
const result = await wisa.network.fetch("https://api.example.com/items", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ query: "notes" })
});
if (result.status >= 400) throw new Error(result.statusText);
const items = JSON.parse(result.body);
```

Kết quả là `{status, statusText, headers, body}`, **không phải** đối tượng `Response` của trình duyệt. Chỉ origin HTTP(S) chính xác đã khai báo và được người dùng duyệt mới dùng được: có scheme/port, không đường dẫn, wildcard hay dấu `/` cuối. Không theo redirect. Transport riêng không dùng cookies, HTTP auth, proxy credentials hoặc session của Studio; header `authorization`, `cookie`, `proxy-*` và các header đặc quyền bị chặn. Không có cơ chế mượn API key provider của Studio.

Giới hạn: timeout mạng 15 giây, response 2 MiB, body 1 MiB; broker tối đa 8 request đồng thời và 120 request/phút cho mỗi Plugin, gồm cả storage. Bắt lỗi Promise và báo lỗi trong giao diện Plugin. Khi tắt/cập nhật/gỡ, request đang chạy bị hủy, bridge bị thu hồi và kết quả đến muộn không được gửi lại.

## Ranh giới an toàn

- Iframe sandbox không có same-origin, Node, Electron preload, `window.omp`, file system, tool Agent, lịch sử chat hay API key.
- CSP chặn truy cập mạng trực tiếp, iframe con, worker, form và tài nguyên ngoài; WebRTC bị vô hiệu hóa. Chỉ dùng `wisa.network.fetch` để truy cập origin đã duyệt.
- Plugin không được tự điều hướng sang trang hoặc Plugin khác để giữ lại bridge cũ; mở surface bằng SDK.
- Không có API ghi vào DOM của Wisa hoặc mở surface của Plugin khác. Các vị trí component là hợp đồng mở rộng, không phải CSS selector tùy ý.
- Cài/cập nhật/bật lại và gỡ có xác nhận native. Tắt không cần xác nhận và thu hồi ngay. Các Gói Agent đã cài không tự biến thành Plugin giao diện.
- Sandbox giới hạn quyền, không chứng minh mã bên thứ ba là vô hại. Chỉ cài mã bạn tin cậy, đọc đúng các origin trước khi chấp nhận.
