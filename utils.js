/**
 * 聰明吃 Jabaday — 營養計算、AI 視覺辨識（Gemini + Demo 雙保險）與圖表工具
 */

window.JabadayUtils = (() => {
  function isVegetarianSenior(senior) {
    return String(senior?.dietType || '').includes('素');
  }

  function isVeganSenior(senior) {
    return String(senior?.dietType || '').includes('全素');
  }

  // 依據長輩飲食習慣（葷食 vs 素食／全素）取得當日有效菜單基準
  function getEffectiveMenuForSenior(senior, state) {
    const day = state.activeWeekday || '週一';
    const isVeg = isVegetarianSenior(senior);
    const sourceMenu = isVeg
      ? (state.weeklyVegMenus && state.weeklyVegMenus[day]) || state.dailyMenu
      : (state.weeklyMenus && state.weeklyMenus[day]) || state.dailyMenu;

    const menu = JSON.parse(JSON.stringify(sourceMenu));
    menu._isVegMenu = isVeg;
    menu._isVegan = isVeganSenior(senior);

    if (menu._isVegan) {
      menu.compartments.forEach((c) => {
        const nameToCheck = c.nameVeg || c.nameStandard || '';
        if (/蛋/.test(nameToCheck)) {
          c.eggExcluded = true;
          c.originalEggName = nameToCheck;
          c.nameStandard = '清炒時蔬';
          c.nameSoft = '軟嫩清炒時蔬';
          c.nameMinced = '細切時蔬';
          c.nameVeg = '清炒時蔬';
          c.kcal = 55;
          c.protein = 2.2;
          c.carbs = 7;
          c.fiber = 2.4;
        }
      });
      if (menu.sideDishes?.soup && /蛋/.test(menu.sideDishes.soup.name || '')) {
        menu.sideDishes.soup.eggExcluded = true;
        menu.sideDishes.soup.originalEggName = menu.sideDishes.soup.name;
        menu.sideDishes.soup.name = '時蔬清湯';
        menu.sideDishes.soup.kcal = 45;
        menu.sideDishes.soup.protein = 1.0;
      }
    }

    return menu;
  }

  function getMenuItemName(compartment, senior) {
    if (isVegetarianSenior(senior)) {
      const base = compartment.nameVeg || compartment.nameStandard;
      if (senior.texture === '泥狀餐') return `${base}（泥狀）`;
      if (senior.texture === '細碎餐' || senior.texture === '碎食餐') return `${base}（細碎）`;
      return base;
    }
    if (senior.texture === '軟質餐') {
      return compartment.nameSoft || compartment.nameStandard;
    }
    if (senior.texture === '細碎餐' || senior.texture === '碎食餐') {
      return compartment.nameMinced || compartment.nameStandard;
    }
    if (senior.texture === '泥狀餐') {
      return `${compartment.nameStandard}（泥狀）`;
    }
    return compartment.nameStandard;
  }

  function getPortionMultiplier(senior) {
    const p = String(senior?.portion || '');
    if (p.includes('大份')) return 1.2;
    if (p.includes('半份')) return 0.5;
    return 1.0;
  }

  // 計算主餐盤＋附餐（湯品／水果）總營養攝取
  function calculateNutrition(compartmentsMap, senior, dailyMenu, soupPct = 100, fruitPct = 100) {
    const mult = getPortionMultiplier(senior);
    let totalKcal = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFiber = 0;
    let baseKcal = 0;
    let baseProtein = 0;
    let baseFiber = 0;

    dailyMenu.compartments.forEach((comp) => {
      const pct = (compartmentsMap[comp.id] ?? 0) / 100;
      const itemBaseKcal = comp.kcal * mult;
      baseKcal += itemBaseKcal;
      baseProtein += comp.protein * mult;
      baseFiber += comp.fiber * mult;

      totalKcal += itemBaseKcal * pct;
      totalProtein += comp.protein * mult * pct;
      totalCarbs += comp.carbs * mult * pct;
      totalFiber += comp.fiber * mult * pct;
    });

    // 加計附餐（湯品與水果）
    const soup = dailyMenu.sideDishes?.soup;
    const fruit = dailyMenu.sideDishes?.fruit;

    if (soup) {
      const sRatio = soupPct / 100;
      baseKcal += soup.kcal * mult;
      baseProtein += soup.protein * mult;
      baseFiber += (soup.fiber || 0) * mult;

      totalKcal += soup.kcal * mult * sRatio;
      totalProtein += soup.protein * mult * sRatio;
      totalCarbs += (soup.carbs || 0) * mult * sRatio;
      totalFiber += (soup.fiber || 0) * mult * sRatio;
    }

    if (fruit) {
      const fRatio = fruitPct / 100;
      baseKcal += fruit.kcal * mult;
      baseProtein += (fruit.protein || 0) * mult;
      baseFiber += fruit.fiber * mult;

      totalKcal += fruit.kcal * mult * fRatio;
      totalProtein += (fruit.protein || 0) * mult * fRatio;
      totalCarbs += (fruit.carbs || 0) * mult * fRatio;
      totalFiber += fruit.fiber * mult * fRatio;
    }

    const overallPct = baseKcal > 0 ? Math.round((totalKcal / baseKcal) * 100) : 0;

    return {
      overallPct,
      consumedKcal: Math.round(totalKcal),
      baseKcal: Math.round(baseKcal),
      consumedProtein: Math.round(totalProtein * 10) / 10,
      baseProtein: Math.round(baseProtein * 10) / 10,
      consumedCarbs: Math.round(totalCarbs * 10) / 10,
      consumedFiber: Math.round(totalFiber * 10) / 10,
      baseFiber: Math.round(baseFiber * 10) / 10,
    };
  }

  function determineStatus(overallPct) {
    if (overallPct < 60) return 'red';
    if (overallPct < 80) return 'yellow';
    return 'green';
  }

  function generateSuggestion(senior, compartmentsMap, nutrition, status, soupPct = 100, fruitPct = 100) {
    const lowItems = [];
    if ((compartmentsMap.A ?? 100) < 60) lowItems.push('主食');
    if ((compartmentsMap.B ?? 100) < 60) lowItems.push('蛋白質主菜');
    if ((compartmentsMap.C ?? 100) < 60) lowItems.push('蔬菜');

    if (status === 'red') {
      const supplement = isVegetarianSenior(senior)
        ? '無糖溫豆漿、板豆腐或芝麻糊等植物性優質蛋白'
        : '蒸蛋、牛奶或優格';
      const issueText =
        lowItems.length > 0 ? `${lowItems.join('與')}攝取偏低` : '整體進食量明顯偏低';
      const fruitNote = fruitPct === 100 ? '（木瓜切塊有全部吃完）' : '';
      return `${senior.name}今日${issueText}（整體僅 ${nutrition.overallPct}%，蛋白質 ${nutrition.consumedProtein}g）${fruitNote}，建議下午茶補充${supplement}，並持續觀察吞嚥與假牙適應狀況。`;
    }

    if (status === 'yellow') {
      if ((compartmentsMap.C ?? 100) < 60) {
        return `${senior.name}今日青菜僅吃 ${compartmentsMap.C}%（整體 ${nutrition.overallPct}%），膳食纖維略不足，建議下餐將葉菜類切細段或改選軟質瓜果蔬菜。`;
      }
      if (soupPct === 0 && fruitPct === 0) {
        return `${senior.name}今日附餐湯品與水果皆未食用，建議下午點心適時補充水分與軟質水果。`;
      }
      return `${senior.name}今日進食輕微波動（${nutrition.overallPct}%），建議下午點心適時關懷並鼓勵水分補充。`;
    }

    return `${senior.name}今日整體進食達 ${nutrition.overallPct}%（熱量 ${nutrition.consumedKcal} kcal、蛋白質 ${nutrition.consumedProtein}g），營養攝取狀況良好，維持目前供餐質地即可！`;
  }

  function getStatusMeta(status) {
    switch (status) {
      case 'green':
        return { label: '進食正常', badgeClass: 'badge-green', ringClass: 'ring-green', color: '#2E7D32' };
      case 'yellow':
        return { label: '輕微波動', badgeClass: 'badge-yellow', ringClass: 'ring-yellow', color: '#D97706' };
      case 'red':
        return { label: '需關注', badgeClass: 'badge-red', ringClass: 'ring-red', color: '#C62828' };
      default:
        return { label: '未紀錄', badgeClass: 'badge-gray', ringClass: 'ring-gray', color: '#9CA3AF' };
    }
  }

  // 壓縮圖片至最大寬度 900px，加速 Gemini Vision 上傳並避免超時
  function compressImageDataUrl(dataUrl, maxWidth = 900, quality = 0.82) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.width <= maxWidth) {
          resolve(dataUrl);
          return;
        }
        const scale = maxWidth / img.width;
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  // 帶 15 秒超時保護的 fetch
  async function fetchWithTimeout(url, options, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('連線逾時（超過 15 秒），請檢查網路或稍後重試');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  // 【模式 A】真實呼叫 Google Gemini Vision API
  async function runGeminiVisionAI(apiKey, photoDataUrl, senior, dailyMenu) {
    const compressedUrl = await compressImageDataUrl(photoDataUrl);
    const base64Match = compressedUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('圖片格式無法解析為 Base64');
    }
    const mimeType = base64Match[1];
    const base64Data = base64Match[2];

    const compDesc = dailyMenu.compartments
      .map((c) => `${c.id}: ${c.label}（${getMenuItemName(c, senior)}）`)
      .join('、');

    const prompt = `你是「聰明吃 Jabaday」日照中心專業營養視覺助手。請分析這張長輩午餐托盤正上方俯拍照：
- 長輩個人基準：姓名 ${senior.name}、${senior.age}歲、${senior.dietType}、質地「${senior.texture}」、供餐「${senior.portion}」、牙口「${senior.denture}」、醫囑「${senior.medicalNotes}」。
- 目前餐具格式：${dailyMenu.plateFormat}，餐格包含：${compDesc}。
- 附餐：湯品「${dailyMenu.sideDishes.soup.name}」、水果「${dailyMenu.sideDishes.fruit.name}」。

請辨識照片中的 L 型識別名牌與剩食狀況，並嚴格只回傳以下 JSON 格式（不要加 markdown 圍欄）：
{
  "detectedName": "餐牌上辨識到的長輩姓名，若無餐牌或模糊無法辨識請填 null",
  "compartments": { ${dailyMenu.compartments.map((c) => `"${c.id}": 0到100整數`).join(', ')} },
  "soupPct": 0或50或100,
  "fruitPct": 0或50或100,
  "status": "green"或"yellow"或"red",
  "aiSuggestion": "一句繁體中文白話照護建議（約30-50字）"
}`;

    const callGeminiEndpoint = async (modelName) => {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      return fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });
    };

    let response = await callGeminiEndpoint('gemini-3.8-flash');
    if ([400, 404, 429, 500, 503].includes(response.status)) {
      response = await callGeminiEndpoint('gemini-3.5-flash-lite');
    }
    if ([400, 404, 429, 500, 503].includes(response.status)) {
      response = await callGeminiEndpoint('gemini-3.5-flash');
    }

    if (!response.ok) {
      let errDetail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        errDetail = errJson?.error?.message || errDetail;
      } catch {
        // ignore
      }
      throw new Error(errDetail);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    const compartments = {};
    dailyMenu.compartments.forEach((c) => {
      const v = Number(parsed.compartments?.[c.id]);
      compartments[c.id] = Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v / 5) * 5)) : 80;
    });

    const normalizeSide = (v) => (v >= 75 ? 100 : v >= 25 ? 50 : 0);
    const soupPct = normalizeSide(Number(parsed.soupPct ?? 100));
    const fruitPct = normalizeSide(Number(parsed.fruitPct ?? 100));

    const nutrition = calculateNutrition(compartments, senior, dailyMenu, soupPct, fruitPct);
    const status = ['green', 'yellow', 'red'].includes(parsed.status)
      ? parsed.status
      : determineStatus(nutrition.overallPct);

    return {
      mode: 'gemini',
      detectedName: parsed.detectedName ? String(parsed.detectedName).trim() : null,
      matchedSeniorId: senior.id,
      matchedName: senior.name,
      compartments,
      soupPct,
      fruitPct,
      ...nutrition,
      status,
      aiSuggestion:
        parsed.aiSuggestion ||
        generateSuggestion(senior, compartments, nutrition, status, soupPct, fruitPct),
    };
  }

  // 【模式 B】智慧模擬辨識（Demo 雙保險，1.2 秒掃描動畫）
  function runSimulatedAI(senior, dailyMenu) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const compartments = {};
        let soupPct = 100;
        let fruitPct = 100;

        if (senior.id === 'S001') {
          // 林美惠：全口假牙與素食，主食與青菜僅吃 50%、豆包吃 80%、湯品 50%、水果 100%
          dailyMenu.compartments.forEach((c) => {
            if (c.id === 'A' || c.id === 'C') compartments[c.id] = 50;
            else if (c.id === 'B') compartments[c.id] = 80;
            else compartments[c.id] = 60;
          });
          soupPct = 50;
          fruitPct = 100;
        } else if (senior.id === 'S003') {
          dailyMenu.compartments.forEach((c) => {
            if (c.id === 'C') compartments[c.id] = 35;
            else if (c.id === 'B') compartments[c.id] = 80;
            else compartments[c.id] = 75;
          });
          soupPct = 50;
          fruitPct = 50;
        } else if (senior.id === 'S004') {
          dailyMenu.compartments.forEach((c) => {
            compartments[c.id] = 85;
          });
          soupPct = 100;
          fruitPct = 100;
        } else {
          dailyMenu.compartments.forEach((c) => {
            compartments[c.id] = Math.round((70 + Math.random() * 25) / 5) * 5;
          });
          soupPct = 100;
          fruitPct = 100;
        }

        const nutrition = calculateNutrition(compartments, senior, dailyMenu, soupPct, fruitPct);
        const status = determineStatus(nutrition.overallPct);
        const suggestion = generateSuggestion(senior, compartments, nutrition, status, soupPct, fruitPct);

        resolve({
          mode: 'demo',
          matchedSeniorId: senior.id,
          matchedName: senior.name,
          compartments,
          soupPct,
          fruitPct,
          ...nutrition,
          status,
          aiSuggestion: suggestion,
        });
      }, 1200);
    });
  }

  // 生成「托盤俯拍照（L 型名牌＋主餐盤＋附餐湯碗／水果碟）」示範圖
  function createSamplePlateDataUrl(senior, dailyMenu) {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');

    // 托盤底色
    ctx.fillStyle = '#E6D7C3';
    ctx.fillRect(0, 0, 720, 460);

    // L 型識別名牌（左上角）
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#2E7D5B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(22, 18, 250, 64, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1B5E20';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(`Jabaday 名牌｜${senior.name}`, 36, 46);
    ctx.fillStyle = '#4B5563';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${senior.texture} · ${senior.dietType} · ${senior.portion}`, 36, 68);

    // 主餐盤區域
    ctx.fillStyle = '#F9FAFB';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(24, 100, 460, 325, 24);
    ctx.fill();
    ctx.stroke();

    const comps = dailyMenu?.compartments || [];
    const slotColors = ['#FEF9C3', '#FEE2E2', '#DCFCE7', '#DBEAFE', '#FCE7F3'];
    comps.forEach((c, idx) => {
      const cols = comps.length === 3 ? 3 : 2;
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const w = cols === 3 ? 136 : 206;
      const h = comps.length === 5 ? 92 : comps.length === 3 ? 280 : 138;
      const x = 42 + col * (w + 14);
      const y = 118 + row * (h + 14);

      ctx.fillStyle = slotColors[idx % slotColors.length];
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(c.shortLabel || c.label, x + 10, y + 26);
      ctx.fillStyle = '#4B5563';
      ctx.font = '12px sans-serif';
      ctx.fillText(getMenuItemName(c, senior).slice(0, 10), x + 10, y + 48);
    });

    // 右側附餐：湯碗與水果碟
    const drawCircleDish = (cx, cy, r, bg, title, sub) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, cx, cy - 4);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#4B5563';
      ctx.fillText(sub, cx, cy + 16);
      ctx.textAlign = 'left';
    };

    const soupName = dailyMenu?.sideDishes?.soup?.name || '海帶豆腐湯';
    const fruitName = dailyMenu?.sideDishes?.fruit?.name || '木瓜切塊';
    drawCircleDish(598, 175, 78, '#FEF3C7', '🍲 湯碗', soupName);
    drawCircleDish(598, 345, 72, '#FFEDD5', '🍈 水果碟', fruitName);

    ctx.fillStyle = 'rgba(27, 94, 32, 0.85)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('示範托盤俯拍照（L 型名牌＋主餐盤＋附餐）', 395, 448);

    return canvas.toDataURL('image/png');
  }

  // 共用響應式 SVG 折線圖產生器
  function renderTrendSvgString(points, height = 240) {
    if (!points || points.length === 0) {
      return '<div class="empty-state">尚無歷史趨勢資料</div>';
    }

    const width = 760;
    const padL = 46;
    const padR = 24;
    const padT = 24;
    const padB = 40;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const getX = (idx) => (points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW);
    const getY = (pct) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

    const polyPoints = points.map((p, i) => `${getX(i).toFixed(1)},${getY(p.overallPct).toFixed(1)}`).join(' ');
    const y80 = getY(80);
    const y60 = getY(60);

    const gridLines = [0, 25, 50, 75, 100]
      .map((val) => {
        const y = getY(val);
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E5E7EB" stroke-width="1" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="#6B7280">${val}%</text>
        `;
      })
      .join('');

    const dotsAndLabels = points
      .map((p, i) => {
        const x = getX(i);
        const y = getY(p.overallPct);
        const dotColor = p.overallPct >= 80 ? '#2E7D32' : p.overallPct >= 60 ? '#D97706' : '#C62828';
        const showLabel = points.length <= 10 || i % 4 === 0 || i === points.length - 1;
        const shortDate = p.date.slice(5);

        return `
          <g>
            <circle cx="${x}" cy="${y}" r="6" fill="${dotColor}" stroke="#FFFFFF" stroke-width="2">
              <title>${p.date}：進食 ${p.overallPct}%（${p.calories} kcal）</title>
            </circle>
            ${
              points.length <= 10
                ? `<text x="${x}" y="${y - 11}" text-anchor="middle" font-size="12" font-weight="700" fill="${dotColor}">${p.overallPct}%</text>`
                : ''
            }
            ${
              showLabel
                ? `<text x="${x}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#4B5563">${shortDate}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:auto; display:block;" role="img" aria-label="進食比例折線圖">
        ${gridLines}
        <line x1="${padL}" y1="${y80}" x2="${width - padR}" y2="${y80}" stroke="#2E7D32" stroke-dasharray="5,5" stroke-width="1.5" />
        <line x1="${padL}" y1="${y60}" x2="${width - padR}" y2="${y60}" stroke="#C62828" stroke-dasharray="5,5" stroke-width="1.5" />
        <polyline fill="none" stroke="#2E7D5B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />
        ${dotsAndLabels}
      </svg>
    `;
  }

  // 解析出席名單 (.csv / .xlsx)
  async function parseAttendanceFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    let rows = [];
    if (ext === 'csv') {
      rows = parseCsvToObjects(await file.text());
    } else if ((ext === 'xlsx' || ext === 'xls') && window.XLSX) {
      const buffer = await file.arrayBuffer();
      const workbook = window.XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = window.XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
    } else {
      throw new Error('不支援的檔案格式，或離線狀態無法解析 .xlsx，請改用 .csv 格式。');
    }

    return rows
      .map((row, idx) => {
        const name = row['姓名'] || row['name'] || row['長輩姓名'] || '';
        if (!name) return null;
        return {
          id: `IMP_${Date.now()}_${idx}`,
          name: String(name).trim(),
          age: Number(row['年齡'] || row['age']) || 78,
          gender: row['性別'] || row['gender'] || '女',
          dietType: row['葷素'] || row['飲食習慣'] || '葷食',
          denture: row['假牙'] || row['牙口'] || '自然齒列',
          texture: row['飲食質地'] || row['質地'] || '一般餐',
          portion: row['供餐基準'] || row['份量'] || '全份',
          medicalNotes: row['醫囑'] || row['備註'] || '今日出席匯入個案',
          avatarBg: '#F3F4F6',
          avatarText: '#4B5563',
          status: 'unrecorded',
          statusSummary: '未紀錄（待拍攝）',
          presentToday: true,
          monthlyAttendance: 15,
          todayRecord: null,
          dietitianReview: {
            reviewStatus: 'pending',
            urgent: false,
            verifiedAt: null,
            verifiedBy: '',
            aiDraft: `${String(name).trim()}本月整體進食穩定，請持續留意當餐質地適應狀況。`,
            quickOrders: [],
          },
          history: window.JabadayData.buildHistory([80, 82, 78, 85, 80, 82, null], 80, 4),
        };
      })
      .filter(Boolean);
  }

  // 正規化星期欄位
  function normalizeWeekdayLabel(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/一|mon|1/i.test(s)) return '週一';
    if (/二|tue|2/i.test(s)) return '週二';
    if (/三|wed|3/i.test(s)) return '週三';
    if (/四|thu|4/i.test(s)) return '週四';
    if (/五|fri|5/i.test(s)) return '週五';
    return null;
  }

  // 解析彈性欄位名稱
  function pickCol(row, keys) {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
        return String(row[k]).trim();
      }
    }
    return '';
  }

  // 將匯入的菜單列（支援含星期欄位的一週菜單）轉換為週一至週五完整菜單並自動對齊餐具格數
  function buildWeeklyMenusFromRows(rows, fallbackWeekday, currentPlateFormat, existingWeeklyMenus) {
    const grouped = {};
    let hasAnyWeekday = false;

    rows.forEach((row) => {
      const rawDay = pickCol(row, ['星期', '週別', '日期', 'Weekday', 'weekday']);
      const day = normalizeWeekdayLabel(rawDay);
      if (day) hasAnyWeekday = true;
      const targetDay = day || fallbackWeekday || '週一';
      if (!grouped[targetDay]) grouped[targetDay] = [];
      grouped[targetDay].push(row);
    });

    const Data = window.JabadayData;
    const updatedDays = [];

    Object.entries(grouped).forEach(([day, dayRows]) => {
      const mainRows = [];
      let soupRow = null;
      let fruitRow = null;

      dayRows.forEach((row) => {
        const slotHint = pickCol(row, ['餐格', '類別', '分類', '格位', '品項', 'Category']);
        const dishName = pickCol(row, [
          '葷食菜色名稱',
          '葷食標準菜色',
          '葷食菜色',
          '葷食',
          '菜色名稱',
          '菜色',
          '主菜',
          'Dish',
        ]);
        const vegName = pickCol(row, ['素食替代菜色', '素食菜色', '素食', 'Veg']);
        const kcal = Number(pickCol(row, ['熱量(kcal)', '熱量（kcal）', '熱量', 'kcal', 'Kcal'])) || 0;
        const protein = Number(pickCol(row, ['蛋白質(g)', '蛋白質（g）', '蛋白質', 'protein', 'Protein'])) || 0;
        const sodiumMg = Number(pickCol(row, ['鈉含量(mg)', '鈉含量（mg）', '鈉含量', '鈉', 'sodium', 'Sodium'])) || 0;
        const fiber = Number(pickCol(row, ['膳食纖維(g)', '膳食纖維（g）', '膳食纖維', '纖維', 'fiber'])) || 0;

        if (!dishName && !vegName) return;

        const item = { slotHint, dishName: dishName || vegName, vegName: vegName || dishName, kcal, protein, sodiumMg, fiber };
        if (/湯|soup/i.test(slotHint) || (/湯/.test(item.dishName) && !/主菜|主食/.test(slotHint))) {
          soupRow = item;
        } else if (/水果|果|fruit/i.test(slotHint)) {
          fruitRow = item;
        } else {
          mainRows.push(item);
        }
      });

      if (mainRows.length === 0 && !soupRow && !fruitRow) return;

      // 自動對齊餐具格數，避免菜色被截斷
      let targetFormat = currentPlateFormat || '4-grid';
      const currentCount =
        targetFormat === 'custom'
          ? existingWeeklyMenus?.[day]?.compartments?.length || 4
          : Data.PLATE_FORMATS[targetFormat]?.compartments?.length || 4;

      let dayMenu;
      if (mainRows.length > currentCount) {
        if (mainRows.length === 4) targetFormat = '4-grid';
        else if (mainRows.length === 5) targetFormat = '5-round';
        else {
          const slotNames = mainRows.map((r, i) => r.slotHint || `自訂格 ${i + 1}`);
          dayMenu = Data.createCustomMenu(
            `匯入自訂 ${mainRows.length} 格餐盤`,
            slotNames,
            existingWeeklyMenus?.[day]?.sideDishes
          );
          targetFormat = 'custom';
        }
      }

      if (!dayMenu) {
        dayMenu = Data.createDefaultMenu(targetFormat);
        if (existingWeeklyMenus?.[day]?.sideDishes) {
          dayMenu.sideDishes = JSON.parse(JSON.stringify(existingWeeklyMenus[day].sideDishes));
        }
      }

      mainRows.forEach((r, idx) => {
        const comp = dayMenu.compartments[idx];
        if (!comp) return;
        comp.nameStandard = r.dishName;
        comp.nameSoft = r.dishName;
        comp.nameMinced = `${r.dishName}（細碎）`;
        comp.nameVeg = r.vegName;
        if (r.kcal > 0) comp.kcal = r.kcal;
        if (r.protein >= 0 && r.protein !== '') comp.protein = r.protein;
        if (r.fiber > 0) comp.fiber = r.fiber;
      });

      if (soupRow) {
        dayMenu.sideDishes.soup.name = soupRow.dishName;
        if (soupRow.kcal > 0) dayMenu.sideDishes.soup.kcal = soupRow.kcal;
        if (soupRow.protein > 0) dayMenu.sideDishes.soup.protein = soupRow.protein;
        if (soupRow.sodiumMg > 0) dayMenu.sideDishes.soup.sodiumMg = soupRow.sodiumMg;
      }

      if (fruitRow) {
        dayMenu.sideDishes.fruit.name = fruitRow.dishName;
        if (fruitRow.kcal > 0) dayMenu.sideDishes.fruit.kcal = fruitRow.kcal;
        if (fruitRow.fiber > 0) dayMenu.sideDishes.fruit.fiber = fruitRow.fiber;
      }

      existingWeeklyMenus[day] = dayMenu;
      updatedDays.push(day);
    });

    return { updatedDays, hasAnyWeekday };
  }

  // 解析營養師標準菜單 (.csv / .xlsx)
  async function parseMenuFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    let rows = [];
    if (ext === 'csv') {
      rows = parseCsvToObjects(await file.text());
    } else if ((ext === 'xlsx' || ext === 'xls') && window.XLSX) {
      const buffer = await file.arrayBuffer();
      const workbook = window.XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = window.XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
    } else {
      throw new Error('不支援的檔案格式，請上傳 .csv 或 .xlsx 檔案。');
    }
    return rows;
  }

  function parseCsvToObjects(csvText) {
    const lines = csvText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim());
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] || '';
      });
      rows.push(obj);
    }
    return rows;
  }

  // 生成「六格機構餐盤」示範照片 DataURL
  function createSampleSixGridPlateDataUrl() {
    const canvas = document.createElement('canvas');
    canvas.width = 680;
    canvas.height = 440;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(0, 0, 680, 440);

    // 不鏽鋼六格餐盤外框
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(36, 30, 608, 370, 26);
    ctx.fill();
    ctx.stroke();

    const slots = [
      { x: 58, y: 52, w: 180, h: 155, bg: '#FEF9C3', title: '格 1：主食格', sub: '白飯 / 軟飯' },
      { x: 250, y: 52, w: 180, h: 155, bg: '#FEE2E2', title: '格 2：主菜格', sub: '滷雞腿 / 豆腐' },
      { x: 442, y: 52, w: 180, h: 155, bg: '#DCFCE7', title: '格 3：副菜1', sub: '炒青菜' },
      { x: 58, y: 222, w: 180, h: 155, bg: '#DBEAFE', title: '格 4：副菜2', sub: '蒸蛋' },
      { x: 250, y: 222, w: 180, h: 155, bg: '#E0E7FF', title: '格 5：副菜3', sub: '滷海帶結' },
      { x: 442, y: 222, w: 180, h: 155, bg: '#FFEDD5', title: '格 6：點心格', sub: '甜湯 / 水果' },
    ];

    slots.forEach((s) => {
      ctx.fillStyle = s.bg;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, s.w, s.h, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(s.title, s.x + 14, s.y + 34);
      ctx.fillStyle = '#4B5563';
      ctx.font = '13px sans-serif';
      ctx.fillText(s.sub, s.x + 14, s.y + 58);
    });

    ctx.fillStyle = '#1B5E20';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('示範：機構專屬六格標準餐盤照（AI 格數建檔用）', 180, 424);

    return canvas.toDataURL('image/png');
  }

  // 【模式 A】呼叫 Gemini Vision API 解析自訂餐盤格數與名稱
  async function parseCustomPlateWithGemini(apiKey, photoDataUrl) {
    const base64Match = photoDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('圖片格式無法解析為 Base64');
    }

    const prompt = `你是日照中心餐具建檔助手。請分析這張空餐盤或標準餐盤照片，辨識總共有幾個食物分區格子，並為每個格子命名（繁體中文）。
請嚴格只回傳 JSON 陣列字串（不要加 markdown 圍欄），例如：
["主食格", "主菜格", "副菜1", "副菜2", "副菜3", "甜湯/點心格"]`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: base64Match[1], data: base64Match[2] } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API 錯誤 (${response.status})`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('無法解析餐盤格數清單');
    }
    return parsed.map((item) => String(item).trim()).filter(Boolean);
  }

  // 【模式 B】Demo 模擬解析自訂六格餐盤（1 秒掃描）
  function parseCustomPlateDemo() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(['主食格', '主菜格', '副菜1', '副菜2', '副菜3', '點心格']);
      }, 1000);
    });
  }

  // 生成「示範團膳週菜單圖」DataURL
  function createSampleCateringMenuImageDataUrl() {
    const canvas = document.createElement('canvas');
    canvas.width = 660;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, 660, 400);

    ctx.strokeStyle = '#2E7D5B';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 624, 364);

    ctx.fillStyle = '#1B5E20';
    ctx.fillRect(18, 18, 624, 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('幸福團膳中央廚房｜本週長照營養午餐菜單表', 36, 52);

    const rows = [
      ['主食', '紫米五穀飯（軟質可調）', '約 260 kcal'],
      ['主菜', '清蒸鱸魚片（無刺軟嫩）', '約 165 kcal'],
      ['副菜 1', '蒜炒地瓜葉（細切）', '約 50 kcal'],
      ['副菜 2', '番茄滑蛋', '約 95 kcal'],
      ['湯品', '海帶芽豆腐湯', '約 75 kcal'],
      ['水果', '新鮮木瓜切塊', '約 50 kcal'],
    ];

    rows.forEach((r, i) => {
      const y = 98 + i * 44;
      ctx.fillStyle = i % 2 === 0 ? '#E8F5E9' : '#FFFFFF';
      ctx.fillRect(34, y, 592, 38);
      ctx.fillStyle = '#1B5E20';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(r[0], 48, y + 24);
      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(r[1], 130, y + 24);
      ctx.fillStyle = '#4B5563';
      ctx.font = '14px sans-serif';
      ctx.fillText(r[2], 490, y + 24);
    });

    return canvas.toDataURL('image/png');
  }

  // 模擬 AI 解析團膳菜單圖檔（1 秒掃描）
  function parseCateringMenuDemo() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          compartments: [
            { nameStandard: '紫米五穀飯', nameVeg: '紫米五穀飯', kcal: 260, protein: 5.5, fiber: 2.2 },
            { nameStandard: '清蒸鱸魚片', nameVeg: '清蒸板豆腐佐薑絲', kcal: 165, protein: 18.0, fiber: 0.4 },
            { nameStandard: '蒜炒地瓜葉', nameVeg: '蒜炒地瓜葉', kcal: 50, protein: 2.2, fiber: 2.6 },
            { nameStandard: '番茄滑蛋', nameVeg: '番茄炒嫩豆腐', kcal: 95, protein: 6.5, fiber: 1.0 },
          ],
          soup: { name: '海帶芽豆腐湯', kcal: 75, protein: 3.5, sodiumMg: 300 },
          fruit: { name: '新鮮木瓜', kcal: 50, protein: 0.5, fiber: 2.0 },
        });
      }, 1000);
    });
  }

  // 單一菜色 AI 營養素估算（依食藥署台灣食品營養成分資料庫常見份量）
  function estimateDishNutrition(dishName) {
    const name = String(dishName || '').trim();
    const presets = [
      { match: /滷雞腿|雞腿/, kcal: 195, protein: 17.5, fiber: 0.2, sodiumMg: 380 },
      { match: /紅燒豆腐|滷豆腐|板豆腐/, kcal: 135, protein: 11.0, fiber: 0.8, sodiumMg: 340 },
      { match: /清蒸鱸魚|鱸魚|蒸魚/, kcal: 165, protein: 18.0, fiber: 0.4, sodiumMg: 240 },
      { match: /紫米|五穀飯|糙米/, kcal: 260, protein: 5.5, fiber: 2.2, sodiumMg: 10 },
      { match: /白飯|軟飯|稀飯/, kcal: 280, protein: 4.0, fiber: 0.5, sodiumMg: 8 },
      { match: /地瓜葉|青菜|高麗菜|菠菜|空心菜/, kcal: 50, protein: 2.2, fiber: 2.6, sodiumMg: 160 },
      { match: /番茄滑蛋|蒸蛋|炒蛋/, kcal: 95, protein: 6.5, fiber: 0.6, sodiumMg: 210 },
      { match: /南瓜/, kcal: 80, protein: 1.8, fiber: 2.0, sodiumMg: 80 },
      { match: /海帶.*湯|豆腐湯|味噌湯/, kcal: 75, protein: 3.5, fiber: 0.6, sodiumMg: 300 },
      { match: /木瓜|香蕉|蘋果|芭樂/, kcal: 50, protein: 0.5, fiber: 2.0, sodiumMg: 5 },
    ];

    for (const p of presets) {
      if (p.match.test(name)) {
        return { kcal: p.kcal, protein: p.protein, fiber: p.fiber, sodiumMg: p.sodiumMg };
      }
    }

    // 關鍵字智慧推估
    if (/飯|麵|粥|冬粉|地瓜/.test(name)) return { kcal: 250, protein: 5.0, fiber: 1.5, sodiumMg: 80 };
    if (/魚|雞|豬|牛|肉|排|蝦/.test(name)) return { kcal: 185, protein: 16.0, fiber: 0.3, sodiumMg: 320 };
    if (/豆腐|豆包|豆干|蛋/.test(name)) return { kcal: 120, protein: 9.5, fiber: 0.8, sodiumMg: 240 };
    if (/湯|羹/.test(name)) return { kcal: 80, protein: 3.0, fiber: 0.5, sodiumMg: 320 };
    if (/果|瓜|梨|橙|橘/.test(name)) return { kcal: 55, protein: 0.5, fiber: 2.0, sodiumMg: 5 };
    return { kcal: 70, protein: 2.5, fiber: 1.8, sodiumMg: 150 };
  }

  // 瀏覽器原生 Web Audio API 合成「叮（1046Hz）－咚（784Hz）」提示音
  function playDingDongSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (freq, startTime, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.exponentialRampToValueAtTime(0.22, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      playTone(1046, now, 0.25); // 叮 (C6)
      playTone(784, now + 0.22, 0.38); // 咚 (G5)
    } catch (e) {
      console.warn('Web Audio 播放失敗：', e);
    }
  }

  // 播放兩聲低頻提示音（語音不支援時的備援）
  function playLowWarningBeeps() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [0, 0.24].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 330 : 260, now + offset);
        gain.gain.setValueAtTime(0.2, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.19);
      });
    } catch (e) {
      console.warn('低頻提示音播放失敗：', e);
    }
  }

  // 異常國語語音提示：「請確認餐牌名字」
  function playPlateErrorSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance('請確認餐牌名字');
        utter.lang = 'zh-TW';
        utter.rate = 1.0;
        utter.onerror = () => playLowWarningBeeps();
        window.speechSynthesis.speak(utter);
        return;
      } catch (e) {
        console.warn('speechSynthesis 失敗，改用低頻提示音', e);
      }
    }
    playLowWarningBeeps();
  }

  // 生成「餐牌遮擋／餐盤歪斜」異常示範圖 DataURL
  function createErrorPlateDataUrl() {
    const canvas = document.createElement('canvas');
    canvas.width = 680;
    canvas.height = 440;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#E6D7C3';
    ctx.fillRect(0, 0, 680, 440);

    ctx.save();
    ctx.translate(340, 220);
    ctx.rotate(0.18);
    ctx.fillStyle = '#F3F4F6';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-220, -140, 440, 280, 20);
    ctx.fill();
    ctx.stroke();

    // 被遮擋的名牌
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(-230, -150, 170, 56);
    ctx.fillStyle = '#FCA5A5';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('⚠️ 餐牌遮擋模糊', -215, -116);
    ctx.restore();

    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('異常測試圖：餐牌被湯匙遮擋且餐盤歪斜', 165, 420);

    return canvas.toDataURL('image/png');
  }

  // 回收車模式專用：真實呼叫 Gemini Vision 辨識餐牌姓名、餐盤是否歪斜/遮擋及剩食比例
  async function runCartGeminiVisionAI(apiKey, photoDataUrl, seniors, dailyMenu) {
    const compressedUrl = await compressImageDataUrl(photoDataUrl);
    const base64Match = compressedUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('圖片格式無法解析為 Base64');
    }

    const seniorNames = seniors.map((s) => s.name).join('、');
    const compDesc = dailyMenu.compartments
      .map((c) => `${c.id}: ${c.label}（${c.nameStandard}）`)
      .join('、');

    const prompt = `你是「聰明吃 Jabaday」日照中心回收車視覺辨識系統。請嚴格檢查這張照片：
1. 照片中是否有清楚可辨識的「L 型識別名牌」或長輩姓名牌？
2. 餐盤是否嚴重歪斜、翻覆、被遮擋，或根本不是餐盤／沒有名牌？
3. 若名牌清楚且餐盤正常，請辨識名牌上的長輩姓名（參考機構名冊：${seniorNames}），並估算各餐格（${compDesc}）與附餐（湯品、水果）的進食比例（0-100）。

請嚴格只回傳以下 JSON 格式（不要加 markdown 圍欄）：
{
  "isValid": true或false（若沒有名牌、名牌模糊被遮擋、或餐盤嚴重歪斜無法辨識，必須為 false）,
  "errorReason": "若 isValid 為 false，請簡述原因（例如：未偵測到名牌／餐盤歪斜無法辨識）；若 true 填 null",
  "detectedName": "辨識到的長輩姓名，若無法辨識請填 null",
  "compartments": { ${dailyMenu.compartments.map((c) => `"${c.id}": 0到100整數`).join(', ')} },
  "soupPct": 0或50或100,
  "fruitPct": 0或50或100,
  "aiSuggestion": "一句繁體中文照護建議"
}`;

    const callCartEndpoint = async (modelName) => {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      return fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: base64Match[1], data: base64Match[2] } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      });
    };

    let response = await callCartEndpoint('gemini-3.8-flash');
    if ([400, 404, 429, 500, 503].includes(response.status)) {
      response = await callCartEndpoint('gemini-3.5-flash-lite');
    }
    if ([400, 404, 429, 500, 503].includes(response.status)) {
      response = await callCartEndpoint('gemini-3.5-flash');
    }

    if (!response.ok) {
      let errDetail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        errDetail = errJson?.error?.message || errDetail;
      } catch {
        // ignore
      }
      throw new Error(errDetail);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      isValid: Boolean(parsed.isValid),
      errorReason: parsed.errorReason || null,
      detectedName: parsed.detectedName ? String(parsed.detectedName).trim() : null,
      compartments: parsed.compartments || {},
      soupPct: Number(parsed.soupPct ?? 100),
      fruitPct: Number(parsed.fruitPct ?? 100),
      aiSuggestion: parsed.aiSuggestion || '',
    };
  }

  function formatTodayDisplay() {
    const now = new Date();
    const days = ['日', '一', '二', '三', '四', '五', '六'];
    return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日（週${days[now.getDay()]}）`;
  }

  return {
    isVegetarianSenior,
    isVeganSenior,
    getEffectiveMenuForSenior,
    getMenuItemName,
    getPortionMultiplier,
    calculateNutrition,
    determineStatus,
    generateSuggestion,
    getStatusMeta,
    runGeminiVisionAI,
    runCartGeminiVisionAI,
    runSimulatedAI,
    createSamplePlateDataUrl,
    createSampleSixGridPlateDataUrl,
    parseCustomPlateWithGemini,
    parseCustomPlateDemo,
    createSampleCateringMenuImageDataUrl,
    parseCateringMenuDemo,
    estimateDishNutrition,
    renderTrendSvgString,
    parseAttendanceFile,
    parseMenuFile,
    buildWeeklyMenusFromRows,
    playDingDongSound,
    playPlateErrorSpeech,
    createErrorPlateDataUrl,
    formatTodayDisplay,
  };
})();
