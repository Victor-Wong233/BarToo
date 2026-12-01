# BarToo Studio

[English](README.md)

**在线体验** · [电脑模拟器](https://victor-wong233.github.io/BarToo/) · [手机模拟器（竖屏）](https://victor-wong233.github.io/BarToo/mobile/?auto=1)

这个模拟器提供一块 160 × 128 的横向触屏、两个旋钮和四个实体按键。可以从首次开机开始操作，切换六款表盘，对照图解观察音量、静音和灯带的屏幕反馈，也可以进入功能导图或独立草图检查操作路径。

## 在本机启动

安装 Node.js 22.12 或更高版本，在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

打开[桌面模拟器](http://127.0.0.1:4836/)、[图解对照页](http://127.0.0.1:4836/reference/)或[规范后台](http://127.0.0.1:4836/specs/)。需要手机测试时，在桌面的扫码入口启动手机预览，也可运行 `npm run mobile:lan`。手机连接同一局域网后扫码，或打开终端给出的地址。刷新同一个地址即可加载当前版本。网络重新分配地址后，数字备用链接可能改变。

同时在多个克隆或 git worktree 里处理不同任务时，每个目录各用一个端口：第一个用 4836，之后依次取空闲的 4838、4840……，终端会打印实际地址。手机预览端口为桌面端口加一。也可用 `BARTOO_PORT` 环境变量指定端口。`verify:*` 检查会自动连到当前目录的端口。

## 操作与验证

1. 桌面和手机各有界面语言选择器。LCD 首次开机单独选择设备语言，两者采用同一份[19 种语言顺序](docs/languages.md)。
2. 左右滑动切换模块，上下滑动浏览模块内容。含歌词配置有五个模块，基础配置有四个。转动并短按 VOL 或 LIGHT，可与[实体控件图](public/reference/controls.zh-Hans.svg)和[屏幕反馈图](public/reference/interactions.zh-Hans.svg)逐项核对。
3. 手机竖持，在显示设置中选择机型，用直尺对齐校准线。LCD 对角线为 1.77 英寸，有效显示区约为 35.11 × 28.09 毫米。检查点阵用整数倍率，对照真机尺寸用物理尺寸模式。
4. 功能导图连接模块、操作和屏幕反馈。可以从独立草图直接试某一模块。勾选记录与修改草稿保存在当前浏览器。

```sh
npm run check
npm run build
npx playwright install chromium webkit
npm run verify:public
```

静态站点生成在 `dist/`。本地开发服务提供规范写入和启动局域网预览的能力。详见[共创说明](CONTRIBUTING.zh-Hans.md)、[功能规范](public/spec/features.json)、[屏幕交互与视觉规范](docs/lcd-standard.md)与[字体构建说明](docs/fonts.md)。

项目代码与新绘制的图解采用 [MIT 许可证](LICENSE)。点阵字体采用 [SIL 开放字体许可证](public/fonts/OFL.txt)。
