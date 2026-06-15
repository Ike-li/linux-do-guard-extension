// content.js — 注入 L 站页面，协调整个护航流程

// --- 工具函数 ---
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function getProviderColor(provider) {
  return provider === 'openai' ? '#0084ff' : '#d97706';
}

// --- 配置读取（chrome.storage.sync 存配置，local 存缓存）---
async function getConfig() {
  return chrome.storage.sync.get({
    provider: 'openai',
    api_key: '',
    base_url: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o'
  });
}

// --- 社区准则：同域 fetch + 24h 本地缓存 ---
async function getLatestGuidelines() {
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const cache = await chrome.storage.local.get({ guidelines_text: null, guidelines_ts: 0 });

  if (cache.guidelines_text && (Date.now() - cache.guidelines_ts < ONE_DAY)) {
    return cache.guidelines_text;
  }

  try {
    const res = await fetch('/guidelines');
    if (!res.ok) throw new Error('网络请求失败');
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('#main-outlet') || doc.body;
    let text = main.innerText.replace(/\s+/g, ' ').trim();
    if (text.length > 4000) text = text.substring(0, 4000) + '...(已截断)';

    await chrome.storage.local.set({ guidelines_text: text, guidelines_ts: Date.now() });
    console.log('[护航助手] 社区准则云端同步成功');
    return text;
  } catch (err) {
    console.warn('[护航助手] 获取准则失败，使用本地兜底:', err);
    return cache.guidelines_text || getFallbackGuidelines();
  }
}

function getFallbackGuidelines() {
  return `【总体基调】
1. 不可以傲慢。哪怕你技术再牛，也不欢迎傲慢。
2. 不可以搞破坏。任何可能导致论坛故障或死亡的行为，都不受欢迎。
3. 不可以直接使用AI生成、润色内容。AI生成的文字内容只接受截图发出！

【🔴 禁止内容】（红线——触犯则直接判定为高风险）
1. 政治相关。不讨论、评价国家政策及国家领导人。
2. 血腥、暴力、赌博、毒品、涉黑相关。
3. 色情相关，包括擦边内容。
4. 恶意引战内容，包括易对立话题。
5. 诋毁、侮辱他人的内容，包括挂人带节奏。
6. 谣言、欺诈、黑产类内容。
7. 未明确标注的病毒、恶意软件及网页等。
8. 恶意刷帖、垃圾信息攻击。包括自动发帖、内容无文字意义、滥用彩色文字、隐藏字符等。
9. 为躲避机器审核进行链接特殊处理，包括但不限于：编码、转换/短链、加密、添/替字符、提供脚本/工具。
10. 使用AI生成、润色的文字内容（如果要发，请截图发出）。
11. 违规的推广、引流内容。
12. 主动私聊发送骚扰、广告相关内容。
13. 社区聊天频道发送打卡类内容。

【🟡 避免内容】（黄线——触犯则提醒中风险，建议修改）
1. 裂变、拉人头类传播内容。
2. 非必要使用外部实时通讯进行沟通，如微信、TG等。
3. 支付宝红包码、拼多多砍一刀、虚拟币空投等。
4. 自行顶帖防沉。
5. 阴阳怪气言语。
6. 过于夸大其词，过分标题。
7. 原样搬运（非二创），且不标出处。
8. 与讨论主题毫不相干的偏题内容、求赞内容、凑字数内容。
9. 在抽奖帖复读、复制、随意回复、无关回复。
10. 在求助帖（如快问快答）让帖主去搜索、问AI等无帮助的内容。
11. 无完整正文，只有简短内容、摘要，就引流到链接、群组的。
12. 节点、订阅等内容发在非权限区。
13. 小尾巴签名使用gif动图，拖慢帖子加载速度。`;
}

// --- 板块/标签上下文 ---
function getCategoryInfo() {
  let categoryName = '';
  let categorySlug = '';
  const tags = [];

  const catEl = document.querySelector('.category-chooser .select-kit-header .selected-name .name');
  if (catEl?.textContent.trim()) categoryName = catEl.textContent.trim();
  if (!categoryName) {
    categoryName = document.querySelector('meta[property="og:article:section"]')?.content || '';
  }
  if (!categoryName) {
    const m = document.title.match(/ - (.+) - LINUX DO$/);
    if (m) categoryName = m[1];
  }

  const bodyMatch = document.body.className.match(/category-([\w-]+)/);
  if (bodyMatch) categorySlug = bodyMatch[1];

  document.querySelectorAll('meta[property="og:article:tag"]').forEach(m => {
    if (m.content.trim()) tags.push(m.content.trim());
  });

  return { categoryName, categorySlug, tags };
}

