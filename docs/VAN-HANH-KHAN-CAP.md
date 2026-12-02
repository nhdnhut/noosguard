# Khi máy gặp sự cố: chạy lại NoosGuard

Toàn bộ hệ thống chạy trên **một máy** (Docker Compose, project `noosguard`).
Địa chỉ công khai `*.noosguard.workers.dev` đi qua Cloudflare Worker → Quick Tunnel → Caddy.
Mọi lệnh dưới đây chạy trên chính máy đó. **Không lệnh nào in ra mật khẩu hay khóa.**

> Mật khẩu và khóa chỉ nằm trong `~/noosguard/deploy/.env`. Không mở file này khi đang chia sẻ màn hình.

---

## 0. Một lệnh cho mọi trường hợp

```bash
cd ~/noosguard/deploy && ./recover.sh
```

Script này **không build lại** gì. Nó chạy theo thứ tự:

1. Bật Docker nếu Docker đang tắt.
2. Bật Postgres.
3. Bật lần lượt `noosguard`, `amazoo`, `merch` (máy chỉ có ~6 GB RAM nên không bật cùng lúc).
4. Bật Caddy, các tunnel, E2E runner và shop WordPress thử.
5. Kiểm tra 6 địa chỉ công khai. Nếu địa chỉ nào hỏng, script trỏ lại Worker vào tunnel mới.

Mỗi dòng in **OK** hoặc **LỖI**, kèm lệnh xem log của phần bị lỗi.
Nếu ứng dụng đang chạy mà bị treo: `./recover.sh --restart`.

Script này đã chạy thật trên máy ngày 02/12/2026; chạy lại khi mọi thứ đang ổn thì không khởi động lại container nào.

---

## 1. Kiểm tra nhanh (30 giây)

```bash
docker ps --format '{{.Names}}\t{{.Status}}'          # 11 container, các app phải "healthy"
for h in site dash id admin amazoo merch; do
  curl -s -o /dev/null -w "$h %{http_code}\n" --max-time 20 https://$h.noosguard.workers.dev/
done                                                    # tất cả phải là 200
```

| Thấy gì | Nghĩa là | Làm gì |
|---|---|---|
| Không có container nào | Docker tắt / máy vừa khởi động lại | `./recover.sh` |
| App `unhealthy` / `Restarting` | App lỗi khi khởi động | §3 xem log, rồi `./recover.sh --restart` |
| Địa chỉ trả **530 / 502 / 1033** | Tunnel đổi địa chỉ, Worker chưa trỏ lại | §4 |
| Địa chỉ trả **308** liên tục | Caddy đang chạy nhầm `Caddyfile.local` | §5 |
| Trang trắng / 500 ở mọi trang | Database hỏng hoặc đầy đĩa | §6, §7 |

---

## 2. Biến lệnh dùng chung

```bash
cd ~/noosguard/deploy
# Dùng cho Caddy, tunnel và khi chỉ start/restart:
E="docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env"
# Dùng khi BUILD một ứng dụng (như AGENTS.md):
C="docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml -f docker-compose.local.yml --env-file .env"
```

**Quan trọng:** chỉ dùng `$C` cho `build`/`up -d` của **noosguard, amazoo, merch, e2e-runner**.
Không bao giờ dùng `$C up -d` (không tên dịch vụ) hay `$C up -d caddy`: file `docker-compose.local.yml` thay Caddy bằng cấu hình nội bộ và mọi địa chỉ công khai sẽ trả 308 (xem §5).

---

## 3. Một ứng dụng bị lỗi

```bash
$E logs --tail 100 noosguard          # hoặc amazoo, merch, postgres, caddy, tunnel-guard
$E restart noosguard                   # khởi động lại, không build
```

Nếu vừa sửa code và cần build lại (mỗi lần **một** dịch vụ):

```bash
$C build noosguard && $C up -d noosguard
docker inspect -f '{{.State.Health.Status}}' noosguard-noosguard-1   # đợi "healthy"
```

- Migration chạy tự động khi NoosGuard khởi động.
- Nếu app không lên vì migration lỗi, đọc dòng `migration` trong log. Không sửa migration đã chạy. Xem §6 để khôi phục.

