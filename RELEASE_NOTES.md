# 版本更新说明

## v0.1.2 — 2026-12-17

修复插件改名为 `@jamesguooo/dsh-raccoon-connect` 后，“设置 → 插件设置”里入口消失的问题。

### 修复

- **对齐模块名与包名**：`cordis.patch.yml` 的 Loader 行名、`client.js` 的模块注册 id、`lib/paths.js` 中的包名常量都改为 `@jamesguooo/dsh-raccoon-connect`，与 `package.json` 的 name 一致。DSH 客户端资源图据此重新包含该插件，设置卡片恢复显示。
- **自动发现 profile 数据目录**：`lib/paths.js` 按新包名在 profile 的 `dependencies` / `node_modules` 中查找插件，原 `.dsh-raccoon-connect` 数据目录无需迁移（沿用原目录）。

### 安装 / 升级

```powershell
dsh plugin --profile desktop add @jamesguooo/dsh-raccoon-connect@0.1.2
```

注意：旧版 `dsh-raccoon-connect` 形参（无 scope）的安装需先移除，再安装新包名。

## v0.1.1 — 2026-12-16

针对小浣熊上游临时风控（错误码 200109「检测到异常调用或非官方客户端访问」）的稳定性更新。

### 修复与改进

- **风控自动退避**：一旦命中 200109，插件会在 1 小时内自动暂停所有上游请求并给出友好提示，不再反复撞限制；1 小时后自动恢复。期间不会误报“登录已过期”。
- **官方请求头对齐**：对话请求头改为与官方 1.1.9 客户端一致（含 `X-Stainless-*`、稳定的会话 ID 与逐请求 Turn ID、`x-client-*` 等），降低被判定为“非官方客户端”的概率。个人账号不再发送空的组织代码。
- **错误识别更准**：只有明确出现 200109 才触发退避；普通 429 仍按临时限流处理，不会误伤。
- **目录并发去重**：刷新模型目录时并发请求合并为一次，减少触发上游限制的机会。
- **保留回退开关**：如需恢复旧请求头，可设置环境变量 `RACCOON_CHAT_IDENTITY=false`。

### 兼容性

- DSH：`^0.3.0-rc.2`；Node.js：`^22.19.0 || >=24.0.0`
- 本地链接安装（`link:`）的用户：重启 DSH 即生效，无需重新安装。

### 安装

```powershell
dsh plugin --profile desktop add @jamesguooo/dsh-raccoon-connect@0.1.1
```

## v0.1.0 — 2026-12-15

首个公开版本，提供小浣熊 Token 积分接入 DSH 的完整插件能力。

### 新增

- **小浣熊 provider**：在 DSH 中注册 `raccoon`（显示名“小浣熊”）供应商，模型出现在模型选择器中。
- **扫码登录**：在“设置 → 插件设置 → 小浣熊连接器”中展示登录二维码；支持轮询登录状态，二维码取消或过期后自动换新。
- **账号与积分**：展示昵称、头像、积分余额与积分构成，支持领取登录奖励和退出登录。
- **模型目录**：读取上游模型目录及倍率，支持逐项启用/停用、一键全开/全关和手动刷新；每 30 分钟自动刷新一次。
- **流式对话**：通过本机 OpenAI-compatible shim 转发聊天请求，支持 SSE 流式输出、`tool_calls`、`reasoning_content` 和思考档位映射。
- **Token 自动刷新**：凭据存入 DSH 凭据库，过期前自动刷新；刷新失败时提示重新登录。
- **本地安全**：设置路由仅接受回环请求，写操作校验进程内随机控制键；本地 shim 仅监听 `127.0.0.1` 并校验随机 Bearer token；错误信息脱敏。

### 兼容性

- DSH：`^0.3.0-rc.2`（已验证运行版本：`0.3.0-rc.2`）
- Node.js：`^22.19.0 || >=24.0.0`
- 上游：`https://xiaohuanxiong.com`
- 平台：DSH Web 客户端（桌面版与 Web 宿主）

### 安装

```powershell
dsh plugin --profile desktop add @jamesguooo/dsh-raccoon-connect@0.1.0
```

重启 DSH 后，在“设置 → 插件设置 → 小浣熊连接器”中使用。

### 已知限制

- 模型可用性、积分倍率和登录规则由小浣熊上游决定，可能随时变化。
- 登录依赖上游二维码流程；二维码需在小浣熊侧完成确认。
- `import-token` 仅保留给脚本/兼容调用，设置卡片只提供扫码登录。
- 本插件与商汤小浣熊官方无关联；使用前请确认符合上游服务条款。
- 不要在不可信网络中抓取或转发登录凭据；插件不会把 token 发送到小浣熊以外的服务器。

### 安全与隐私

数据访问范围、使用的 DSH 能力和网络目的地见 [PRIVACY.md](./PRIVACY.md)。
