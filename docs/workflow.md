# Contributor workflow / 协作流程

## 从一句需求到可验收改动

Choose the affected feature ID in `public/spec/features.json`. Record the starting page, input, screen feedback and return path. Link open alternatives to the decision register before changing a documented rule.

在 `public/spec/features.json` 定位功能编号，记录入口、操作、屏幕反馈与返回路径。两种合理结果并存时先在讨论登记选项，确认后再更新规则。

## 在显示器上核对屏幕大小

At browser zoom 100%, use a physical ruler to calibrate the marked reference. Measure the active LCD at approximately 35.11 × 28.09 mm, allowing ±0.5 mm per axis. Integer zoom replicates each native pixel as a square. Retest after changing display or zoom.

将浏览器设为 100%，用实体直尺对齐标记。有效显示区约 35.11 × 28.09 mm，每边容差 ±0.5 mm。整数倍率将每个点阵像素放大为同色方块，换屏或改缩放后重新核对。

## 检查范围

Run `npm run check` and the relevant browser checks. Record automated model checks, browser observations and physical-device results separately. Use a clean profile to check first run and another to check saved state.

执行 `npm run check` 及相关浏览器验证。分别记录模型断言、浏览器观察和真实设备结果。用新档案测试首启，用已配置档案测试保存与复访。
