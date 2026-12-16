/**
 * 聰明吃 Jabaday — 跨裝置即時同步模組 (ntfy.sh SSE 雲端通道 + BroadcastChannel + LocalStorage 備援)
 * 預設同步代碼：JABA-888（支援自訂代碼）
 */

window.JabadaySync = (() => {
  const CLIENT_ID = `cli_${Math.random().toString(36).slice(2, 10)}`;
  const NTFY_BASE = 'https://ntfy.sh';

  let eventSource = null;
  let broadcastChannel = null;
  let currentCode = 'JABA-888';
  let onRemoteUpdateCb = null;
  let onStatusChangeCb = null;
  let lastAppliedTimestamp = 0;

  function sanitizeTopic(code) {
    const clean = String(code || 'JABA-888')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    return `jabaday_sync_${clean || 'JABA-888'}`;
  }

  function setStatus(status, label) {
    if (typeof onStatusChangeCb === 'function') {
      onStatusChangeCb(status, label);
    }
  }

  // 建立精簡同步封包（移除大型 Base64 圖片以確保毫秒級即時傳輸）
  function buildCompactPayload(state, reason) {
    const compactSeniors = (state.seniors || []).map((s) => {
      const clone = { ...s };
      if (clone.todayRecord) {
        clone.todayRecord = {
          ...clone.todayRecord,
          photoDataUrl: null, // 避免超過公開即時訊息大小上限
          hasRemotePhoto: Boolean(s.todayRecord.photoDataUrl),
        };
      }
      return clone;
    });

    return {
      senderId: CLIENT_ID,
      ts: Date.now(),
      reason: reason || '資料更新',
      activeWeekday: state.activeWeekday,
      dailyMenu: state.dailyMenu,
      portionChangeLogs: state.portionChangeLogs || [],
      seniors: compactSeniors,
    };
  }

  // 發送即時更新至雲端通道與同機分頁
  async function publishUpdate(state, reason = '資料同步') {
    const payload = buildCompactPayload(state, reason);
    const jsonStr = JSON.stringify(payload);

    // 1. 同瀏覽器分頁即時同步
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage(payload);
      } catch (e) {
        console.warn('BroadcastChannel 傳送失敗', e);
      }
    }

    // 2. 跨裝置雲端通道 (ntfy.sh)
    const topic = sanitizeTopic(currentCode);
    try {
      const res = await fetch(`${NTFY_BASE}/${topic}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: jsonStr,
      });
      if (res.ok) {
        setStatus('online', `🟢 已連線 (${currentCode})`);
      } else {
        setStatus('offline', '🟡 離線本機備援');
      }
    } catch (e) {
      console.warn('雲端即時推播失敗，已保留於 LocalStorage 本機備援：', e);
      setStatus('offline', '🟡 離線本機備援');
    }
  }

  function handleIncomingPayload(payload) {
    if (!payload || payload.senderId === CLIENT_ID) return;
    if (payload.ts && payload.ts <= lastAppliedTimestamp) return;
    lastAppliedTimestamp = payload.ts || Date.now();

    if (typeof onRemoteUpdateCb === 'function') {
      onRemoteUpdateCb(payload);
    }
  }

  function connect(syncCode, onRemoteUpdate, onStatusChange) {
    currentCode = String(syncCode || 'JABA-888').trim().toUpperCase() || 'JABA-888';
    onRemoteUpdateCb = onRemoteUpdate;
    onStatusChangeCb = onStatusChange;

    // 關閉舊連線
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (broadcastChannel) {
      broadcastChannel.close();
      broadcastChannel = null;
    }

    const topic = sanitizeTopic(currentCode);

    // 1. BroadcastChannel（同裝置多分頁毫秒級同步）
    if ('BroadcastChannel' in window) {
      broadcastChannel = new BroadcastChannel(topic);
      broadcastChannel.onmessage = (event) => {
        handleIncomingPayload(event.data);
      };
    }

    // 2. EventSource SSE（跨裝置手機 ↔ 電腦 < 1 秒即時推播，?since=12h 可讓後開的手機也自動補齊最新名冊）
    setStatus('connecting', `🔄 連線中 (${currentCode})`);
    try {
      eventSource = new EventSource(`${NTFY_BASE}/${topic}/sse?since=12h`);
      eventSource.onopen = () => {
        setStatus('online', `🟢 已連線 (${currentCode})`);
      };
      eventSource.onmessage = (event) => {
        try {
          const envelope = JSON.parse(event.data);
          if (envelope.event && envelope.event !== 'message') return;
          const rawMsg = envelope.message || event.data;
          const payload = typeof rawMsg === 'string' ? JSON.parse(rawMsg) : rawMsg;
          handleIncomingPayload(payload);
        } catch {
          // 忽略非 JSON 心跳或系統訊息
        }
      };
      eventSource.onerror = () => {
        setStatus('offline', '🟡 離線本機備援');
      };
    } catch (e) {
      console.warn('EventSource 初始化失敗，使用本機備援：', e);
      setStatus('offline', '🟡 離線本機備援');
    }
  }

  return {
    connect,
    publishUpdate,
  };
})();
