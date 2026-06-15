# LINUX DO 佬友发布护航助手

> 在 LINUX DO 发帖或回复前，自动进行 AI 合规排查与风险预警。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-green.svg)](https://developer.chrome.com/docs/extensions/mv3/)
[![Greasy Fork](https://img.shields.io/badge/Greasy%20Fork-油猴脚本版-red.svg)](https://greasyfork.org/zh-CN/scripts/582776-linux-do-%E4%BD%AC%E5%8F%8B%E5%8F%91%E5%B8%83%E6%8A%A4%E8%88%AA%E5%8A%A9%E6%89%8B)

---

## 两种安装方式

| 方式 | 适合人群 | 链接 |
|------|----------|------|
| **Chrome 扩展**（本仓库） | 不想装油猴、追求原生体验 | 见下方安装步骤 |
| **油猴脚本** | 已装 Tampermonkey / Violentmonkey | [Greasy Fork →](https://greasyfork.org/zh-CN/scripts/582776-linux-do-%E4%BD%AC%E5%8F%8B%E5%8F%91%E5%B8%83%E6%8A%A4%E8%88%AA%E5%8A%A9%E6%89%8B) |

---

## 功能特性

- **AI 合规排查**：发帖/回帖前一键检测，判定低/中/高风险
- **社区准则实时同步**：每 24 小时自动拉取最新 L 站准则，本地缓存备用
- **板块/标签上下文感知**：自动识别当前版块，给出精准的板块匹配建议
- **多协议支持**：兼容 OpenAI、Anthropic 官方及第三方中转代理
- **发帖/回帖智能分流**：区分新话题与回帖，分别构建最优提示词

## Chrome 扩展安装步骤

1. [下载本仓库 ZIP](https://github.com/Ike-li/linux-do-guard-extension/archive/refs/heads/master.zip) 并解压
2. 打开 Chrome，地址栏输入 `chrome://extensions/`
3. 右上角开启**开发者模式**
4. 点击**加载已解压的扩展程序**，选择解压后的文件夹
5. 点击浏览器右上角的扩展图标，填写 API Key 保存即可

## 配置说明

点击浏览器右上角的护航助手图标打开配置面板：

| 字段 | 说明 |
|------|------|
| 协议方案 | OpenAI 兼容协议（GPT/DeepSeek）或 Anthropic 协议（Claude）|
| API Key | 你的密钥，仅存储在本地浏览器，不会上传 |
| Base URL | API 端点地址，切换协议后自动填充默认值 |
| Model Name | 模型名称，如 `gpt-4o`、`claude-sonnet-4-6` |

## 使用方法

在 LINUX DO 撰写帖子或回复时，提交按钮旁会出现 **🤖 佬友发布前摇** 按钮，点击后等待 AI 给出评估报告即可。

## 文件结构

```
├── manifest.json   # 扩展清单（Manifest V3）
├── background.js   # Service Worker，代理跨域 AI 请求
├── content.js      # 注入 L 站页面，协调审核流程
├── popup.html      # 配置面板页面
└── popup.js        # 配置面板逻辑
```

## 隐私说明

- API Key 仅存储于浏览器本地（`chrome.storage.sync`），不经过任何第三方服务器
- 帖子内容仅在用户主动点击按钮时，直接发送至用户自己配置的 AI 接口

## Credits

原版油猴脚本作者：**Ike-li** & **ziyuxingyuan**

## License

[MIT](LICENSE)
