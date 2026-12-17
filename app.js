/**
 * 聰明吃 Jabaday — 主應用程式邏輯 (Step 2 完整版：三端連動 + AI 雙保險 + 多餐盤)
 */

window.JabadayApp = (() => {
  const Data = window.JabadayData;
  const Utils = window.JabadayUtils;
  const Sync = window.JabadaySync;

  let state = Data.getInitialState();
  let currentFilter = 'all';
  let searchQuery = '';
  let trendRange = 7;
  let selectedTrendSeniorId = state.seniors[0]?.id || null;
  let selectedFamilySeniorId = state.seniors[0]?.id || null;

  let modalContext = {
    seniorId: null,
    effectiveMenu: null,
    activePortionLogId: null,
    photoDataUrl: null,
    isDemoPhoto: false,
    compartments: {},
    soupPct: 100,
    fruitPct: 100,
    tags: [],
    note: '',
    aiAnalyzed: false,
    aiSuggestion: '',
  };

  let customPlateCtx = {
    photoDataUrl: null,
    isDemoPhoto: false,
    slots: [],
  };

  let cateringMenuCtx = {
    photoDataUrl: null,
    isAiEstimated: false,
  };

  let cartContext = {
    feedbackMode: 'audio', // 'audio' | 'vibrate'
    seniorId: null,
    effectiveMenu: null,
    photoDataUrl: null,
    compartments: {},
    soupPct: 100,
    fruitPct: 100,
    aiSuggestion: '',
  };

  const ROLE_LABELS = {
    caregiver: '照服員端',
    dietitian: '營養師端',
    family: '聯絡簿附件',
  };

  const SVG_ICONS = {
    camera: '<svg viewBox="0 0 24 24"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    list: '<svg viewBox="0 0 24 24"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg>',
    utensils: '<svg viewBox="0 0 24 24"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    fileCheck: '<svg viewBox="0 0 24 24"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    trend: '<svg viewBox="0 0 24 24"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
    sunMoon: '<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
  };

  const ROLE_SUBVIEWS = {
    caregiver: [
      { id: 'caregiver-cart', label: '掃描歸檔', icon: SVG_ICONS.camera, elId: 'subviewCaregiverCart' },
      { id: 'caregiver-list', label: '今日清單', icon: SVG_ICONS.list, elId: 'subviewCaregiverList' },
      { id: 'caregiver-alerts', label: '異常補救', icon: SVG_ICONS.alert, elId: 'subviewCaregiverAlerts' },
    ],
    dietitian: [
      { id: 'dietitian-alerts', label: '異常覆核', icon: SVG_ICONS.shield, elId: 'subviewDietitianAlerts' },
      { id: 'dietitian-trends', label: '營養總覽', icon: SVG_ICONS.chart, elId: 'subviewDietitianTrends' },
      { id: 'dietitian-vendor', label: '團膳統計', icon: SVG_ICONS.utensils, elId: 'subviewDietitianVendor' },
      { id: 'dietitian-review', label: '月報審核', icon: SVG_ICONS.fileCheck, elId: 'subviewDietitianReview' },
    ],
    family: [
      { id: 'family-summary', label: '月報摘要', icon: SVG_ICONS.book, elId: 'subviewFamilySummary' },
      { id: 'family-trends', label: '進食趨勢', icon: SVG_ICONS.trend, elId: 'subviewFamilyTrends' },
      { id: 'family-lunch', label: '晚餐建議', icon: SVG_ICONS.sunMoon, elId: 'subviewFamilyLunch' },
    ],
  };

  let activeSubviews = {
    caregiver: 'caregiver-cart',
    dietitian: 'dietitian-alerts',
    family: 'family-summary',
  };

  const els = {};

  function cacheDom() {
    els.rolePills = document.querySelectorAll('.role-pill');
    els.syncCodeInput = document.getElementById('syncCodeInput');
    els.btnApplySyncCode = document.getElementById('btnApplySyncCode');
    els.btnPushSyncNow = document.getElementById('btnPushSyncNow');
    els.btnOpenQrModal = document.getElementById('btnOpenQrModal');
    els.syncCodePopover = document.getElementById('syncCodePopover');
    els.syncStatusBadge = document.getElementById('syncStatusBadge');
    els.qrSyncModal = document.getElementById('qrSyncModal');
    els.btnCloseQrModal = document.getElementById('btnCloseQrModal');
    els.qrSyncImg = document.getElementById('qrSyncImg');
    els.qrSyncUrlText = document.getElementById('qrSyncUrlText');
    els.btnCopyQrUrl = document.getElementById('btnCopyQrUrl');
    els.viewCaregiver = document.getElementById('viewCaregiver');
    els.viewDietitian = document.getElementById('viewDietitian');
    els.viewFamily = document.getElementById('viewFamily');

    // Sidebar & Mobile Drawer
    els.appSidebar = document.getElementById('appSidebar');
    els.sidebarBackdrop = document.getElementById('sidebarBackdrop');
    els.sidebarNavList = document.getElementById('sidebarNavList');
    els.sidebarRoleBadge = document.getElementById('sidebarRoleBadge');
    els.btnDemoRoleSwitch = document.getElementById('btnDemoRoleSwitch');
    els.demoRolePopover = document.getElementById('demoRolePopover');
    els.btnOpenSidebar = document.getElementById('btnOpenSidebar');
    els.mobileTopbarTitle = document.getElementById('mobileTopbarTitle');
    els.btnMobileQr = document.getElementById('btnMobileQr');

    // Subviews
    els.cartViewProgressText = document.getElementById('cartViewProgressText');
    els.cartViewProgressFill = document.getElementById('cartViewProgressFill');
    els.cartRecentList = document.getElementById('cartRecentList');
    els.caregiverAlertsList = document.getElementById('caregiverAlertsList');
    els.dietitianOverviewStats = document.getElementById('dietitianOverviewStats');
    els.dietitianOverviewTrendWrap = document.getElementById('dietitianOverviewTrendWrap');
    els.familyDedicatedTrendsCard = document.getElementById('familyDedicatedTrendsCard');
    els.familyTodayLunchCard = document.getElementById('familyTodayLunchCard');

    els.tabHome = document.getElementById('tabHome');
    els.tabTrends = document.getElementById('tabTrends');
    els.tabMenu = document.getElementById('tabMenu');

    els.todayDateDisplay = document.getElementById('todayDateDisplay');
    els.attendanceFileInput = document.getElementById('attendanceFileInput');
    els.btnImportExcel = document.getElementById('btnImportExcel');
    els.btnOpenCartScanner = document.getElementById('btnOpenCartScanner');

    els.statPresent = document.getElementById('statPresent');
    els.statRecorded = document.getElementById('statRecorded');
    els.statPending = document.getElementById('statPending');
    els.statRedAlert = document.getElementById('statRedAlert');
    els.progressText = document.getElementById('progressText');
    els.progressFill = document.getElementById('progressFill');
    els.progressBar = document.getElementById('progressBar');

    els.filterTabs = document.querySelectorAll('#filterTabs .filter-tab');
    els.countAll = document.getElementById('countAll');
    els.countUnrecorded = document.getElementById('countUnrecorded');
    els.countRecorded = document.getElementById('countRecorded');
    els.countRed = document.getElementById('countRed');
    els.seniorSearchInput = document.getElementById('seniorSearchInput');
    els.seniorsList = document.getElementById('seniorsList');

    els.trendRangeBtns = document.querySelectorAll('#tabTrends [data-range]');
    els.trendSeniorPills = document.getElementById('trendSeniorPills');
    els.trendSeniorSummary = document.getElementById('trendSeniorSummary');
    els.trendChartContainer = document.getElementById('trendChartContainer');

    els.menuDateBadge = document.getElementById('menuDateBadge');
    els.menuSummaryDesc = document.getElementById('menuSummaryDesc');
    els.dailyMenuGrid = document.getElementById('dailyMenuGrid');

    // Dietitian
    els.dietitianNameDisplay = document.getElementById('dietitianNameDisplay');
    els.dietitianPortionLogs = document.getElementById('dietitianPortionLogs');
    els.dietitianRedAlerts = document.getElementById('dietitianRedAlerts');
    els.dietitianAllSeniorsBaseline = document.getElementById('dietitianAllSeniorsBaseline');
    els.dietitianReviewList = document.getElementById('dietitianReviewList');
    els.plateFormatOptions = document.getElementById('plateFormatOptions');
    els.dietitianMenuEditor = document.getElementById('dietitianMenuEditor');
    els.menuFileInput = document.getElementById('menuFileInput');
    els.vegMenuFileInput = document.getElementById('vegMenuFileInput');
    els.btnImportMenu = document.getElementById('btnImportMenu');
    els.btnImportVegMenu = document.getElementById('btnImportVegMenu');
    els.btnSaveMenuSettings = document.getElementById('btnSaveMenuSettings');
    els.menuTrackTabs = document.getElementById('menuTrackTabs');

    // Custom Plate Builder
    els.customPlateBuilderPanel = document.getElementById('customPlateBuilderPanel');
    els.btnCloseCustomPanel = document.getElementById('btnCloseCustomPanel');
    els.customPlateNameInput = document.getElementById('customPlateNameInput');
    els.customPlatePhotoInput = document.getElementById('customPlatePhotoInput');
    els.btnTriggerCustomPhoto = document.getElementById('btnTriggerCustomPhoto');
    els.customPhotoPreviewWrap = document.getElementById('customPhotoPreviewWrap');
    els.customPhotoScanOverlay = document.getElementById('customPhotoScanOverlay');
    els.customPhotoPreviewImg = document.getElementById('customPhotoPreviewImg');
    els.btnParseCustomPlate = document.getElementById('btnParseCustomPlate');
    els.customSlotsResultWrap = document.getElementById('customSlotsResultWrap');
    els.customSlotsGrid = document.getElementById('customSlotsGrid');
    els.btnApplyCustomPlate = document.getElementById('btnApplyCustomPlate');

    // Catering Menu AI
    els.btnOpenCateringMenuAi = document.getElementById('btnOpenCateringMenuAi');
    els.cateringMenuAiPanel = document.getElementById('cateringMenuAiPanel');
    els.btnCloseCateringPanel = document.getElementById('btnCloseCateringPanel');
    els.cateringMenuPhotoInput = document.getElementById('cateringMenuPhotoInput');
    els.btnTriggerCateringPhoto = document.getElementById('btnTriggerCateringPhoto');
    els.cateringPhotoPreviewWrap = document.getElementById('cateringPhotoPreviewWrap');
    els.cateringPhotoScanOverlay = document.getElementById('cateringPhotoScanOverlay');
    els.cateringPhotoPreviewImg = document.getElementById('cateringPhotoPreviewImg');
    els.btnParseCateringMenu = document.getElementById('btnParseCateringMenu');
    els.cateringAiBadge = document.getElementById('cateringAiBadge');
    els.weekdayTabs = document.getElementById('weekdayTabs');
    els.vendorStatsGrid = document.getElementById('vendorStatsGrid');
    els.cateringVendorNotes = document.getElementById('cateringVendorNotes');
    els.btnCopyVendorOrder = document.getElementById('btnCopyVendorOrder');

    // Family
    els.familySeniorSelect = document.getElementById('familySeniorSelect');
    els.familyVerifyBadge = document.getElementById('familyVerifyBadge');
    els.familyReportCard = document.getElementById('familyReportCard');
    els.btnCopyFamilyReport = document.getElementById('btnCopyFamilyReport');
    els.btnPrintFamilyReport = document.getElementById('btnPrintFamilyReport');

    // Modal
    els.recordModal = document.getElementById('recordModal');
    els.modalTitle = document.getElementById('modalTitle');
    els.modalVegAutoBadge = document.getElementById('modalVegAutoBadge');
    els.btnCloseModal = document.getElementById('btnCloseModal');
    els.btnCancelModal = document.getElementById('btnCancelModal');
    els.btnSaveRecord = document.getElementById('btnSaveRecord');
    els.modalBaselineChips = document.getElementById('modalBaselineChips');
    els.modalPortionPills = document.getElementById('modalPortionPills');
    els.modalPortionReasonWrap = document.getElementById('modalPortionReasonWrap');
    els.modalPortionReasonSelect = document.getElementById('modalPortionReasonSelect');
    els.modalMedicalNotes = document.getElementById('modalMedicalNotes');
    els.modalMenuGrid = document.getElementById('modalMenuGrid');
    els.platePhotoInput = document.getElementById('platePhotoInput');
    els.btnTriggerPhoto = document.getElementById('btnTriggerPhoto');
    els.modalMismatchAlert = document.getElementById('modalMismatchAlert');
    els.photoPreviewWrap = document.getElementById('photoPreviewWrap');
    els.photoScanOverlay = document.getElementById('photoScanOverlay');
    els.photoPreviewImg = document.getElementById('photoPreviewImg');
    els.btnRunAI = document.getElementById('btnRunAI');
    els.geminiApiKeyInput = document.getElementById('geminiApiKeyInput');
    els.modalOverallPct = document.getElementById('modalOverallPct');
    els.modalConsumedKcal = document.getElementById('modalConsumedKcal');
    els.modalConsumedProtein = document.getElementById('modalConsumedProtein');
    els.modalConsumedFiber = document.getElementById('modalConsumedFiber');
    els.modalStatusBadge = document.getElementById('modalStatusBadge');
    els.modalSlidersList = document.getElementById('modalSlidersList');
    els.modalSideDishes = document.getElementById('modalSideDishes');
    els.modalAISuggestion = document.getElementById('modalAISuggestion');
    els.modalSpecialTags = document.getElementById('modalSpecialTags');
    els.modalNoteInput = document.getElementById('modalNoteInput');

    // Cart Scanner Modal
    els.cartScanModal = document.getElementById('cartScanModal');
    els.btnCloseCartModal = document.getElementById('btnCloseCartModal');
    els.btnCancelCartModal = document.getElementById('btnCancelCartModal');
    els.cartFeedbackToggle = document.getElementById('cartFeedbackToggle');
    els.cartPhotoInput = document.getElementById('cartPhotoInput');
    els.btnTriggerCartPhoto = document.getElementById('btnTriggerCartPhoto');
    els.btnRunCartAI = document.getElementById('btnRunCartAI');
    els.cartGeminiApiKeyInput = document.getElementById('cartGeminiApiKeyInput');
    els.cartPhotoPreviewWrap = document.getElementById('cartPhotoPreviewWrap');
    els.cartPhotoScanOverlay = document.getElementById('cartPhotoScanOverlay');
    els.cartPhotoPreviewImg = document.getElementById('cartPhotoPreviewImg');
    els.cartMatchBanner = document.getElementById('cartMatchBanner');
    els.cartErrorBanner = document.getElementById('cartErrorBanner');
    els.cartErrorMessage = document.getElementById('cartErrorMessage');
    els.cartManualSeniorSelect = document.getElementById('cartManualSeniorSelect');
    els.btnCartManualAssign = document.getElementById('btnCartManualAssign');
    els.cartResultSection = document.getElementById('cartResultSection');
    els.cartOverallPct = document.getElementById('cartOverallPct');
    els.cartConsumedKcal = document.getElementById('cartConsumedKcal');
    els.cartConsumedProtein = document.getElementById('cartConsumedProtein');
    els.cartStatusBadge = document.getElementById('cartStatusBadge');
    els.cartSlidersList = document.getElementById('cartSlidersList');
    els.cartAISuggestion = document.getElementById('cartAISuggestion');
    els.btnCartSaveRecord = document.getElementById('btnCartSaveRecord');

    els.toastContainer = document.getElementById('toastContainer');
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  // ==================== 角色、側邊欄與單一視圖切換 ====================
  function closeMobileSidebar() {
    els.appSidebar.classList.remove('open');
    els.sidebarBackdrop.classList.add('hidden');
  }

  function renderSidebarMenu() {
    const role = state.activeRole || 'caregiver';
    const items = ROLE_SUBVIEWS[role] || ROLE_SUBVIEWS.caregiver;
    const currentSub = activeSubviews[role] || items[0].id;
    activeSubviews[role] = currentSub;

    els.sidebarNavList.innerHTML = items
      .map((item) => {
        const active = item.id === currentSub ? 'active' : '';
        return `
          <button type="button" class="sidebar-nav-item ${active}" data-subview="${item.id}">
            ${item.icon || ''}
            <span>${item.label}</span>
          </button>
        `;
      })
      .join('');

    const activeItem = items.find((i) => i.id === currentSub) || items[0];
    if (els.mobileTopbarTitle && activeItem) {
      els.mobileTopbarTitle.textContent = activeItem.label;
    }
  }

  function switchSubview(subviewId) {
    const role = state.activeRole || 'caregiver';
    const items = ROLE_SUBVIEWS[role] || ROLE_SUBVIEWS.caregiver;
    const target = items.find((i) => i.id === subviewId) || items[0];
    activeSubviews[role] = target.id;

    items.forEach((item) => {
      const el = document.getElementById(item.elId);
      if (el) el.classList.toggle('hidden', item.id !== target.id);
    });

    renderSidebarMenu();
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (target.id === 'caregiver-cart') renderCartSubview();
    if (target.id === 'caregiver-list') renderDashboard();
    if (target.id === 'caregiver-alerts') {
      renderCaregiverAlertsList();
      renderTrendsTab();
      renderDailyMenuTab();
    }
    if (target.id === 'dietitian-trends') renderDietitianOverview();
    if (target.id === 'family-trends' || target.id === 'family-lunch') renderFamilyView();
  }

  function switchRole(role) {
    state.activeRole = role;
    Data.saveState(state);

    els.rolePills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.role === role);
    });
    if (els.sidebarRoleBadge) {
      els.sidebarRoleBadge.textContent = ROLE_LABELS[role] || '照服員端';
    }
    if (els.demoRolePopover) {
      els.demoRolePopover.classList.add('hidden');
      els.btnDemoRoleSwitch?.setAttribute('aria-expanded', 'false');
    }

    els.viewCaregiver.classList.toggle('hidden', role !== 'caregiver');
    els.viewDietitian.classList.toggle('hidden', role !== 'dietitian');
    els.viewFamily.classList.toggle('hidden', role !== 'family');

    if (role === 'caregiver') {
      renderDashboard();
      renderCartSubview();
      renderCaregiverAlertsList();
      renderTrendsTab();
      renderDailyMenuTab();
    } else if (role === 'dietitian') {
      renderDietitianView();
      renderDietitianOverview();
    } else if (role === 'family') {
      renderFamilyView();
    }

    switchSubview(activeSubviews[role]);
  }

  function switchCaregiverTab(tab) {
    if (tab === 'home') switchSubview('caregiver-list');
    else if (tab === 'trends' || tab === 'menu') switchSubview('caregiver-alerts');
  }

  function renderCartSubview() {
    const stats = getDashboardStats();
    els.cartViewProgressText.textContent = `${stats.completionPct}%（${stats.recordedCount} / ${stats.presentCount} 位）`;
    els.cartViewProgressFill.style.width = `${stats.completionPct}%`;

    const recorded = state.seniors.filter((s) => s.presentToday && s.status !== 'unrecorded');
    if (recorded.length === 0) {
      els.cartRecentList.innerHTML = `<div class="empty-state" style="grid-column:1 / -1;">今日尚無已歸檔紀錄，請點擊上方【📸 回收車自動掃描】開始作業。</div>`;
      return;
    }

    els.cartRecentList.innerHTML = recorded
      .slice(0, 6)
      .map((s) => {
        const meta = Utils.getStatusMeta(s.status);
        return `
          <article class="senior-card ${s.status === 'red' ? 'card-red' : ''}">
            <div class="senior-card-main">
              <div class="avatar-circle ${meta.ringClass}" style="background:${s.avatarBg}; color:${s.avatarText};">${s.name.slice(0, 1)}</div>
              <div class="senior-info">
                <div class="senior-name-row">
                  <h2 class="senior-name">${s.name}</h2>
                  <span class="senior-age">${s.texture} · ${s.portion}</span>
                </div>
                <div class="status-badge ${meta.badgeClass}">● ${meta.label}｜${s.statusSummary}</div>
              </div>
            </div>
            <div class="senior-card-footer">
              <span class="record-time-hint">已於 ${s.todayRecord?.recordedAt || '--:--'} 歸檔</span>
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-record" data-senior-id="${s.id}">✏️ 微調</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderCaregiverAlertsList() {
    const alerts = state.seniors.filter(
      (s) => s.presentToday && (s.status === 'red' || s.status === 'unrecorded' || String(s.portion).includes('半份'))
    );
    if (alerts.length === 0) {
      els.caregiverAlertsList.innerHTML = `<div class="empty-state" style="grid-column:1 / -1;">🎉 目前無紅燈異常、待補拍或半份異動個案！</div>`;
      return;
    }
    els.caregiverAlertsList.innerHTML = alerts
      .map((s) => {
        const meta = Utils.getStatusMeta(s.status);
        return `
          <article class="senior-card ${s.status === 'red' ? 'card-red' : ''}">
            <div class="senior-card-main">
              <div class="avatar-circle ${meta.ringClass}" style="background:${s.avatarBg}; color:${s.avatarText};">${s.name.slice(0, 1)}</div>
              <div class="senior-info">
                <div class="senior-name-row">
                  <h2 class="senior-name">${s.name}</h2>
                  <span class="tag tag-portion">供餐：${s.portion}</span>
                </div>
                <div class="status-badge ${meta.badgeClass}">● ${meta.label}｜${s.statusSummary}</div>
              </div>
            </div>
            <div class="senior-card-footer">
              <span class="record-time-hint">${s.medicalNotes || ''}</span>
              <button type="button" class="btn btn-primary btn-sm" data-action="open-record" data-senior-id="${s.id}">📸 補拍／調整</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderDietitianOverview() {
    const stats = getDashboardStats();
    const recorded = state.seniors.filter((s) => s.presentToday && s.todayRecord);
    const avgPct =
      recorded.length > 0
        ? Math.round(recorded.reduce((acc, s) => acc + (s.todayRecord.overallPct || 0), 0) / recorded.length)
        : 0;

    els.dietitianOverviewStats.innerHTML = `
      <div class="stat-card"><span class="stat-label">今日出席人數</span><span class="stat-value">${stats.presentCount}</span></div>
      <div class="stat-card"><span class="stat-label">已完成紀錄</span><span class="stat-value">${stats.recordedCount}</span></div>
      <div class="stat-card"><span class="stat-label">全院平均進食率</span><span class="stat-value">${avgPct}%</span></div>
      <div class="stat-card stat-alert"><span class="stat-label">紅燈需關注</span><span class="stat-value">${stats.redCount}</span></div>
    `;

    const firstSenior = state.seniors[0];
    if (firstSenior) {
      els.dietitianOverviewTrendWrap.innerHTML = `
        <h3 style="margin:0 0 8px; color:var(--green-deep);">📈 個案近 14 日進食趨勢範例（${firstSenior.name}）</h3>
        <div class="chart-container">${Utils.renderTrendSvgString(firstSenior.history.slice(-14), 220)}</div>
      `;
    }
  }

  // ==================== 照服員端首頁 ====================
  function getDashboardStats() {
    const present = state.seniors.filter((s) => s.presentToday);
    const recorded = present.filter((s) => s.status !== 'unrecorded');
    const pending = present.filter((s) => s.status === 'unrecorded');
    const redAlerts = present.filter((s) => s.status === 'red');
    const pct = present.length > 0 ? Math.round((recorded.length / present.length) * 100) : 0;

    return {
      presentCount: present.length,
      recordedCount: recorded.length,
      pendingCount: pending.length,
      redCount: redAlerts.length,
      completionPct: pct,
    };
  }

  function renderDashboard() {
    els.todayDateDisplay.textContent = Utils.formatTodayDisplay();

    const stats = getDashboardStats();
    els.statPresent.textContent = stats.presentCount;
    els.statRecorded.textContent = stats.recordedCount;
    els.statPending.textContent = stats.pendingCount;
    els.statRedAlert.textContent = stats.redCount;

    els.progressText.textContent = `${stats.completionPct}%（${stats.recordedCount} / ${stats.presentCount} 位）`;
    els.progressFill.style.width = `${stats.completionPct}%`;
    els.progressBar.setAttribute('aria-valuenow', stats.completionPct);

    els.countAll.textContent = stats.presentCount;
    els.countUnrecorded.textContent = stats.pendingCount;
    els.countRecorded.textContent = stats.recordedCount;
    els.countRed.textContent = stats.redCount;

    renderSeniorsList();
  }

  function renderSeniorsList() {
    const present = state.seniors.filter((s) => s.presentToday);
    const filtered = present.filter((s) => {
      if (currentFilter === 'unrecorded' && s.status !== 'unrecorded') return false;
      if (currentFilter === 'recorded' && s.status === 'unrecorded') return false;
      if (currentFilter === 'red' && s.status !== 'red') return false;
      if (searchQuery && !s.name.includes(searchQuery.trim())) return false;
      return true;
    });

    if (filtered.length === 0) {
      els.seniorsList.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          找不到符合條件的長輩資料，請調整篩選條件或搜尋關鍵字。
        </div>
      `;
      return;
    }

    els.seniorsList.innerHTML = filtered
      .map((s) => {
        const meta = Utils.getStatusMeta(s.status);
        const isRecorded = s.status !== 'unrecorded';
        const btnText = isRecorded ? '✏️ 查看／微調' : '📸 拍照紀錄';
        const btnClass = isRecorded ? 'btn-secondary' : 'btn-primary';
        const cardRedClass = s.status === 'red' ? 'card-red' : '';
        const dietClass = Utils.isVegetarianSenior(s) ? 'veg' : '';
        const timeHint =
          isRecorded && s.todayRecord?.recordedAt
            ? `已於 ${s.todayRecord.recordedAt} 紀錄`
            : '今日尚未拍攝托盤';

        return `
          <article class="senior-card ${cardRedClass}" data-senior-id="${s.id}">
            <div class="senior-card-main">
              <div class="avatar-circle ${meta.ringClass}" style="background:${s.avatarBg}; color:${s.avatarText};">
                ${s.name.slice(0, 1)}
              </div>
              <div class="senior-info">
                <div class="senior-name-row">
                  <h2 class="senior-name">${s.name}</h2>
                  <span class="senior-age">${s.age}歲 · ${s.gender}</span>
                </div>
                <div class="tag-row">
                  <span class="tag tag-texture">${s.texture}</span>
                  <span class="tag tag-diet ${dietClass}">${s.dietType}</span>
                  <span class="tag tag-portion">供餐：${s.portion}</span>
                </div>
                <div class="status-badge ${meta.badgeClass}">
                  <span>●</span>
                  <span>${meta.label}｜${s.statusSummary}</span>
                </div>
                ${
                  s.medicalNotes
                    ? `<p class="senior-medical">📝 ${s.denture ? `${s.denture}｜` : ''}${s.medicalNotes}</p>`
                    : ''
                }
              </div>
            </div>
            <div class="senior-card-footer">
              <span class="record-time-hint">${timeHint}</span>
              <button type="button" class="btn ${btnClass} btn-card-action" data-action="open-record" data-senior-id="${s.id}">
                ${btnText}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderModalBaselineAndMenu(senior, effectiveMenu) {
    els.modalBaselineChips.innerHTML = `
      <span class="tag tag-texture">質地：${senior.texture}</span>
      <span class="tag tag-diet ${Utils.isVegetarianSenior(senior) ? 'veg' : ''}">${senior.dietType}</span>
      <span class="tag tag-portion">供餐基準：${senior.portion}</span>
      <span class="tag tag-portion">牙口：${senior.denture || '一般'}</span>
    `;

    // 同步份量膠囊按鈕狀態
    const curPortion = senior.portion || '全份';
    els.modalPortionPills.querySelectorAll('[data-modal-portion]').forEach((btn) => {
      btn.classList.toggle('active', curPortion.includes(btn.dataset.modalPortion));
    });
    els.modalPortionReasonWrap.classList.toggle('hidden', curPortion !== '半份');

    els.modalMedicalNotes.textContent = senior.medicalNotes
      ? `醫囑與照護提醒：${senior.medicalNotes}`
      : '無特殊飲食醫囑';

    const mult = Utils.getPortionMultiplier(senior);
    const fmtName =
      effectiveMenu.plateFormat === 'custom'
        ? effectiveMenu.customFormatName || '自訂機構餐盤'
        : Data.PLATE_FORMATS[effectiveMenu.plateFormat]?.name || '標準餐盤';

    els.modalMenuGrid.innerHTML = effectiveMenu.compartments
      .map((c) => {
        const itemName = Utils.getMenuItemName(c, senior);
        const eggWarn = c.eggExcluded
          ? `<div class="vegan-egg-warn">⚠️ 全素者排除蛋類（原：${c.originalEggName}，改以清炒時蔬估算）</div>`
          : '';
        return `
          <div class="menu-mini-item">
            <strong>${c.label}</strong>
            <span>${itemName}</span>
            ${eggWarn}
            <div style="color:var(--text-light); font-size:0.78rem;">基準 ${Math.round(c.kcal * mult)} kcal</div>
          </div>
        `;
      })
      .join('') +
      `
        <div class="menu-mini-item">
          <strong>附餐（${fmtName}）</strong>
          <span>${effectiveMenu.sideDishes.soup.name} ＋ ${effectiveMenu.sideDishes.fruit.name}</span>
          ${effectiveMenu.sideDishes.soup.eggExcluded ? `<div class="vegan-egg-warn">⚠️ 全素者排除蛋類（湯品改以清湯估算）</div>` : ''}
          <div style="color:var(--text-light); font-size:0.78rem;">基準 ${Math.round((effectiveMenu.sideDishes.soup.kcal + effectiveMenu.sideDishes.fruit.kcal) * mult)} kcal</div>
        </div>
      `;
  }

  // ==================== Modal：單張俯拍紀錄與 AI 視覺助手 ====================
  function openRecordModal(seniorId) {
    const senior = state.seniors.find((s) => s.id === seniorId);
    if (!senior) return;

    const effectiveMenu = Utils.getEffectiveMenuForSenior(senior, state);
    const existing = senior.todayRecord;
    const defaultComps = {};
    effectiveMenu.compartments.forEach((c) => {
      defaultComps[c.id] = existing?.compartments?.[c.id] ?? 80;
    });

    modalContext = {
      seniorId: senior.id,
      effectiveMenu,
      activePortionLogId: null,
      photoDataUrl: existing?.photoDataUrl || null,
      isDemoPhoto: false,
      compartments: defaultComps,
      soupPct: existing?.soupPct ?? 100,
      fruitPct: existing?.fruitPct ?? 100,
      tags: existing?.tags ? [...existing.tags] : [],
      note: existing?.note || '',
      aiAnalyzed: Boolean(existing?.aiAnalyzed),
      aiSuggestion: existing?.aiSuggestion || '',
    };

    els.modalTitle.textContent = `📸 ${senior.name} — 托盤俯拍與營養紀錄`;
    els.geminiApiKeyInput.value = state.geminiApiKey || '';
    els.modalVegAutoBadge.classList.toggle('hidden', !effectiveMenu._isVegMenu);
    els.modalMismatchAlert.classList.add('hidden');
    els.btnSaveRecord.disabled = false;

    renderModalBaselineAndMenu(senior, effectiveMenu);

    if (modalContext.photoDataUrl) {
      els.photoPreviewImg.src = modalContext.photoDataUrl;
      els.photoPreviewWrap.classList.remove('hidden');
    } else {
      els.photoPreviewImg.src = '';
      els.photoPreviewWrap.classList.add('hidden');
    }
    els.photoScanOverlay.classList.add('hidden');
    els.platePhotoInput.value = '';

    renderModalSliders(senior);
    renderModalSideDishes();
    updateModalMetrics(senior);
    renderModalSpecialTags();
    els.modalNoteInput.value = modalContext.note;

    els.recordModal.classList.remove('hidden');
  }

  function closeRecordModal() {
    els.recordModal.classList.add('hidden');
  }

  function renderModalSliders(senior) {
    const menu = modalContext.effectiveMenu || state.dailyMenu;
    els.modalSlidersList.innerHTML = menu.compartments
      .map((c) => {
        const val = modalContext.compartments[c.id] ?? 80;
        const itemName = Utils.getMenuItemName(c, senior);
        const eggWarn = c.eggExcluded
          ? `<div class="vegan-egg-warn">⚠️ 全素者排除蛋類（自動改以清炒時蔬/清湯基準估算）</div>`
          : '';
        return `
          <div class="slider-row">
            <div class="slider-label-row">
              <span>${c.label}：${itemName}</span>
              <span class="slider-pct" id="sliderPct_${c.id}">${val}%</span>
            </div>
            ${eggWarn}
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value="${val}"
              class="intake-slider"
              data-comp-id="${c.id}"
            />
          </div>
        `;
      })
      .join('');
  }

  function renderModalSideDishes() {
    const menu = modalContext.effectiveMenu || state.dailyMenu;
    const soup = menu.sideDishes.soup;
    const fruit = menu.sideDishes.fruit;

    const renderGroup = (key, dish, currentVal) => `
      <div class="side-dish-row">
        <div class="side-dish-header">
          <span>${dish.label}：${dish.name}（基準 ${dish.kcal} kcal${dish.sodiumMg ? ` · 鈉 ${dish.sodiumMg}mg` : ''}）</span>
          <span>目前：${currentVal}%</span>
        </div>
        ${dish.eggExcluded ? `<div class="vegan-egg-warn" style="margin-bottom:6px;">⚠️ 全素者排除蛋類（自動改以清炒時蔬/清湯基準估算）</div>` : ''}
        <div class="side-dish-btns">
          <button type="button" class="side-btn ${currentVal === 100 ? 'active' : ''}" data-side="${key}" data-val="100">
            全部吃完 100%
          </button>
          <button type="button" class="side-btn ${currentVal === 50 ? 'active' : ''}" data-side="${key}" data-val="50">
            吃一半 50%
          </button>
          <button type="button" class="side-btn ${currentVal === 0 ? 'active' : ''}" data-side="${key}" data-val="0">
            未食用 0%
          </button>
        </div>
      </div>
    `;

    els.modalSideDishes.innerHTML =
      renderGroup('soup', soup, modalContext.soupPct) +
      renderGroup('fruit', fruit, modalContext.fruitPct);
  }

  function updateModalMetrics(senior) {
    const menu = modalContext.effectiveMenu || state.dailyMenu;
    const nutrition = Utils.calculateNutrition(
      modalContext.compartments,
      senior,
      menu,
      modalContext.soupPct,
      modalContext.fruitPct
    );
    const status = Utils.determineStatus(nutrition.overallPct);
    const meta = Utils.getStatusMeta(status);

    els.modalOverallPct.textContent = `${nutrition.overallPct}%`;
    els.modalConsumedKcal.textContent = `${nutrition.consumedKcal} / ${nutrition.baseKcal} kcal`;
    els.modalConsumedProtein.textContent = `${nutrition.consumedProtein}g`;
    els.modalConsumedFiber.textContent = `${nutrition.consumedFiber}g`;

    els.modalStatusBadge.className = `status-badge ${meta.badgeClass}`;
    els.modalStatusBadge.textContent = `● ${meta.label}（${nutrition.overallPct}%）`;

    const suggestion = Utils.generateSuggestion(
      senior,
      modalContext.compartments,
      nutrition,
      status,
      modalContext.soupPct,
      modalContext.fruitPct
    );
    modalContext.aiSuggestion = suggestion;
    els.modalAISuggestion.textContent = `💡 ${suggestion}`;
  }

  function renderModalSpecialTags() {
    els.modalSpecialTags.innerHTML = Data.SPECIAL_TAGS.map((tag) => {
      const checked = modalContext.tags.includes(tag);
      return `
        <button type="button" class="tag-checkbox ${checked ? 'checked' : ''}" data-tag="${tag}">
          ${checked ? '✓ ' : ''}${tag}
        </button>
      `;
    }).join('');
  }

  async function handleRunAI() {
    const senior = state.seniors.find((s) => s.id === modalContext.seniorId);
    if (!senior) return;

    const apiKey = els.geminiApiKeyInput.value.trim();
    state.geminiApiKey = apiKey;
    Data.saveState(state);

    const menu = modalContext.effectiveMenu || state.dailyMenu;
    if (!modalContext.photoDataUrl) {
      modalContext.photoDataUrl = Utils.createSamplePlateDataUrl(senior, menu);
      modalContext.isDemoPhoto = true;
      els.photoPreviewImg.src = modalContext.photoDataUrl;
      els.photoPreviewWrap.classList.remove('hidden');
    }

    const origText = els.btnRunAI.textContent;
    els.btnRunAI.disabled = true;
    els.btnRunAI.textContent = '⏳ AI 視覺辨識中...';
    els.photoScanOverlay.classList.remove('hidden');
    els.modalStatusBadge.className = 'status-badge badge-gray';
    els.modalStatusBadge.textContent = '⏳ AI 辨識中，請稍候...';
    els.modalAISuggestion.textContent = '⏳ 正在將壓縮後的餐盤照片送交 AI 分析，完成後將自動更新上方比例與建議...';

    let result;
    try {
      if (apiKey && !modalContext.isDemoPhoto) {
        result = await Utils.runGeminiVisionAI(apiKey, modalContext.photoDataUrl, senior, menu);
        if (result.detectedName) {
          const detectedSenior = state.seniors.find(
            (s) => s.id !== senior.id && (result.detectedName.includes(s.name) || s.name.includes(result.detectedName))
          );
          if (detectedSenior) {
            triggerNameplateMismatch(senior, detectedSenior);
          }
        }
        showToast(`✨ Gemini Vision 辨識完成！`);
      } else {
        result = await Utils.runSimulatedAI(senior, menu);
        showToast(`✨ Demo 智慧辨識完成！已配對「${result.matchedName}」L 型名牌`);
      }
    } catch (err) {
      console.warn('Gemini API 呼叫失敗，切換至 Demo 雙保險模式：', err);
      result = await Utils.runSimulatedAI(senior, menu);
      showToast(`⚠️ API 連線異常（${err.message}），已切換 Demo 雙保險模式`);
    }

    modalContext.compartments = { ...result.compartments };
    modalContext.soupPct = result.soupPct;
    modalContext.fruitPct = result.fruitPct;
    modalContext.aiAnalyzed = true;
    modalContext.aiSuggestion = result.aiSuggestion;

    renderModalSliders(senior);
    renderModalSideDishes();
    updateModalMetrics(senior);
    els.modalAISuggestion.textContent = `💡 ${result.aiSuggestion}`;

    els.photoScanOverlay.classList.add('hidden');
    els.btnRunAI.disabled = false;
    els.btnRunAI.textContent = origText;
  }

  function handleSaveRecord() {
    const senior = state.seniors.find((s) => s.id === modalContext.seniorId);
    if (!senior) return;

    const menu = modalContext.effectiveMenu || state.dailyMenu;
    const nutrition = Utils.calculateNutrition(
      modalContext.compartments,
      senior,
      menu,
      modalContext.soupPct,
      modalContext.fruitPct
    );
    const status = Utils.determineStatus(nutrition.overallPct);
    const meta = Utils.getStatusMeta(status);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    senior.status = status;
    senior.statusSummary =
      status === 'green'
        ? `進食正常（${nutrition.overallPct}%）`
        : status === 'yellow'
        ? `輕微波動（${nutrition.overallPct}%）`
        : `進食偏低（${nutrition.overallPct}%），需關注`;

    senior.todayRecord = {
      recordedAt: timeStr,
      photoDataUrl: modalContext.photoDataUrl,
      aiAnalyzed: modalContext.aiAnalyzed,
      compartments: { ...modalContext.compartments },
      soupPct: modalContext.soupPct,
      fruitPct: modalContext.fruitPct,
      overallPct: nutrition.overallPct,
      consumedKcal: nutrition.consumedKcal,
      consumedProtein: nutrition.consumedProtein,
      consumedCarbs: nutrition.consumedCarbs,
      consumedFiber: nutrition.consumedFiber,
      tags: [...modalContext.tags],
      note: els.modalNoteInput.value.trim(),
      aiSuggestion: modalContext.aiSuggestion,
    };

    // 連動建立或更新「待營養師審核報告」
    senior.dietitianReview = senior.dietitianReview || {
      reviewStatus: 'pending',
      urgent: false,
      verifiedAt: null,
      verifiedBy: '',
      aiDraft: '',
      quickOrders: [],
    };
    senior.dietitianReview.reviewStatus = 'pending';
    senior.dietitianReview.urgent = status === 'red';
    senior.dietitianReview.aiDraft =
      `${senior.name}今日午餐整體進食 ${nutrition.overallPct}%（熱量 ${nutrition.consumedKcal} kcal、蛋白質 ${nutrition.consumedProtein}g、纖維 ${nutrition.consumedFiber}g）。${modalContext.aiSuggestion}`;

    // 更新今日趨勢點
    const todayISO = Data.getTodayISO();
    const existingPoint = senior.history.find((h) => h.date === todayISO);
    if (existingPoint) {
      existingPoint.overallPct = nutrition.overallPct;
      existingPoint.calories = nutrition.consumedKcal;
      existingPoint.protein = nutrition.consumedProtein;
    } else {
      senior.history.push({
        date: todayISO,
        overallPct: nutrition.overallPct,
        calories: nutrition.consumedKcal,
        protein: nutrition.consumedProtein,
      });
    }

    Data.saveState(state);
    Sync?.publishUpdate(state, `照服員紀錄：${senior.name}`);
    closeRecordModal();
    renderDashboard();
    showToast(`✅ 已儲存 ${senior.name} 今日紀錄，並同步送交營養師審核！`);
  }

  // ==================== 照服員端：長期趨勢 & 今日菜單 ====================
  function renderTrendsTab() {
    if (!selectedTrendSeniorId || !state.seniors.some((s) => s.id === selectedTrendSeniorId)) {
      selectedTrendSeniorId = state.seniors[0]?.id;
    }

    els.trendSeniorPills.innerHTML = state.seniors
      .map((s) => {
        const active = s.id === selectedTrendSeniorId ? 'active' : '';
        return `<button type="button" class="filter-tab ${active}" data-trend-senior="${s.id}">${s.name}</button>`;
      })
      .join('');

    const senior = state.seniors.find((s) => s.id === selectedTrendSeniorId);
    if (!senior) return;

    const sliceData = senior.history.slice(-trendRange);
    const avgPct =
      sliceData.length > 0
        ? Math.round(sliceData.reduce((acc, p) => acc + p.overallPct, 0) / sliceData.length)
        : 0;
    const latest = sliceData[sliceData.length - 1];
    const meta = Utils.getStatusMeta(senior.status);

    els.trendSeniorSummary.innerHTML = `
      <div class="ai-metrics">
        <span>個案：<strong>${senior.name}</strong>（${senior.texture} · ${senior.dietType}）</span>
        <span>近 ${trendRange} 日平均進食：<strong>${avgPct}%</strong></span>
        <span>最近一次：<strong>${latest ? `${latest.overallPct}%` : '尚無'}</strong></span>
      </div>
      <span class="status-badge ${meta.badgeClass}">● ${meta.label}</span>
    `;

    els.trendChartContainer.innerHTML = Utils.renderTrendSvgString(sliceData, 260);
  }

  function renderDailyMenuTab() {
    const fmtName =
      state.dailyMenu.plateFormat === 'custom'
        ? state.dailyMenu.customFormatName || '自訂機構餐盤'
        : (Data.PLATE_FORMATS[state.dailyMenu.plateFormat] || Data.PLATE_FORMATS['4-grid']).name;
    els.menuDateBadge.textContent = `${Utils.formatTodayDisplay()}｜${fmtName}`;

    const mainKcal = state.dailyMenu.compartments.reduce((s, c) => s + Number(c.kcal || 0), 0);
    const soup = state.dailyMenu.sideDishes.soup;
    const fruit = state.dailyMenu.sideDishes.fruit;
    const totalKcal = mainKcal + soup.kcal + fruit.kcal;

    els.menuSummaryDesc.innerHTML = `目前餐具格式：<strong>${fmtName}</strong>。全份基準總熱量（含附餐）：<strong>${totalKcal} kcal</strong>。系統會依長輩「葷／素」、「軟質／碎食」與「全份／半份」自動換算基準。`;

    const mainCards = state.dailyMenu.compartments
      .map(
        (c) => `
          <article class="menu-plate-card">
            <h3>${c.label}</h3>
            <p style="margin: 0 0 8px; font-weight: 700; color: var(--text-main);">
              葷食標準：${c.nameStandard}<br/>
              軟質／碎食：${c.nameSoft} / ${c.nameMinced}<br/>
              素食替代：${c.nameVeg}
            </p>
            <div class="tag-row" style="margin-bottom:0;">
              <span class="tag tag-texture">熱量 ${c.kcal} kcal</span>
              <span class="tag tag-portion">蛋白質 ${c.protein}g</span>
              <span class="tag tag-portion">纖維 ${c.fiber}g</span>
            </div>
          </article>
        `
      )
      .join('');

    const sideCards = `
      <article class="menu-plate-card">
        <h3>🍲 ${soup.label}：${soup.name}</h3>
        <div class="tag-row" style="margin-bottom:0;">
          <span class="tag tag-texture">熱量 ${soup.kcal} kcal</span>
          <span class="tag tag-portion">蛋白質 ${soup.protein}g</span>
          <span class="tag tag-portion">鈉 ${soup.sodiumMg}mg</span>
        </div>
      </article>
      <article class="menu-plate-card">
        <h3>🍈 ${fruit.label}：${fruit.name}</h3>
        <div class="tag-row" style="margin-bottom:0;">
          <span class="tag tag-texture">熱量 ${fruit.kcal} kcal</span>
          <span class="tag tag-portion">膳食纖維 ${fruit.fiber}g</span>
        </div>
      </article>
    `;

    els.dailyMenuGrid.innerHTML = mainCards + sideCards;
  }

  // ==================== 視角 2：營養師端 ====================
  function getDietitianEditingMenu() {
    const day = state.activeWeekday || '週一';
    const isVegTrack = state.activeMenuTrack === 'veg';
    if (isVegTrack) {
      if (!state.weeklyVegMenus) {
        state.weeklyVegMenus = Data.createDefaultWeeklyVegMenus(state.dailyMenu.plateFormat || '4-grid');
      }
      return state.weeklyVegMenus[day];
    }
    if (!state.weeklyMenus) {
      state.weeklyMenus = Data.createDefaultWeeklyMenus(state.dailyMenu.plateFormat || '4-grid');
    }
    return state.weeklyMenus[day];
  }

  function renderSeniorPortionTextureControls(senior) {
    const curPortion = senior.portion || '全份';
    const curTexture =
      senior.texture === '一般餐' ? '一般質地' : senior.texture === '碎食餐' ? '細碎餐' : senior.texture || '一般質地';

    const portionOptions = [
      { val: '大份', label: '大份 (1.2x)' },
      { val: '全份', label: '全份 (1.0x)' },
      { val: '半份', label: '半份 (0.5x)' },
    ];
    const textureOptions = [
      { val: '一般質地', label: '一般質地' },
      { val: '軟質餐', label: '軟質餐' },
      { val: '細碎餐', label: '細碎餐' },
      { val: '泥狀餐', label: '泥狀餐' },
    ];

    const halfWarn =
      curPortion === '半份'
        ? `<div class="half-portion-warn">⚠️ 已調降為半份基準，建議於下午茶時段搭配高蛋白營養補充品以維持每日總熱量</div>`
        : '';

    return `
      <div class="diet-adjust-controls">
        <label style="font-size:0.84rem; font-weight:800; color:var(--green-deep);">
          (a) 供餐份量基準
          <select class="diet-adjust-select" data-adjust-portion="${senior.id}">
            ${portionOptions
              .map((o) => `<option value="${o.val}" ${curPortion.includes(o.val) ? 'selected' : ''}>${o.label}</option>`)
              .join('')}
          </select>
        </label>
        <label style="font-size:0.84rem; font-weight:800; color:var(--green-deep);">
          (b) 餐食質地醫囑
          <select class="diet-adjust-select" data-adjust-texture="${senior.id}">
            ${textureOptions
              .map((o) => `<option value="${o.val}" ${curTexture === o.val ? 'selected' : ''}>${o.label}</option>`)
              .join('')}
          </select>
        </label>
      </div>
      ${halfWarn}
    `;
  }

  function renderDietitianView() {
    els.dietitianNameDisplay.textContent = state.dietitianName || '王雅婷 營養師';
    const editingMenu = getDietitianEditingMenu();
    const isVegTrack = state.activeMenuTrack === 'veg';

    if (els.menuTrackTabs) {
      els.menuTrackTabs.querySelectorAll('[data-track]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.track === (isVegTrack ? 'veg' : 'regular'));
      });
    }

    // 0. 現場供餐份量異動覆核提示
    const logs = state.portionChangeLogs || [];
    if (logs.length === 0) {
      els.dietitianPortionLogs.innerHTML = '';
    } else {
      els.dietitianPortionLogs.innerHTML = logs
        .slice()
        .reverse()
        .map((log) => {
          const isRev = Boolean(log.reviewedByDietitian);
          return `
            <div class="portion-log-card ${isRev ? 'reviewed' : ''}">
              <div style="font-size:0.95rem; font-weight:700; color:var(--text-main);">
                📋 <strong>現場份量異動：</strong>${log.seniorName} 已調整為
                <strong style="color:${log.toPortion === '半份' ? 'var(--status-red)' : 'var(--green-deep)'};">【${log.toPortion}】</strong>
                <span style="color:var(--text-muted); font-size:0.88rem;">（原：${log.fromPortion}｜原因：${log.reason}｜${log.changedAt}）</span>
              </div>
              ${
                isRev
                  ? `<span class="status-badge badge-green" style="margin-bottom:0;">✅ 營養師已覆核確認（${log.reviewedAt}）</span>`
                  : `<button type="button" class="btn btn-primary btn-sm" data-action="review-portion-log" data-log-id="${log.id}">✅ 營養師已覆核確認</button>`
              }
            </div>
          `;
        })
        .join('');
    }

    // 1. 紅燈異常優先關注區
    const redSeniors = state.seniors.filter((s) => s.status === 'red');
    if (redSeniors.length === 0) {
      els.dietitianRedAlerts.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          🎉 目前無紅燈異常長輩，所有已紀錄個案進食狀況穩定！
        </div>
      `;
    } else {
      els.dietitianRedAlerts.innerHTML = redSeniors
        .map((s) => {
          const chartSvg = Utils.renderTrendSvgString(s.history.slice(-7), 190);
          const note = s.todayRecord?.note || '尚無照服員備註';
          return `
            <article class="dietitian-alert-card">
              <div class="senior-name-row" style="justify-content:space-between;">
                <div>
                  <h3 style="margin:0; color:var(--status-red); font-size:1.2rem;">🚨 ${s.name}（${s.age}歲 · ${s.gender}）</h3>
                  <div class="tag-row" style="margin-top:6px;">
                    <span class="tag tag-diet veg">${s.dietType}</span>
                    <span class="tag tag-texture">${s.texture}</span>
                    <span class="tag tag-portion">${s.denture}</span>
                    <span class="tag tag-portion">${s.medicalNotes}</span>
                  </div>
                </div>
                <span class="status-badge badge-red">${s.statusSummary}</span>
              </div>

              <div class="chart-container">${chartSvg}</div>

              <p style="margin:0; font-size:0.92rem; color:var(--text-muted); font-weight:600;">
                📋 <strong>照服員今日備註：</strong>${note}
              </p>

              ${renderSeniorPortionTextureControls(s)}

              <div>
                <div style="font-size:0.9rem; font-weight:800; color:var(--green-deep); margin-bottom:6px;">
                  ⚡ 營養師照護與質地調整指令：
                </div>
                <div class="quick-orders-row">
                  ${Data.DIETITIAN_QUICK_ACTIONS.map(
                    (cmd) => `
                      <button
                        type="button"
                        class="btn-quick-order"
                        data-action="dietitian-quick-order"
                        data-senior-id="${s.id}"
                        data-cmd="${cmd}"
                      >
                        ＋ ${cmd}
                      </button>
                    `
                  ).join('')}
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // 1.5 可展開：全院個案供餐基準列表
    els.dietitianAllSeniorsBaseline.innerHTML = state.seniors
      .map((s) => {
        const meta = Utils.getStatusMeta(s.status);
        return `
          <article class="baseline-adjust-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <div>
                <strong style="font-size:1.05rem; color:var(--green-deep);">${s.name}</strong>
                <span style="font-size:0.85rem; color:var(--text-light); margin-left:6px;">${s.age}歲 · ${s.dietType}</span>
              </div>
              <span class="status-badge ${meta.badgeClass}" style="margin-bottom:0; font-size:0.8rem;">${meta.label}</span>
            </div>
            ${renderSeniorPortionTextureControls(s)}
          </article>
        `;
      })
      .join('');

    // 2. 報告審核與微調核發
    els.dietitianReviewList.innerHTML = state.seniors
      .map((s) => {
        const rev = s.dietitianReview || {
          reviewStatus: 'pending',
          urgent: s.status === 'red',
          aiDraft: `${s.name}本月整體進食狀況穩定。`,
        };
        const isVerified = rev.reviewStatus === 'verified';
        const badge = isVerified
          ? `<span class="status-badge badge-green">✅ 已核發（${rev.verifiedBy || '王雅婷 營養師'} · ${rev.verifiedAt || ''}）</span>`
          : `<span class="status-badge ${rev.urgent ? 'badge-red' : 'badge-yellow'}">⏳ 待營養師審核${rev.urgent ? '（急件）' : ''}</span>`;

        return `
          <article class="review-card" data-review-senior="${s.id}">
            <div class="review-card-header">
              <div>
                <strong style="font-size:1.1rem; color:var(--green-deep);">${s.name}</strong>
                <span style="color:var(--text-light); font-size:0.9rem; margin-left:8px;">
                  ${s.texture} · ${s.dietType} · 本月出席 ${s.monthlyAttendance || 18} 天
                </span>
              </div>
              ${badge}
            </div>
            <textarea
              class="review-textarea"
              data-draft-senior="${s.id}"
              aria-label="${s.name} 營養師月報建議"
            >${rev.aiDraft || ''}</textarea>
            <div style="display:flex; justify-content:flex-end;">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-action="verify-report"
                data-senior-id="${s.id}"
              >
                ✅ 確認核發並同步至聯絡簿
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    // 3. 機構餐具格式與菜單編輯（含第 4 張自訂機構餐盤卡片）
    const defaultCards = Object.values(Data.PLATE_FORMATS)
      .map((fmt) => {
        const active = state.dailyMenu.plateFormat === fmt.id ? 'active' : '';
        return `
          <button type="button" class="plate-format-card ${active}" data-plate-format="${fmt.id}">
            <strong style="display:block; color:var(--green-deep); font-size:1rem; margin-bottom:4px;">
              ${active ? '✓ ' : ''}${fmt.name}
            </strong>
            <span style="font-size:0.86rem; color:var(--text-muted);">${fmt.description}</span>
          </button>
        `;
      })
      .join('');

    const isCustomActive = state.dailyMenu.plateFormat === 'custom';
    const customCardTitle = isCustomActive
      ? `✓ ${state.dailyMenu.customFormatName || '自訂機構餐盤'}（${state.dailyMenu.compartments.length}格）`
      : '➕ 自訂機構餐盤';
    const customCard = `
      <button type="button" class="plate-format-card custom-card ${isCustomActive ? 'active' : ''}" data-plate-format="custom">
        <strong style="display:block; color:var(--green-deep); font-size:1rem; margin-bottom:4px;">
          ${customCardTitle}
        </strong>
        <span style="font-size:0.86rem; color:var(--text-muted);">支援上傳自家空盤或標準餐照，由 AI 自動建立格數模板</span>
      </button>
    `;

    els.plateFormatOptions.innerHTML = defaultCards + customCard;

    const compEditors = editingMenu.compartments
      .map(
        (c, idx) => `
          <div class="menu-edit-item" data-edit-comp="${idx}">
            <strong style="color:var(--green-deep);">${c.label}${isVegTrack ? '（素食專用）' : ''}</strong>
            <label style="font-size:0.82rem; font-weight:700;">${isVegTrack ? '素食專用菜色名稱' : '葷食標準菜色'}
              <div class="input-with-ai">
                <input type="text" class="menu-input" data-field="nameStandard" value="${isVegTrack ? c.nameVeg || c.nameStandard : c.nameStandard}" />
                <button type="button" class="btn-ai-est" data-action="ai-est-comp" data-comp-idx="${idx}">✨ AI 估算</button>
              </div>
            </label>
            <label style="font-size:0.82rem; font-weight:700;">${isVegTrack ? '軟質／碎食備註菜名' : '素食替代菜色'}
              <input type="text" class="menu-input" data-field="nameVeg" value="${c.nameVeg}" />
            </label>
            <div class="menu-edit-row">
              <label style="font-size:0.82rem; font-weight:700;">熱量 (kcal)
                <input type="number" class="menu-input" data-field="kcal" value="${c.kcal}" />
              </label>
              <label style="font-size:0.82rem; font-weight:700;">蛋白質 (g)
                <input type="number" step="0.5" class="menu-input" data-field="protein" value="${c.protein}" />
              </label>
            </div>
          </div>
        `
      )
      .join('');

    const soup = editingMenu.sideDishes.soup;
    const fruit = editingMenu.sideDishes.fruit;
    const sideEditors = `
      <div class="menu-edit-item" data-edit-side="soup">
        <strong style="color:var(--green-deep);">🍲 附餐：${soup.label}</strong>
        <label style="font-size:0.82rem; font-weight:700;">湯品名稱
          <div class="input-with-ai">
            <input type="text" class="menu-input" data-side-field="name" value="${soup.name}" />
            <button type="button" class="btn-ai-est" data-action="ai-est-side" data-side-key="soup">✨ AI 估算</button>
          </div>
        </label>
        <div class="menu-edit-row">
          <label style="font-size:0.82rem; font-weight:700;">熱量 (kcal)
            <input type="number" class="menu-input" data-side-field="kcal" value="${soup.kcal}" />
          </label>
          <label style="font-size:0.82rem; font-weight:700;">鈉含量 (mg)
            <input type="number" class="menu-input" data-side-field="sodiumMg" value="${soup.sodiumMg}" />
          </label>
        </div>
      </div>
      <div class="menu-edit-item" data-edit-side="fruit">
        <strong style="color:var(--green-deep);">🍈 附餐：${fruit.label}</strong>
        <label style="font-size:0.82rem; font-weight:700;">水果名稱
          <div class="input-with-ai">
            <input type="text" class="menu-input" data-side-field="name" value="${fruit.name}" />
            <button type="button" class="btn-ai-est" data-action="ai-est-side" data-side-key="fruit">✨ AI 估算</button>
          </div>
        </label>
        <div class="menu-edit-row">
          <label style="font-size:0.82rem; font-weight:700;">熱量 (kcal)
            <input type="number" class="menu-input" data-side-field="kcal" value="${fruit.kcal}" />
          </label>
          <label style="font-size:0.82rem; font-weight:700;">膳食纖維 (g)
            <input type="number" step="0.5" class="menu-input" data-side-field="fiber" value="${fruit.fiber}" />
          </label>
        </div>
      </div>
    `;

    els.cateringAiBadge.classList.toggle('hidden', !cateringMenuCtx.isAiEstimated);

    const activeDay = state.activeWeekday || '週一';
    els.weekdayTabs.innerHTML = Data.WEEKDAYS.map((day) => {
      const active = day === activeDay ? 'active' : '';
      return `<button type="button" class="weekday-tab ${active}" data-weekday="${day}" role="tab" aria-selected="${day === activeDay}">${day}</button>`;
    }).join('');

    els.dietitianMenuEditor.innerHTML = compEditors + sideEditors;
    renderVendorStats();
  }

  // 任務三：計算並渲染外包團膳廠商訂餐統計
  function computeVendorStats() {
    const present = state.seniors.filter((s) => s.presentToday);
    const dietCounts = { 一般葷食: 0, 蛋奶素: 0, 全素: 0 };
    const textureCounts = { 一般質地: 0, 軟質餐: 0, 細碎餐: 0, 泥狀餐: 0 };
    const portionCounts = { 大份: 0, 全份: 0, 半份: 0 };

    present.forEach((s) => {
      const dt = String(s.dietType || '');
      if (dt.includes('全素')) dietCounts['全素']++;
      else if (dt.includes('素')) dietCounts['蛋奶素']++;
      else dietCounts['一般葷食']++;

      const tx = String(s.texture || '');
      if (tx.includes('泥')) textureCounts['泥狀餐']++;
      else if (tx.includes('碎')) textureCounts['細碎餐']++;
      else if (tx.includes('軟')) textureCounts['軟質餐']++;
      else textureCounts['一般質地']++;

      const pt = String(s.portion || '');
      if (pt.includes('大份')) portionCounts['大份']++;
      else if (pt.includes('半份')) portionCounts['半份']++;
      else portionCounts['全份']++;
    });

    return { total: present.length, dietCounts, textureCounts, portionCounts };
  }

  function renderVendorStats() {
    const stats = computeVendorStats();
    const renderBadges = (obj, cls) =>
      Object.entries(obj)
        .map(([k, v]) => `<span class="tag ${cls}">${k}（<strong>${v}</strong> 份）</span>`)
        .join('');

    els.vendorStatsGrid.innerHTML = `
      <div class="vendor-stat-box">
        <h4>🍱 餐別統計（共 ${stats.total} 份）</h4>
        <div class="vendor-badges-wrap">${renderBadges(stats.dietCounts, 'tag-diet veg')}</div>
      </div>
      <div class="vendor-stat-box">
        <h4>🥢 質地統計</h4>
        <div class="vendor-badges-wrap">${renderBadges(stats.textureCounts, 'tag-texture')}</div>
      </div>
      <div class="vendor-stat-box">
        <h4>🍚 份量統計</h4>
        <div class="vendor-badges-wrap">${renderBadges(stats.portionCounts, 'tag-portion')}</div>
      </div>
    `;
  }

  // ==================== 視角 3：家屬聯絡簿預覽端 ====================
  function renderFamilyView() {
    if (!selectedFamilySeniorId || !state.seniors.some((s) => s.id === selectedFamilySeniorId)) {
      selectedFamilySeniorId = state.seniors[0]?.id;
    }

    els.familySeniorSelect.innerHTML = state.seniors
      .map(
        (s) =>
          `<option value="${s.id}" ${s.id === selectedFamilySeniorId ? 'selected' : ''}>${s.name}（${s.age}歲 · ${s.texture}）</option>`
      )
      .join('');

    const senior = state.seniors.find((s) => s.id === selectedFamilySeniorId);
    if (!senior) return;

    const rev = senior.dietitianReview || { reviewStatus: 'pending', aiDraft: '' };
    const isVerified = rev.reviewStatus === 'verified';

    els.familyVerifyBadge.className = `status-badge ${isVerified ? 'badge-green' : 'badge-yellow'}`;
    els.familyVerifyBadge.textContent = isVerified
      ? `✅ 營養師已核閱簽章｜轉交窗口：日照社工／照服組`
      : '⏳ 尚待營養師後台核簽';

    const recent30 = senior.history.slice(-30);
    const avgMonthlyPct =
      recent30.length > 0
        ? Math.round(recent30.reduce((acc, h) => acc + h.overallPct, 0) / recent30.length)
        : 80;
    const proteinPct = Math.min(100, Math.round(avgMonthlyPct * 1.03));
    const fiberPct = Math.min(100, Math.max(40, Math.round(avgMonthlyPct * 0.9)));

    const chartSvg = Utils.renderTrendSvgString(senior.history.slice(-14), 220);

    els.familyReportCard.innerHTML = `
      <div class="family-report-banner">
        <div>
          <h2 style="margin:0 0 4px; color:var(--green-deep); font-size:1.35rem;">
            📋 日照中心聯絡簿附件｜每月營養評估摘要
          </h2>
          <p style="margin:0; font-weight:700; color:var(--text-muted);">
            長輩姓名：<strong>${senior.name}</strong>（${senior.age}歲 · ${senior.gender}）｜供餐類型：${senior.texture}・${senior.dietType}・${senior.portion}
          </p>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.9rem; color:var(--text-muted); font-weight:700;">本月出席天數：<strong>${senior.monthlyAttendance || 18} 天</strong></div>
          <div style="font-size:1.15rem; color:var(--green-deep); font-weight:800;">平均進食達成率：${avgMonthlyPct}%</div>
        </div>
      </div>

      <div class="family-bars-grid">
        <div class="family-bar-card">
          <div class="progress-header"><span>🔥 熱量攝取達成率</span><span>${avgMonthlyPct}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${avgMonthlyPct}%"></div></div>
        </div>
        <div class="family-bar-card">
          <div class="progress-header"><span>🥩 蛋白質補充達成率</span><span>${proteinPct}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${proteinPct}%"></div></div>
        </div>
        <div class="family-bar-card">
          <div class="progress-header"><span>🥬 蔬菜膳食纖維達成率</span><span>${fiberPct}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${fiberPct}%"></div></div>
        </div>
      </div>

      <h3 style="margin:0 0 8px; color:var(--green-deep); font-size:1.05rem;">📈 近 14 日進食趨勢變化</h3>
      <div class="chart-container">${chartSvg}</div>

      <div class="family-advice-box">
        <h3 style="margin:0 0 8px; color:#92400E; font-size:1.08rem;">
          🩺 專業營養師評估與建議（由日照照護團隊轉交家屬）
        </h3>
        <p style="margin:0; font-size:1rem; line-height:1.65; color:#78350F; font-weight:700;">
          ${rev.aiDraft || '長輩近期於日照中心用餐狀況良好，請維持均衡飲食。'}
        </p>
        <div style="margin-top:10px; font-size:0.86rem; color:#92400E; font-weight:700;">
          ${
            isVerified
              ? `✅ 營養師已核閱簽章（${rev.verifiedBy || '王雅婷 營養師'} · ${rev.verifiedAt || ''}）｜轉交窗口：日照社工／照服組`
              : '狀態：尚待營養師後台核簽（核簽後即可併入聯絡簿發送）'
          }
        </div>
      </div>
    `;

    // 分頁 B：近 14 日進食趨勢變化獨立視圖
    if (els.familyDedicatedTrendsCard) {
      els.familyDedicatedTrendsCard.innerHTML = `
        <h2 style="margin:0 0 12px; color:var(--green-deep);">📈 ${senior.name} — 近 14 日進食趨勢與營養達成率</h2>
        <div class="family-bars-grid">
          <div class="family-bar-card">
            <div class="progress-header"><span>🔥 熱量攝取達成率</span><span>${avgMonthlyPct}%</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${avgMonthlyPct}%"></div></div>
          </div>
          <div class="family-bar-card">
            <div class="progress-header"><span>🥩 蛋白質補充達成率</span><span>${proteinPct}%</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${proteinPct}%"></div></div>
          </div>
          <div class="family-bar-card">
            <div class="progress-header"><span>🥬 蔬菜膳食纖維達成率</span><span>${fiberPct}%</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${fiberPct}%"></div></div>
          </div>
        </div>
        <div class="chart-container">${chartSvg}</div>
      `;
    }

    // 分頁 C：今日午餐實拍與晚餐互補建議獨立視圖
    if (els.familyTodayLunchCard) {
      const rec = senior.todayRecord;
      const meta = Utils.getStatusMeta(senior.status);
      const photoHtml = rec?.photoDataUrl
        ? `<div class="photo-preview-wrap" style="margin-bottom:14px;"><img src="${rec.photoDataUrl}" alt="${senior.name} 今日午餐餐盤" /></div>`
        : `<div class="empty-state" style="padding:18px; background:var(--bg-page); border-radius:12px; margin-bottom:14px;">今日午餐照片於機構端歸檔中</div>`;

      els.familyTodayLunchCard.innerHTML = `
        <div class="panel-header">
          <h2>🍽️ ${senior.name} — 今日午餐實拍與晚餐互補建議</h2>
          <span class="status-badge ${meta.badgeClass}">● ${meta.label}</span>
        </div>
        ${photoHtml}
        <div class="ai-summary-banner">
          <div class="ai-metrics">
            <span>今日進食：<strong>${rec ? `${rec.overallPct}%` : '尚未紀錄'}</strong></span>
            <span>攝取熱量：<strong>${rec ? `${rec.consumedKcal} kcal` : '--'}</strong></span>
            <span>蛋白質：<strong>${rec ? `${rec.consumedProtein}g` : '--'}</strong></span>
          </div>
        </div>
        <div class="family-advice-box">
          <h3 style="margin:0 0 8px; color:#92400E;">🌙 居家晚餐互補建議</h3>
          <p style="margin:0; font-weight:700; color:#78350F; line-height:1.6;">
            ${rec?.aiSuggestion || rev.aiDraft || '今日整體攝取狀況穩定，晚餐維持均衡飲食即可。'}
          </p>
        </div>
      `;
    }
  }

  function buildFamilyReportPlainText(senior) {
    const rev = senior.dietitianReview || {};
    const recent30 = senior.history.slice(-30);
    const avgPct =
      recent30.length > 0
        ? Math.round(recent30.reduce((acc, h) => acc + h.overallPct, 0) / recent30.length)
        : 80;
    const proteinPct = Math.min(100, Math.round(avgPct * 1.03));
    const fiberPct = Math.min(100, Math.max(40, Math.round(avgPct * 0.9)));
    const isVerified = rev.reviewStatus === 'verified';

    return [
      `【日照中心聯絡簿附件｜每月營養評估摘要】`,
      `長輩姓名：${senior.name}（${senior.texture}・${senior.dietType}）`,
      `本月出席：${senior.monthlyAttendance || 18} 天｜本月平均進食達成率：${avgPct}%`,
      `三大營養達成率：熱量 ${avgPct}%｜蛋白質 ${proteinPct}%｜蔬菜纖維 ${fiberPct}%`,
      `核簽狀態：${isVerified ? `✅ 營養師已核閱簽章（${rev.verifiedBy || '王雅婷 營養師'}）｜轉交窗口：日照社工／照服組` : '⏳ 尚待營養師後台核簽'}`,
      ``,
      `🩺 專業營養師評估與建議（由日照照護團隊轉交家屬）：`,
      rev.aiDraft || '長輩近期於日照中心用餐狀況良好，請維持均衡飲食。',
    ].join('\n');
  }

  // ==================== 檔案匯入 ====================
  async function handleFileImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = await Utils.parseAttendanceFile(file);
      if (imported.length === 0) {
        showToast('⚠️ 檔案內沒有讀取到有效長輩名單（請確認含「姓名」欄位）');
        return;
      }
      let addedCount = 0;
      imported.forEach((item) => {
        const exists = state.seniors.find((s) => s.name === item.name);
        if (exists) exists.presentToday = true;
        else {
          state.seniors.push(item);
          addedCount++;
        }
      });
      Data.saveState(state);
      Sync?.publishUpdate(state, `匯入出席名單（共 ${state.seniors.length} 位）`);
      renderDashboard();
      showToast(`📥 成功匯入 ${imported.length} 筆出席名單（新增 ${addedCount} 位長輩）`);
    } catch (err) {
      showToast(`❌ 匯入失敗：${err.message}`);
    } finally {
      event.target.value = '';
    }
  }

  async function handleMenuFileImport(event, track = 'regular') {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const rows = await Utils.parseMenuFile(file);
      if (rows.length === 0) {
        showToast('⚠️ 菜單檔案沒有資料列');
        return;
      }

      const isVeg = track === 'veg';
      if (!state.weeklyMenus) {
        state.weeklyMenus = Data.createDefaultWeeklyMenus(state.dailyMenu.plateFormat || '4-grid');
      }
      if (!state.weeklyVegMenus) {
        state.weeklyVegMenus = Data.createDefaultWeeklyVegMenus(state.dailyMenu.plateFormat || '4-grid');
      }

      const targetStore = isVeg ? state.weeklyVegMenus : state.weeklyMenus;
      const { updatedDays } = Utils.buildWeeklyMenusFromRows(
        rows,
        state.activeWeekday || '週一',
        state.dailyMenu.plateFormat || '4-grid',
        targetStore
      );

      if (updatedDays.length === 0) {
        showToast('⚠️ 未辨識到有效的菜色欄位，請確認標題含「葷食菜色名稱」或「菜色」');
        return;
      }

      if (!updatedDays.includes(state.activeWeekday)) {
        state.activeWeekday = updatedDays[0];
      }

      state.activeMenuTrack = isVeg ? 'veg' : 'regular';
      state.dailyMenu = JSON.parse(JSON.stringify(state.weeklyMenus[state.activeWeekday]));
      Data.saveState(state);
      Sync?.publishUpdate(state, '匯入週菜單設定');
      renderDietitianView();

      const activeMenu = targetStore[state.activeWeekday];
      const fmtName =
        activeMenu.plateFormat === 'custom'
          ? activeMenu.customFormatName
          : Data.PLATE_FORMATS[activeMenu.plateFormat]?.name;
      showToast(
        `${isVeg ? '🥬' : '📥'} 已成功匯入${isVeg ? '素食專用' : '葷食'}菜單（${updatedDays.join('、')}），並對齊「${fmtName}」！`
      );
    } catch (err) {
      showToast(`❌ 菜單匯入失敗：${err.message}`);
    } finally {
      event.target.value = '';
    }
  }

  // ==================== 事件綁定 ====================
  function bindEvents() {
    els.rolePills.forEach((pill) => {
      pill.addEventListener('click', () => switchRole(pill.dataset.role));
    });

    // 底部 Demo 視角切換 Popover
    els.btnDemoRoleSwitch.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = els.demoRolePopover.classList.toggle('hidden');
      els.btnDemoRoleSwitch.setAttribute('aria-expanded', String(!isHidden));
    });

    document.addEventListener('click', (e) => {
      if (
        !els.demoRolePopover.classList.contains('hidden') &&
        !els.demoRolePopover.contains(e.target) &&
        e.target !== els.btnDemoRoleSwitch
      ) {
        els.demoRolePopover.classList.add('hidden');
        els.btnDemoRoleSwitch.setAttribute('aria-expanded', 'false');
      }
    });

    // 左側側邊欄與手機漢堡選單事件
    els.sidebarNavList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-subview]');
      if (btn) switchSubview(btn.dataset.subview);
    });

    els.btnOpenSidebar.addEventListener('click', () => {
      els.appSidebar.classList.add('open');
      els.sidebarBackdrop.classList.remove('hidden');
    });

    els.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
    els.btnMobileQr.addEventListener('click', () => els.btnOpenQrModal.click());

    els.cartRecentList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="open-record"]');
      if (btn) openRecordModal(btn.dataset.seniorId);
    });

    els.caregiverAlertsList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="open-record"]');
      if (btn) openRecordModal(btn.dataset.seniorId);
    });

    els.btnImportExcel.addEventListener('click', () => els.attendanceFileInput.click());
    els.attendanceFileInput.addEventListener('change', handleFileImport);

    els.filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        currentFilter = tab.dataset.filter;
        els.filterTabs.forEach((t) => t.classList.toggle('active', t === tab));
        renderSeniorsList();
      });
    });

    els.seniorSearchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderSeniorsList();
    });

    els.seniorsList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="open-record"]');
      if (btn) openRecordModal(btn.dataset.seniorId);
    });

    // Modal 供餐份量即時切換（照服員現場調整）
    els.modalPortionPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-portion]');
      if (!btn) return;
      const senior = state.seniors.find((s) => s.id === modalContext.seniorId);
      if (!senior) return;

      const oldPortion = senior.portion || '全份';
      const newPortion = btn.dataset.modalPortion;
      senior.portion = newPortion;

      if (newPortion !== oldPortion) {
        const now = new Date();
        const timeStr = `${Data.getTodayISO()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const reason =
          newPortion === '半份' ? els.modalPortionReasonSelect.value : '現場份量調整';
        const logEntry = {
          id: `PLOG_${Date.now()}`,
          seniorId: senior.id,
          seniorName: senior.name,
          changedAt: timeStr,
          fromPortion: oldPortion,
          toPortion: newPortion,
          reason,
          reviewedByDietitian: false,
          reviewedAt: null,
          reviewedBy: '',
        };
        state.portionChangeLogs = state.portionChangeLogs || [];
        state.portionChangeLogs.push(logEntry);
        modalContext.activePortionLogId = logEntry.id;
      }

      Data.saveState(state);
      Sync?.publishUpdate(state, `現場份量調整：${senior.name}`);
      renderModalBaselineAndMenu(senior, modalContext.effectiveMenu || state.dailyMenu);
      updateModalMetrics(senior);
      renderDashboard();
      showToast(
        newPortion === '半份'
          ? `⚠️ 已將 ${senior.name} 切換為「半份 (0.5x)」，請確認原因並將同步通知營養師覆核`
          : `🍚 已將 ${senior.name} 今日供餐份量切換為「${newPortion}」`
      );
    });

    els.modalPortionReasonSelect.addEventListener('change', (e) => {
      if (!modalContext.activePortionLogId || !state.portionChangeLogs) return;
      const log = state.portionChangeLogs.find((l) => l.id === modalContext.activePortionLogId);
      if (log) {
        log.reason = e.target.value;
        Data.saveState(state);
        showToast(`📝 已更新減量原因：「${log.reason}」`);
      }
    });

    // Modal 事件
    els.btnCloseModal.addEventListener('click', closeRecordModal);
    els.btnCancelModal.addEventListener('click', closeRecordModal);
    els.recordModal.addEventListener('click', (e) => {
      if (e.target === els.recordModal) closeRecordModal();
    });

    function triggerNameplateMismatch(currentSenior, detectedSenior) {
      const isVeg = Utils.isVegetarianSenior(detectedSenior);
      els.btnSaveRecord.disabled = true;
      els.modalMismatchAlert.classList.remove('hidden');
      els.modalMismatchAlert.classList.add('flash-shake');
      setTimeout(() => els.modalMismatchAlert.classList.remove('flash-shake'), 950);

      els.modalMismatchAlert.innerHTML = `
        <div style="font-size:1rem; margin-bottom:10px;">
          ⚠️ <strong>餐卡姓名不符警告：</strong>目前開啟個案為【${currentSenior.name}（${currentSenior.dietType}）】，但餐卡辨識為【${detectedSenior.name}（${detectedSenior.dietType}）】，請確認是否拿錯餐盤！
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" data-action="mismatch-switch" data-target-id="${detectedSenior.id}">
            🔄 自動切換至「${detectedSenior.name}」並套用${isVeg ? '素食' : '對應'}基準
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="mismatch-keep" style="border-color:#991B1B; color:#991B1B;">
            ✅ 確認無誤，仍存為「${currentSenior.name}」
          </button>
        </div>
      `;
    }

    els.btnTriggerPhoto.addEventListener('click', () => els.platePhotoInput.click());
    els.platePhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        modalContext.photoDataUrl = reader.result;
        modalContext.isDemoPhoto = false;
        els.photoPreviewImg.src = reader.result;
        els.photoPreviewWrap.classList.remove('hidden');

        // 檢查檔名是否含其他長輩姓名（防呆觸發）
        const currentSenior = state.seniors.find((s) => s.id === modalContext.seniorId);
        const otherSenior = state.seniors.find(
          (s) => s.id !== modalContext.seniorId && file.name.includes(s.name)
        );
        if (currentSenior && otherSenior) {
          triggerNameplateMismatch(currentSenior, otherSenior);
        } else {
          els.modalMismatchAlert.classList.add('hidden');
          els.btnSaveRecord.disabled = false;
          showToast('📷 已載入托盤俯拍照片，可點擊執行 AI 辨識！');
        }
      };
      reader.readAsDataURL(file);
    });

    els.modalMismatchAlert.addEventListener('click', (e) => {
      const switchBtn = e.target.closest('[data-action="mismatch-switch"]');
      if (switchBtn) {
        const savedPhoto = modalContext.photoDataUrl;
        const targetId = switchBtn.dataset.targetId;
        openRecordModal(targetId);
        if (savedPhoto) {
          modalContext.photoDataUrl = savedPhoto;
          els.photoPreviewImg.src = savedPhoto;
          els.photoPreviewWrap.classList.remove('hidden');
        }
        showToast('🔄 已自動切換個案並套用對應菜單基準！');
        return;
      }

      const keepBtn = e.target.closest('[data-action="mismatch-keep"]');
      if (keepBtn) {
        els.modalMismatchAlert.classList.add('hidden');
        els.btnSaveRecord.disabled = false;
        showToast('✅ 已解除鎖定，維持原個案儲存');
      }
    });

    els.btnRunAI.addEventListener('click', handleRunAI);

    els.modalSlidersList.addEventListener('input', (e) => {
      const slider = e.target.closest('.intake-slider');
      if (!slider) return;
      const compId = slider.dataset.compId;
      const val = Number(slider.value);
      modalContext.compartments[compId] = val;
      const pctEl = document.getElementById(`sliderPct_${compId}`);
      if (pctEl) pctEl.textContent = `${val}%`;
      const senior = state.seniors.find((s) => s.id === modalContext.seniorId);
      if (senior) updateModalMetrics(senior);
    });

    els.modalSideDishes.addEventListener('click', (e) => {
      const btn = e.target.closest('.side-btn');
      if (!btn) return;
      const side = btn.dataset.side;
      const val = Number(btn.dataset.val);
      if (side === 'soup') modalContext.soupPct = val;
      if (side === 'fruit') modalContext.fruitPct = val;
      renderModalSideDishes();
      const senior = state.seniors.find((s) => s.id === modalContext.seniorId);
      if (senior) updateModalMetrics(senior);
    });

    els.modalSpecialTags.addEventListener('click', (e) => {
      const btn = e.target.closest('.tag-checkbox');
      if (!btn) return;
      const tag = btn.dataset.tag;
      if (modalContext.tags.includes(tag)) {
        modalContext.tags = modalContext.tags.filter((t) => t !== tag);
      } else {
        modalContext.tags.push(tag);
      }
      renderModalSpecialTags();
    });

    els.btnSaveRecord.addEventListener('click', handleSaveRecord);

    // 趨勢圖
    els.trendRangeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        trendRange = Number(btn.dataset.range);
        els.trendRangeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderTrendsTab();
      });
    });

    els.trendSeniorPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-trend-senior]');
      if (!btn) return;
      selectedTrendSeniorId = btn.dataset.trendSenior;
      renderTrendsTab();
    });

    // 營養師端：現場份量異動覆核確認
    els.dietitianPortionLogs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="review-portion-log"]');
      if (!btn) return;
      const log = (state.portionChangeLogs || []).find((l) => l.id === btn.dataset.logId);
      if (!log) return;

      const now = new Date();
      log.reviewedByDietitian = true;
      log.reviewedAt = `${Data.getTodayISO()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      log.reviewedBy = state.dietitianName || '王雅婷 營養師';

      const senior = state.seniors.find((s) => s.id === log.seniorId);
      if (senior) {
        senior.dietitianReview = senior.dietitianReview || { reviewStatus: 'pending', aiDraft: '' };
        const noteLine = `【營養師份量覆核】已確認現場將份量由${log.fromPortion}調整為${log.toPortion}（原因：${log.reason}），已納入本月營養評估。`;
        if (!senior.dietitianReview.aiDraft.includes(noteLine)) {
          senior.dietitianReview.aiDraft = `${senior.dietitianReview.aiDraft}\n${noteLine}`.trim();
        }
      }

      Data.saveState(state);
      Sync?.publishUpdate(state, `營養師核發月報：${senior.name}`);
      renderDietitianView();
      showToast(`✅ 已覆核 ${log.seniorName} 的現場份量異動，並納入月報評估！`);
    });

    // 營養師端：個案供餐份量與質地醫囑即時調整
    els.viewDietitian.addEventListener('change', (e) => {
      const portionSel = e.target.closest('[data-adjust-portion]');
      if (portionSel) {
        const senior = state.seniors.find((s) => s.id === portionSel.dataset.adjustPortion);
        if (!senior) return;
        senior.portion = portionSel.value;
        Data.saveState(state);
        renderDietitianView();
        showToast(
          senior.portion === '半份'
            ? `⚠️ 已將 ${senior.name} 調降為「半份 (0.5x)」基準，建議下午茶補充高蛋白點心！`
            : `✅ 已更新 ${senior.name} 供餐份量為「${senior.portion}」，照服員端已同步！`
        );
        return;
      }

      const textureSel = e.target.closest('[data-adjust-texture]');
      if (textureSel) {
        const senior = state.seniors.find((s) => s.id === textureSel.dataset.adjustTexture);
        if (!senior) return;
        senior.texture = textureSel.value;
        Data.saveState(state);
        renderDietitianView();
        showToast(`✅ 已更新 ${senior.name} 餐食質地為「${senior.texture}」，照服員端已同步！`);
      }
    });

    // 營養師端事件
    els.dietitianRedAlerts.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="dietitian-quick-order"]');
      if (!btn) return;
      const senior = state.seniors.find((s) => s.id === btn.dataset.seniorId);
      if (!senior) return;
      const cmd = btn.dataset.cmd;
      senior.dietitianReview = senior.dietitianReview || { reviewStatus: 'pending', aiDraft: '', quickOrders: [] };
      if (!senior.dietitianReview.aiDraft.includes(cmd)) {
        senior.dietitianReview.aiDraft = `${senior.dietitianReview.aiDraft}\n【營養師調整指令】${cmd}。`.trim();
      }
      senior.dietitianReview.reviewStatus = 'pending';
      Data.saveState(state);
      Sync?.publishUpdate(state, `營養師核發月報：${senior.name}`);
      renderDietitianView();
      showToast(`✅ 已寫入指令「${cmd}」至 ${senior.name} 照護建議！`);
    });

    els.dietitianReviewList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="verify-report"]');
      if (!btn) return;
      const seniorId = btn.dataset.seniorId;
      const senior = state.seniors.find((s) => s.id === seniorId);
      if (!senior) return;
      const textarea = els.dietitianReviewList.querySelector(`[data-draft-senior="${seniorId}"]`);
      const now = new Date();
      const stamp = `${Data.getTodayISO()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      senior.dietitianReview = senior.dietitianReview || {};
      senior.dietitianReview.aiDraft = textarea ? textarea.value.trim() : senior.dietitianReview.aiDraft;
      senior.dietitianReview.reviewStatus = 'verified';
      senior.dietitianReview.verifiedAt = stamp;
      senior.dietitianReview.verifiedBy = state.dietitianName || '王雅婷 營養師';

      Data.saveState(state);
      Sync?.publishUpdate(state, `營養師核發月報：${senior.name}`);
      renderDietitianView();
      showToast(`✅ 已核發 ${senior.name} 營養月報，並同步至家屬聯絡簿！`);
    });

    els.plateFormatOptions.addEventListener('click', (e) => {
      const card = e.target.closest('[data-plate-format]');
      if (!card) return;
      const formatId = card.dataset.plateFormat;

      if (formatId === 'custom') {
        els.customPlateBuilderPanel.classList.remove('hidden');
        return;
      }

      if (state.dailyMenu.plateFormat === formatId) return;
      const newMenu = Data.createDefaultMenu(formatId);
      newMenu.sideDishes = state.dailyMenu.sideDishes;
      state.dailyMenu = newMenu;
      if (state.weeklyMenus && state.activeWeekday) {
        state.weeklyMenus[state.activeWeekday] = JSON.parse(JSON.stringify(newMenu));
      }
      Data.saveState(state);
      els.customPlateBuilderPanel.classList.add('hidden');
      renderDietitianView();
      showToast(`🍱 已切換餐具格式為「${Data.PLATE_FORMATS[formatId].name}」`);
    });

    // 星期切換標籤列事件
    els.weekdayTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-weekday]');
      if (!tab) return;
      const day = tab.dataset.weekday;
      if (!state.weeklyMenus) {
        state.weeklyMenus = Data.createDefaultWeeklyMenus(state.dailyMenu.plateFormat || '4-grid');
      }
      state.weeklyMenus[state.activeWeekday] = JSON.parse(JSON.stringify(state.dailyMenu));
      state.activeWeekday = day;
      state.dailyMenu = JSON.parse(JSON.stringify(state.weeklyMenus[day]));
      Data.saveState(state);
      Sync?.publishUpdate(state, `切換至 ${day} 標準菜單`);
      renderDietitianView();
      showToast(`📅 已切換至「${day}」標準菜單（同步照服員端與 AI 辨識）`);
    });

    // 自訂機構餐盤 AI 建檔面板事件
    els.btnCloseCustomPanel.addEventListener('click', () => {
      els.customPlateBuilderPanel.classList.add('hidden');
    });

    els.btnTriggerCustomPhoto.addEventListener('click', () => {
      els.customPlatePhotoInput.click();
    });

    els.customPlatePhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        customPlateCtx.photoDataUrl = reader.result;
        customPlateCtx.isDemoPhoto = false;
        els.customPhotoPreviewImg.src = reader.result;
        els.customPhotoPreviewWrap.classList.remove('hidden');
        showToast('📷 已載入餐盤照片，可點擊「AI 解析餐盤格數與配置」');
      };
      reader.readAsDataURL(file);
    });

    els.btnParseCustomPlate.addEventListener('click', async () => {
      if (!customPlateCtx.photoDataUrl) {
        customPlateCtx.photoDataUrl = Utils.createSampleSixGridPlateDataUrl();
        customPlateCtx.isDemoPhoto = true;
        els.customPhotoPreviewImg.src = customPlateCtx.photoDataUrl;
        els.customPhotoPreviewWrap.classList.remove('hidden');
      }

      const origText = els.btnParseCustomPlate.textContent;
      els.btnParseCustomPlate.disabled = true;
      els.btnParseCustomPlate.textContent = '⏳ AI 正在解析餐盤格數...';
      els.customPhotoScanOverlay.classList.remove('hidden');

      let parsedSlots;
      try {
        if (state.geminiApiKey && !customPlateCtx.isDemoPhoto) {
          parsedSlots = await Utils.parseCustomPlateWithGemini(
            state.geminiApiKey,
            customPlateCtx.photoDataUrl
          );
          showToast(`✨ Gemini Vision 已辨識出 ${parsedSlots.length} 個餐盤分區！`);
        } else {
          parsedSlots = await Utils.parseCustomPlateDemo();
          showToast(`✨ Demo 模式已辨識出 ${parsedSlots.length} 個自訂餐盤分區！`);
        }
      } catch (err) {
        console.warn('自訂餐盤 Gemini 解析失敗，改用 Demo 雙保險：', err);
        parsedSlots = await Utils.parseCustomPlateDemo();
        showToast('⚠️ API 連線異常，已自動切換 Demo 模式辨識 6 格餐盤');
      }

      customPlateCtx.slots = parsedSlots;
      els.customSlotsGrid.innerHTML = parsedSlots
        .map(
          (name, idx) => `
            <div class="custom-slot-item">
              <label style="font-size:0.82rem; font-weight:700; color:var(--green-deep);">
                第 ${idx + 1} 格名稱
                <input type="text" class="menu-input" data-custom-slot-idx="${idx}" value="${name}" style="margin-top:4px;" />
              </label>
            </div>
          `
        )
        .join('');
      els.customSlotsResultWrap.classList.remove('hidden');

      els.customPhotoScanOverlay.classList.add('hidden');
      els.btnParseCustomPlate.disabled = false;
      els.btnParseCustomPlate.textContent = origText;
    });

    els.btnApplyCustomPlate.addEventListener('click', () => {
      const customName = els.customPlateNameInput.value.trim() || '本機構專屬六格餐盤';
      const slotInputs = [...els.customSlotsGrid.querySelectorAll('[data-custom-slot-idx]')];
      const slotNames = slotInputs.map((inp) => inp.value.trim()).filter(Boolean);
      if (slotNames.length === 0) {
        showToast('⚠️ 請至少保留一個餐盤分區名稱');
        return;
      }

      state.dailyMenu = Data.createCustomMenu(customName, slotNames, state.dailyMenu.sideDishes);
      if (state.weeklyMenus && state.activeWeekday) {
        state.weeklyMenus[state.activeWeekday] = JSON.parse(JSON.stringify(state.dailyMenu));
      }
      Data.saveState(state);
      els.customPlateBuilderPanel.classList.add('hidden');
      renderDietitianView();
      showToast(`✅ 已套用「${customName}」（${slotNames.length} 格），全系統已即時同步！`);
    });

    els.btnImportMenu.addEventListener('click', () => els.menuFileInput.click());
    els.menuFileInput.addEventListener('change', (e) => handleMenuFileImport(e, 'regular'));
    els.btnImportVegMenu.addEventListener('click', () => els.vegMenuFileInput.click());
    els.vegMenuFileInput.addEventListener('change', (e) => handleMenuFileImport(e, 'veg'));

    els.menuTrackTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-track]');
      if (!btn) return;
      state.activeMenuTrack = btn.dataset.track;
      Data.saveState(state);
      renderDietitianView();
      showToast(
        state.activeMenuTrack === 'veg'
          ? '🥬 已切換檢視【素食專用菜單】'
          : '🍖 已切換檢視【一般葷食菜單】'
      );
    });

    // 團膳菜單圖檔 AI 解析事件
    els.btnOpenCateringMenuAi.addEventListener('click', () => {
      els.cateringMenuAiPanel.classList.toggle('hidden');
    });

    els.btnCloseCateringPanel.addEventListener('click', () => {
      els.cateringMenuAiPanel.classList.add('hidden');
    });

    els.btnTriggerCateringPhoto.addEventListener('click', () => {
      els.cateringMenuPhotoInput.click();
    });

    els.cateringMenuPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        cateringMenuCtx.photoDataUrl = reader.result;
        els.cateringPhotoPreviewImg.src = reader.result;
        els.cateringPhotoPreviewWrap.classList.remove('hidden');
        showToast('📷 已載入團膳菜單圖檔，可點擊「AI 解析菜名並自動估算營養素」');
      };
      reader.readAsDataURL(file);
    });

    els.btnParseCateringMenu.addEventListener('click', async () => {
      if (!cateringMenuCtx.photoDataUrl) {
        cateringMenuCtx.photoDataUrl = Utils.createSampleCateringMenuImageDataUrl();
        els.cateringPhotoPreviewImg.src = cateringMenuCtx.photoDataUrl;
        els.cateringPhotoPreviewWrap.classList.remove('hidden');
      }

      const origText = els.btnParseCateringMenu.textContent;
      els.btnParseCateringMenu.disabled = true;
      els.btnParseCateringMenu.textContent = '⏳ AI 正在解析菜名與估算營養素...';
      els.cateringPhotoScanOverlay.classList.remove('hidden');

      const parsed = await Utils.parseCateringMenuDemo();
      state.dailyMenu.compartments.forEach((comp, idx) => {
        const src = parsed.compartments[idx];
        if (!src) return;
        comp.nameStandard = src.nameStandard;
        comp.nameSoft = src.nameStandard;
        comp.nameMinced = `${src.nameStandard}（細碎）`;
        comp.nameVeg = src.nameVeg;
        comp.kcal = src.kcal;
        comp.protein = src.protein;
        comp.fiber = src.fiber;
      });

      state.dailyMenu.sideDishes.soup = {
        ...state.dailyMenu.sideDishes.soup,
        ...parsed.soup,
      };
      state.dailyMenu.sideDishes.fruit = {
        ...state.dailyMenu.sideDishes.fruit,
        ...parsed.fruit,
      };

      cateringMenuCtx.isAiEstimated = true;
      if (state.weeklyMenus && state.activeWeekday) {
        state.weeklyMenus[state.activeWeekday] = JSON.parse(JSON.stringify(state.dailyMenu));
      }
      Data.saveState(state);
      els.cateringPhotoScanOverlay.classList.add('hidden');
      els.btnParseCateringMenu.disabled = false;
      els.btnParseCateringMenu.textContent = origText;
      els.cateringMenuAiPanel.classList.add('hidden');
      renderDietitianView();
      showToast('✨ 已由 AI 解析團膳菜單並依食藥署份量自動估算營養素！');
    });

    // 菜單編輯表格單列「✨ AI 估算」按鈕
    els.dietitianMenuEditor.addEventListener('click', (e) => {
      const editingMenu = getDietitianEditingMenu();
      const isVegTrack = state.activeMenuTrack === 'veg';
      const compBtn = e.target.closest('[data-action="ai-est-comp"]');
      if (compBtn) {
        const idx = Number(compBtn.dataset.compIdx);
        const card = els.dietitianMenuEditor.querySelector(`[data-edit-comp="${idx}"]`);
        if (!card) return;
        const dishName = card.querySelector('[data-field="nameStandard"]').value.trim();
        if (!dishName) {
          showToast('⚠️ 請先輸入菜名再執行 AI 估算');
          return;
        }
        const est = Utils.estimateDishNutrition(dishName);
        card.querySelector('[data-field="kcal"]').value = est.kcal;
        card.querySelector('[data-field="protein"]').value = est.protein;
        if (editingMenu.compartments[idx]) {
          editingMenu.compartments[idx].nameStandard = dishName;
          if (isVegTrack) editingMenu.compartments[idx].nameVeg = dishName;
          editingMenu.compartments[idx].kcal = est.kcal;
          editingMenu.compartments[idx].protein = est.protein;
          editingMenu.compartments[idx].fiber = est.fiber;
        }
        if (!isVegTrack) {
          state.dailyMenu = JSON.parse(JSON.stringify(editingMenu));
        }
        cateringMenuCtx.isAiEstimated = true;
        els.cateringAiBadge.classList.remove('hidden');
        Data.saveState(state);
        showToast(`✨ 「${dishName}」估算完成：${est.kcal} kcal、蛋白質 ${est.protein}g、纖維 ${est.fiber}g`);
        return;
      }

      const sideBtn = e.target.closest('[data-action="ai-est-side"]');
      if (sideBtn) {
        const sideKey = sideBtn.dataset.sideKey;
        const card = els.dietitianMenuEditor.querySelector(`[data-edit-side="${sideKey}"]`);
        if (!card) return;
        const dishName = card.querySelector('[data-side-field="name"]').value.trim();
        if (!dishName) {
          showToast('⚠️ 請先輸入附餐名稱再執行 AI 估算');
          return;
        }
        const est = Utils.estimateDishNutrition(dishName);
        card.querySelector('[data-side-field="kcal"]').value = est.kcal;
        if (sideKey === 'soup') {
          card.querySelector('[data-side-field="sodiumMg"]').value = est.sodiumMg;
          editingMenu.sideDishes.soup.sodiumMg = est.sodiumMg;
        } else {
          card.querySelector('[data-side-field="fiber"]').value = est.fiber;
          editingMenu.sideDishes.fruit.fiber = est.fiber;
        }
        editingMenu.sideDishes[sideKey].name = dishName;
        editingMenu.sideDishes[sideKey].kcal = est.kcal;
        if (!isVegTrack) {
          state.dailyMenu = JSON.parse(JSON.stringify(editingMenu));
        }
        cateringMenuCtx.isAiEstimated = true;
        els.cateringAiBadge.classList.remove('hidden');
        Data.saveState(state);
        showToast(`✨ 「${dishName}」估算完成：${est.kcal} kcal`);
      }
    });

    els.btnSaveMenuSettings.addEventListener('click', () => {
      const editingMenu = getDietitianEditingMenu();
      const isVegTrack = state.activeMenuTrack === 'veg';

      els.dietitianMenuEditor.querySelectorAll('[data-edit-comp]').forEach((item) => {
        const idx = Number(item.dataset.editComp);
        const comp = editingMenu.compartments[idx];
        if (!comp) return;
        const primaryVal = item.querySelector('[data-field="nameStandard"]').value.trim();
        const secondaryVal = item.querySelector('[data-field="nameVeg"]').value.trim();
        if (isVegTrack) {
          comp.nameVeg = primaryVal || comp.nameVeg;
          comp.nameStandard = primaryVal || comp.nameStandard;
          if (secondaryVal) comp.nameSoft = secondaryVal;
        } else {
          comp.nameStandard = primaryVal || comp.nameStandard;
          comp.nameVeg = secondaryVal || comp.nameVeg;
        }
        comp.kcal = Number(item.querySelector('[data-field="kcal"]').value) || comp.kcal;
        comp.protein = Number(item.querySelector('[data-field="protein"]').value) || comp.protein;
      });

      ['soup', 'fruit'].forEach((sideKey) => {
        const item = els.dietitianMenuEditor.querySelector(`[data-edit-side="${sideKey}"]`);
        if (!item) return;
        const dish = editingMenu.sideDishes[sideKey];
        dish.name = item.querySelector('[data-side-field="name"]').value.trim() || dish.name;
        dish.kcal = Number(item.querySelector('[data-side-field="kcal"]').value) || dish.kcal;
        if (sideKey === 'soup') {
          dish.sodiumMg = Number(item.querySelector('[data-side-field="sodiumMg"]').value) || dish.sodiumMg;
        } else {
          dish.fiber = Number(item.querySelector('[data-side-field="fiber"]').value) || dish.fiber;
        }
      });

      if (!isVegTrack) {
        state.dailyMenu = JSON.parse(JSON.stringify(editingMenu));
      }
      Data.saveState(state);
      Sync?.publishUpdate(state, '營養師更新標準菜單');
      renderDietitianView();
      showToast(
        isVegTrack
          ? '🥬 已儲存【素食專用菜單】設定，素食個案已即時同步！'
          : '💾 已儲存【一般葷食菜單】設定，全系統已即時同步！'
      );
    });

    // 家屬聯絡簿預覽端事件
    els.familySeniorSelect.addEventListener('change', (e) => {
      selectedFamilySeniorId = e.target.value;
      renderFamilyView();
    });

    els.btnCopyFamilyReport.addEventListener('click', async () => {
      const senior = state.seniors.find((s) => s.id === selectedFamilySeniorId);
      if (!senior) return;
      const text = buildFamilyReportPlainText(senior);
      try {
        await navigator.clipboard.writeText(text);
        showToast('✅ 已複製，可直接貼入機構 LINE 或數位聯絡簿');
      } catch {
        showToast('⚠️ 瀏覽器不支援自動複製，請手動選取文字複製。');
      }
    });

    els.btnPrintFamilyReport.addEventListener('click', () => {
      window.print();
    });

    // ==================== 任務一：回收車自動掃描模式 ====================
    function updateCartMetrics(senior) {
      const menu = cartContext.effectiveMenu || state.dailyMenu;
      const nutrition = Utils.calculateNutrition(
        cartContext.compartments,
        senior,
        menu,
        cartContext.soupPct,
        cartContext.fruitPct
      );
      const status = Utils.determineStatus(nutrition.overallPct);
      const meta = Utils.getStatusMeta(status);

      els.cartOverallPct.textContent = `${nutrition.overallPct}%`;
      els.cartConsumedKcal.textContent = `${nutrition.consumedKcal} / ${nutrition.baseKcal} kcal`;
      els.cartConsumedProtein.textContent = `${nutrition.consumedProtein}g`;
      els.cartStatusBadge.className = `status-badge ${meta.badgeClass}`;
      els.cartStatusBadge.textContent = `● ${meta.label}（${nutrition.overallPct}%）`;

      const suggestion = Utils.generateSuggestion(
        senior,
        cartContext.compartments,
        nutrition,
        status,
        cartContext.soupPct,
        cartContext.fruitPct
      );
      cartContext.aiSuggestion = suggestion;
      els.cartAISuggestion.textContent = `💡 ${suggestion}`;
    }

    function populateCartForSenior(senior, aiResult) {
      const menu = Utils.getEffectiveMenuForSenior(senior, state);
      cartContext.seniorId = senior.id;
      cartContext.effectiveMenu = menu;
      cartContext.compartments = { ...aiResult.compartments };
      cartContext.soupPct = aiResult.soupPct ?? 100;
      cartContext.fruitPct = aiResult.fruitPct ?? 100;

      if (cartContext.feedbackMode === 'audio') {
        Utils.playDingDongSound();
      } else if (navigator.vibrate) {
        navigator.vibrate([100, 50, 100]);
      }

      const isVeg = Utils.isVegetarianSenior(senior);
      els.cartErrorBanner.classList.add('hidden');
      els.cartMatchBanner.classList.remove('hidden');

      els.cartSlidersList.innerHTML = menu.compartments
        .map((c) => {
          const val = cartContext.compartments[c.id] ?? 80;
          const itemName = Utils.getMenuItemName(c, senior);
          return `
            <div class="slider-row">
              <div class="slider-label-row">
                <span>${c.label}：${itemName}</span>
                <span class="slider-pct" id="cartSliderPct_${c.id}">${val}%</span>
              </div>
              <input type="range" min="0" max="100" step="5" value="${val}" class="intake-slider" data-cart-comp-id="${c.id}" />
            </div>
          `;
        })
        .join('');

      updateCartMetrics(senior);
      const saved = commitCartRecord(senior, false);
      els.cartMatchBanner.textContent = `✅ 叮咚！已識別餐牌【${senior.name}】（${senior.id}｜${senior.dietType}）並自動歸檔完成（${saved.meta.label} ${saved.nutrition.overallPct}%｜已同步首頁與雲端）`;
      els.cartResultSection.classList.remove('hidden');
      els.btnCartSaveRecord.disabled = false;
    }

    function commitCartRecord(senior, isManualSave = false) {
      const menu = cartContext.effectiveMenu || state.dailyMenu;
      const nutrition = Utils.calculateNutrition(
        cartContext.compartments,
        senior,
        menu,
        cartContext.soupPct,
        cartContext.fruitPct
      );
      const status = Utils.determineStatus(nutrition.overallPct);
      const meta = Utils.getStatusMeta(status);
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      senior.status = status;
      senior.statusSummary =
        status === 'green'
          ? `進食正常（${nutrition.overallPct}%）`
          : status === 'yellow'
          ? `輕微波動（${nutrition.overallPct}%）`
          : `進食偏低（${nutrition.overallPct}%），需關注`;

      senior.todayRecord = {
        recordedAt: timeStr,
        photoDataUrl: cartContext.photoDataUrl,
        aiAnalyzed: true,
        compartments: { ...cartContext.compartments },
        soupPct: cartContext.soupPct,
        fruitPct: cartContext.fruitPct,
        overallPct: nutrition.overallPct,
        consumedKcal: nutrition.consumedKcal,
        consumedProtein: nutrition.consumedProtein,
        consumedCarbs: nutrition.consumedCarbs,
        consumedFiber: nutrition.consumedFiber,
        tags: senior.todayRecord?.tags || [],
        note: isManualSave ? '由回收車自動掃描歸檔（照服員微調）' : '由回收車自動掃描歸檔',
        aiSuggestion: cartContext.aiSuggestion,
      };

      // 更新今日歷史趨勢點
      const todayISO = Data.getTodayISO();
      const existingPoint = senior.history.find((h) => h.date === todayISO);
      if (existingPoint) {
        existingPoint.overallPct = nutrition.overallPct;
        existingPoint.calories = nutrition.consumedKcal;
        existingPoint.protein = nutrition.consumedProtein;
      } else {
        senior.history.push({
          date: todayISO,
          overallPct: nutrition.overallPct,
          calories: nutrition.consumedKcal,
          protein: nutrition.consumedProtein,
        });
      }

      senior.dietitianReview = senior.dietitianReview || { reviewStatus: 'pending', aiDraft: '' };
      senior.dietitianReview.reviewStatus = 'pending';
      senior.dietitianReview.urgent = status === 'red';

      Data.saveState(state);
      Sync?.publishUpdate(state, `回收車自動歸檔：${senior.name}`);
      renderDashboard();

      if (isManualSave) {
        showToast(`💾 已儲存 ${senior.name} 的微調比例（${meta.label} ${nutrition.overallPct}%）`);
      } else {
        showToast(`⚡ 已自動歸檔 ${senior.name}（${meta.label} ${nutrition.overallPct}%），可繼續拍攝下一位或直接關閉`);
      }

      return { nutrition, status, meta };
    }

    function triggerCartErrorState(reasonText) {
      els.cartMatchBanner.classList.add('hidden');
      els.cartResultSection.classList.add('hidden');
      els.btnCartSaveRecord.disabled = true;
      els.cartErrorMessage.textContent = `⚠️ ${reasonText || '無法辨識餐牌或餐盤歪斜，請確認餐牌名字'}`;
      els.cartErrorBanner.classList.remove('hidden');
      els.cartManualSeniorSelect.innerHTML = state.seniors
        .filter((s) => s.presentToday)
        .map((s) => `<option value="${s.id}">${s.name}（${s.dietType} · ${s.texture}）</option>`)
        .join('');

      if (cartContext.feedbackMode === 'audio') {
        Utils.playPlateErrorSpeech();
      } else {
        if (navigator.vibrate) navigator.vibrate([220, 80, 220]);
        els.cartErrorBanner.classList.add('flash-shake');
        setTimeout(() => els.cartErrorBanner.classList.remove('flash-shake'), 950);
      }
    }

    async function analyzeCartPhoto(fileNameHint = '') {
      if (!cartContext.photoDataUrl) return;
      const apiKey = els.cartGeminiApiKeyInput.value.trim();
      state.geminiApiKey = apiKey;
      Data.saveState(state);

      els.cartPhotoScanOverlay.classList.remove('hidden');
      els.cartMatchBanner.classList.add('hidden');
      els.cartErrorBanner.classList.add('hidden');

      if (apiKey) {
        try {
          const aiRes = await Utils.runCartGeminiVisionAI(
            apiKey,
            cartContext.photoDataUrl,
            state.seniors,
            state.dailyMenu
          );
          els.cartPhotoScanOverlay.classList.add('hidden');

          if (!aiRes.isValid || !aiRes.detectedName) {
            triggerCartErrorState(aiRes.errorReason || '未偵測到清晰餐牌或餐盤歪斜，請重新拍攝或手動指定長輩');
            return;
          }

          const matched = state.seniors.find(
            (s) => s.name === aiRes.detectedName || aiRes.detectedName.includes(s.name) || s.name.includes(aiRes.detectedName)
          );
          if (!matched) {
            triggerCartErrorState(`餐牌姓名「${aiRes.detectedName}」不在機構名冊中，請確認餐牌或手動指定長輩`);
            return;
          }

          populateCartForSenior(matched, aiRes);
          return;
        } catch (err) {
          els.cartPhotoScanOverlay.classList.add('hidden');
          triggerCartErrorState(`AI 視覺辨識失敗（${err.message}），請確認 API Key 或手動指定長輩`);
          return;
        }
      }

      // 無 API Key 時：僅在檔名明確含長輩姓名且非異常時配對，絕不假造預設為林美惠
      setTimeout(() => {
        els.cartPhotoScanOverlay.classList.add('hidden');
        if (fileNameHint && !/異常|遮擋|歪斜|error/i.test(fileNameHint)) {
          const matchedByFile = state.seniors.find((s) => fileNameHint.includes(s.name));
          if (matchedByFile) {
            const menu = Utils.getEffectiveMenuForSenior(matchedByFile, state);
            Utils.runSimulatedAI(matchedByFile, menu).then((aiRes) => {
              populateCartForSenior(matchedByFile, aiRes);
            });
            return;
          }
        }
        triggerCartErrorState('無法從照片自動辨識餐牌（尚未設定 Gemini API Key，或未偵測到有效名牌）。請填入 API Key 重新辨識，或手動指定長輩。');
      }, 650);
    }

    function openCartScannerModal() {
      cartContext.seniorId = null;
      cartContext.photoDataUrl = null;
      els.cartPhotoInput.value = '';
      els.cartGeminiApiKeyInput.value = state.geminiApiKey || '';
      els.btnRunCartAI.classList.add('hidden');
      els.cartPhotoPreviewWrap.classList.add('hidden');
      els.cartPhotoScanOverlay.classList.add('hidden');
      els.cartMatchBanner.classList.add('hidden');
      els.cartErrorBanner.classList.add('hidden');
      els.cartResultSection.classList.add('hidden');
      els.btnCartSaveRecord.disabled = true;
      els.cartScanModal.classList.remove('hidden');
    }

    function closeCartScannerModal() {
      els.cartScanModal.classList.add('hidden');
    }

    els.btnOpenCartScanner.addEventListener('click', openCartScannerModal);
    els.btnCloseCartModal.addEventListener('click', closeCartScannerModal);
    els.btnCancelCartModal.addEventListener('click', closeCartScannerModal);
    els.cartScanModal.addEventListener('click', (e) => {
      if (e.target === els.cartScanModal) closeCartScannerModal();
    });

    els.cartFeedbackToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-feedback-mode]');
      if (!btn) return;
      cartContext.feedbackMode = btn.dataset.feedbackMode;
      els.cartFeedbackToggle.querySelectorAll('[data-feedback-mode]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      showToast(
        cartContext.feedbackMode === 'audio'
          ? '🔊 已切換為「提示音模式」'
          : '📳 已切換為「靜音震動模式」'
      );
    });

    els.btnTriggerCartPhoto.addEventListener('click', () => els.cartPhotoInput.click());
    els.cartPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        cartContext.photoDataUrl = reader.result;
        els.cartPhotoPreviewImg.src = reader.result;
        els.cartPhotoPreviewWrap.classList.remove('hidden');
        els.btnRunCartAI.classList.remove('hidden');
        analyzeCartPhoto(file.name);
      };
      reader.readAsDataURL(file);
    });

    els.btnRunCartAI.addEventListener('click', () => {
      analyzeCartPhoto('');
    });

    els.btnCartManualAssign.addEventListener('click', async () => {
      const senior = state.seniors.find((s) => s.id === els.cartManualSeniorSelect.value);
      if (!senior) return;
      const menu = Utils.getEffectiveMenuForSenior(senior, state);
      const aiRes = await Utils.runSimulatedAI(senior, menu);
      populateCartForSenior(senior, aiRes);
    });

    els.cartSlidersList.addEventListener('input', (e) => {
      const slider = e.target.closest('[data-cart-comp-id]');
      if (!slider) return;
      const compId = slider.dataset.cartCompId;
      const val = Number(slider.value);
      cartContext.compartments[compId] = val;
      const pctEl = document.getElementById(`cartSliderPct_${compId}`);
      if (pctEl) pctEl.textContent = `${val}%`;
      const senior = state.seniors.find((s) => s.id === cartContext.seniorId);
      if (senior) updateCartMetrics(senior);
    });

    els.btnCartSaveRecord.addEventListener('click', () => {
      const senior = state.seniors.find((s) => s.id === cartContext.seniorId);
      if (!senior) return;
      commitCartRecord(senior, true);
      closeCartScannerModal();
    });

    // ==================== 任務三：複製團膳對接單 ====================
    els.btnCopyVendorOrder.addEventListener('click', async () => {
      const stats = computeVendorStats();
      const notes = els.cateringVendorNotes.value.trim();
      const lines = [
        `【聰明吃 Jabaday｜外包團膳廠商下週訂餐統計與烹調建議單】`,
        `製表日期：${Utils.formatTodayDisplay()}｜把關營養師：${state.dietitianName || '王雅婷 營養師'}`,
        `今日總訂餐人數：${stats.total} 份`,
        ``,
        `▶ 餐別統計：一般葷食 ${stats.dietCounts['一般葷食']} 份｜蛋奶素 ${stats.dietCounts['蛋奶素']} 份｜全素 ${stats.dietCounts['全素']} 份`,
        `▶ 質地統計：一般質地 ${stats.textureCounts['一般質地']} 份｜軟質餐 ${stats.textureCounts['軟質餐']} 份｜細碎餐 ${stats.textureCounts['細碎餐']} 份｜泥狀餐 ${stats.textureCounts['泥狀餐']} 份`,
        `▶ 份量統計：大份(1.2x) ${stats.portionCounts['大份']} 份｜全份(1.0x) ${stats.portionCounts['全份']} 份｜半份(0.5x) ${stats.portionCounts['半份']} 份`,
        ``,
        `▶ 營養師給團膳廠商烹調建議：`,
        notes,
      ].join('\n');

      try {
        await navigator.clipboard.writeText(lines);
        showToast('✅ 已複製團膳對接單！可直接貼入團膳廠商 LINE 群組');
      } catch {
        showToast('⚠️ 瀏覽器不支援自動複製，請手動選取文字複製');
      }
    });
  }

  function refreshAllActiveViews() {
    renderDashboard();
    renderCartSubview();
    renderCaregiverAlertsList();
    if (state.activeRole === 'caregiver') {
      renderTrendsTab();
      renderDailyMenuTab();
    } else if (state.activeRole === 'dietitian') {
      renderDietitianView();
      renderDietitianOverview();
    } else if (state.activeRole === 'family') {
      renderFamilyView();
    }
  }

  function applyRemoteSyncPayload(payload) {
    if (!payload) return;
    if (Array.isArray(payload.seniors)) {
      payload.seniors.forEach((remoteS) => {
        const localIdx = state.seniors.findIndex((ls) => ls.id === remoteS.id || ls.name === remoteS.name);
        if (localIdx >= 0) {
          const localS = state.seniors[localIdx];
          const existingPhoto = localS.todayRecord?.photoDataUrl || null;
          const existingHistory = Array.isArray(localS.history) ? localS.history : [];
          const existingDraft = localS.dietitianReview?.aiDraft || '';

          state.seniors[localIdx] = {
            ...localS,
            ...remoteS,
            history: existingHistory,
            dietitianReview: {
              ...(localS.dietitianReview || {}),
              ...(remoteS.dietitianReview || {}),
              aiDraft: remoteS.dietitianReview?.aiDraft || existingDraft,
            },
          };

          if (state.seniors[localIdx].todayRecord && !state.seniors[localIdx].todayRecord.photoDataUrl && existingPhoto) {
            state.seniors[localIdx].todayRecord.photoDataUrl = existingPhoto;
          }
          if (remoteS.todayRecord) {
            const todayISO = Data.getTodayISO();
            const pt = state.seniors[localIdx].history.find((h) => h.date === todayISO);
            if (pt) {
              pt.overallPct = remoteS.todayRecord.overallPct;
              pt.calories = remoteS.todayRecord.consumedKcal;
              pt.protein = remoteS.todayRecord.consumedProtein;
            } else {
              state.seniors[localIdx].history.push({
                date: todayISO,
                overallPct: remoteS.todayRecord.overallPct,
                calories: remoteS.todayRecord.consumedKcal,
                protein: remoteS.todayRecord.consumedProtein,
              });
            }
          }
        } else {
          const newSenior = {
            ...remoteS,
            history: Data.buildHistory([80, 82, 78, 85, 80, 82, remoteS.todayRecord?.overallPct ?? null], 80, 4),
            dietitianReview: remoteS.dietitianReview || {
              reviewStatus: 'pending',
              urgent: remoteS.status === 'red',
              aiDraft: `${remoteS.name}本月整體進食穩定。`,
              quickOrders: [],
            },
          };
          state.seniors.push(newSenior);
        }
      });
    }
    if (Array.isArray(payload.portionChangeLogs)) {
      state.portionChangeLogs = payload.portionChangeLogs;
    }
    if (payload.dailyMenu) {
      state.dailyMenu = payload.dailyMenu;
    }
    if (payload.activeWeekday) {
      state.activeWeekday = payload.activeWeekday;
    }

    Data.saveState(state);
    refreshAllActiveViews();
    showToast(`📡 收到即時同步更新（${payload.reason || '遠端裝置'}），畫面已自動刷新！`);
  }

  function connectRealtimeSync() {
    const urlCode = new URLSearchParams(window.location.search).get('code');
    const code = (urlCode || state.syncCode || 'JABA-888').trim().toUpperCase() || 'JABA-888';
    state.syncCode = code;
    if (urlCode) {
      Data.saveState(state);
    }
    els.syncCodeInput.value = code;

    Sync?.connect(
      code,
      (payload) => applyRemoteSyncPayload(payload),
      (status, label) => {
        els.syncStatusBadge.textContent = status === 'online' ? '🟢 已自動連線' : label;
      }
    );
  }

  function bindSyncEvents() {
    const applyCode = () => {
      const nextCode = els.syncCodeInput.value.trim().toUpperCase() || 'JABA-888';
      state.syncCode = nextCode;
      Data.saveState(state);
      connectRealtimeSync();
      els.syncCodePopover.classList.add('hidden');
      showToast(`🔗 已切換連線頻道為「${nextCode}」`);
    };

    els.syncStatusBadge.addEventListener('click', () => {
      els.syncCodePopover.classList.toggle('hidden');
    });

    els.btnApplySyncCode.addEventListener('click', applyCode);
    els.btnPushSyncNow.addEventListener('click', () => {
      Sync?.publishUpdate(state, `手動推播名單（共 ${state.seniors.length} 位）`);
      showToast(`🔄 已將目前 ${state.seniors.length} 位長輩名單與紀錄推播同步！`);
    });

    const getPairingUrl = () => {
      const code = state.syncCode || 'JABA-888';
      return `${window.location.origin}${window.location.pathname}?code=${encodeURIComponent(code)}`;
    };

    els.btnOpenQrModal.addEventListener('click', () => {
      const pairUrl = getPairingUrl();
      els.qrSyncImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(pairUrl)}`;
      els.qrSyncUrlText.textContent = pairUrl;
      els.qrSyncModal.classList.remove('hidden');
    });

    els.btnCloseQrModal.addEventListener('click', () => {
      els.qrSyncModal.classList.add('hidden');
    });

    els.qrSyncModal.addEventListener('click', (e) => {
      if (e.target === els.qrSyncModal) els.qrSyncModal.classList.add('hidden');
    });

    els.btnCopyQrUrl.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getPairingUrl());
        showToast('📋 已複製配對連結！手機打開即自動連線');
      } catch {
        showToast('⚠️ 請長按網址複製');
      }
    });
    els.syncCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyCode();
    });

    // 同機 LocalStorage 變更備援監聽
    window.addEventListener('storage', (e) => {
      if (e.key !== Data.STORAGE_KEY || !e.newValue) return;
      try {
        const updated = JSON.parse(e.newValue);
        if (updated && Array.isArray(updated.seniors)) {
          state = updated;
          refreshAllActiveViews();
        }
      } catch {
        // 忽略解析錯誤
      }
    });
  }

  function init() {
    cacheDom();
    els.seniorSearchInput.value = '';
    searchQuery = '';
    bindEvents();
    bindSyncEvents();
    renderDashboard();
    switchRole(state.activeRole || 'caregiver');
    connectRealtimeSync();
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    switchRole,
    switchCaregiverTab,
  };
})();
