# DeepSeek 余额插件 · DeepSeek balance

[中文](#中文) · [English](#english)

在 DeepSeek Harness（dsh）对话输入框下方的状态栏中，实时显示 DeepSeek 可用余额，与活动、用量等状态并列。点击余额胶囊即可展开明细面板，查看总余额、充值余额、赠金余额与数据来源，并支持手动刷新。

---

## 中文

### 功能特性

- **一眼可见的余额胶囊**：在输入框 dock 中显示可用额度（多币种以 ` · ` 分隔），展示格式与账户页一致；余额不足时以文本和警示色提示。
- **明细面板**：点击胶囊弹出，按币种展示总余额、充值余额（Top-up）与赠金余额（Granted credit），并标注数据来源（DeepSeek API 密钥 / 已登录的 DeepSeek 账户）与更新时间。
- **按需刷新**：支持面板内「刷新余额」手动查询；页面可见时每 60 秒自动刷新一次，窗口重新获得焦点或页面重新可见时也会刷新（15 秒内节流）。刷新期间按钮仍可聚焦，结果通过无障碍状态播报。
- **稳健的错误处理**：首次查询失败不伪造 `0` 余额；刷新失败时保留上次成功读数并标记为「未更新（stale）」，面板中显示具体原因与重试入口。
- **中英双语与无障碍**：内置 `en` / `zh` 文案，胶囊和面板提供 `aria-label`、`aria-live`、键盘关闭（Esc）与焦点管理，遵循 `prefers-reduced-motion`。

### 显示规则

- 金额一律按十进制字符串精确解析与累加（`BigInt`），避免二进制浮点误差。
- 展示时保留两位小数并添加千分位分隔符；不足一分钱的正数显示为 `<¥0.01` / `<$0.01`；负数按四舍五入显示，且最小显示幅度为 `0.01`。
- `CNY` 显示为 `¥`、`USD` 显示为 `$`，其他币种使用 `<币种代码> ` 前缀；多余额钱包之间以 ` · ` 分隔。

### 数据来源与安全

| 环节 | 行为 |
| --- | --- |
| API 密钥（优先） | 在 Host 侧通过 `deepseekAuth` 服务授权，请求 DeepSeek 官方 `GET /user/balance`；API 密钥始终留在凭据库中，不会下发到浏览器或写入日志。 |
| 账户余额（回退） | API 密钥不可用时，回退到 `deepseekAccount` 服务读取已登录账户的充值钱包与赠金钱包，并按币种精确合并。 |
| 路由 | Host 注册仅接受 `GET` 的 owner 认证路由 `/api/deepseek-balance`，返回 `no-store`、`X-Content-Type-Options: nosniff` 响应头。 |
| 持久化 | 余额仅按需读取（挂载、定时、聚焦、手动刷新），不写入任何配置文件；插件本身不保存凭据。 |
| 超时 | Host 侧 API 密钥查询 15 秒超时；客户端请求 20 秒超时；账户查询沿用账户服务的超时设置。 |

### 错误状态

| Reason | 说明 |
| --- | --- |
| `missing-credential` | 既无可用 API 密钥，也无已登录账户；胶囊显示「余额未配置」并给出配置提示。 |
| `invalid-credential` | API 密钥无效或无权查询余额（HTTP 401/403 或授权失败）。 |
| `rate-limited` | 请求过于频繁（HTTP 429）。 |
| `network` / `timeout` / `server` | 网络不可达、请求超时或服务暂时不可用（5xx / 408）。 |
| `invalid-response` / `empty` | 返回数据无法解析或没有可显示的余额信息。 |
| `account-unavailable` | 已登录账户余额不可用。 |
| `unexpected` | 其他未分类错误（兜底）。 |

### 安装与使用

本仓库是一个面向 DeepSeek Harness（dsh `^0.3.0-rc.5`）的 Cordis 插件包，包名为 `@local/deepseek-balance`，通过 `cordis.patch.yml` 将插件注入宿主：

```yaml
- insert:
    - id: deepseek-balance
      name: '@local/deepseek-balance'
```

宿主需要提供的服务：

- Host：`connection`（注册 owner 认证路由）、`deepseekAuth`（API 密钥授权）、`deepseekAccount`（已登录账户余额，可选）。
- Client：`slots`（注入 `conversation.composer.dock`，`order: 2`）、`locale`（注册 `deepseekBalance` 命名空间的中英文文案）。

**无需额外配置**：在宿主设置中配置 DeepSeek API 密钥，或登录 DeepSeek 账户后即可使用。若两者都没有，胶囊会显示「余额未配置」。余额胶囊仅在会话对话的输入框 dock 中出现，不会显示在新会话的居中欢迎区域。

### 项目结构

| 文件 | 用途 |
| --- | --- |
| `index.js` | Host 端：余额投影校验、路由处理、API 密钥与账户回退查询。 |
| `client.js` | Client 端：余额胶囊、明细面板、样式、刷新调度、中英文文案与格式化。 |
| `lib/format.js` | 基于 `BigInt` 的十进制解析、规范化与精确加法。 |
| `locale/en.json`、`locale/zh.json` | 插件元数据（标题与描述）。 |
| `cordis.patch.yml` | Cordis 注入补丁，将插件插入宿主。 |
| `icon.svg` | 插件图标。 |
| `test/balance.test.mjs` | 单元与集成检查（格式化、投影、路由、客户端文案与注册）。 |
| `package.json` | 包元数据、导出表及 `dsh` 打包/客户端注入配置。 |

### 开发与测试

需要支持 `BigInt`、Fetch API（`Request`/`Response`/`AbortSignal`）与 `Intl` 的 Node.js（建议 Node.js 18+）。在本目录运行：

```sh
npm test
# 或
node test/balance.test.mjs
```

### 已知限制

- 余额可用性取决于已配置的 API 密钥权限与 DeepSeek `/user/balance` 接口；密钥无效、缺少凭据、断网、限流或超时都会进入可解释的错误状态，而不会显示虚假的零余额。
- 仅读取 DeepSeek API 密钥与已登录 DeepSeek 账户的余额，不包含第三方模型服务商的余额。

---

## English

Adds an at-a-glance DeepSeek balance reading to the DeepSeek Harness composer dock, beside the existing activity and usage readings.

### Features

- **Balance pill**: shows available credit (multiple currencies separated by ` · `) using the same rounded presentation as the account page, with a textual and visual callout when the balance is low.
- **Detail panel**: select the pill to see total, top-up, and granted credit per currency, the reading source (DeepSeek API key or signed-in DeepSeek account), and the last updated time.
- **On-demand refresh**: use **Refresh balance** in the panel, or rely on the automatic 60-second refresh while the page is visible and the throttled (15 seconds) refresh on window focus / visibility return. The refresh action stays focusable while running and announces its result to assistive technology.
- **Resilient states**: a failed initial query never invents a zero balance; a failed refresh keeps the last successful reading and marks it stale, with the specific reason and a retry action in the panel.
- **Localized and accessible**: built-in `en` / `zh` dictionaries, accessible labels and live announcements, Escape-to-close, focus management, and `prefers-reduced-motion` support.

### Data and behavior

- API-key balances are requested on the Host from DeepSeek's `GET /user/balance` endpoint through the installed `deepseekAuth` service. The API key stays in the credential store and is never sent to the browser or written to a log.
- When no API-key balance is available, the plugin falls back to the installed `deepseekAccount` service. Signed-out installations with no API key show **Balance not configured**.
- The Host exposes one owner-authenticated `GET /api/deepseek-balance` route with `no-store` and `nosniff` headers. API-key queries time out after 15 seconds on the Host and 20 seconds on the Client; signed-in account reads use the installed account service's balance timeout.
- Amounts are parsed and summed as exact decimal strings using `BigInt`. Presentation uses two decimals with digit grouping, `<0.01` for small positive values, and a minimum displayed magnitude of `0.01` for negative values.
- Balance data is read only on demand (mount, periodic refresh, window focus, or manual refresh) and is never saved to profile files.
- The pill appears beneath the composer for session conversations; it is not shown in the centered new-session hero.

### Configuration

No configuration is required. The plugin uses the existing DeepSeek credential settings, does not store credentials, and is inserted into the host through `cordis.patch.yml` (`@local/deepseek-balance`, targeting dsh `^0.3.0-rc.5`).

### Development

Run the Node checks from this directory (Node.js 18+ recommended):

```sh
npm test
# or
node test/balance.test.mjs
```

### Limitations

- Balance availability depends on the configured API key and the DeepSeek balance endpoint. An invalid or under-privileged API key, a missing credential, network loss, rate limiting, or a timeout produces an explanatory error state.
- Only the DeepSeek API key and signed-in DeepSeek account sources are read. Balances from third-party model providers are not included.
