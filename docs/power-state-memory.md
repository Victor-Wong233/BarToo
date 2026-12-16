# Power and state memory / 电源与状态记忆

| Starting state / 起点 | Input / 操作 | Expected / 反馈 | Status / 状态 |
| --- | --- | --- | --- |
| Running / 运行 | Screen off / 息屏 | LCD off, music and strip unchanged / 仅息屏，音频与灯带保持 | Documented / 已定 |
| Screen off / 息屏 | Touch LCD / 轻点屏幕 | Wake previous page; consume first touch / 回到原页，首触仅唤醒 | Documented / 已定 |
| Screen on / 亮屏 | Hold Power ~1 s / 长按电源约 1 秒 | Progress then standby, LCD, audio and strip off / 进度结束后待机，三项输出关闭 | Documented / 已定 |
| Screen off / 息屏 | Hold Power / 长按电源 | Whether to display progress before standby / 是否亮屏显示待机进度 | Pending / 待确认 |
| Standby / 待机 | Turn knobs / 转动旋钮 | Stay in standby / 保持待机 | Documented / 已定 |
| USB audio / USB 音源 | Press VOL to mute and again to unmute / 短按 VOL 静音，再按恢复 | Keep the stored level, including 0 / 保留原音量，包括 0 档 | Documented / 已定 |
| LIGHT menu / 灯光菜单 | Change page or wait 3 seconds / 切换功能或空闲 3 秒 | Keep each brightness, colour and effect choice. Timeout restores strip control. / 灯带亮度、屏幕亮度、颜色和灯效分别记忆，超时恢复调灯带亮度 | Documented / 已定 |
| Standby / 待机 | Short Power / 短按电源 | Wake; return depth, strip and playback recovery under review / 唤醒，页层、灯带和媒体恢复方式待议 | Partial / 部分已定 |
| Standby / 待机 | Wake schedule / 定时开机 | Light LCD only, strip off, music paused; landing page open / 只亮屏，灯灭、音乐暂停；亮屏页面待确认 | Partial / 部分已定 |
| Bluetooth connected / 已连接蓝牙 | Confirm Disconnect or hold M / 确认断开或长按 M | Keep pairing and preference. No automatic retry during this session. / 保留配对与开关，本次不主动回连 | Documented / 已定 |
| Phone paired / 已配对 | Next power-on / 下次开机 | Attempt reconnection only if Auto-connect is on. / 仅自动连接开启时尝试回连 | Documented / 已定 |
| Phone paired / 已配对 | Confirm Unpair / 确认取消配对 | Forget pairing. Pair again from the phone. / 清除配对，需从手机重新配对 | Documented / 已定 |
| Power loss / 断电 | Restore power / 再上电 | Test clock retention, schedule and preferences on hardware / 样机验证时钟、定时与偏好记忆 | Hardware check / 待实测 |

See `control.power`, `control.volume`, `control.light`, `settings.rgb`, `settings.connection`, `control.source`, `settings.time`, `review.sleep-power` and `review.wake-memory` in the functional spec. 这些编号关联导图路径和验收条件。
