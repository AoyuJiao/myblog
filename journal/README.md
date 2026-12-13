# 学海云舟 · D2

## 写作与资料

用桌面版 Chrome 或 Edge 打开 `D2-学海云舟.html`。桌面左下角、手机页脚点「登录 → 体验写作台」。这是本地编辑功能，不是真实身份认证，不能远程发布。正式站的 /studio/ 由独立的作者验证服务接管，静态占位仅在该服务未部署时显示。部署时运行 node deploy/author/build.cjs <未压缩的 Hugo 产物> <私有输出目录/pages>，将生成的 pages 和 nginx.conf 保持在公开目录外。作者使用 30 秒六位动态码登录，2 小时后会话失效。保存草稿仅写入浏览器或本地项目。「上传并发布」将当前条目与引用附件或资料提交到 AoyuJiao/myblog main。使用仅授权此仓库 Contents 读写的细粒度令牌，仅发送给 GitHub。「同步构建」通知 ECS 检查 main。learnfocus-publish.path 监听作者请求，learnfocus-sync.timer 每 15 分钟检查。部署工具更新需单独安装。

- 切换「博客文章」或「文件下载」，在下拉框选择已有内容，或按「新建」。主题可以从下拉框选取，也可点击「＋ 新主题」。下载条目支持简介、主文件路径、上传主文件和 Markdown 说明。
- 桌面左右分栏，窄屏点击 Markdown / 实时预览切换。选中文字再按工具栏按钮，或使用 Ctrl+B 加粗、Ctrl+I 斜体、Ctrl+K 链接、Ctrl+S 保存等。「快捷键」列出全部组合。预览使用 Marked、DOMPurify、KaTeX，最终以 Hugo 构建为准。
- 选择、拖放或粘贴附件到正文会插入引用；单文件上限 50 MB。图片仅预览本地资源。不连接项目时，草稿、主题、资料和附件保存在当前浏览器，清理浏览器数据、换浏览器或移动预览文件后可能无法恢复。导出的 Markdown 不含附件，可点击编辑区下方的附件名另存。旧 D 版浏览器草稿不会自动迁移。
- 要落盘，请在写作台选择「连接项目文件夹」，选择包含 hugo.toml 的 myblog 根目录并授权。图片立即写入 static/images，其他附件与下载主文件写入 static/files。**static 内文件不受 draft 保护，即使文章没有发布也会被打包**。不要上传机密文件。保存草稿时同步此前暂存的附件，并写入 content/posts 或 content/scripts 的独立 draft-*.md 文件。同一草稿后续保存更新对应副本，原文不会被替换。退出写作台后需重新选择目录。
- 「作者资料」可修改署名、简介、GitHub 和 ORCID。保存后在本地预览中生效，已连接项目时经确认更新 data/profile.json。需要重新生成站点才影响静态构建。仅修改正文不会自动更新预览内已打包的公开文章。

## 构建

使用 Hugo 0.152.2，在根目录运行 `hugo --noBuildLock`，构建到 dist，勿混用历史 public。上线需使用新的空目录，检查域名及 hugo.toml 中的 icp、police、policeURL、policeIcon。正式静态站不加载编辑器依赖。不要把离线写作台、源码或草稿部署到公开目录。

离线写作台：Node 24，先执行 `npm ci --prefix journal/editor --ignore-scripts`，然后 `node journal/offline.cjs dist ../学海云舟预览/D2-学海云舟.html`。使用未加 --minify 的 Hugo 产物。浏览器内的本地写入功能依赖 File System Access API，若内嵌浏览器不允许选择目录请使用桌面 Chrome 或 Edge。预览不向 ECS 或 GitHub 发送内容。

## 客观题练习

`deploy/quiz-path.conf` 仅将 `/quiz/api/` 转到原题库服务。`/quiz/` 从独立目录 `/var/www/learnfocus-quiz/current/quiz/` 提供静态文件；仅带内容摘要的 CSS 和 JS 长期缓存，HTML 每次重新验证，接口不得缓存。独立子域名的原始服务不受影响。

题库前端或主站导航、资料、页脚更新时，在 `myblog` 中使用生产配置运行 `hugo --minify --destination <空站点目录>`，再运行 `node deploy/build-quiz.mjs <站点目录> ../objective-quiz/public <新输出目录>`。仅将输出中的 `quiz/` 发布到新的版本目录，在验证后切换 `current`，保留旧版本和上一版的带摘要资源以便回退。不要将题库源码、数据库或离线编辑器放入公开目录。若主站地址变化，需同步更新主机和来源校验，以及离线预览链接。

子域名 HTTPS 服务就绪后，将 `hugo.toml` 中的 `params.quizURL` 改为 `https://quiz.learnfocus.cn/` 并重新发布。旧 `/quiz/` 可继续使用，或另行设置跳转。共用原题库服务与数据库；首次切换站点时用户需重新登录。
