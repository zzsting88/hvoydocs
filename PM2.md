# PM2 运行说明

这个文档站的预览命令是：

```bash
mint dev --port 3333
```

用 PM2 后台运行：

```bash
npm run pm2:start
```

PM2 配置会通过登录 shell 执行 `mint dev --port 3333`，这样可以复用你当前终端里可用的 `mint` 命令路径。

常用命令：

```bash
npm run pm2:status
npm run pm2:logs
npm run pm2:restart
npm run pm2:stop
```

如果机器重启后也要自动恢复，先确认 PM2 已安装，然后执行：

```bash
pm2 save
pm2 startup
```

`pm2 startup` 会输出一条需要复制执行的系统命令，按它的提示执行即可。

## 生成和发布站点地图

在仓库根目录运行 `npm ci` 和 `npm run build:seo`，可以在 `dist/seo/` 下查看 `sitemap.xml` 和 `robots.txt`。脚本只收录 `docs.json` 导航里公开的中英文页面。隐藏分组、隐藏页面、草稿和标有 `noindex` 的页面不收录。

在 8876 上，用部署账号进入 `/home/ubuntu/hvoydocs`。首次配置时执行：

```bash
npm ci --omit=dev --ignore-scripts
sudo install -d -m 755 -o ubuntu -g ubuntu /var/www/hvoydocs-seo
npm run build:seo -- /var/www/hvoydocs-seo
# 如果已有 post-merge 钩子，把 deploy/post-merge 中的生成命令合并进去，不要覆盖。
test -e .git/hooks/post-merge || install -m 755 deploy/post-merge .git/hooks/post-merge
sudo install -m 644 deploy/hvoydocs-seo.conf /etc/nginx/snippets/hvoydocs-seo.conf
```

在 `docshvoy.conf` 和 `docshvoy-bs.conf` 的 `server` 块内各加一行：

```nginx
include /etc/nginx/snippets/hvoydocs-seo.conf;
```

在这两份配置中代理到 Mint 的 `location /` 块里加上 `proxy_set_header Accept-Encoding "";`。这样 Nginx 能从未压缩的 HTML 里去掉旧版 Mint 给规范网址加上的 `/src/_props/` 前缀，随后仍可压缩响应。保留原有的代理请求头。

执行 `sudo nginx -t && sudo systemctl reload nginx`。访问 `https://docs.hvoyai.com/sitemap.xml` 和 `https://docs.hvoyai.com/robots.txt`，确认返回的是 XML 和纯文本。两个旧域名 `docs.hvoy.ai`、`docs.hovy.ai` 应以 301 跳转到 `docs.hvoyai.com`，保留原路径和查询参数。若 CDN 在请求到达源站前就拦截了旧域名，还要在 CDN 上配置相同的跳转。

`docs.json` 中的 `seo.metatags.canonical` 指定文档域名。检查网页源代码，确认每页只有一个指向自身的 canonical。站点地图只为中英文导航里路径对应的公开页添加双向 `hreflang`，`cn` 对应语言代码 `zh`。在浏览器开发者工具的“元素”面板里查看 `page-seo.js` 补充的 JSON-LD：教程标记为 `Article`，教程导航和中转站目录标记为 `CollectionPage`，两者都包含 `BreadcrumbList`。

以后用 `git pull --ff-only` 拉到新提交时，`post-merge` 会重新生成文件，不用重启 Mint。若改用 `rsync`、`git reset` 等不触发该钩子的发布方式，在发布末尾执行 `npm run build:seo -- /var/www/hvoydocs-seo`。导航指向不存在的文件、页面元数据解析失败或收录数为零时，脚本会报错并保留上次的站点地图。Git 不会因钩子失败而回滚，修复后需重跑生成命令。
