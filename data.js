/**
 * 聰明吃 Jabaday — 核心資料結構與預設種子資料 (Step 2 升級版)
 * 支援：多機構餐盤格式、附餐（湯品／水果）、營養師審核核發、家屬月報
 */

window.JabadayData = (() => {
  const STORAGE_KEY = 'jabaday_nutrition_state_v2';
  const WEEKDAYS = ['週一', '週二', '週三', '週四', '週五'];

  function getDefaultWeekday() {
    const dayIdx = new Date().getDay(); // 0=日, 1=一..5=五, 6=六
    if (dayIdx >= 1 && dayIdx <= 5) return WEEKDAYS[dayIdx - 1];
    return '週一';
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getPastDateISO(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function buildHistory(recent7Values, baseLevel, variance) {
    const history = [];
    for (let i = 29; i >= 7; i--) {
      const wave = Math.round(Math.sin(i * 0.7) * variance + ((i % 3) - 1) * 3);
      const pct = Math.max(40, Math.min(100, baseLevel + wave));
      history.push({
        date: getPastDateISO(i),
        overallPct: pct,
        calories: Math.round(715 * (pct / 100)),
        protein: Math.round(29 * (pct / 100) * 10) / 10,
      });
    }
    recent7Values.forEach((pct, idx) => {
      const daysAgo = 6 - idx;
      if (pct === null) return;
      history.push({
        date: getPastDateISO(daysAgo),
        overallPct: pct,
        calories: Math.round(715 * (pct / 100)),
        protein: Math.round(29 * (pct / 100) * 10) / 10,
      });
    });
    return history;
  }

  // 多機構餐盤格式定義
  const PLATE_FORMATS = {
    '4-grid': {
      id: '4-grid',
      name: '四格標準餐盤（預設）',
      description: '主食、主菜、副菜 1、副菜 2',
      compartments: [
        {
          id: 'A',
          label: '餐格 A（主食）',
          shortLabel: '主食',
          nameStandard: '香Q白飯',
          nameSoft: '軟飯',
          nameMinced: '軟飯／稠粥',
          nameVeg: '香Q白飯／軟飯',
          kcal: 280,
          carbs: 60,
          protein: 4,
          fiber: 0.5,
        },
        {
          id: 'B',
          label: '餐格 B（主菜蛋白質）',
          shortLabel: '主菜蛋白質',
          nameStandard: '古早味滷雞腿',
          nameSoft: '去骨軟滷雞腿',
          nameMinced: '細碎滷雞腿肉',
          nameVeg: '滷板豆腐＋豆包',
          kcal: 180,
          carbs: 6,
          protein: 15,
          fiber: 1.0,
        },
        {
          id: 'C',
          label: '餐格 C（副菜 1）',
          shortLabel: '副菜 1（蔬菜）',
          nameStandard: '清炒地瓜葉',
          nameSoft: '嫩炒地瓜葉（切段）',
          nameMinced: '細切地瓜葉',
          nameVeg: '清炒地瓜葉',
          kcal: 45,
          carbs: 6,
          protein: 2,
          fiber: 2.5,
        },
        {
          id: 'D',
          label: '餐格 D（副菜 2）',
          shortLabel: '副菜 2（蛋／瓜果）',
          nameStandard: '滑嫩蒸蛋',
          nameSoft: '滑嫩蒸蛋',
          nameMinced: '滑嫩蒸蛋',
          nameVeg: '金黃炒南瓜',
          kcal: 80,
          carbs: 7,
          protein: 5,
          fiber: 1.2,
        },
      ],
    },
    '5-round': {
      id: '5-round',
      name: '五格圓形餐盤',
      description: '主食、主菜、副菜 1、副菜 2、小菜／蒸蛋',
      compartments: [
        {
          id: 'A',
          label: '格位 A（主食）',
          shortLabel: '主食',
          nameStandard: '香Q白飯',
          nameSoft: '軟飯',
          nameMinced: '稠粥',
          nameVeg: '香Q白飯／軟飯',
          kcal: 260,
          carbs: 56,
          protein: 4,
          fiber: 0.5,
        },
        {
          id: 'B',
          label: '格位 B（主菜）',
          shortLabel: '主菜',
          nameStandard: '古早味滷雞腿',
          nameSoft: '去骨軟滷雞腿',
          nameMinced: '細碎滷雞腿肉',
          nameVeg: '滷板豆腐＋豆包',
          kcal: 180,
          carbs: 6,
          protein: 15,
          fiber: 1.0,
        },
        {
          id: 'C',
          label: '格位 C（副菜 1）',
          shortLabel: '副菜 1',
          nameStandard: '清炒地瓜葉',
          nameSoft: '嫩炒地瓜葉（切段）',
          nameMinced: '細切地瓜葉',
          nameVeg: '清炒地瓜葉',
          kcal: 45,
          carbs: 6,
          protein: 2,
          fiber: 2.5,
        },
        {
          id: 'D',
          label: '格位 D（副菜 2）',
          shortLabel: '副菜 2',
          nameStandard: '金黃炒南瓜',
          nameSoft: '軟燉南瓜',
          nameMinced: '南瓜泥',
          nameVeg: '金黃炒南瓜',
          kcal: 65,
          carbs: 11,
          protein: 1.5,
          fiber: 1.8,
        },
        {
          id: 'E',
          label: '格位 E（小菜／蒸蛋）',
          shortLabel: '小菜／蒸蛋',
          nameStandard: '柴魚滑嫩蒸蛋',
          nameSoft: '滑嫩蒸蛋',
          nameMinced: '滑嫩蒸蛋',
          nameVeg: '胡麻嫩豆腐',
          kcal: 75,
          carbs: 3,
          protein: 6,
          fiber: 0.3,
        },
      ],
    },
    'multi-bowl': {
      id: 'multi-bowl',
      name: '托盤多碗模式',
      description: '主食碗、主菜盤、配菜盤',
      compartments: [
        {
          id: 'A',
          label: '主食碗',
          shortLabel: '主食碗',
          nameStandard: '香Q白飯碗',
          nameSoft: '軟飯碗',
          nameMinced: '細軟稠粥碗',
          nameVeg: '香Q白飯／軟飯碗',
          kcal: 280,
          carbs: 60,
          protein: 4,
          fiber: 0.5,
        },
        {
          id: 'B',
          label: '主菜盤',
          shortLabel: '主菜盤',
          nameStandard: '古早味滷雞腿＋蒸蛋',
          nameSoft: '去骨滷雞腿＋蒸蛋',
          nameMinced: '細碎雞肉＋蒸蛋',
          nameVeg: '滷板豆腐＋豆包＋南瓜',
          kcal: 240,
          carbs: 10,
          protein: 19,
          fiber: 1.2,
        },
        {
          id: 'C',
          label: '配菜盤',
          shortLabel: '配菜盤',
          nameStandard: '清炒地瓜葉＋紅蘿蔔',
          nameSoft: '嫩炒地瓜葉（切段）',
          nameMinced: '細切時蔬',
          nameVeg: '清炒地瓜葉＋紅蘿蔔',
          kcal: 65,
          carbs: 9,
          protein: 2.5,
          fiber: 3.0,
        },
      ],
    },
  };

  function createDefaultMenu(plateFormatId = '4-grid') {
    const fmt = PLATE_FORMATS[plateFormatId] || PLATE_FORMATS['4-grid'];
    return {
      date: getTodayISO(),
      mealType: '午餐',
      title: '元氣均衡守護餐',
      plateFormat: fmt.id,
      compartments: JSON.parse(JSON.stringify(fmt.compartments)),
      sideDishes: {
        soup: {
          id: 'soup',
          label: '今日湯品',
          name: '海帶豆腐湯',
          kcal: 80,
          protein: 3,
          sodiumMg: 320,
          fiber: 0.6,
          carbs: 6,
        },
        fruit: {
          id: 'fruit',
          label: '今日水果',
          name: '木瓜切塊',
          kcal: 50,
          protein: 0.5,
          sodiumMg: 5,
          fiber: 2.0,
          carbs: 12,
        },
      },
    };
  }

  const SPECIAL_TAGS = [
    '假牙不適',
    '早餐吃太晚',
    '心情不佳',
    '食慾不振',
    '吞嚥較慢',
    '青菜偏硬剩較多',
    '今日食慾佳',
  ];

  const DIETITIAN_QUICK_ACTIONS = [
    '調整主食為軟飯／稀飯混合',
    '建議下午點心補充無糖豆漿',
    '將葉菜類改為瓜果軟質蔬菜',
  ];

  function createSeedSeniors() {
    return [
      {
        id: 'S001',
        name: '林美惠',
        age: 78,
        gender: '女',
        dietType: '素食',
        denture: '全口假牙',
        texture: '軟質餐',
        portion: '全份',
        medicalNotes: '高血壓低鈉、胃食道逆流需少量多餐',
        avatarBg: '#FEE2E2',
        avatarText: '#991B1B',
        status: 'red',
        statusSummary: '連續 3 次午餐進食比例從 85% 降至 50%，需關注',
        presentToday: true,
        monthlyAttendance: 19,
        todayRecord: {
          recordedAt: '12:25',
          photoDataUrl: null,
          aiAnalyzed: true,
          compartments: { A: 50, B: 80, C: 50, D: 60 },
          soupPct: 50,
          fruitPct: 100,
          overallPct: 58,
          consumedKcal: 422,
          consumedProtein: 17.7,
          consumedCarbs: 55.2,
          consumedFiber: 4.5,
          tags: ['假牙不適', '食慾不振'],
          note: '反應假牙咬合處略感不適，主食與青菜僅吃一半，木瓜全吃完。',
          aiSuggestion:
            '林美惠今日主食與蔬菜僅吃一半（50%），整體進食偏低，建議下午茶補充無糖溫豆漿，並評估調整主食軟硬度。',
        },
        dietitianReview: {
          reviewStatus: 'pending',
          urgent: true,
          verifiedAt: null,
          verifiedBy: '',
          aiDraft:
            '林美惠阿姨本月出席 19 天，前兩週進食穩定（約 85%），但近 3 次午餐進食降至 50%~58%，主要因全口假牙咬合不適導致主食與葉菜類攝取減少。建議晚餐可準備軟爛好入口的蒸蛋、豆腐與燉瓜果類，睡前避免過飽以緩解胃食道逆流。',
          quickOrders: [],
        },
        history: buildHistory([88, 86, 85, 84, 85, 68, 50], 85, 4),
      },
      {
        id: 'S002',
        name: '陳建國',
        age: 82,
        gender: '男',
        dietType: '葷食',
        denture: '部分假牙',
        texture: '碎食餐',
        portion: '全份',
        medicalNotes: '咀嚼肌力較弱，需細碎好入口',
        avatarBg: '#DCFCE7',
        avatarText: '#166534',
        status: 'green',
        statusSummary: '進食正常（90%）',
        presentToday: true,
        monthlyAttendance: 20,
        todayRecord: {
          recordedAt: '12:18',
          photoDataUrl: null,
          aiAnalyzed: true,
          compartments: { A: 90, B: 95, C: 85, D: 90 },
          soupPct: 100,
          fruitPct: 100,
          overallPct: 92,
          consumedKcal: 661,
          consumedProtein: 27.1,
          consumedCarbs: 77.3,
          consumedFiber: 7.3,
          tags: ['今日食慾佳'],
          note: '碎食餐進食順暢，湯品與水果皆全部吃完。',
          aiSuggestion:
            '陳建國今日整體進食達 92%，熱量與蛋白質攝取充足，維持目前碎食餐質地即可。',
        },
        dietitianReview: {
          reviewStatus: 'verified',
          urgent: false,
          verifiedAt: '2026-12-13 13:10',
          verifiedBy: '王雅婷 營養師',
          aiDraft:
            '陳建國伯伯本月出席 20 天，平均進食達成率高達 90%！碎食餐質地非常適合伯伯的咀嚼狀況，蛋白質與膳食纖維攝取均達標。晚餐只需維持均衡飲食、適時補充溫開水即可。',
          quickOrders: [],
        },
        history: buildHistory([88, 92, 85, 90, 95, 88, 92], 89, 5),
      },
      {
        id: 'S003',
        name: '王秀珍',
        age: 75,
        gender: '女',
        dietType: '葷食',
        denture: '自然齒列',
        texture: '一般餐',
        portion: '半份',
        medicalNotes: '輕度糖尿病，控制精緻澱粉',
        avatarBg: '#FEF3C7',
        avatarText: '#92400E',
        status: 'yellow',
        statusSummary: '輕微波動（青菜剩較多，68%）',
        presentToday: true,
        monthlyAttendance: 18,
        todayRecord: {
          recordedAt: '12:32',
          photoDataUrl: null,
          aiAnalyzed: true,
          compartments: { A: 75, B: 80, C: 35, D: 70 },
          soupPct: 50,
          fruitPct: 50,
          overallPct: 68,
          consumedKcal: 256,
          consumedProtein: 10.6,
          consumedCarbs: 32.8,
          consumedFiber: 1.9,
          tags: ['青菜偏硬剩較多'],
          note: '表示地瓜葉梗較粗，剩餘較多；主菜雞腿有吃完八成。',
          aiSuggestion:
            '王秀珍今日青菜僅攝取 35%，膳食纖維略不足，建議下次可將葉菜類切段或改選較嫩葉菜。',
        },
        dietitianReview: {
          reviewStatus: 'pending',
          urgent: false,
          verifiedAt: null,
          verifiedBy: '',
          aiDraft:
            '王秀珍阿姨本月出席 18 天，平均進食達成率約 78%。近期主食與蛋白質攝取穩定，但深色葉菜類剩餘較多。建議家中晚餐可搭配嫩煮絲瓜、大黃瓜或木耳等較好咬的蔬菜，有助穩定餐後血糖。',
          quickOrders: [],
        },
        history: buildHistory([82, 80, 78, 85, 76, 72, 68], 80, 6),
      },
      {
        id: 'S004',
        name: '李明德',
        age: 80,
        gender: '男',
        dietType: '葷食',
        denture: '自然齒列',
        texture: '一般餐',
        portion: '全份',
        medicalNotes: '無特殊禁忌，偶爾午餐進食較慢',
        avatarBg: '#F3F4F6',
        avatarText: '#4B5563',
        status: 'unrecorded',
        statusSummary: '未紀錄（待拍攝）',
        presentToday: true,
        monthlyAttendance: 17,
        todayRecord: null,
        dietitianReview: {
          reviewStatus: 'pending',
          urgent: false,
          verifiedAt: null,
          verifiedBy: '',
          aiDraft:
            '李明德伯伯本月出席 17 天，過去幾週進食穩定在 85% 左右，食慾與吞嚥功能良好。建議持續保持多樣化菜色與適度散步活動。',
          quickOrders: [],
        },
        history: buildHistory([85, 90, 88, 82, 86, 88, null], 86, 5),
      },
    ];
  }

  const SAMPLE_IMPORT_SENIORS = [
    {
      id: 'S005',
      name: '張淑芬',
      age: 76,
      gender: '女',
      dietType: '素食',
      denture: '全口假牙',
      texture: '軟質餐',
      portion: '半份',
      medicalNotes: '腎臟保養低蛋白微調、高血壓',
      avatarBg: '#F3F4F6',
      avatarText: '#4B5563',
      status: 'unrecorded',
      statusSummary: '未紀錄（待拍攝）',
      presentToday: true,
      monthlyAttendance: 16,
      todayRecord: null,
      dietitianReview: {
        reviewStatus: 'pending',
        urgent: false,
        verifiedAt: null,
        verifiedBy: '',
        aiDraft: '張淑芬阿姨本月平均進食約 79%，軟質素食適應良好，需持續留意湯品鈉含量攝取。',
        quickOrders: [],
      },
      history: buildHistory([78, 80, 82, 75, 79, 81, null], 79, 4),
    },
    {
      id: 'S006',
      name: '黃文雄',
      age: 84,
      gender: '男',
      dietType: '葷食',
      denture: '無牙齒（牙齦咀嚼）',
      texture: '碎食餐',
      portion: '全份',
      medicalNotes: '中風後吞嚥需留意，湯水需增稠',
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
        aiDraft: '黃文雄伯伯本月平均進食約 74%，建議持續以細碎軟質餐為主，湯品可適度增稠避免嗆咳。',
        quickOrders: [],
      },
      history: buildHistory([72, 75, 70, 74, 76, 73, null], 74, 5),
    },
  ];

  function createDefaultWeeklyMenus(plateFormatId = '4-grid') {
    const weekly = {};
    WEEKDAYS.forEach((day) => {
      weekly[day] = createDefaultMenu(plateFormatId);
    });
    return weekly;
  }

  // 預設獨立素食專用週菜單（週一至週五）
  function createDefaultWeeklyVegMenus(plateFormatId = '4-grid') {
    const vegPresets = {
      週一: {
        dishes: [
          { name: '紫米五穀飯', kcal: 260, carbs: 54, protein: 5.5, fiber: 2.2 },
          { name: '紅燒非基改豆包', kcal: 175, carbs: 8, protein: 14.5, fiber: 1.4 },
          { name: '薑絲炒地瓜葉', kcal: 50, carbs: 6, protein: 2.2, fiber: 2.6 },
          { name: '番茄滑蛋', kcal: 95, carbs: 6, protein: 6.5, fiber: 0.8 },
        ],
        soup: { name: '海帶芽豆腐味噌湯', kcal: 75, protein: 3.5, sodiumMg: 310, fiber: 0.8, carbs: 6 },
        fruit: { name: '新鮮木瓜切塊', kcal: 50, protein: 0.5, sodiumMg: 5, fiber: 2.0, carbs: 12 },
      },
      週二: {
        dishes: [
          { name: '軟質胚芽米飯', kcal: 270, carbs: 58, protein: 4.8, fiber: 1.6 },
          { name: '滷板豆腐＋杏鮑菇', kcal: 165, carbs: 7, protein: 13.5, fiber: 1.8 },
          { name: '清炒高麗菜', kcal: 45, carbs: 6, protein: 1.8, fiber: 2.2 },
          { name: '金黃蒸南瓜', kcal: 80, carbs: 16, protein: 1.8, fiber: 2.0 },
        ],
        soup: { name: '冬瓜薑絲清湯', kcal: 45, protein: 1.0, sodiumMg: 240, fiber: 0.8, carbs: 8 },
        fruit: { name: '切片芭樂', kcal: 48, protein: 0.8, sodiumMg: 4, fiber: 3.0, carbs: 11 },
      },
      週三: {
        dishes: [
          { name: '地瓜軟飯', kcal: 265, carbs: 57, protein: 4.5, fiber: 2.1 },
          { name: '三杯猴頭菇豆腐', kcal: 185, carbs: 9, protein: 14.0, fiber: 2.0 },
          { name: '蒜炒菠菜', kcal: 45, carbs: 5, protein: 2.5, fiber: 2.4 },
          { name: '柴魚風味蒸蛋', kcal: 85, carbs: 3, protein: 6.5, fiber: 0.2 },
        ],
        soup: { name: '山藥紅棗湯', kcal: 70, protein: 2.0, sodiumMg: 210, fiber: 1.2, carbs: 14 },
        fruit: { name: '香蕉半根', kcal: 55, protein: 0.7, sodiumMg: 2, fiber: 1.5, carbs: 13 },
      },
      週四: {
        dishes: [
          { name: '藜麥白飯', kcal: 270, carbs: 56, protein: 5.5, fiber: 2.0 },
          { name: '香煎嫩百頁豆腐', kcal: 180, carbs: 6, protein: 13.0, fiber: 0.8 },
          { name: '清炒空心菜', kcal: 45, carbs: 5, protein: 2.2, fiber: 2.3 },
          { name: '絲瓜燴木耳', kcal: 65, carbs: 9, protein: 1.5, fiber: 2.2 },
        ],
        soup: { name: '竹筍香菇湯', kcal: 55, protein: 2.2, sodiumMg: 250, fiber: 1.5, carbs: 8 },
        fruit: { name: '蘋果切塊', kcal: 52, protein: 0.3, sodiumMg: 2, fiber: 2.2, carbs: 13 },
      },
      週五: {
        dishes: [
          { name: '紫米五穀飯', kcal: 260, carbs: 54, protein: 5.5, fiber: 2.2 },
          { name: '麻婆嫩豆腐（不辣）', kcal: 170, carbs: 8, protein: 13.8, fiber: 1.2 },
          { name: '清炒油菜', kcal: 45, carbs: 5, protein: 2.0, fiber: 2.1 },
          { name: '玉米炒蛋', kcal: 95, carbs: 8, protein: 6.0, fiber: 1.0 },
        ],
        soup: { name: '海帶芽豆腐湯', kcal: 75, protein: 3.5, sodiumMg: 290, fiber: 0.8, carbs: 6 },
        fruit: { name: '新鮮木瓜切塊', kcal: 50, protein: 0.5, sodiumMg: 5, fiber: 2.0, carbs: 12 },
      },
    };

    const weeklyVeg = {};
    WEEKDAYS.forEach((day) => {
      const base = createDefaultMenu(plateFormatId);
      const preset = vegPresets[day] || vegPresets['週一'];
      base.title = `素食專用守護餐（${day}）`;
      base.compartments.forEach((c, idx) => {
        const d = preset.dishes[idx];
        if (!d) return;
        c.nameStandard = d.name;
        c.nameSoft = d.name;
        c.nameMinced = `${d.name}（細碎）`;
        c.nameVeg = d.name;
        c.kcal = d.kcal;
        c.carbs = d.carbs;
        c.protein = d.protein;
        c.fiber = d.fiber;
      });
      base.sideDishes.soup = { id: 'soup', label: '今日湯品', ...preset.soup };
      base.sideDishes.fruit = { id: 'fruit', label: '今日水果', ...preset.fruit };
      weeklyVeg[day] = base;
    });
    return weeklyVeg;
  }

  function getInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.seniors) && parsed.dailyMenu) {
          if (!parsed.weeklyMenus) {
            parsed.weeklyMenus = createDefaultWeeklyMenus(parsed.dailyMenu.plateFormat || '4-grid');
            parsed.activeWeekday = parsed.activeWeekday || getDefaultWeekday();
            parsed.weeklyMenus[parsed.activeWeekday] = JSON.parse(JSON.stringify(parsed.dailyMenu));
          }
          if (!parsed.weeklyVegMenus) {
            parsed.weeklyVegMenus = createDefaultWeeklyVegMenus(parsed.dailyMenu.plateFormat || '4-grid');
          }
          if (!parsed.activeMenuTrack) {
            parsed.activeMenuTrack = 'regular';
          }
          if (!Array.isArray(parsed.portionChangeLogs)) {
            parsed.portionChangeLogs = [];
          }
          if (!parsed.syncCode) {
            parsed.syncCode = 'JABA-888';
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('讀取 LocalStorage 失敗，使用預設種子資料', e);
    }

    const activeWeekday = getDefaultWeekday();
    const weeklyMenus = createDefaultWeeklyMenus('4-grid');
    const weeklyVegMenus = createDefaultWeeklyVegMenus('4-grid');
    const initial = {
      activeRole: 'caregiver',
      activeCaregiverTab: 'home',
      activeMenuTrack: 'regular', // 'regular' | 'veg'
      dietitianName: '王雅婷 營養師',
      geminiApiKey: '',
      syncCode: 'JABA-888',
      activeWeekday,
      weeklyMenus,
      weeklyVegMenus,
      portionChangeLogs: [],
      dailyMenu: JSON.parse(JSON.stringify(weeklyMenus[activeWeekday])),
      seniors: createSeedSeniors(),
      lastUpdated: new Date().toISOString(),
    };
    saveState(initial);
    return initial;
  }

  function saveState(state) {
    state.lastUpdated = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('儲存 LocalStorage 失敗', e);
    }
  }

  function resetState() {
    let preservedKey = '';
    let preservedSyncCode = 'JABA-888';
    try {
      const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (prev.geminiApiKey) preservedKey = prev.geminiApiKey;
      if (prev.syncCode) preservedSyncCode = prev.syncCode;
    } catch {
      // ignore
    }
    const activeWeekday = getDefaultWeekday();
    const weeklyMenus = createDefaultWeeklyMenus('4-grid');
    const weeklyVegMenus = createDefaultWeeklyVegMenus('4-grid');
    const fresh = {
      activeRole: 'caregiver',
      activeCaregiverTab: 'home',
      activeMenuTrack: 'regular',
      dietitianName: '王雅婷 營養師',
      geminiApiKey: preservedKey,
      syncCode: preservedSyncCode,
      activeWeekday,
      weeklyMenus,
      weeklyVegMenus,
      portionChangeLogs: [],
      dailyMenu: JSON.parse(JSON.stringify(weeklyMenus[activeWeekday])),
      seniors: createSeedSeniors(),
      lastUpdated: new Date().toISOString(),
    };
    saveState(fresh);
    return fresh;
  }

  function createCustomMenu(customName, slotNames, existingSideDishes) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const compartments = slotNames.map((slotName, idx) => {
      const id = letters[idx] || `C${idx + 1}`;
      const cleanName = String(slotName).trim() || `自訂格 ${idx + 1}`;
      return {
        id,
        label: `${id}（${cleanName}）`,
        shortLabel: cleanName,
        nameStandard: `${cleanName}標準菜色`,
        nameSoft: `${cleanName}（軟質）`,
        nameMinced: `${cleanName}（碎食）`,
        nameVeg: `${cleanName}（素食）`,
        kcal: idx === 0 ? 250 : idx === 1 ? 170 : 60,
        carbs: idx === 0 ? 52 : 8,
        protein: idx === 1 ? 14 : 2.5,
        fiber: idx >= 2 ? 1.8 : 0.5,
      };
    });

    return {
      date: getTodayISO(),
      mealType: '午餐',
      title: customName || '本機構專屬自訂餐盤',
      plateFormat: 'custom',
      customFormatName: customName || '本機構專屬六格餐盤',
      compartments,
      sideDishes: existingSideDishes || createDefaultMenu('4-grid').sideDishes,
    };
  }

  return {
    STORAGE_KEY,
    WEEKDAYS,
    PLATE_FORMATS,
    SPECIAL_TAGS,
    DIETITIAN_QUICK_ACTIONS,
    SAMPLE_IMPORT_SENIORS,
    createDefaultMenu,
    createDefaultWeeklyMenus,
    createDefaultWeeklyVegMenus,
    createCustomMenu,
    getDefaultWeekday,
    getTodayISO,
    getPastDateISO,
    buildHistory,
    getInitialState,
    saveState,
    resetState,
  };
})();
