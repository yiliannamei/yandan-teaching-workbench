# ngrok → Cloudflare 命名隧道 最小切换清单

> v29.0 现状确认：当前公网用 ngrok 免费固定域名 `https://stainless-underfoot-sift.ngrok-free.dev`（全程 ¥0，1GB/2万次月限额，首访点「Visit to continue」，无需自有域名）。本清单是**备用切换预案**，不是现在就要执行。
> 脚本已同时支持两条通道，切换只需改 `data/` 下两个配置文件，不改业务代码。

## 1. 先把"免不免费"讲清楚

| 项 | ngrok 免费固定域名（当前） | Cloudflare 命名隧道 |
|---|---|---|
| 隧道服务费 | ¥0 | ¥0（Zero Trust 免费套餐，不按流量/请求数计费） |
| 固定域名 | 免费送 `xxx.ngrok-free.dev` | **必须自有域名**，注册约 ¥10–70/年，不可免 |
| 月流量 | 1GB | 免费套餐无同类硬顶 |
| 月请求 | 2 万次 | 无同类硬顶 |
| 首次访问 | 有提示页（前端已带 skip 头，API 不受影响） | 无 |
| 单请求体 | 100MB | 100MB（与论坛 `MAX_UPLOAD` 一致） |
| 开机自启 | 需自行服务化 | 同左；`cloudflared` 也可注册成 Windows 服务 |

结论：**Cloudflare 侧确实 ¥0，但"全免费一块搞定"不成立**——命名隧道的 Public Hostname 必须挂在自己接入 Cloudflare 的域名上，域名注册费是硬性外部成本。不买域名只能用 `trycloudflare.com` 临时隧道：地址随机、重启即换、出口 IP 易撞 429，不能当固定入口。

## 2. 需要用户本人提供的东西（无法代填）

1. **自有域名**：在任意注册商购买（如 `yandan.example.com` 的主域名），约 ¥10–70/年。
2. **Cloudflare 免费账号**：添加该域名，按提示把注册商处 NS 改到 Cloudflare 分配的两组地址，等生效（可能数分钟到数小时）。
3. **隧道 token**：Cloudflare Zero Trust → Networks → Tunnels → Create a tunnel → 选 Cloudflared → 命名如 `yandan-school` → 在 Configure 页复制那一长串 tunnel token。
4. **Public Hostname**：该隧道 → Public Hostname → Add：
   - Subdomain：`jiaoxue`
   - Domain：选你的域名
   - Service：`HTTP`，填 `127.0.0.1:5173`（与 `data/port.txt` 一致）
   - 保存后该页显示的完整网址，就是要填的"固定地址"。

## 3. 最小切换步骤

1. 用记事本新建两个文件（UTF-8，**一行一个值，不带空格 / 引号 / 多余换行**）：
   - `data/cloudflare_token.txt` ← 第 3 步复制的 tunnel token
   - `data/固定地址.txt` ← `https://jiaoxue.你的域名`
2. **把 `data/ngrok_token.txt` 移出 `data/`**（例如移到项目外的私人备份处）。
   原因：`fixed_backend()` 中 **Cloudflare 优先于 ngrok**（`公网访问.py:238-244`）：
   ```python
   if read_cfg("cloudflare_token.txt"): return "cfnamed"
   if read_cfg("ngrok_token.txt") or read_cfg("ngrok_domain.txt"): return "ngrok"
   ```
   Cloudflare 配置齐全时本来就会优先；移走 ngrok 凭据是为了避免"到底走哪条"的困惑和回退误判。
3. 离线自检：
   ```bat
   python 公网访问.py --check
   ```
   应显示 **3 PASS / 0 FAIL**（cloudflared 可执行、token 格式合法、固定地址合法、本地端口可访问）。
4. 双击 `公网访问.bat`，看到 **"Cloudflare 固定地址已连通"** 方框即切换完成；地址已写入 `data/公网地址.txt` 并复制到剪贴板。
   强制固定通道可运行 `python 公网访问.py --backend cfnamed`。
5. 验证：手机流量打开新地址，能注册 / 发帖 / 回帖 / 传小附件；再跑 `python tools\usage_guard.py --json` 确认统计接口正常。

## 4. 切回 ngrok（如需要）

把 `data/cloudflare_token.txt` 与 `data/固定地址.txt` 移出 `data/`，把 `data/ngrok_token.txt` 放回，再跑 `--check` 与双击 `公网访问.bat` 即可。

## 5. 注意事项

- 不要删 `tools/cloudflared.exe` 与 `tools/ngrok.exe`；两个通道都靠它们。
- 单请求 100MB 上限不变，超过的音视频 / 课件仍走网盘外链（外链需审核）。
- 切换期间原有帖子、附件、账号数据都在同一个 SQLite 库里，不需要迁移数据；只有域名变了。
- 若已做 NSSM / PM2 服务化，切换后**服务无需重装**（入口都是 `tools\隧道服务入口.bat` / `公网访问.py`），只需按上面改配置文件；改完按你所用方案执行 `nssm restart` 或 `pm2 restart yandan-tunnel`（PM2 场景记得 `pm2 save`）。
- 相关：配置模板见 `data/固定地址配置模板.txt`；服务化见 `docs/开机自启与服务化说明.md`。

## 6. 顺带解决流量焦虑

切到 Cloudflare 后不再受 1GB/2 万次硬顶，但**8 秒轮询**（`js/realtime.js` 轮询降级分支）在 ngrok 下仍要留意：单客户端约 450 次/小时，20 人两天就能烧完 2 万次/月。若继续用 ngrok，优先确认 WS / SSE 通道可用，或把轮询间隔调大；外部拨测 `/api/ping` 间隔保持 ≥30 分钟。用量可每天用 `tools/usage_guard.py --snapshot` 留痕，70% / 90% 会给出黄警 / 红警。
