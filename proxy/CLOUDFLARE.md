# 用 Cloudflare 让公开网页用上真 AI（家长站）

做完后：孩子打开公开网页 → 连到离自己最近的 Cloudflare 机房（香港 / 新加坡 / 伦敦都有）→
机房替你带上 key 去问通义千问 → 回复传回来。key 只存在 Cloudflare 后台，网页里看不到。

免费版每天 10 万次请求，作品集演示足够。全程在网页上点，大约 10 分钟。

> Cloudflare 的界面偶尔改版，按钮名字可能略有不同，找意思相近的就行。

---

## 第 1 步：注册 Cloudflare（2 分钟）
1. 打开 https://dash.cloudflare.com/sign-up
2. 填邮箱和密码 → 注册 → 去邮箱点验证链接。
3. 不用绑卡，不用买域名。登录后如果让你「添加网站 / 域名」，直接跳过或关掉。

## 第 2 步：新建一个 Worker（2 分钟）
1. 左侧菜单找 **Compute (Workers)** → **Workers & Pages**（中文界面叫「Workers 和 Pages」）。
2. 点 **Create**（创建）。
3. 选 **Start with Hello World!**（从 Hello World 开始）。
   - 如果是第一次用，会先让你取一个子域名，比如 `maicai`，以后网址就是 `xxx.maicai.workers.dev`。
4. 名字填 `maicai-parent` → 点 **Deploy**（部署）。

## 第 3 步：粘贴代码（2 分钟）
1. 部署好后点 **Edit code**（编辑代码）。
2. 左边会打开一个叫 `worker.js` 的文件：**全选删掉**。
3. 用文本编辑器打开项目里的 `proxy/cloudflare-worker.js`，**全选复制**，粘贴进去。
4. 点右上角 **Deploy**（部署）。

## 第 4 步：填入 key（2 分钟）
1. 回到这个 Worker 的页面 → **Settings**（设置）→ **Variables and Secrets**（变量和机密）。
2. 点 **Add**（添加）：
   - Type（类型）：选 **Secret**（密钥）← 一定选这个，选了之后连你自己也看不到明文
   - Variable name（变量名）：`DASHSCOPE_API_KEY`
   - Value（值）：你的百炼 key（`.env.local` 里 `VITE_LLM_API_KEY=` 后面那串）
3. 点 **Deploy**（部署）保存。

以后换成新加坡或香港的 key 时，再加一个普通变量（Type 选 Text）：

| 变量名 | 值 |
|---|---|
| `LLM_BASE_URL` | 新加坡：`https://dashscope-intl.aliyuncs.com/compatible-mode/v1`<br>香港：`https://cn-hongkong.dashscope.aliyuncs.com/compatible-mode/v1` |

key 和地址要是同一个地域的，否则会报错 401。不加这个变量就默认用北京。

## 第 5 步：检查（1 分钟）
1. 在 Worker 页面复制它的网址，形如 `https://maicai-parent.xxx.workers.dev`。
2. 直接在浏览器里打开它，应该看到：
   ```
   {"ok":true,"configured":true}
   ```
   - `configured:false` → 第 4 步的 key 没存上，检查变量名有没有拼错。
   - 打不开 → 第 3 步没点部署。
3. 把这个网址发给我。

## 第 6 步：我来做
1. 用这个网址打包公开版（不带你的 key），更新到 gh-pages 预览页。
2. 在预览页实际聊一次，确认用的是真 AI。

---

## 安全设置（建议做）
- **百炼控制台**：设置消费提醒 / 余额上限。就算有人想刷，最多花掉你余额里那点钱。
- **代码里已经有的保护**：只有你的游戏网页能调用；每个 IP 每小时最多 60 次；
  强制用便宜的 `qwen-flash`、每次回复不超过 150 个字；孩子的话超过 20 条直接拒绝。
- 想换模型：加普通变量 `LLM_MODEL`。想允许别的网址调用：加 `ALLOWED_ORIGINS`（逗号分隔）。

## 常见问题
- **在中国内地打不开 workers.dev？** 正常，内地访问 Cloudflare 免费域名不稳定；香港、英国、新加坡没问题。
- **连不上时游戏会怎样？** 自动退回离线对话，孩子照样能玩完这一站。
- **会收费吗？** Cloudflare 免费版超过每天 10 万次只会拒绝请求，不会扣钱。通义千问按你百炼账户正常计费。