---

## 4. Địa chỉ công khai báo 530 / 502 / "error code: 1033"

Quick Tunnel đổi địa chỉ mỗi khi container tunnel khởi động lại.
Cron `edge/watchdog.sh` (3 phút/lần) thường tự sửa lỗi này. Muốn sửa ngay:

```bash
cd ~/noosguard/deploy && ./edge/deploy-workers.sh
```

- Nếu lệnh báo cần đăng nhập: chạy `npx wrangler login` một lần (mở trình duyệt, đăng nhập Cloudflare), rồi chạy lại.
- Lịch sử watchdog: `tail -20 edge/watchdog.log`, hoặc trang **/ops/status**.

---

## 5. Mọi địa chỉ trả 308 về chính nó

Caddy đã bị tạo lại bằng `Caddyfile.local`. Tạo lại Caddy đúng cấu hình edge:

```bash
cd ~/noosguard/deploy
docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env up -d --no-deps caddy
docker inspect -f '{{range .Mounts}}{{.Source}} {{end}}' noosguard-caddy-1   # phải thấy Caddyfile.edge
```

(Sự cố này đã xảy ra thật ngày 02/12/2026, sập khoảng 5 phút; sửa bằng đúng lệnh trên.)

---

## 6. Database: kiểm tra và khôi phục

```bash
$E exec -T postgres pg_isready -U noosguard
ls -lt backups/ | head        # bản sao lưu mỗi đêm 03:15 (noosguard, amazoo, merch)
tail -20 backup.log           # kết quả sao lưu + kiểm tra khôi phục lúc 03:45
```

Sao lưu ngay bây giờ (nên làm trước mọi thao tác lớn):

```bash
./backup.sh
```

Khôi phục database NoosGuard từ bản mới nhất. Lệnh này **xóa dữ liệu hiện tại**, chỉ làm khi database thật sự hỏng:

```bash
f=$(ls -t backups/noosguard-*.dump | head -1); echo "$f"
$E stop noosguard
$E exec -T postgres psql -U noosguard -d postgres -c 'DROP DATABASE noosguard WITH (FORCE)' -c 'CREATE DATABASE noosguard'
$E exec -T postgres pg_restore -U noosguard -d noosguard --no-owner < "$f"
$E start noosguard
```

Amazoo và Merch làm tương tự với `backups/amazoo-*.dump` / `backups/merch-*.dump` và tên database tương ứng.
`NG_SECRETS_KEY` trong `.env` phải giữ nguyên, nếu không thì không giải mã được secret webhook trong bản sao lưu.

---

## 7. Đầy đĩa / thiếu RAM

```bash
df -h /                         # còn dưới ~10 GB là cần dọn
free -h
docker system df
docker builder prune -f         # xóa cache build (an toàn)
docker image prune -f           # xóa image không dùng (an toàn)
```

Không chạy `docker volume prune`: lệnh này xóa dữ liệu Postgres.

---

## 8. Sau khi khôi phục: xác nhận

1. **Đăng nhập giám khảo:** chạy khối lệnh "Jury login check" trong `AGENTS.md`. Cả 6 phải trả `"ok"` hoặc 200.
2. **E2E:** vào **admin → Kiểm thử E2E → Chạy ngay**, đợi khoảng 3 phút cho tới khi hiện **PASSED 9/9**.
3. **Trạng thái:** trang **/ops/status** và **/ops/system** phải xanh.

---

## 9. Máy chết hẳn, chuyển sang máy khác

1. Cài Docker, `git clone` 3 repo (xem `docs/HANDOFF.md` §2 Repositories).
2. Chép `deploy/.env` và thư mục `deploy/backups/` từ bản lưu riêng (không có trong git).
3. Làm theo `deploy/README.md` §1c (Workers + Quick Tunnel). Sau đó khôi phục database như §6.
4. `npx wrangler login`, rồi `./edge/deploy-workers.sh`. Địa chỉ `*.noosguard.workers.dev` giữ nguyên.
5. Cài lại cron (`crontab -l` trên máy cũ có 3 dòng gắn thẻ `# noosguard-ops`).
