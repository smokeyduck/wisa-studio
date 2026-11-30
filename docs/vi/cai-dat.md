---
canonical: https://github.com/smokeyduck/wisa-studio/blob/main/docs/vi/cai-dat.md
title: Cài đặt Wisa trên macOS, Windows và Linux
description: Tải Wisa đúng nền tảng, kiểm tra nguồn phát hành, lưu ý chữ ký và quyền, vị trí dữ liệu và cách cập nhật.
---

# Cài đặt Wisa

Wisa (trước đây là WISA STUDIO) đóng gói sẵn agent dựa trên oh-my-pi. Bạn **không** cần cài Node, Bun hay `omp` CLI trước — chỉ cần tải đúng gói cho hệ điều hành của mình.

Bản phát hành chính thức: [Releases mới nhất](https://github.com/smokeyduck/wisa-studio/releases/latest). Các lệnh dưới đây dùng `1.1.12` làm ví dụ; thay bằng đúng phiên bản và tên tệp thực tế trên Releases, không suy đoán URL tải.

## macOS

| Máy | Tệp cần tải |
|---|---|
| Apple Silicon (M1 trở lên) | `wisa-studio-1.1.12-arm64.dmg` |
| Intel | `wisa-studio-1.1.12-x64.dmg` |

Không chắc máy mình dùng chip gì? Mở Terminal và chạy:

```bash
uname -m
```

- `arm64` → tải bản **arm64** (Apple Silicon).
- `x86_64` → tải bản **Intel**.

Cũng xem được ở menu Apple (góc trên trái) → **About This Mac**: dòng "Chip" ghi Apple M… là Apple Silicon, ghi Intel Core là Intel. Cài sai kiến trúc thì ứng dụng mở ra rồi thoát ngay, hoặc macOS báo "không mở được ứng dụng này".

Cách cài:

1. Mở tệp `.dmg` vừa tải.
2. Kéo **Wisa** vào thư mục **Applications**.
3. Mở ứng dụng từ Applications (đừng chạy trực tiếp từ tệp DMG).

### Lần mở đầu tiên trên macOS

Bản macOS được ký ad-hoc, **chưa notarize**, nên Gatekeeper sẽ chặn ở lần chạy đầu. Cách xử lý:

- Nhấp chuột phải (hoặc giữ Control rồi nhấp) vào **Wisa** → **Open** → xác nhận **Open** trong hộp thoại; hoặc
- Mở **System Settings → Privacy & Security**, kéo xuống phần Security, bấm **Open Anyway** cho Wisa.

Chỉ tiếp tục sau khi kiểm tra tệp đến từ Releases chính thức và phù hợp chính sách bảo mật của tổ chức. Thông báo “ứng dụng bị hỏng” có thể do tải lỗi, chữ ký hoặc cách ly; không coi đó là bằng chứng chắc chắn tệp chỉ tải dở, và không tắt bảo vệ toàn hệ thống.

Ứng dụng có thể cần quyền thư mục, micro, Accessibility hoặc Screen Recording tùy tính năng và hệ điều hành. Chỉ cấp quyền cần thiết; kiểm tra trong **System Settings → Privacy & Security**. Computer tools tuân theo chế độ phê duyệt chung, mặc định Full access, không mặc định hỏi lại từng thao tác.

## Windows

| Gói | Dùng khi |
|---|---|
| `wisa-studio-1.1.12-setup.exe` | Cài bình thường, có lối tắt Start Menu và tự cập nhật |
| `wisa-studio-1.1.12-portable.exe` | Chạy không cần cài; dữ liệu vẫn nằm trong hồ sơ người dùng, không hứa mọi dữ liệu đi theo USB |

Yêu cầu runtime: Windows 10 x64 1809 (build 17763) trở lên, gồm Windows 11; CPU x86-64-v2 có SSE4.2. Đây không phải bằng chứng thử trên mọi phiên bản Windows. Cần Windows PowerShell và PowerShell 7 (`pwsh`); installer kiểm tra yêu cầu. Bản cài cho phép chọn thư mục; gỡ cài đặt không xoá dữ liệu người dùng.

Gói Windows chưa được ký số, nên lần chạy đầu SmartScreen sẽ hiện "Windows protected your PC". Chọn **More info → Run anyway**. Chỉ làm vậy với tệp tải từ trang Releases chính thức.

## Linux (x64)

Hai định dạng: AppImage (chạy độc lập) và deb (Debian/Ubuntu và các bản dẫn xuất).

### AppImage

```bash
chmod +x wisa-studio-1.1.12.AppImage
./wisa-studio-1.1.12.AppImage
```

Nếu thiếu FUSE 2, AppImage báo lỗi kiểu `dlopen(): error loading libfuse.so.2` hoặc "Cannot mount AppImage". Cài thư viện:

```bash
# Debian / Ubuntu
sudo apt install libfuse2
# Fedora
sudo dnf install fuse-libs
```

Không muốn (hoặc không được phép) cài FUSE? Giải nén rồi chạy:

```bash
./wisa-studio-1.1.12.AppImage --appimage-extract
./squashfs-root/AppRun
```

### Debian / Ubuntu

```bash
sudo apt install ./wisa-studio_1.1.12_amd64.deb
```

`apt` tự kéo các phụ thuộc cần thiết. Sau khi cài, ứng dụng xuất hiện trong menu với tên **Wisa**.

Trên Linux, ứng dụng cần một phiên đồ hoạ X11 hoặc Wayland. Chạy qua SSH không có `DISPLAY` sẽ không mở được cửa sổ.

## Dữ liệu được lưu ở đâu

Hồ sơ bản cài gồm dữ liệu agent và giao diện, đặt tại `~/.wisa/studio` trên macOS/Linux hoặc `%USERPROFILE%\.wisa\studio` trên Windows (kể cả portable). Bản phát triển dùng `.wisa/dev` thay vì `.wisa/studio`.

| Trong hồ sơ | Nội dung |
|---|---|
| `agent/` | Cấu hình agent, khóa API và các phiên làm việc |
| `desktop/` | Bố cục cửa sổ, chỉ mục hội thoại, lịch tác vụ và `logs/gui-runtime.jsonl` |
| `logs/` và `tmp/` | Nhật ký và tệp tạm của agent |

Khi chạy thử hoặc tự động hóa, có thể đặt `WISA_PROFILE_ROOT` thành đường dẫn tuyệt đối thay cho home, để hồ sơ nằm tại `<root>/.wisa/studio` hoặc `<root>/.wisa/dev`. `--user-data-dir` không có tác dụng.

Trong thư mục làm việc, Wisa ưu tiên `.wisa/`. Nếu chưa có, Wisa dùng thư mục cũ của chế độ đang chạy: `.wisa-studio/` (bản cài) hoặc `.wisa-studio-dev/` (dev). Wisa không tự chuyển dữ liệu trong thư mục làm việc.

## Cập nhật

Mở **Cài đặt** → **Hệ thống & nâng cao** → **Cập nhật**, rồi bấm **Kiểm tra cập nhật**. Một bản cập nhật Wisa làm mới cả giao diện và OMP Core đi kèm, nên hai phần luôn khớp phiên bản.

- **Windows (bản cài) và Linux AppImage:** tải và cài ngay trong ứng dụng, sau đó khởi động lại.
- **Windows portable và gói deb:** tải bản mới từ trang Releases rồi thay thế thủ công.
- **macOS:** vì bản ký ad-hoc không qua notarize, ứng dụng tải tệp `.dmg` vào thư mục Downloads và mở Finder thay vì tự cài. Thoát Wisa, mở DMG mới, kéo vào Applications và chọn **Replace**.

Cũng có thể tải tay từ trang Releases bất cứ lúc nào. Trước khi cập nhật từ bản cũ, thoát hẳn Wisa và [sao lưu các thư mục Wisa của hệ điều hành](../../README.vi.md#vị-trí-dữ-liệu-và-cùng-tồn-tại). Lần mở đầu tiên sao chép dữ liệu Wisa cũ vào hồ sơ mới nếu hồ sơ đích chưa có; bản gốc được giữ lại. Bảo quản bản sao lưu riêng tư vì có thể chứa khóa và hội thoại. Wisa không đọc hay chuyển dữ liệu `~/.omp` của CLI.

## Đặt lại

Ứng dụng không có nút "khôi phục cài đặt gốc". Muốn đặt lại, thoát hẳn Wisa rồi xoá đúng phần cần xoá — **sao lưu trước**, vì xoá là mất:

| Muốn xoá | Xoá gì |
|---|---|
| Chỉ lịch sử trò chuyện | `agent/sessions/` trong hồ sơ hiện tại |
| Toàn bộ cấu hình agent, key, MCP, bộ nhớ | `agent/` trong hồ sơ hiện tại |
| Bố cục cửa sổ, chỉ mục hội thoại, tác vụ định kỳ | `desktop/` trong hồ sơ hiện tại |

Xoá thư mục `agent/` sẽ mất API key đã lưu, kể cả khóa WISA — bạn phải dán lại. Nhà cung cấp `wisa` được tạo lại tự động ở lần khởi động sau, nhưng key thì không.

## Sự cố thường gặp

**macOS: nhấp đúp không mở, không có thông báo.** Kiểm tra cảnh báo của hệ điều hành, kiến trúc gói đã tải và hướng dẫn lần mở đầu ở trên. Nếu vẫn không mở, gửi log không chứa bí mật kèm phiên bản macOS và tên gói.

**macOS: “Wisa is damaged and can't be opened”.** Tải lại từ Releases chính thức và xác minh đúng gói. Nếu tệp vẫn bị chặn, ghi lại thông báo rồi báo issue; không dùng lệnh xóa quarantine hàng loạt hoặc bỏ qua chính sách bảo mật của tổ chức.

**Windows: SmartScreen chặn.** **More info → Run anyway**. Nếu máy có chính sách nhóm chặn ứng dụng chưa ký, cần quản trị viên cho phép.

**Linux: AppImage không chạy.** Kiểm tra đã `chmod +x` chưa, và đã có `libfuse.so.2` chưa. Cách chắc chắn nhất là dùng `--appimage-extract` như mô tả ở trên.

**Ứng dụng mở nhưng báo không có mô hình.** Chưa kết nối nhà cung cấp nào. Xem [Kết nối cổng WISA](./nha-cung-cap-wisa.md) hoặc thêm nhà cung cấp khác trong **Nhà cung cấp & Đăng nhập** ở thanh bên.

**Agent không khởi động, log có "Built-in omp not found".** Gói cài bị thiếu tệp sidecar — thường do tải dở hoặc dùng bản đóng gói lại từ nguồn khác. Cài lại bằng tệp chính thức; cài `omp` CLI riêng trên máy **không** sửa được lỗi này.

Câu hỏi khác: xem [Câu hỏi thường gặp](./faq.md).
