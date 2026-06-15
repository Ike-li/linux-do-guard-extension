// popup.js — 配置面板逻辑

const PROVIDER_DEFAULTS = {
  openai: {
    base_url: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o'
  },
  anthropic: {
    base_url: 'https://api.anthropic.com/v1/messages',
    model: 'claude-sonnet-4-6'
  },
  'anthropic-3rd': {
    base_url: 'https://你的第三方域名/v1/messages',
    model: 'claude-sonnet-4-6'
  }
};

const TEST_SYSTEM_PROMPT =
  "You are a connectivity testing assistant. Reply ONLY with: 'Pong! Connection OK.' followed by the model name in brackets.";

// --- DOM 引用 ---
const providerEl = document.getElementById('provider');
const apiKeyEl   = document.getElementById('api-key');
const baseUrlEl  = document.getElementById('base-url');
const modelEl    = document.getElementById('model');
const statusEl   = document.getElementById('status');
const btnTest    = document.getElementById('btn-test');
const btnSave    = document.getElementById('btn-save');

// --- 状态提示 ---
function showStatus(type, msg) {
  statusEl.textContent = msg;
  statusEl.className = type;
  statusEl.style.display = 'block';
  if (type === 'success') setTimeout(() => { statusEl.style.display = 'none'; }, 4000);
}

// --- 初始化：从 storage.sync 读取配置 ---
chrome.storage.sync.get({
  provider: 'openai',
  api_key: '',
  base_url: 'https://api.openai.com/v1/chat/completions',
  model: 'gpt-4o'
}, config => {
  providerEl.value = config.provider;
  apiKeyEl.value   = config.api_key;
  baseUrlEl.value  = config.base_url;
  modelEl.value    = config.model;
});

// --- 切换协议时自动填充默认端点与模型 ---
providerEl.addEventListener('change', () => {
  const d = PROVIDER_DEFAULTS[providerEl.value];
  if (d) {
    baseUrlEl.value = d.base_url;
    modelEl.value   = d.model;
  }
});

// --- 保存配置 ---
btnSave.addEventListener('click', () => {
  const url = baseUrlEl.value.trim().replace(/^https:\/\/https:\/\//, 'https://');
  baseUrlEl.value = url;

  chrome.storage.sync.set({
    provider: providerEl.value,
    api_key:  apiKeyEl.value.trim(),
    base_url: url,
    model:    modelEl.value.trim()
  }, () => {
    showStatus('success', '✅ 配置已保存！刷新 L 站页面后即刻生效。');
  });
});

// --- 构建测试请求参数（与 content.js 中 buildRequestParams 保持同构）---
function buildTestRequest(provider, apiKey, url, model) {
  const headers = { 'Content-Type': 'application/json' };
  let body = {};

  if (provider === 'openai') {
    headers['Authorization'] = `Bearer ${apiKey}`;
    body = {
      model,
      messages: [
        { role: 'system', content: TEST_SYSTEM_PROMPT },
        { role: 'user',   content: 'Ping' }
      ],
      temperature: 0,
      max_tokens: 60
    };
  } else {
    headers['anthropic-version'] = '2023-06-01';
    headers['x-api-key'] = apiKey;
    if (provider === 'anthropic-3rd') headers['Authorization'] = `Bearer ${apiKey}`;
    body = {
      model,
      max_tokens: 60,
      system: TEST_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: 'Ping' }],
      temperature: 0
    };
  }

  return { headers, body };
}

// --- 解析响应文本 ---
function parseResponse(provider, data) {
  return provider === 'openai'
    ? data.choices[0].message.content
    : data.content[0].text;
}

// --- 测试连接 ---
btnTest.addEventListener('click', async () => {
  const apiKey = apiKeyEl.value.trim();
  if (!apiKey) {
    showStatus('error', '❌ 请先填写 API Key！');
    return;
  }

  let url = baseUrlEl.value.trim().replace(/^https:\/\/https:\/\//, 'https://');
  baseUrlEl.value = url;

  const provider = providerEl.value;
  const model    = modelEl.value.trim();

  btnTest.textContent = '⏳ 测试中...';
  btnTest.disabled    = true;
  showStatus('info', '正在向接口发送 Ping 请求...');

  const { headers, body } = buildTestRequest(provider, apiKey, url, model);

  try {
    const data = await new Promise((resolve, reject) => {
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

    const reply = parseResponse(provider, data);
    showStatus('success', `🎉 连通成功！\n接口响应：${reply}`);
  } catch (err) {
    showStatus('error', `❌ 测试失败：\n${err.message}`);
  } finally {
    btnTest.textContent = '🧪 测试连接';
    btnTest.disabled    = false;
  }
});
