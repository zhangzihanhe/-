# 英语记忆卡片在线版

这是一个基于 Supabase 的在线图片记忆网站。前端可以部署到 Vercel，卡片数据保存在 Supabase Database，图片保存在 Supabase Storage。

## 1. 初始化 Supabase

打开 Supabase 项目，进入 SQL Editor，把 `supabase-schema.sql` 的内容复制进去并运行。

这会创建：

- `cards` 表：保存内容、备注、图片路径、库类型和日期库
- `card-images` Storage bucket：保存上传图片
- RLS 策略：登录用户可以管理卡片，图片可以公开读取

## 2. 填写前端配置

进入 Supabase 项目：

Project Settings -> API -> Project API keys

复制 `anon public` key，填到 `supabase-config.js`：

```js
window.SUPABASE_CONFIG = {
  url: "https://aknfzldfuoekgdotflyi.supabase.co",
  anonKey: "你的 anon public key",
};
```

## 3. 本地测试

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

然后打开：

```text
http://127.0.0.1:4173
```

## 4. 部署到 Vercel

把整个目录推送到 GitHub，然后在 Vercel 导入这个仓库。这个项目是纯静态网站，不需要 build command，也不需要 install command。

## 账号管理

网站使用 Supabase Auth 邮箱密码登录。你可以在 Supabase Dashboard 的 Authentication 里查看和管理用户。

如果不想让别人自己注册账号，可以在 Supabase Authentication 设置里关闭公开注册，然后由你在后台邀请或创建用户。

## 复习规则

卡片库会按创建日期自动分组，并按库类型区分英语卡片库、人物库。点击“今日复习”时，先选择要复习的库，再复习按艾宾浩斯间隔到期的日期批次：第 0、1、2、4、7、15、30、60、90 天。
