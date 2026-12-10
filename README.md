# マイ天気ボード — Web app cho iPhone (Safari), bản không AI

Cùng thông tin với màn hình M5StickS3: nhiệt độ ngoài trời, thời tiết, cao nhất/thấp nhất, xác suất mưa, 「ひとこと」. Không cần Mac, không cần server, không cần tài khoản trả phí, không có khóa hay token.

## File
| File | Việc |
|---|---|
| `index.html` | khung trang (có CSP: chỉ cho phép nối tới `api.open-meteo.com`) |
| `style.css` | giao diện; màu bầu trời đổi theo thời tiết; có chế độ tối |
| `weather.js` | phần logic: đọc dữ liệu, luật 「ひとこと」 (giống `Advice.ino`), danh sách thành phố |
| `app.js` | hiển thị, cập nhật 30 phút một lần, nút 通信を止める, lưu lựa chọn trong máy |
| `sw.js`, `manifest.webmanifest`, `icon*` | để mở được khi mất mạng và thêm vào màn hình chính |
| `test/` | kiểm tra tự động (Node) và chụp ảnh màn hình (Chrome) |

## Đưa lên mạng (miễn phí, không cần thẻ) — ví dụ GitHub Pages
1. Tạo tài khoản GitHub, tạo repository **public** mới.
2. Tải các file trong thư mục này (trừ `test/`) lên repository.
3. Settings → Pages → Source: nhánh `main`, thư mục `/ (root)` → Save.
4. Chờ vài phút, GitHub cho một địa chỉ `https://<tên>.github.io/<repo>/`.
5. Trang là công khai. Trong file **không có** mật khẩu hay khóa nào, nên đưa lên được.

## Thêm vào màn hình chính iPhone
Mở địa chỉ bằng **Safari** → nút Chia sẻ → **Thêm vào Màn hình chính**. Từ lần sau, mở như một app.

## Cách dùng
- Chọn 「まち」 ở góc trên. Lựa chọn chỉ lưu trong máy bạn.
- 「今すぐ更新」: cập nhật ngay. Tự cập nhật mỗi 30 phút; nếu lỗi thì thử lại sau 5 phút.
- 「今日のおすすめ」: かさ・上着・水を、ひとことと同じ数字から決めて表示する（新しいデータは使わない）。
- 「お知らせ」: 押すと通知の許可を聞く。雨(30%/60%以上)・暑い日・寒い日に、**種類ごとに1日1回**だけ知らせる。「ためしに通知」で見本を出せる（動画撮影にも使える）。
- 「通信を止める」: bật thì app không gọi ra ngoài nữa (giống giữ nút B trên M5StickS3). Trạng thái được nhớ.
- Mất mạng hay lỗi: app giữ giá trị lần trước và ghi rõ là của mấy giờ.

## Thông báo (hướng A): giới hạn quan trọng
- Thông báo chỉ hoạt động **khi app đang mở** (kể cả vừa chuyển sang màn hình khác một lúc, tùy iOS). **Đóng hẳn app thì không có thông báo.** Lý do: trang web không tự chạy nền, muốn gửi khi đóng app cần một nơi bên ngoài gửi tin. Đó là hướng C (ntfy + GitHub Actions), để làm sau.
- Trên iPhone, theo mình biết (chưa kiểm tra lại) cần iOS 16.4 trở lên và phải **thêm vào Màn hình chính rồi mở từ đó**. Trong tab Safari thường, nút 「お知らせ」 bị khóa và có giải thích.
- Thông báo được tạo ngay trên máy; **không có dữ liệu nào gửi thêm ra ngoài**.

## Thông tin gửi ra ngoài
Chỉ gửi tới `api.open-meteo.com`: **tọa độ làm tròn 0.1 độ**. Không gửi tên, mã số, cookie hay thông tin nhận dạng (`credentials: omit`, `no-referrer`).

## Kiểm tra
```bash
node --test test/weather.test.mjs        # 17 kiểm tra logic (gồm おすすめ và luật thông báo)
python3 test/notify.py ./shots           # 20 kiểm tra trình duyệt cho おすすめ và thông báo
python3 test/shots.py ./shots            # cần Chrome + playwright: chụp ảnh các trạng thái, in kết quả kiểm tra
```

## Giới hạn đã biết (trung thực)
- **Chưa thử trên iPhone/Safari thật.** Đã thử trên Chrome (khổ 375px, 188px, 1280px, chế độ tối) với dữ liệu thời tiết giả.
- **Thông báo chưa thử trên iPhone thật** (trên Chrome thì đã kiểm tra: xin quyền, 1 lần/ngày/loại, tắt, tạm dừng, bị chặn, không hỗ trợ).
- Chưa chạy bộ kiểm tra axe; đã kiểm tra bằng tay: thứ tự Tab, hiện rõ ô được chọn, chữ không nhỏ hơn 14px, không tràn ngang, độ tương phản chữ. Thanh mưa (màu cam trên nền xám nhạt) có độ tương phản thấp, nhưng số `%` ngay bên cạnh đã mang cùng thông tin.
- Cần https để dùng được chế độ mở khi mất mạng (service worker). GitHub Pages có https.
- Phông chữ là phông có sẵn của máy (trên iPhone: Hiragino). Không tải phông từ ngoài, nên không có yêu cầu nào khác ra ngoài.
- Open-Meteo miễn phí chỉ cho mục đích phi thương mại.
- Bản có AI chưa làm ở lần này.

## うごく背景とボタンのうごき (fx.js / style.css)
- 空の背景が天気ごとにうごく: 晴れ(光のすじ・光のつぶ)、夜(星・流れ星)、くもり、きり、雨(はねる)、雪、かみなり(いなずま)。本体 Effects.ino と同じ考え方。
- ボタン: 押すと沈む・押した場所から波が広がる・PCではマウスをのせると浮く・更新中は光が流れる・スイッチは切りかえで ぽん と動く。
- 止まる時: 画面が見えない間、「動きをへらす」設定の時（止まった絵を1枚だけ出す）。30コマ/秒まで。
- 外には何も送らない（canvasと CSS だけ。新しい通信なし）。
