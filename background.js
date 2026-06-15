// background.js — Service Worker
// 唯一职责：绕过 CORS 限制，代理 AI API 请求
// content.js / popup.js 负责构建业务逻辑，这里只做 HTTP 转发

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'FETCH_AI') return false;

  const { url, headers, body } = message;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: controller.signal
  })
    .then(async res => {
      clearTimeout(timer);
      const text = await res.text();
      if (res.ok) {
        try {
          sendResponse({ ok: true, data: JSON.parse(text) });
        } catch {
          sendResponse({ ok: false, error: '解析 JSON 失败，接口返回了非标准数据。' });
        }
      } else {
        sendResponse({ ok: false, error: `API 报错，状态码：${res.status}\n返回：${text}` });
      }
    })
    .catch(err => {
      clearTimeout(timer);
      sendResponse({
        ok: false,
        error: err.name === 'AbortError'
          ? '请求超时！20 秒内接口未响应。'
          : `网络请求失败：${err.message}`
      });
    });

  return true; // 保持消息通道，允许异步 sendResponse
});
