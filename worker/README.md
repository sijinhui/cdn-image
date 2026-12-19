# Xiaosi Images

[首页](https://img.xiaosi.si/)提供中文使用说明、图库筛选、图片预览和 HTML、CSS、Markdown 示例。裸域名返回 HTML，嵌入图片请使用 `/random`。

| 需要的内容 | 链接 |
| --- | --- |
| 默认随机 | [从 5,174 张图片中抽取](https://img.xiaosi.si/random) |
| 高清收藏 | [从 images/ 中抽取](https://img.xiaosi.si/random?source=hd) |
| 自动适配设备 | [按浏览器标识选择电脑或手机](https://img.xiaosi.si/random?device=auto) |
| 电脑风景 | [电脑风景图](https://img.xiaosi.si/random?device=pc&category=fengjing) |
| 手机动漫 | [手机动漫图](https://img.xiaosi.si/random?device=mobile&category=dongman) |

```html
<img src="https://img.xiaosi.si/random?source=hd" alt="随机高清图片">
```

| 可选参数 | 取值 | 默认值 |
| --- | --- | --- |
| source | default 默认图库、hd 高清收藏 | default |
| device 或 method | pc 电脑、mobile 手机、auto 按 User-Agent 判断、all 全部 | all |
| category 或 lx | fengjing 风景、dongman 动漫、meizi 人像、all 全部 | all |

`/random` 以 HTTP 302 跳转到同域名固定链接。默认图库使用 `/i/文件名`，高清收藏使用 `/i/hd/文件名`。固定链接按文件路径定位。请保留原始文件与文件名，避免替换同名图片。原有的 `/?device=pc` 等带参数链接继续可用。每次独立随机，图片可能重复。接口允许跨域读取，支持 GET、HEAD 和 OPTIONS。查看当前原图可点击预览右上角的按钮。可以复制原图链接，也可以读取随机接口响应中的 Location。每次完整访问通常会请求两次 Worker。参数错误返回 400，文件不存在返回 404，上游不可用返回 502。

## 图库更新

- 默认图库按 [img_url.json](https://github.com/sijinhui/cdn-image/blob/main/img_url.json) 从 [api/images/](https://github.com/sijinhui/cdn-image/tree/main/api/images) 收录图片，按文件内容去重。新增后需同步修改清单并重新构建部署。
- 高清收藏直接读取 main 分支 [images/](https://github.com/sijinhui/cdn-image/tree/main/images) 下的 JPEG、PNG、WebP、GIF、AVIF 文件。只读取该目录第一层，设备和分类筛选不参与抽取。目录在收到请求时更新，边缘和运行实例各可缓存 10 分钟。若 GitHub 限流或请求失败，使用上次成功的列表或构建时的备用列表。建议使用新文件名添加图片。
- 首页为 index.html。worker.template.mjs 处理 HTTP 请求，build.mjs 将页面和索引打包到 worker.mjs，请在源文件中修改。

## 部署与验证

Cloudflare Workers Builds 连接本仓库的 main 分支。项目根目录为 `/worker`，监听路径为 `worker/*`，构建命令为 `node build.mjs`，部署命令为 `npx wrangler deploy`。保留 wrangler.toml 中的 `workers_dev = false` 和 `preview_urls = false`，仅使用 img.xiaosi.si。

只改图片或仓库根目录的清单通常不触发部署。更新默认图库后，可在 Cloudflare 选择 main 分支手动构建最新提交。高清收藏按需更新。空推送、单次推送达到 3,000 个文件变更或 20 个提交时，Cloudflare 可能跳过路径过滤。

构建从当前 Git 提交中读取图片文件名、文件哈希和清单，使用 Node.js 22 或更高版本。只维护接口时可稀疏检出 worker 目录。

```sh
git clone --depth=1 --filter=blob:none --sparse https://github.com/sijinhui/cdn-image.git
cd cdn-image
git sparse-checkout set worker
cd worker
node build.mjs
npx wrangler dev --local --port 8796
```

在另一个终端进入 worker 目录运行本地或线上测试。

```sh
node verify.mjs http://127.0.0.1:8796 ../img_url.json
node verify.mjs https://img.xiaosi.si
```
