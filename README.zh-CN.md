<p><a href="README.md"><kbd>English</kbd></a> &nbsp; <a href="README.zh-CN.md"><kbd><b>简体中文</b></kbd></a></p>

# ![Patchouli](plugins/patchouli/assets/patchouli-launch.png) Patchouli

**把对话中逐渐理解的知识，整理成值得反复阅读的卡片。**

Patchouli 将学习对话整理成互相关联的 Markdown 卡片。你可以先审阅概念、自己的疑问与卡片之间的联系，再决定哪些内容写入 Obsidian 知识库。

| 选择版本 | 预览与保存 | 适用场景 |
| --- | --- | --- |
| [Patchouli Lite 独立版](#patchouli-lite) | 对话预览，使用 Agent 已有的文件工具 | 无需 MCP 服务，也可以只生成 Markdown，手动复制 |
| [Codex 完整版](#-安装与更新) | 交互式编辑器、本地 MCP 服务和可选的自动检查点 | 原生 macOS 和 Windows，适合长对话和需要写入冲突检测的场景 |

## Patchouli Lite

[在 Skills.sh 查看独立版](https://www.skills.sh/vacuumfreezer/patchouli_knowledge_database/patchouli-lite) · [下载完整版插件](https://github.com/VacuumFreezer/patchouli_knowledge_database/releases/latest)

使用 [Skills.sh CLI](https://skills.sh/docs/cli) 从 GitHub 安装[独立 Skill](skills/patchouli-lite/SKILL.md)。准备好 `npx` 和 Git，在要使用它的项目目录中运行以下命令。

```sh
npx skills add VacuumFreezer/patchouli_knowledge_database --skill patchouli-lite -a codex
```

Claude Code 用户把 `-a codex` 换成 `-a claude-code`。也可以省略 Agent 参数自行选择，或加 `-g` 安装到用户范围。Lite 仅包含指令、示例、界面信息和许可证，使用 Agent 已有的权限，安装时无需提供知识库内容。

在项目中新建 Codex 会话，试试下面这些请求。

```text
$patchouli-lite 把本次讨论整理成互相关联的卡片，只展示 Markdown。
$patchouli-lite 我的 Obsidian 知识库是 ./Vault，基础目录是 Notes。给我看保存前的预览。
$patchouli-lite 在 ./Vault/Notes 里查找 UTF-8 的笔记，回答时附上引用。
```

把示例路径换成你允许 Agent 访问的目录。看过预览后，可以回复“都保存”，也可以只选部分卡片。有只读权限时可以检索和起草。没有文件权限时，可以粘贴笔记并手动复制生成的 Markdown。Lite 依靠宿主工具检查文件冲突，不会后台采集对话、读取完整版配置或启动交互式编辑器。

两版使用同一套 v2 Markdown 格式。升级到完整版时，指定**同一知识库和基础目录**即可继续使用已有卡片。两版同时安装时，用 `$patchouli-lite` 或 `$patchouli` 明确选择。运行 `npx skills remove patchouli-lite -a codex` 可移除项目中的独立版，全局安装则加 `-g`。卸载会保留笔记。

下文介绍 Codex 完整版。

## 📦 安装与更新

支持原生 macOS 和 Windows。请先安装 **Node.js 20.19 或更高版本**（推荐 24）和支持 `codex plugin` 命令的 [Codex CLI](https://developers.openai.com/codex/cli/)。安装包已包含本地 MCP 服务和两个 Skill。Obsidian 无需额外插件，只有长对话自动检查点需要 Hook。

1. 在 GitHub 仓库选择 **Code → Download ZIP**，解压到本地。用终端或 PowerShell 打开包含 `install.mjs` 的目录。
2. 运行安装命令。

```sh
node install.mjs
```

3. 看到 `SUCCESS` 和 `MCP: 17 tools available` 后，**新建一个 Codex 会话**，输入 `$patchouli 查看我的知识库配置`。第一次存卡片时再指定知识库路径即可。

安装器先检查 MCP 能否启动，再把运行文件复制到 `$CODEX_HOME/patchouli/marketplace`（默认 `~/.codex/patchouli/marketplace`），向 Codex 注册 `patchouli@patchouli-project`，并核对启用状态、版本、安装文件和 MCP 启动情况。安装成功后可以删除解压目录。整个安装过程无需 Git、pnpm、Python，也无需另行配置 MCP。

### 更新与迁移

- **ZIP 用户**下载并解压新版，重新运行 `node install.mjs`。运行文件相同时，版本号保持不变。
- **Git 用户**克隆[本仓库](https://github.com/VacuumFreezer/patchouli_knowledge_database)后用同一命令安装。更新时，在工作区干净的情况下运行 `node install.mjs --update`，只允许快进合并。旧命令 `node scripts/sync-install.mjs --no-pull` 仍可安装当前代码。
- **旧版用户**如果 Codex 显示 `patchouli@personal` 已启用，请先用 `codex plugin remove patchouli@personal` 移除旧插件，再安装新版。保留 personal 市场中的其他插件。如果旧市场指向本地源码目录，先完成迁移再替换该目录。

### 检查与卸载

运行 `node install.mjs --check` 可检查 MCP 和 Codex CLI，不会注册插件。如果找不到 Codex，请把 `CODEX_CLI_PATH` 设为 CLI 可执行文件的绝对路径。用 `codex plugin --help` 检查当前 CLI 是否支持插件命令。宿主无法打开交互预览时，可以要求显示文字预览。

```sh
codex plugin remove patchouli@patchouli-project
codex plugin marketplace remove patchouli-project
```

卸载后会保留卡片、知识库设置、本地配置和草稿。移除市场后，可以删除 `$CODEX_HOME/patchouli/marketplace` 下的运行副本。配置和草稿的位置见下文[数据与使用范围](#数据与使用范围)。

## 📝 第一次使用

在 Codex 对话中直接告诉 Patchouli 知识库位置，以及你希望保存的内容。例如：

```text
$patchouli 把本次对话中我已经理解的知识整理成方便复习的卡片。
知识库路径是 /Users/me/ExampleVault，保存到 NLP 文件夹。
保留我的关键问题与澄清，把具体练习和例子放进 FYI。
```

Windows 同样可以使用本机路径，例如 `C:\Users\me\ExampleVault`。Patchouli 也接受明确的自然语言请求，无需记住每个工具名称。

1. **讨论知识。** 在当前会话中学习、追问、验证自己的理解，也可以提供要整理的学习笔记。
2. **请求整理。** Patchouli 识别独立概念，检索已有卡片，提出新卡片或更新建议。
3. **一起预览。** 查看完整卡片组、保存位置和连接理由；可以修改内容、标题和链接选择。
4. **确认保存。** 确认预览后说“都保存”，或点击预览界面的保存按钮。
5. **回到 Obsidian。** 阅读卡片，通过链接继续复习相关概念。

预览在标题和保存路径下方直接展示 **Summary** 和 **Core**。点击段落或公式可就地修改，移开光标后恢复排版。点击章节右侧的铅笔可以编辑整节 Markdown。来源和属性默认折叠。

用上一张、下一张或中间的页码切换卡片。**Connections** 同时列出已有笔记和本批卡片。点击标题可展开已有笔记，或跳到同批卡片。反向链接单独列出。同一知识库内不同目录的卡片可以一起预览，翻页会保留修改。每组最多 64 张，超出时分组展示。

修改多卡预览后，Patchouli 会自动核对路径和链接。核对完成后，点击 **Save all selected cards** 确认保存已勾选的卡片。预览阶段不会写入卡片正文。只有在界面不可用时，才会在对话中展示完整预览。

### 一场对话，可以形成多张卡片

讨论 Tokenization 时，如果深入涉及 Unicode，Patchouli 会根据概念边界拆分卡片：Tokenization 记录分词机制，Unicode 记录字符编码基础，再用连接说明两者的关系。

未指定数量时，优先生成少量内容完整的卡片。技术的小分支（如 Word2Vec 中简要介绍的 CBOW／Skip-gram）和不超过 3 次提问的简短澄清并入主卡。跨领域基础知识、明确的技术路线变化、重要独立概念，以及深入反复澄清的问题可以单独成卡。超过 3 次提问只是判断深度的线索，并不自动拆卡；PPO 与 GRPO 这类充分展开的方法家族仍可分别保存。

## 卡片里有什么？

卡片保留适合复习的理解与推理，结构区分主次：

| 内容 | 用途 |
| --- | --- |
| **Summary** | 用简短文字概括最值得记住的结论 |
| **Core · 关键点** | 自成体系地解释机制、条件、关键区别、公式与必要推理 |
| **Core · 用户的问题与澄清** | 可按你的提问组织小节，记录“哪里不理解、如何理解、还有什么未解决” |
| **FYI · 例子与补充** | 收纳具体练习、示例、特定模型或版本的数据，以及次要应用 |
| **Evidence / Sources** | 保留依据和来源，便于回溯 |
| **Connections** | 链接相关卡片，并解释为什么有关联 |

例如，一张 Tokenization 卡片的正文可以这样组织，实际卡片还会包含依据与来源：

```markdown
# Byte-level BPE

## Summary
Byte-level BPE 从字节出发，通过合并常见的相邻片段构造 token。

## Core
### 关键点
文本先转换为 UTF-8 字节，再按学到的合并规则形成 token。
一个 token 可能跨越多个字符，也可能只覆盖某个字符的一部分字节。

### 我的问题与澄清
**为什么一个 emoji 不一定是一个 token？**
字符、UTF-8 字节与 token 的边界不同，不能用显示字符数直接推算 token 数。

## FYI
### 练习与例子
把本次讨论使用的样例字符串、分词结果和验证过程放在这里。

## Connections
- [[Unicode 与 UTF-8]] — 理解字符如何编码为字节，有助于理解字节级分词。
```

“用户的问题”可以作为 Core 的小节保留，不是额外的固定元数据字段。卡片支持公式、代码块和表格；Obsidian 阅读视图会隐藏属性区域与重复的内联标题，让正文更集中。

## 🔎 检索与知识问答

可以直接向自己的知识库提问：

```text
$patchouli 根据知识库解释：为什么字符数不等于 token 数？请引用相关卡片。
```

Patchouli 先检索卡片，再读取相关内容组织回答，并引用支持结论的卡片。知识库不足以回答时，会明确指出缺失的依据。

检索在本地按标题、分类与正文进行关键词匹配，不需要向量数据库。概念解释和关系判断由当前 Codex agent 完成。

## 🔗 连接生成与知识更新

Patchouli 会同时考虑**已有知识库中的卡片**和**本轮尚未保存的卡片**，在预览阶段提出前置知识、解释、应用或对比关系，并给出具体理由。你可以保留或取消这些连接。

连接使用 Obsidian 原生 `[[wikilinks]]`，可以通过链接、反向链接和图谱浏览。来自同一场对话的概念会一起检查关联，但不会为了连线而强行关联。

当新的理解属于已有概念时，可以更新原卡片：

```text
$patchouli 用刚才的讨论补充已有的 Byte-level BPE 卡片，先给我看修改预览。
```

更新同样经过预览确认，并保留卡片身份、创建时间及无关的自定义内容。如果卡片在预览后被其他编辑修改，Patchouli 会报告冲突，避免覆盖未审阅的变化。

## 📚 Obsidian 集成与目录整理

卡片以 Markdown 文件保存在你指定的知识库和基础目录中。Patchouli 为每次新建卡片增加一层目录，使用当天的本地日期：

| 你提供的信息 | 目录示例 |
| --- | --- |
| 只指定知识库和基础目录，没有明确 topic | `Notes/Sep_13_26/` |
| 明确指定 topic 为 `tokenization` | `NLP/tokenization_Sep1326/` |

`daily update` 本身不视为明确 topic，分类标签也不会自动变成 topic。指定基础目录后，不会再套一层 `Patchouli` 文件夹。更新旧卡片时保留其原有目录，检索覆盖配置的基础目录及其子目录。

在已有 `.obsidian` 配置的知识库中，Patchouli 会安装并启用专用 CSS snippet，为生成的卡片提供：

- 清晰的分区标题与副标题层级，区分 Core 与 FYI。
- 标题左侧的小型 Patchouli 图标。
- 隐藏阅读视图中的属性区域和重复标题；元数据仍保留在 Markdown 文件中。

样式通过 `patchouli-card` 类限定在 Patchouli 卡片上，无需额外主题或社区插件。知识库中的 Markdown 是长期存储的主体，可以继续用 Obsidian 或其他文本编辑器维护。

## 🧠 长对话与 Compact Hook

开始较长的学习讨论时，可以显式启动：

```text
$patchouli launch
```

看到小型 Patchouli 图标和 **Patchouli capture active** 后，当前任务的 checkpoint 功能已激活。当 Codex 触发 `PreCompact`、准备压缩上下文时，已启用并获信任的 Hook 会从会话记录中提炼私有草稿，尽量保留重要机制、公式、判断和未解决的问题。

这些草稿暂存在知识库之外。之后请求整理卡片时，Patchouli 会结合草稿和当前对话生成预览，你确认后才会写入卡片内容。

- **Launch 按任务生效。** 新的学习会话需要单独启动；普通卡片整理无需提前 launch。
- **结束会话会停止自动 checkpoint。** 尚未整理的草稿会保留，可在原任务中继续使用；恢复自动 checkpoint 需要重新 launch。
- **Hook 依赖宿主支持与信任设置。** 发生超时或失败时会提示，且不会阻止正常的上下文压缩。

Checkpoint 用来保存可继续整理的知识线索，不是完整逐字的对话备份。

## Skill 与 MCP 工具

日常使用只需一个 **`patchouli` skill**，它根据请求进入启动、整理／更新或知识问答流程。MCP 工具负责本地检索、预览和文件操作，一般无需手动调用。

插件还内置 **[`humanizer-zh`](plugins/patchouli/skills/humanizer-zh/SKILL.md)**，在预览前润色中文卡片，包括更新已有卡片和从检查点恢复的内容。它处理空话、重复和模板化表达，保留原意、确定程度、术语、公式、代码与引用。预览展示润色后的内容，确认保存后不会再改写。macOS 和 Windows 安装均包含此技能，无需另行安装。

| 能力 | 主要工具 |
| --- | --- |
| 知识库配置 | `configure_vault`、`get_configuration` |
| 检索与读取 | `search_cards`、`get_card`、`list_categories` |
| 连接候选 | `suggest_links` |
| 成组预览与保存 | `preview_capture`、`save_capture` |
| 单卡新建与更新 | `preview_card`、`save_card`、`preview_card_update`、`update_card` |
| 启动与草稿管理 | `launch_patchouli`、`get_patchouli_status`、`get_checkpoint_drafts`、`stop_patchouli`、`discard_checkpoint_drafts` |

完整工作流见 [Skill 说明](plugins/patchouli/skills/patchouli/SKILL.md)，工具实现见 [MCP 工具注册](plugins/patchouli/src/mcp/register-tools.ts)。

## 数据与使用范围

- **模型处理**。Codex 会根据请求处理当前对话、你提供的材料和检索出的笔记。启用并信任 Hook 后，只有明确执行 `$patchouli launch` 才会开启当前任务的自动检查点。压缩上下文前，Hook 会把会话中的用户与助手消息和已有草稿交给一次额外的 `codex exec` 调用，可能使用网络和模型额度。
- **本地文件**。配置保存在 macOS 的 `~/Library/Application Support/Patchouli` 或 Windows 的 `%APPDATA%\Patchouli`。其中 `configuration.json` 记录知识库路径，`session-checkpoints/` 保存草稿。`stop_patchouli` 或结束会话会停止自动记录。需要明确删除时，可以在原任务里要求调用 `discard_checkpoint_drafts`。
- **知识库写入**。配置已有 `.obsidian` 的知识库时，插件会尝试写入 `.obsidian/snippets/patchouli-cards-v2.css` 并通过 `.obsidian/appearance.json` 启用样式。这一步可能发生在预览之前。卡片的创建和更新需要你确认。卸载后可以在 Obsidian 的外观设置中停用这段 CSS。

## 开发与授权

开发、测试和打包步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)。Patchouli 使用 [MIT License](LICENSE)。随附的 [humanizer-zh](plugins/patchouli/skills/humanizer-zh/LICENSE) 保留原作者的 MIT 声明。其他依赖与字体的授权信息见[第三方声明](plugins/patchouli/THIRD_PARTY_NOTICES.txt)。

遇到问题，可在 [Issues](https://github.com/VacuumFreezer/patchouli_knowledge_database/issues) 提供操作系统、安装报错或复现步骤；提交日志前请去掉私人对话和敏感路径。版本变化见 [CHANGELOG](CHANGELOG.md)。
