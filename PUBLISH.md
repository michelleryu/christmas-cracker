# 发布到 GitHub Pages

[简体中文说明](README.md) · [English](#publish-on-github-pages)

## 首次发布

1. 核对项目代码和内置音乐的再发布权限，确认项目许可证与署名。检查 `src/shell.html` 中的 `giftData`，确保只放公开示例。任何人都能阅读公开仓库中的文件和提交记录。
2. 在根目录运行 `node build.mjs` 和 `node --test test/*.test.mjs`。打开 `docs/index.html` 试玩。打包好的版本已经包含网页，无需在 GitHub 上安装 Node.js。
3. 到 [GitHub 新建仓库](https://github.com/new)，建议命名 `christmas-cracker`，选 **Public**。使用下面的命令时请创建空仓库，不要预先创建 README、.gitignore 或许可证。
4. 进入包含这份文件的目录，将下面的 YOUR-USER 换成你的 GitHub 用户名。若这是一次全新导入，在此目录执行这些命令。提交之前，检查暂存清单和 Git 配置中的公开署名与邮箱。

```sh
git init -b main
git add .
git status --short
git diff --cached --stat
git commit -m "Publish Christmas Cracker"
git remote add origin https://github.com/YOUR-USER/christmas-cracker.git
git push -u origin main
```

也可以用 GitHub 网页上传解压后的内容。确保网站文件在仓库的 `docs/index.html`，没有多套一层目录。网页上传可能遗漏点开头的文件，建议使用 Git 保留 `docs/.nojekyll`、`.gitignore` 和 `.gitattributes`。

5. 在仓库进入 **Settings → Pages → Build and deployment**。选择 **Deploy from a branch**，分支选 **main**，目录选 **/docs**，点 **Save**。
6. 在 **Actions** 查看部署是否成功。回到 **Settings → Pages**，点击 **Visit site**。首次发布或更新可能需要约 10 分钟。用无痕窗口打开，点亮蜡烛，拉响一次，再生成一张测试卡并用另一窗口打开完整链接。
7. 把实际网址填到仓库 **About → Website**，方便朋友从仓库进入游戏。

## 分享与更新

| 目的 | 发给朋友的地址 |
| --- | --- |
| 直接试玩 | `https://YOUR-USER.github.io/christmas-cracker/` |
| 明确指定入口 | `https://YOUR-USER.github.io/christmas-cracker/index.html` |
| 赠送专属卡 | 在已部署的网站内封好贺卡，点「复制链接」，保留完整的 `#c-…` |

表中地址适用于默认项目站点。使用自定义域名、组织或不同仓库名时，以 **Visit site** 为准。网址不含 `/docs/`。仓库的 `blob` 页面展示代码，Raw 地址也不适合作为试玩入口。对方访问公开站点无需登录 GitHub。

更新源码后，重新构建并测试，提交源码和 `docs/index.html`，推送到 `main`。如果遇到 404，请检查 Pages 的分支和目录、文件名大小写及 Actions 部署记录。若聊天软件只打开示例卡，确认链接保留了 `#` 后的内容，或改发口令。

## Publish on GitHub Pages

1. Confirm redistribution rights for the code and music, the project license and the public sample in `src/shell.html`. Keep personal cards out of the repository and its history.
2. Run `node build.mjs` and `node --test test/*.test.mjs` at the repository root. Open `docs/index.html` locally to play. The prebuilt site needs no server-side runtime.
3. [Create an empty public repository](https://github.com/new) named `christmas-cracker`. Skip initial files. For a first import, run the commands above from the folder containing this guide. Replace YOUR-USER with your GitHub username. Check the staged files and your public Git name and email before committing.
4. Under **Settings → Pages → Build and deployment**, select **Deploy from a branch**, **main** and **/docs**, then **Save**. Check **Actions** for the deployment and return to **Pages → Visit site**. Allow up to ten minutes for changes.
5. Open the site in a private window, pull a cracker, and try a newly generated card link. Set the repository’s **About → Website** to the published URL.

Share `https://YOUR-USER.github.io/christmas-cracker/` or append `index.html`. Omit `/docs/` from the public address. For a personalized card, copy the full link including the fragment. Use the URL shown by **Visit site** if you use a different repository name or domain. Rebuild, test and push the updated source and generated page together. For a 404, check the publishing folder, filename case and deployment logs.

## GitHub 官方文档 · GitHub documentation

- [发布来源 / Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [入口文件及发布时间 / Entry files and publication time](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [项目站点地址 / Project site URLs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [仓库许可 / Repository licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
