# 学海云舟 · D 版

在仓库根目录用 Hugo 0.152.2 执行 `hugo --noBuildLock`，输出为 dist，原有 public 是历史文件，切勿混用。正式构建用全新的空目录，部署前确认 baseURL、备案号及公安平台专属链接与图标。使用 `hugo server` 查看标准站点。本地离线演示另用 Node 24 执行 `node journal/offline.cjs dist ../学海云舟预览/D-学海云舟.html`，不要将离线演示、源码或草稿部署为静态资源。

首页按年分组，文章 topic 字段生成筛选条件。首页最多列出 3 个资源，文件信息取自 content/scripts，文件位于 static/files。新增文章可用 `hugo new content posts/name.md`。公式构建为 MathML。页面不依赖外部字体和前端框架。原主题保留但未启用。

仅离线预览提供写作演示，草稿存于本地浏览器。导出为 draft=true，更新旧文章请检查原元数据。站点默认 /studio/ 仅为禁用的登录占位；真实认证、授权和发布服务尚未连接。loginURL 只配置入口，不提供认证能力。备案参数在 hugo.toml 的 params 中：icp、police、policeURL、policeIcon。未填写时显示提示，并不表示已备案。
