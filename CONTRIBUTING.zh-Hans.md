# 参与 BarToo 共创

[English](CONTRIBUTING.md)

先在[功能规范](public/spec/features.json)找到功能 ID，注明初始状态、操作、期望反馈和复现方式。未确定的行为标为拟议或待定。可先在草图验证路径，再调整渲染细节。

同步修改规则、对应译文和验收条件。保持语言顺序和现有功能 ID。改动实体控件后，在桌面和竖屏手机工作台各走查一次，分别记录模拟器结果和真实设备观察。

运行 `npm ci`、`npm run check` 和 `npm run build`。安装 Playwright Chromium 与 WebKit 后，运行 `npm run verify:public`。按键、触屏、比例尺与规范后台还可使用 `package.json` 中相应的专用验证命令。

提交有再分发授权的代码、图稿、媒体和字体，保留必要的署名和许可证。截图和报告使用公开测试数据，发布前复核文件名、图像元数据、网络地址及 Git 作者信息。字体许可与再生成方法见[字体说明](docs/fonts.md)。