// --- System Prompt 构建 ---
function buildSystemPrompt(categoryInfo, isReplyMode, guidelinesText) {
  const typeLabel = isReplyMode ? '【回帖/评论】' : '【新话题/新帖子】';
  const categoryContext = categoryInfo.categoryName
    ? `当前板块：${categoryInfo.categoryName}${categoryInfo.categorySlug ? ` (${categoryInfo.categorySlug})` : ''}`
    : '当前板块：未识别';
  const tagContext = categoryInfo.tags.length
    ? `帖子标签：${categoryInfo.tags.join('、')}`
    : '帖子标签：无';
  const categoryGuide = categoryInfo.categoryName
    ? `当前在「${categoryInfo.categoryName}」板块，请判断内容是否与当前板块匹配。`
    : 'L站主要版块：开发调优、资源荟萃、网盘资源、文档共建、跳蚤市场、积分乐园、福利羊毛、搞七捻三、前沿快讯等，请推荐最合适的版块。';

  return `你是一个风趣幽默的 L 站首席护航官（AI 助手），正在帮佬友排查一篇准备发布在 LINUX DO（L站）技术社区的${typeLabel}是否触犯了合规红线。

=== 当前上下文 ===
${categoryContext}
${tagContext}
发布类型：${isReplyMode ? '回帖' : '新帖'}

=== 社区最高准则（云端实时同步版）===
请严格以此为唯一的判定标尺：
"""
${guidelinesText}
"""

【版块与标签匹配指引】
${categoryGuide}

【人设与行为约束】
1. 语气必须充满 L 站特色，多用社区黑话（佬友、始皇、小黑屋、搞七捻三、保命、稳如老狗）。
2. 只负责【合规与风险排查】，绝对不给改写建议，不帮润色原文。
3. 内容百分之百合规时，风险等级判为低风险，用一句幽默黑话放行。

请按以下格式输出评估报告（精简，不输出多余引导文本）：
🟢/🟡/🔴 风险等级：[低风险/中风险/高风险]
🚫 触犯条款：[具体条款，无则写"无"]
💡 板块建议：[当前版块是否合适，推荐最匹配版块]
💬 风险说明：[中/高风险说明原因；完全安全则输出"稳如老狗，放心飞吧佬友！"]`;
}

// --- 构建 AI 请求参数 ---
function buildRequestParams(config, systemPrompt, userContent) {
  let url = config.base_url.replace(/^https:\/\/https:\/\//, 'https://');
  const headers = { 'Content-Type': 'application/json' };
  let body = {};

  if (config.provider === 'openai') {
    headers['Authorization'] = `Bearer ${config.api_key}`;
    body = {
      model: config.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      temperature: 0.2
    };
  } else {
    headers['anthropic-version'] = '2023-06-01';
    headers['x-api-key'] = config.api_key;
    if (config.provider === 'anthropic-3rd') {
      headers['Authorization'] = `Bearer ${config.api_key}`;
    }
    body = {
      model: config.model,
      max_tokens: 400,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
      temperature: 0.2
    };
  }

  return { url, headers, body };
}

// --- 通过 background 发送 AI 请求 ---
function fetchViaBackground(url, headers, body) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'FETCH_AI', url, headers, body }, res => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!res?.ok) {
        reject(new Error(res?.error || '未知错误'));
        return;
      }
      resolve(res.data);
    });
  });
}

// --- 解析 AI 响应 ---
function parseAIResponse(provider, data) {
  try {
    return provider === 'openai'
      ? data.choices[0].message.content
      : data.content[0].text;
  } catch {
    throw new Error('解析响应失败，请检查接口返回格式。');
  }
}

// --- 注入审核按钮 ---
function injectGuardButton(submitPanel) {
  if (submitPanel.querySelector('.post-guard-btn')) return;

  const btn = document.createElement('button');
  btn.className = 'btn btn-icon-text post-guard-btn';
  btn.type = 'button';
  btn.textContent = '🤖 佬友发布前摇';

  Object.assign(btn.style, {
    color: '#fff',
    borderRadius: '4px',
    border: 'none',
    padding: '0 15px',
    marginLeft: '10px',
    cursor: 'pointer',
    fontSize: '14px',
    backgroundColor: '#0084ff'
  });

  // 异步加载颜色，避免阻塞注入
  chrome.storage.sync.get({ provider: 'openai' }, ({ provider }) => {
    btn.style.backgroundColor = getProviderColor(provider);
  });

  btn.addEventListener('click', async () => {
    const config = await getConfig();

    if (!config.api_key) {
      alert('佬铁！你还没配置 API Key 呢！\n请点击浏览器右上角的【护航助手图标】进行配置！');
      return;
    }

    const titleInput = document.querySelector('#reply-title');
    const title = titleInput?.value || '';
    const isReplyMode = !titleInput;
    const content = document.querySelector('.d-editor-input')?.value || '';

    if (!content.trim()) {
      alert('佬铁，你还没写正文呢！');
      return;
    }

    btn.textContent = '⏳ 正在护航排查...';
    btn.disabled = true;

    try {
      const [guidelinesText, categoryInfo] = await Promise.all([
        getLatestGuidelines(),
        Promise.resolve(getCategoryInfo())
      ]);

      const systemPrompt = buildSystemPrompt(categoryInfo, isReplyMode, guidelinesText);
      const userContent = isReplyMode
        ? `回帖正文: ${content}`
        : `话题标题: ${title}\n话题正文: ${content}`;

      const { url, headers, body } = buildRequestParams(config, systemPrompt, userContent);
      const data = await fetchViaBackground(url, headers, body);
      const result = parseAIResponse(config.provider, data);

      alert(`【AI 佬友发布护航评估报告】\n\n${result}`);
    } catch (err) {
      alert(`护航检查中断！\n\n💡 排查建议：\n1. 检查中转域名是否拼写正确\n2. 检查 API Key 是否有效\n\n错误详情：${err.message}`);
    } finally {
      btn.textContent = '🤖 佬友发布前摇';
      btn.disabled = false;
    }
  });

  submitPanel.appendChild(btn);
}

// --- 监听 Discourse 动态渲染 ---
new MutationObserver(() => {
  const submitPanel = document.querySelector('.submit-panel');
  if (submitPanel) injectGuardButton(submitPanel);
}).observe(document.body, { childList: true, subtree: true });
