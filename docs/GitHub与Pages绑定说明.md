# GitHub 源码推送 与 GitHub Pages 自定义域名绑定说明（历史方案 v26.1）

> **v29.0 现状纠偏**：现网公网入口为 ngrok 免费固定域名 `https://stainless-underfoot-sift.ngrok-free.dev`（1GB/2万次月限额，首访点「Visit to continue」），**未启用 Cloudflare / 自有域名 / GitHub Pages**。本文以下 Cloudflare 步骤仅为将来自备域名时的可选参考，不代表当前部署；当前演示与运维见 `docs/v29-领导演示与评审说明.md`。

> 适用场景：把自己的源码包推到自己的 GitHub 仓库，并用一个**独立子域名**做静态展示页。
> 全程不需要把真实数据库、隧道 token 或任何凭据上传到 GitHub。

---

## 0. 先记住「两个子域名分工」（最重要）

```
                ┌─────────────────────────────────────────────┐
   访问者 ──────▶│  Cloudflare（你的域名，如 yandan.example.com）│
                └──────┬──────────────────────┬───────────────┘
                       │                      │
        jiaoxue.你的域名│                      │code.你的域名
        （橙云/隧道）    │                      │（灰云 DNS only）
                       ▼                      ▼
        本机 127.0.0.1:5173              GitHub Pages（静态）
        server.py 动态论坛               只能放 index.html 等静态文件
```

| 子域名 | 用途 | 指向 | Cloudflare 代理状态 | 能否跑 server.py |
|---|---|---|---|---|
| `jiaoxue.<你的域名>` | 论坛动态访问（发帖/回帖/附件/AI） | Cloudflare Tunnel → `127.0.0.1:5173` | 隧道由 cloudflared 管理 | ✅ 能（本机 Python 后端） |
| `code.<你的域名>` | GitHub Pages 静态展示页 | `<用户名>.github.io` | **必须灰云 DNS only** | ❌ 不能（Pages 只托管静态文件） |

- 两个子域名**必须不同**。向导会检查：若 Pages 域名与隧道固定地址相同，直接拒绝并提示换子域名。
- **论坛动态功能仍必须走 `https://jiaoxue.<你的域名>`**（Cloudflare 隧道那条链路不变）。
- GitHub Pages 只展示静态页面，不需要也不能运行后端；不要把 `data/workbench.db`、`cloudflare_token.txt`、`tools/cloudflared.exe` 传上去。

---

## 1. 前置准备：Cloudflare 域名接入（如果你已有隧道可跳过）

1. 注册 Cloudflare 账号，点 **Add a site**，填入你自己的域名（如 `yandan.example.com`），选免费套餐。
2. Cloudflare 扫描现有 DNS 记录后，按提示到域名注册商处把 **Nameserver** 改成 Cloudflare 给的两个地址。
3. 回到 Cloudflare 等待 **Active**（可能几分钟到几小时）。状态变 Active 后才能继续。
4. 确认域名下没有残留的 `code` 记录；若有旧记录先删掉，避免和后面的 CNAME 冲突。

## 2. 建立固定隧道（动态论坛那条链路，已有可跳过）

1. Cloudflare 控制台 → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → 选 **Cloudflared**，命名如 `yandan-school`。
2. 在隧道 **Configure** 页复制那一长串 **tunnel token**（只写到本机 `data/cloudflare_token.txt`，不要提交到任何仓库）。
3. 在该隧道的 **Public Hostname** 页：
   - Subdomain 填 `jiaoxue`
   - Domain 选你的域名
   - Service 选 **HTTP**，地址填 `127.0.0.1:5173`（与 `data/port.txt` 一致）
   - 保存后页面显示的完整网址即 `https://jiaoxue.<你的域名>`，把它一行写入 `data/固定地址.txt`。
4. 双击「公网访问.bat」看到「Cloudflare 固定地址已连通」即成功。
   > 若只改 DNS 不改隧道，论坛动态访问不会自动迁移——两条链路是独立的。

## 3. 安装 gh CLI（GitHub 命令行工具）

向导本体不强依赖 gh（`--check` / `--dry-run` 未安装也能跑），但**真实推送和启用 Pages 需要 gh**。

- **优先（推荐）**：在 PowerShell 里执行
  ```powershell
  winget install --id GitHub.cli --exact
  ```
  可加 `--accept-package-agreements --accept-source-agreements` 免交互；首次安装可能弹 UAC，装完**重新双击 bat** 以刷新 PATH。
- **备用**：从 <https://github.com/cli/cli/releases> 下载 gh 的 Windows 安装包。若该页面打不开（可能超时），挂代理或换网络，或直接用上面的 winget。
- 验证：`gh --version`，然后登录：
  ```powershell
  gh auth login
  ```
  按提示选 GitHub.com → HTTPS → 浏览器登录（或设备码）。向导会在未登录时自动提示这一步。

## 4. 运行发布向导（推送源码 + 可选启用 Pages）

双击项目根目录的 **`发布到GitHub.bat`**，按提示依次输入：

1. **GitHub 用户名**：装好并登录 gh 后会自动从 `gh api user --jq .login` 获取，回车确认即可。
2. **仓库名**：默认 `yandan-workbench-v26.1`。
3. **可见性**：默认 `private`（推荐）；要公开演示可输入 `public`。
4. **你的域名**：如 `yandan.example.com`（向导也可从本机 `data/固定地址.txt` 自动推导）。
5. **Pages 子域名**：默认 `code.<你的域名>`；如填 `jiaoxue.<你的域名>` 会被明确拒绝（与隧道冲突）。
6. **是否现在启用 Pages**：默认 Y。

