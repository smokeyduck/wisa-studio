---
canonical: https://github.com/smokeyduck/wisa-studio/blob/main/docs/vi/faq.md
title: Câu hỏi thường gặp về Wisa by AskWisa
description: Wisa là gì, nguồn Core, provider tùy chọn, dữ liệu, quyền công cụ, chi phí và phạm vi giấy phép.
---

# Câu hỏi thường gặp

## Wisa là gì?

Wisa là ứng dụng desktop cho AI coding agent, do AskWisa (WISA) phát triển cho macOS, Windows và Linux. Có nhiều phiên song song, chia khung, công cụ tệp, MCP, Skills và tác vụ định kỳ. Giao diện hỗ trợ 10 ngôn ngữ và tự phát hiện ngôn ngữ hệ thống được hỗ trợ; lựa chọn thủ công đã lưu vẫn được giữ.

## Agent có phải upstream omp nguyên trạng không?

Không. Wisa dựa trên oh-my-pi và nguồn GUI MIT, nhưng agent đi kèm được dựng từ fork Wisa [`smokeyduck/oh-my-pi`](https://github.com/smokeyduck/oh-my-pi) có các thay đổi cho ứng dụng. Repo và commit chính xác được ghim trong [`sidecar-source.json`](../../sidecar-source.json). Hồ sơ riêng ở `~/.wisa/studio/agent`, không dùng chung `~/.omp` hay tự di chuyển phiên từ omp CLI.

## Có cần cài Node, Bun hay omp CLI không?

Không. Gói cài đã đóng gói sẵn agent. Chỉ khi chạy từ mã nguồn (dành cho người phát triển) mới cần Bun và quy trình build sidecar.

## Có bắt buộc dùng key WISA không?

Không bắt buộc. Cổng WISA được tạo sẵn cho tiện, nhưng bạn có thể đăng nhập hoặc dán API key của Anthropic, OpenAI, DeepSeek, OpenRouter, GitHub Copilot, hoặc trỏ tới Ollama/LM Studio và endpoint tương thích OpenAI bất kỳ. Xem [Kết nối cổng WISA](./nha-cung-cap-wisa.md) nếu muốn dùng cổng.

## Dùng được những mô hình nào?

Đúng những mô hình mà nhà cung cấp bạn cấu hình phục vụ. Với cổng WISA, danh sách được lấy từ `/v1/models` sau khi lưu khóa, nên thêm mô hình mới ở phía cổng là thấy ở lần làm mới kế tiếp. Với nhà cung cấp khác, danh sách đến từ chính họ hoặc từ mục `models` bạn khai báo.

## Dữ liệu của tôi có bị gửi lên WISA không?

Prompt, mã nguồn và kết quả công cụ đưa vào request mô hình đi tới provider đã cấu hình. Chọn cổng WISA gửi request đến `api.askwisa.com`; chọn provider khác gửi đến endpoint tương ứng. Phiên và cấu hình agent nằm trong `~/.wisa/studio/agent`; dữ liệu giao diện nằm trong `~/.wisa/studio/desktop` (trên Windows, `~` là `%USERPROFILE%`). Công cụ mạng, MCP, browser và relay có luồng dữ liệu riêng theo thao tác và quyền. Lưu cục bộ không đồng nghĩa hoàn toàn offline; xem [vị trí dữ liệu](./cai-dat.md#dữ-liệu-được-lưu-ở-đâu) trước khi xử lý nội dung nhạy cảm.

## Có bản cho Windows và Linux không?

Có, cùng bản phát hành: Windows x64 (`-setup.exe` và `-portable.exe`), Linux x64 (`.AppImage` và `.deb`), macOS arm64 và Intel. Hướng dẫn từng nền tảng ở [trang cài đặt](./cai-dat.md).

## Có miễn phí không?

Tải ứng dụng không đồng nghĩa model credits miễn phí. Chi phí request và hạn mức phụ thuộc provider. Giấy phép không đồng nhất: quyền MIT đã cấp và ghi công được giữ, nhưng phần đóng góp WinSell trong hai tệp SEO Audit thuộc PolyForm Strict 1.0.0, kể cả khi tích hợp vào bản dựng. Đọc [`LICENSE-SCOPE.md`](../../LICENSE-SCOPE.md), [`LICENSE`](../../LICENSE) và [`NOTICE`](../../NOTICE) trước khi dùng lại hoặc phân phối; không gọi toàn bộ ứng dụng là MIT.

## Khác gì so với dùng agent trong terminal?

Wisa thêm phiên song song, chia khung, tệp/diff, lịch tác vụ và quản lý tích hợp qua GUI. Core được ghim từ fork riêng và dữ liệu không dùng chung `~/.omp`. Các tab không phải sandbox hệ điều hành. Computer tools tuân theo chế độ phê duyệt chung, mặc định Full access; không mặc định hỏi lại từng click. Policy do người dùng cấu hình, giới hạn công cụ, quyền hệ điều hành và các xác nhận an toàn bắt buộc vẫn áp dụng. Tác vụ định kỳ cần ứng dụng còn chạy và máy hoạt động, không phải dịch vụ cloud luôn bật.

## Lỗi thường gặp

**macOS chặn lần mở đầu, hoặc báo "app is damaged".** Bản ký ad-hoc chưa notarize: chuột phải → **Open**, hoặc **System Settings → Privacy & Security → Open Anyway**. Tệp hỏng thì tải lại. Chi tiết ở [trang cài đặt](./cai-dat.md).

**Windows hiện SmartScreen.** Bản chưa ký số: **More info → Run anyway**, sau khi xác nhận tệp tải từ trang Releases.

**AppImage không chạy trên Linux.** Thiếu `libfuse.so.2` (cài `libfuse2`/`fuse-libs`) hoặc chưa `chmod +x`. Có thể chạy `--appimage-extract` để bỏ qua FUSE.

**401 khi gọi mô hình.** Khóa sai hoặc đã bị thu hồi — dán lại trong **Nhà cung cấp**. **429** là gọi quá nhanh hoặc hết hạn mức: chờ, giảm số phiên song song, hoặc đổi mô hình. Xem [xử lý sự cố của cổng WISA](./nha-cung-cap-wisa.md).

**Không có mô hình nào để chọn.** Chưa cấu hình nhà cung cấp, hoặc danh sách mô hình chưa tải xong — bấm **Làm mới** trong trang **Nhà cung cấp**.

**"Built-in omp not found".** Gói cài thiếu sidecar, thường do tải dở hoặc đóng gói lại từ nguồn khác. Cài lại bằng tệp chính thức; cài `omp` CLI riêng không sửa được.
