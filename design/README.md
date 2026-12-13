# 学海云舟 · 本地设计预览

基于 [AoyuJiao/myblog](https://github.com/AoyuJiao/myblog) 的 `04506f8`，已与当前发布目录核对。`main` 未修改；`design/local-preview` 只将一篇文件名末尾的半角问号改为全角，解决 Windows 检出问题。不要直接在 Windows 切回原 main；原名不合法。文章标题、内容和生成的文章路径均保留。

双击“学海云舟-三案预览.html”，在 Chrome 或 Edge 打开，无需启动服务器。切换 A/B/C 可保留当前文章或下载页；登录 → 体验写作台 → 选择旧文或撰写新文。预览版提供一个新文草稿位，以及每篇已有文章各自的本地草稿位。浏览器清理数据、移动 HTML 或更换浏览器都可能导致本地草稿消失，请及时导出。导出为 draft=true，不会直接发布。演示不应上传为生产后台。

## 选择建议

- A 素笺：暖色纸面、文章摘要，适合随意阅读。借鉴 [Paper](https://github.com/nanxiaobei/hugo-paper) 的简洁和 [PaperMod](https://github.com/adityatelange/hugo-PaperMod) 的首页作者简介、目录与代码复制。
- B 索引：按年排列、主题过滤和本地搜索，不显示大头像及文章摘要。借鉴 [XMin](https://github.com/yihui/hugo-xmin) 的极简列表，优先推荐。
- C 工作台：文章与资源并排，小屏自动单列。借鉴 [Hextra](https://github.com/imfing/hextra) 的文档导航、离线检索思路，不引入整套搜索框架。当前只过滤已显示文字和主题，不是全文检索。标签为本地设计示例，定稿时可改由文章元数据管理。

## 构建与上线边界

本地使用 Node.js 24 和 Hugo 0.152.2。仓库根目录执行 `node design/build.cjs ../学海云舟预览/学海云舟-三案预览.html`，Hugo 可执行文件需在 PATH 中或通过 HUGO_BIN 指定，先创建输出目录。脚本在独立临时目录构建三次，不覆盖原 public。首页三案的 HTML + 共享 CSS/JS 合计各约 15–17 KB（未压缩，不含离线选择器、其他页和素材）；离线比较文件将三套页面、原有文章、图和下载文件合并，体积约 1.26 MB，不能当作线上首页体积。公式在 Hugo 构建时转为 MathML，图按需加载，前台不依赖远程字体、框架或数据库。示例外链点击后仍需联网。

定稿时仅部署所选静态主题，使用原 Nginx 直接提供静态文件，在本机或 CI 构建，避免在 1 核 512 MB ECS 上常驻 Hugo、Node 或数据库。上线需保留旧分页跳转、RSS、站点地图和 404，确认最终域名。当前没有对 ECS 做负载测试或配置更改。

作者后台仅为原型，真实上线前须单独实现服务端身份验证、权限检查、会话和受保护的草稿/发布接口。建议使用支持 Authenticator App（TOTP）的现成身份服务，登录后由受保护的后台提交 Markdown、在 CI 构建预览，确认后发布。不要用浏览器端判断验证码或在静态文件内保存密钥。不得直接部署离线演示入口。

`preview.toml` 中的 icp、police、policeURL 为预留项。正式上线前根据实际取得的备案信息填写，ICP备案号链接工信部 https://beian.miit.gov.cn/ ，公安备案按平台提供的图标、编号和专属查询链接展示。当前占位不代表已备案。
