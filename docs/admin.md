# Standards workspace / 规范管理后台

Open `/specs/` to browse standards, parameters, active features and checks. The local development service supports drafts, preview and apply. The built site offers read-only review.

进入 `/specs/` 可以查看规范、参数、功能和验收。开发服务支持草稿、预演和应用，静态站点提供查阅。

## Authoring / 撰写

Keep each feature, operation node, source and standard ID stable across English and Simplified Chinese. Source rules are edited in Simplified Chinese. Their English entries live in `src/developer.en.json`. Each entry has a hash of the reviewed source and an English translation. If the source changes, the workspace flags the translation for review and displays the revised source. Update both fields after reviewing the change. See `docs/workflow.md` for checks.

英中两种语言使用相同的功能、路径、来源及规范编号。简体中文规则从后台编辑。英文在 `src/developer.en.json` 关联中文校验值与译文。源文变化时后台显示更新后的源文并标记译文待核。校对完成后同步更新两个字段。检查方法见 `docs/workflow.md`。

## Apply / 应用

Preview before applying. Compare the live baseline and the proposed operations. Existing browser drafts belong to their origin. If the baseline changed, review it again before applying. Record evidence for the resulting specification version.

应用前先预演，比较当前基线与候选变更。浏览器草稿保留在各自来源。若基线变化，应重新核对。将验收结果对应到应用后的规范版本。

Run `node scripts/check-developer-language.mjs` to list fields needing review. After translating a field, save the English text (including Markdown if appropriate) in a temporary file and run `node scripts/check-developer-language.mjs --set <field-id> <text-file>`. This updates that entry and checks the rest. Review the source and English diff together.

执行上述命令列出待核字段。把相应英文译文存入文本文件，再通过 `--set` 同步更新该编号的译文及中文校验值，最后一起核对两种语言的差异。