向导内部会依次完成：

- 在**系统临时目录**解压源码包 `燕丹学校-教学工作台-v26.1-GitHub源码包-修正版.zip`（绝不解压完整包）。
- **护栏扫描**：逐项检查 `cloudflare_token.txt` / `固定地址.txt` / `workbench.db` / `cloudflared.exe` 及疑似 token 字符串，发现任一项立即中止、绝不推送。
- 追加 `.gitignore`（排除 `__pycache__`、`*.pyc`、token、数据库、隧道程序等）。
- 若启用 Pages，写入 `CNAME` 文件（内容即 Pages 子域名）。
- `git init -b main` + `git add` + `git commit`。
- `gh repo create <用户名>/<仓库名> --private/--public --source=<临时目录> --push`（仓库已存在则 `git remote add origin` + `git push -u origin main`）。
- 启用 Pages：`gh api -X PUT repos/<用户名>/<仓库名>/pages`（source=main:/）+ `gh api -X PUT .../pages/cname -f cname=code.<你的域名>`；API 失败会给出手动路径。
- 最后打印**待办清单**（DNS / Custom domain / Enforce HTTPS / 两个子域名分工）。

离线自检与演练（不联网、不推送）：

```powershell
python github_publish.py --check      # 逐项 PASS/FAIL
python github_publish.py --dry-run    # 解压+护栏+本地 git 提交演练
```

## 5. Cloudflare DNS：为 Pages 添加 CNAME（灰云！）

在 Cloudflare → **DNS** → **Records** → **Add record**：

| Type | Name | Target | Proxy status |
|---|---|---|---|
| CNAME | `code`（即 Pages 子域名前缀） | `<用户名>.github.io` | **DNS only（灰云）** |

> ⚠️ **必须是灰云 DNS only**。开成橙云（Proxied）会导致 GitHub Pages 证书验证失败、或出现重定向循环（`ERR_TOO_MANY_REDIRECTS`）。隧道那条记录照旧由 cloudflared 管理，不要动。

DNS 生效可用 `nslookup code.<你的域名>` 验证，应能解析到 GitHub Pages 的 IP。

## 6. GitHub 仓库侧完成域名绑定

1. 仓库 → **Settings** → **Pages**。
2. **Build and deployment**：Source 选 **Deploy from a branch**，Branch 选 `main` / `(root)`。（向导已通过 API 设置，确认即可。）
3. **Custom domain** 填 `code.<你的域名>`，点 Save。
4. 等 DNS 验证通过（状态显示 DNS check successful，可能几分钟）。
5. 勾选 **Enforce HTTPS**（强制 HTTPS）。证书生效前这个勾选项可能不可点，等一会儿再试。
6. 打开 `https://code.<你的域名>` 验证静态页能访问。

## 7. 常见故障排查

| 症状 | 病根 | 处方 |
|---|---|---|
| `521 / 522`（Pages 域名打不开） | CNAME 目标写错，或 DNS 未生效 | 确认 Target 是 `<用户名>.github.io`（不是仓库名）；`nslookup` 验证解析；灰云 DNS only |
| `ERR_TOO_MANY_REDIRECTS` 重定向循环 | Cloudflare 开了橙云代理 | 把 `code` 记录 Proxy status 改成 **DNS only（灰云）**，等几分钟 |
| 证书未就绪 / HTTPS 打不开 | CNAME 刚加，GitHub 还在签发证书 | 等 5–20 分钟；确认 Custom domain 已保存且 DNS check successful 后再勾 Enforce HTTPS |
| Pages 页面 404 | 仓库分支/路径不对，或没有 `index.html` | Settings → Pages 确认 `main` / `(root)`；源码包根目录应有 `index.html` |
| Pages 显示的是项目文件列表而非首页 | 缺 `.nojekyll` 或构建方式不对 | 源码包已带 `.nojekyll`；确认 Source 是 Deploy from a branch 而非 GitHub Actions |
| 推送报权限错误 | token 权限不足或未登录 | 经典 token 勾 `repo`；fine-grained token 勾 Contents: read/write + Pages: write + Administration: read/write；或改用 `gh auth login` |
| 向导提示「域名冲突，明确拒绝」 | Pages 子域名和隧道固定地址相同 | 换一个子域名，如 `code`，不要用 `jiaoxue` |
| 论坛动态功能打不开 | 误以为 Pages 能跑后端 | 动态访问走 `https://jiaoxue.<你的域名>`，与 Pages 无关；确认隧道窗口在运行 |

## 8. 安全红线（复述）

- 源码包是纯源码，**不含**真实 `data/workbench.db` 与 `tools/cloudflared.exe`；向导护栏会二次拦截任何误入的敏感文件。
- `cloudflare_token.txt`、PAT 等凭据只留在本机内存/本地文件，**绝不进仓库、绝不回显**。
- 公开仓库（public）里也不要放真实学生敏感信息；演示数据请脱敏。
- 隧道子域名 `jiaoxue` 与 Pages 子域名 `code` 分离；Pages 只静态展示，论坛动态仍走隧道。
