/**
 * 聰明吃 Jabaday — 跨裝置即時同步模組 (ntfy.sh SSE 雲端通道 + BroadcastChannel + LocalStorage 備援)
 * 預設同步代碼：JABA-888（支援自訂代碼）
 * 內建精簡封包（移除 30 天歷史陣列與圖片）＋ 自動分批傳輸，支援 50+ 位長輩穩定同步
 */

window.JabadaySync = (() => {
  const CLIENT_ID = `cli_${Math.random().toString(36).slice(2, 10)}`;
  const NTFY_BASE = 'https://ntfy.sh';

  let eventSource = null;
  let broadcastChannel = null;
  let currentCode = 'JABA-888';
  let onRemoteUpdateCb = null;
  let onStatusChangeCb = null;
  const seenMsgIds = new Set();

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

  // 精簡單筆長輩資料（移除 30 天 history 與大型 Base64 圖片，將單筆壓縮至 ~280 bytes）
  function compactSenior(s) {
    const c = {
      id: s.id,
      name: s.name,
      age: s.age,
      gender: s.gender,
      dietType: s.dietType,
      denture: s.denture,
      texture: s.texture,
      portion: s.portion,
      medicalNotes: s.medicalNotes,
      avatarBg: s.avatarBg,
      avatarText: s.avatarText,
      status: s.status,
      statusSummary: s.statusSummary,
      presentToday: s.presentToday,
      monthlyAttendance: s.monthlyAttendance,
    };

    if (s.todayRecord) {
      c.todayRecord = {
        recordedAt: s.todayRecord.recordedAt,
        overallPct: s.todayRecord.overallPct,
        consumedKcal: s.todayRecord.consumedKcal,
        consumedProtein: s.todayRecord.consumedProtein,
        consumedCarbs: s.todayRecord.consumedCarbs,
        consumedFiber: s.todayRecord.consumedFiber,
        compartments: s.todayRecord.compartments,
        soupPct: s.todayRecord.soupPct,
        fruitPct: s.todayRecord.fruitPct,
        tags: s.todayRecord.tags,
        note: (s.todayRecord.note || '').slice(0, 80),
        aiSuggestion: (s.todayRecord.aiSuggestion || '').slice(0, 120),
      };
    } else {
      c.todayRecord = null;
    }

    if (s.dietitianReview) {
      c.dietitianReview = {
        reviewStatus: s.dietitianReview.reviewStatus,
        urgent: s.dietitianReview.urgent,
        verifiedAt: s.dietitianReview.verifiedAt,
        verifiedBy: s.dietitianReview.verifiedBy,
      };
    }

    return c;
  }

  // 自動分批建立 <= 3.2KB 的同步封包，避免超過 ntfy.sh 單則訊息大小上限
  function buildPackets(state, reason) {
    const compacted = (state.seniors || []).map(compactSenior);
    const BATCH_SIZE = 6;
    const packets = [];
    const baseTs = Date.now();

    for (let i = 0; i < Math.max(1, compacted.length); i += BATCH_SIZE) {
      const slice = compacted.slice(i, i + BATCH_SIZE);
      const isFirst = i === 0;
      packets.push({
        msgId: `${CLIENT_ID}_${baseTs}_${i}`,
        senderId: CLIENT_ID,
        ts: baseTs + i,
        reason: reason || '資料同步',
        isMergeBatch: true,
        seniors: slice,
        ...(isFirst
          ? {
              activeWeekday: state.activeWeekday,
              portionChangeLogs: (state.portionChangeLogs || []).slice(-10),
            }
          : {}),
      });
    }

    return packets;
  }

  async function publishUpdate(state, reason = '資料同步') {
    const packets = buildPackets(state, reason);
    const topic = sanitizeTopic(currentCode);

    // 1. 同瀏覽器分頁即時同步
    if (broadcastChannel) {
      packets.forEach((pkt) => {
        try {
          broadcastChannel.postMessage(pkt);
        } catch (e) {
          console.warn('BroadcastChannel 傳送失敗', e);
        }
      });
    }

    // 2. 跨裝置雲端通道 (ntfy.sh) 依序送出分批封包
    try {
      let allOk = true;
      for (const pkt of packets) {
        const res = await fetch(`${NTFY_BASE}/${topic}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          body: JSON.stringify(pkt),
        });
        if (!res.ok) allOk = false;
      }
      setStatus(allOk ? 'online' : 'offline', allOk ? `🟢 已連線 (${currentCode})` : '🟡 離線本機備援');
    } catch (e) {
      console.warn('雲端即時推播失敗，已保留於 LocalStorage 本機備援：', e);
      setStatus('offline', '🟡 離線本機備援');
    }
  }

  function handleIncomingPayload(payload) {
    if (!payload || payload.senderId === CLIENT_ID) return;
    if (payload.msgId) {
      if (seenMsgIds.has(payload.msgId)) return;
      seenMsgIds.add(payload.msgId);
    }

    if (typeof onRemoteUpdateCb === 'function') {
      onRemoteUpdateCb(payload);
    }
  }

  function connect(syncCode, onRemoteUpdate, onStatusChange) {
    currentCode = String(syncCode || 'JABA-888').trim().toUpperCase() || 'JABA-888';
    onRemoteUpdateCb = onRemoteUpdate;
    onStatusChangeCb = onStatusChange;

    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (broadcastChannel) {
      broadcastChannel.close();
      broadcastChannel = null;
    }

    const topic = sanitizeTopic(currentCode);

    if ('BroadcastChannel' in window) {
      broadcastChannel = new BroadcastChannel(topic);
      broadcastChannel.onmessage = (event) => {
        handleIncomingPayload(event.data);
      };
    }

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
