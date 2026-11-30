# appId và định danh WISA STUDIO

## Định danh hiện tại (đã kiểm tra trong mã nguồn)

`electron-builder.yml`, `electron-builder.x64.yml`, `electron-builder.win.yml`:

```yaml
appId: org.wisa.studio
productName: Wisa
protocols/schemes: [wisa-studio]
```

Linux (`electron-builder.yml`): `desktop` có `StartupWMClass: wisa-studio`; artifact `wisa-studio-${version}.${ext}` và `wisa-studio_${version}_${arch}.${ext}`.

Runtime (`src/main/deep-link.ts`): `PROTOCOL = "wisa-studio"`, `LINUX_DESKTOP_FILE = "wisa-studio.desktop"`, `LINUX_DEV_DESKTOP_FILE = "wisa-studio-dev.desktop"`.

Runtime (`src/main/dev-profile.ts`): AppUserModelID `org.wisa.studio` (đóng gói) và `org.wisa.studio.dev` (phát triển); `app.setName("Wisa")`.

Windows: GUID gỡ cài đặt NSIS = `UUID.v5(appId)` (`node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js:157`), nên đổi appId đổi luôn GUID; bản mới là mục chương trình riêng.

## Thư mục dữ liệu (theo `applyAppProfile()` trong `src/main/dev-profile.ts`)

Thư mục dữ liệu không suy ra từ appId. Hồ sơ đóng gói nằm ở `~/.wisa/studio`, hồ sơ phát triển ở `~/.wisa/dev`. Trên Windows, `~` tương ứng `%USERPROFILE%`. Kiểm thử có thể thay thư mục home này bằng `WISA_PROFILE_ROOT` tuyệt đối.

- `desktop/`: Electron userData; nhật ký giao diện ở `desktop/logs/gui-runtime.jsonl`.
- `agent/`: cấu hình, thông tin xác thực của agent và các phiên làm việc.
- `logs/`: nhật ký agent; `tmp/`: tệp tạm, gồm `tmp/runtime`.
- `xdg/{config,data,state,cache}`: thư mục XDG dành riêng cho tiến trình agent. Trong bản chạy thông thường, agent vẫn dùng HOME, Git/SSH và các khóa API do người dùng cấu hình.

## Cập nhật và cùng tồn tại

Trình cập nhật đọc feed `smokeyduck/wisa-studio`, nên có thể cài bản mới tại chỗ. Khi chưa có hồ sơ đích, lần mở đầu tiên sao chép cục bộ hồ sơ Wisa cũ tương ứng, gồm dữ liệu Electron theo hệ điều hành và dữ liệu `~/.wisa-studio` (bản dev: `~/.wisa-studio-dev`). Thư mục gốc được giữ lại; không di chuyển dữ liệu `~/.omp` hoặc thư mục `omp` cũ. Quyền hệ điều hành gắn với định danh khác không tự chuyển. Xem [cách sao lưu và chuyển hồ sơ](../../README.vi.md#vị-trí-dữ-liệu-và-cùng-tồn-tại) trước khi cập nhật.

## Không đổi theo định danh này

- sidecar `resources/omp*`, `extraResources` tới `omp`, `resolveBundledOmp`; `omp.exe` trong gói Windows;
- `window.omp`, biến môi trường `OMP_*` / `PI_*`, provider/model id, `@oh-my-pi/*`.

## Trạng thái lịch sử của đợt đổi appId

Bản WISA cũ dùng `productName: WISA STUDIO`, nên cài bản mới sẽ thay tệp ứng dụng cũ ở cùng đường dẫn `WISA STUDIO.app` (macOS) hoặc thư mục cài (Windows). Để chạy cả hai, phải đổi đường dẫn cài đặt thủ công.

- Chưa phát hành (not released).
- Ứng dụng đang chạy chưa được khởi động lại (live app not restarted).
- Triển khai web console: đang chờ (pending).
- Bản build mới: đã stage, SHA `7ae61603af890f22814d9d6853a5f4b6052bc50dba21849def40c9660dfb8c41`.
- Smoke cuối trên SHA `7ae61603af890f22814d9d6853a5f4b6052bc50dba21849def40c9660dfb8c41`: PASS. `READY protocolVersion=1`; `get_settings` trả `compaction.enabled=false`, `display.showTokenUsage=false` (`.claude` đặt `true` bị bỏ qua, mặc định schema); `set_setting` round-trip PASS; không ghi vào `~/.omp/agent`; 10 lệnh, `get_available_models` 271 ms, post-discovery tối đa 5 ms.
- `check-schema-locale` ru/vi: chưa chạy lại trong đợt này.
- Chưa phát hành (not released).
