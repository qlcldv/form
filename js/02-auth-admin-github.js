// =========================================================================
// 02-auth-admin-github.js: Đăng nhập, Phân quyền RBAC, Start Hub, Admin Center, GitHub Sync
// =========================================================================

// === CÁC HÀM QUẢN TRỊ USER, ĐĂNG NHẬP & PHÂN QUYỀN (RBAC) ===
function appendAuditLog(actionText) {
    try {
        const raw = localStorage.getItem(AUDIT_LOGS_KEY);
        const logs = raw ? JSON.parse(raw) : [];
        const actor = currentUser ? `${currentUser.fullName} (@${currentUser.username})` : 'Hệ thống';
        logs.unshift({
            time: new Date().toLocaleString('vi-VN', { hour12: false }),
            actor: actor,
            action: actionText
        });
        if (logs.length > 120) logs.length = 120;
        localStorage.setItem(AUDIT_LOGS_KEY, JSON.stringify(logs));
    } catch (e) {}
}

function renderAdminAuditLogs() {
    const wrap = document.getElementById('adm_audit_logs_wrap');
    if (!wrap) return;
    let logs = [];
    try {
        const raw = localStorage.getItem(AUDIT_LOGS_KEY);
        if (raw) logs = JSON.parse(raw);
    } catch (e) {}
    if (logs.length === 0) {
        wrap.innerHTML = `<div style="color:#64748b; font-style:italic; text-align:center; padding:14px;">Chưa có nhật ký hoạt động nào.</div>`;
        return;
    }
    wrap.innerHTML = logs.map(l => `
        <div style="padding:6px 4px; border-bottom:1px dashed #e2e8f0; display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <span><b>${escapeHtml(l.actor)}:</b> ${escapeHtml(l.action)}</span>
            <span style="color:#64748b; font-size:11px; white-space:nowrap;">🕒 ${escapeHtml(l.time)}</span>
        </div>
    `).join('');
}

function clearSystemAuditLogs() {
    openConfirmActionModal(
        "Xác nhận xóa Nhật ký hệ thống",
        "Bạn có chắc chắn muốn xóa toàn bộ <b>Nhật ký hoạt động &amp; Bảo mật</b> trên thiết bị này không?",
        () => {
            try { localStorage.removeItem(AUDIT_LOGS_KEY); } catch (e) {}
            renderAdminAuditLogs();
            showToast("🗑 Đã xóa nhật ký hoạt động hệ thống!");
        },
        '#dc2626',
        'Xóa nhật ký'
    );
}

function exportAdminMasterConfig() {
    const customSamples = Object.assign({}, sampleImagesCache);
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('cldv_sample_') && !customSamples[k]) {
                customSamples[k] = localStorage.getItem(k);
            }
        }
    } catch (e) {}
    const pkg = {
        exportedAt: new Date().toLocaleString('vi-VN'),
        exportedBy: currentUser ? currentUser.fullName : 'Admin',
        usersDB: ensureUsersPasswordsHashed(usersDB),
        customCriteriaConfig,
        systemSettings,
        unitList,
        customSamples
    };
    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CauHinh_Master_CLDV_${getLocalDateISO(0)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAuditLog("Xuất gói Cấu hình Master (.json - mật khẩu đã mã hóa SHA-256)");
    showToast("📤 Đã tải xuống gói Cấu hình Master (.json)!");
}

function importAdminMasterConfig(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const pkg = JSON.parse(e.target.result);
            const currentState = collectCurrentFormState();
            if (Array.isArray(pkg.usersDB)) {
                usersDB = ensureUsersPasswordsHashed(pkg.usersDB);
                saveUsersDB();
            }
            if (pkg.customCriteriaConfig) {
                customCriteriaConfig = Object.assign({ added: [], overrides: {}, deletedIds: [], hiddenSampleIds: [] }, pkg.customCriteriaConfig);
                try { localStorage.setItem(CUSTOM_CRITERIA_KEY, JSON.stringify(customCriteriaConfig)); } catch (err) {}
            }
            if (pkg.systemSettings) {
                systemSettings = Object.assign({}, systemSettings, pkg.systemSettings);
                try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (err) {}
            }
            if (Array.isArray(pkg.unitList)) {
                unitList = pkg.unitList;
                try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (err) {}
            }
            if (pkg.customSamples && typeof pkg.customSamples === 'object') {
                Object.keys(pkg.customSamples).forEach(k => {
                    if (pkg.customSamples[k]) sampleImagesCache[k] = pkg.customSamples[k];
                });
                await idbSetItem(SAMPLE_IDB_KEY, sampleImagesCache);
            }
            renderAllSectionsOnce();
            restoreStateObject(currentState);
            applySystemSettingsToDOM();
            applyUserPermissionsToUI();
            renderAdminUsersList();
            renderAdminCriteriaList();
            loadSystemSettingsToUI();
            renderAdminUnitsList();
            countFail();
            appendAuditLog("Nạp đồng bộ gói Cấu hình Master (.json)");
            showToast("📥 Đã nạp thành công toàn bộ gói Cấu hình Master (giữ nguyên nháp đang làm)!");
        } catch (err) {
            showToast("⚠ File cấu hình không hợp lệ!");
        }
    };
    reader.readAsText(file);
    event.target.value = "";
}

function loadRBACAndConfigFromStorage() {
    try {
        const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);
        usersDB = rawUsers ? ensureUsersPasswordsHashed(JSON.parse(rawUsers)) : JSON.parse(JSON.stringify(defaultUsersDB));
    } catch (e) {
        usersDB = JSON.parse(JSON.stringify(defaultUsersDB));
    }
    try {
        const rawCrit = localStorage.getItem(CUSTOM_CRITERIA_KEY);
        if (rawCrit) {
            customCriteriaConfig = Object.assign({ added: [], overrides: {}, deletedIds: [], hiddenSampleIds: [] }, JSON.parse(rawCrit));
        }
    } catch (e) {}
    try {
        const rawSys = localStorage.getItem(SYS_SETTINGS_KEY);
        if (rawSys) systemSettings = Object.assign({}, systemSettings, JSON.parse(rawSys));
    } catch (e) {}
    try {
        const rawUnits = localStorage.getItem(CUSTOM_UNITS_KEY);
        if (rawUnits) unitList = JSON.parse(rawUnits);
    } catch (e) {}

    syncEvaluatorDropdownFromUsersDB();
    applySystemSettingsToDOM();
    updateUnitCountBadgeUI();
}

function updateUnitCountBadgeUI() {
    const el = document.getElementById('unit_count_label');
    if (el) el.innerText = unitList.length;
    const hubEl = document.getElementById('hub_unit_count_label');
    if (hubEl) hubEl.innerText = unitList.length;
}

function saveUsersDB() {
    usersDB = ensureUsersPasswordsHashed(usersDB);
    try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(usersDB)); } catch (e) {}
    syncEvaluatorDropdownFromUsersDB();
    renderLoginQuickChips();
}

function syncEvaluatorDropdownFromUsersDB() {
    const activeUsers = usersDB.filter(u => u.active !== false);
    const optionsHtml = `<option value="">-- Chọn Cán bộ --</option>` + activeUsers.map((u, idx) =>
        `<option value="${escapeHtml(u.fullName)}">${idx + 1}. ${escapeHtml(u.fullName)} (${u.role === 'admin' ? 'Admin' : 'CB ĐG'})</option>`
    ).join('');
    ['inp_user', 'hub_inp_user'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const curVal = sel.value;
        sel.innerHTML = optionsHtml;
        if (curVal) sel.value = curVal;
    });
    renderLoginQuickChips();
}

// Chỉ hiển thị các tài khoản Đánh giá viên (role !== 'admin') ngoài màn hình đăng nhập
function renderLoginQuickChips() {
    const mount = document.getElementById('login_quick_chips_mount');
    if (!mount) return;
    const evaluators = usersDB.filter(u => u.active !== false && u.role !== 'admin');
    mount.innerHTML = evaluators.map(u =>
        `<button type="button" class="quick-acc-btn" onclick="fillQuickLogin('${String(u.username || '').replace(/'/g, "\\'")}', '')">👤 ${escapeHtml(u.fullName)}</button>`
    ).join('');
}

function fillQuickLogin(u, p) {
    document.getElementById('login_username').value = u;
    const passEl = document.getElementById('login_password');
    if (passEl) {
        passEl.value = p || '';
        passEl.focus();
    }
    document.getElementById('login_error_msg').style.display = 'none';
}

async function handleLoginSubmit(e) {
    if (e) e.preventDefault();
    const uInput = (document.getElementById('login_username').value || '').trim().toLowerCase();
    const pInput = (document.getElementById('login_password').value || '').trim();
    const errBox = document.getElementById('login_error_msg');

    const found = usersDB.find(acc => acc.username.toLowerCase() === uInput && verifyPassword(pInput, acc.password));
    if (!found) {
        errBox.innerText = '❌ Tên đăng nhập hoặc mật khẩu không chính xác!';
        errBox.style.display = 'block';
        return;
    }
    if (found.active === false) {
        errBox.innerText = '⛔ Tài khoản này hiện đang bị Admin tạm khóa!';
        errBox.style.display = 'block';
        return;
    }

    // Tự động nâng cấp mật khẩu cũ (nếu có) sang SHA-256
    if (found.password && !String(found.password).startsWith('sha256:')) {
        found.password = hashPassword(pInput);
        saveUsersDB();
    }

    errBox.style.display = 'none';
    await setActiveSessionUser(found, { openHub: true });
    appendAuditLog(`Đăng nhập hệ thống (${found.role === 'admin' ? 'Admin' : 'User'})`);
    showToast(`👋 Xin chào ${found.fullName} (${found.role === 'admin' ? 'Quản trị viên' : 'Đánh giá viên'})!`);
}

let isAuditSessionActive = false;
let _cachedHubDraft = null;

function getUserDraftKey(username) {
    const u = (username || (currentUser && currentUser.username) || '').trim().toLowerCase();
    return u ? `${DRAFT_STORAGE_KEY}__${u}` : null;
}

function persistSessionState() {
    if (!currentUser) return;
    try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
            username: currentUser.username,
            inAudit: !!isAuditSessionActive
        }));
    } catch (e) {}
}

function setAppScreen(screenName, options = {}) {
    const loginEl = document.getElementById('loginOverlay');
    const hubEl = document.getElementById('startHubScreen');
    const inputEl = document.getElementById('inputScreen');
    const printEl = document.getElementById('print-section');
    const fabEl = document.querySelector('.fab-bar');
    const jumpEl = document.getElementById('floatingQuickJump');

    if (screenName === 'login') {
        isAuditSessionActive = false;
        if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet();
        if (loginEl) loginEl.style.display = 'flex';
        if (hubEl) hubEl.style.display = 'none';
        if (inputEl) inputEl.style.display = 'none';
        if (printEl) printEl.style.display = 'none';
        if (fabEl) fabEl.style.display = 'none';
        if (jumpEl) jumpEl.style.display = 'none';
        document.body.classList.add('login-locked');
    } else if (screenName === 'hub') {
        isAuditSessionActive = false;
        if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet();
        if (loginEl) loginEl.style.display = 'none';
        if (hubEl) hubEl.style.display = 'block';
        if (inputEl) inputEl.style.display = 'none';
        if (printEl) printEl.style.display = 'none';
        if (fabEl) fabEl.style.display = 'none';
        if (jumpEl) jumpEl.style.display = 'none';
        document.body.classList.remove('login-locked');
        persistSessionState();
        refreshStartHubUI();
        window.scrollTo(0, 0);
    } else if (screenName === 'audit') {
        isAuditSessionActive = true;
        if (loginEl) loginEl.style.display = 'none';
        if (hubEl) hubEl.style.display = 'none';
        if (inputEl) inputEl.style.display = 'block';
        if (printEl) printEl.style.display = 'none';
        if (jumpEl) jumpEl.style.display = 'none';
        document.body.classList.remove('login-locked');
        persistSessionState();
        if (!options.preserveSubView && typeof openAuditMap === 'function') {
            openAuditMap(true);
        } else if (typeof syncFabVisibility === 'function') {
            syncFabVisibility();
        }
        window.scrollTo(0, 0);
    } else if (screenName === 'print') {
        isAuditSessionActive = true;
        if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet();
        if (loginEl) loginEl.style.display = 'none';
        if (hubEl) hubEl.style.display = 'none';
        if (inputEl) inputEl.style.display = 'none';
        if (printEl) printEl.style.display = 'block';
        if (fabEl) fabEl.style.display = 'none';
        if (jumpEl) jumpEl.style.display = 'none';
        document.body.classList.remove('login-locked');
        window.scrollTo(0, 0);
    }
}

async function readUserDraftRaw(username) {
    const key = getUserDraftKey(username);
    if (!key) return null;
    try {
        let data = await idbGetItem(key);
        if (!data) {
            const raw = localStorage.getItem(key);
            if (raw) data = JSON.parse(raw);
        }
        return (data && typeof data === 'object') ? data : null;
    } catch (e) {
        return null;
    }
}

function clearUserDraftStorage(username) {
    const key = getUserDraftKey(username);
    if (!key) return;
    try { localStorage.removeItem(key); } catch (e) {}
    idbRemoveItem(key);
}

function hasMeaningfulDraft(data) {
    if (!data || typeof data !== 'object') return false;
    const hasDvkd = !!(data.dvkd && String(data.dvkd).trim());
    const hasErr = Array.isArray(data.errorList) && data.errorList.length > 0;
    const hasStaff = Array.isArray(data.staffList) && data.staffList.length > 0;
    const hasVerified = data.verifiedCriteriaMap && Object.keys(data.verifiedCriteriaMap).some(k => data.verifiedCriteriaMap[k]);
    return hasDvkd || hasErr || hasStaff || hasVerified;
}

function archiveDraftObjectToBasket(draftObj) {
    if (!draftObj || !draftObj.dvkd || !String(draftObj.dvkd).trim()) return false;
    const dvkd = String(draftObj.dvkd).trim();
    const dateVal = draftObj.date || getLocalDateISO(0);
    const key = `${dvkd}__${dateVal}`;
    const basket = getUnitBasket();
    const item = Object.assign({}, draftObj, {
        ownerUsername: currentUser ? currentUser.username : (draftObj.ownerUsername || 'guest'),
        savedAt: draftObj.savedAt || new Date().toLocaleTimeString('vi-VN'),
        savedDateFull: draftObj.savedDateFull || new Date().toLocaleString('vi-VN')
    });
    basket[key] = item;
    persistUnitBasket(basket);
    updateBasketCountBadge();
    return true;
}

async function refreshStartHubUI() {
    if (!currentUser) return;
    const isAdmin = currentUser.role === 'admin';
    const hubName = document.getElementById('hub_user_name');
    const hubRole = document.getElementById('hub_user_role_tag');
    const hubAdminBtn = document.getElementById('hub_btn_admin');
    if (hubName) hubName.innerText = currentUser.fullName;
    if (hubRole) {
        hubRole.innerText = isAdmin ? 'ADMIN' : 'USER';
        hubRole.classList.toggle('admin', isAdmin);
    }
    if (hubAdminBtn) hubAdminBtn.style.display = isAdmin ? 'inline-flex' : 'none';
    updateUnitCountBadgeUI();
    updateBasketCountBadge();

    // Đồng bộ ngày mặc định hôm nay & cán bộ đánh giá
    const hubDate = document.getElementById('hub_inp_date');
    if (hubDate && !hubDate.value) hubDate.value = getLocalDateISO(0);
    const hubUser = document.getElementById('hub_inp_user');
    if (hubUser) {
        syncEvaluatorDropdownFromUsersDB();
        hubUser.value = currentUser.fullName;
        hubUser.disabled = (!isAdmin && systemSettings.lockEvaluatorName !== false);
    }
    const hubDvkd = document.getElementById('hub_inp_dvkd');
    if (hubDvkd) hubDvkd.classList.remove('hub-field-error');

    // Kiểm tra xem tài khoản NÀY có phiếu làm dở không
    const draft = await readUserDraftRaw(currentUser.username);
    const resumeCard = document.getElementById('hub_resume_card');
    if (hasMeaningfulDraft(draft)) {
        _cachedHubDraft = draft;
        const dvkdText = (draft.dvkd || '').trim() || 'Chưa đặt tên ĐVKD';
        const dateText = draft.date ? draft.date.split('-').reverse().join('/') : '--/--/----';
        const errCnt = Array.isArray(draft.errorList) ? draft.errorList.length : 0;
        const stfCnt = Array.isArray(draft.staffList) ? draft.staffList.length : 0;
        const verCnt = draft.verifiedCriteriaMap ? Object.keys(draft.verifiedCriteriaMap).filter(k => draft.verifiedCriteriaMap[k]).length : 0;
        const totalIssues = errCnt + stfCnt;

        const dvkdEl = document.getElementById('hub_resume_dvkd');
        const dateEl = document.getElementById('hub_resume_date');
        const metaEl = document.getElementById('hub_resume_meta');
        if (dvkdEl) dvkdEl.innerText = dvkdText;
        if (dateEl) dateEl.innerText = dateText;
        if (metaEl) {
            metaEl.innerHTML = `
                <span class="hub-resume-pill ${totalIssues > 0 ? 'warn' : 'ok'}">${totalIssues > 0 ? `⚠️ ${totalIssues} tồn tại` : '✔ Chưa có lỗi'}</span>
                <span class="hub-resume-pill">👁️ Đã kiểm ${verCnt} mục</span>
                ${draft.savedAt ? `<span class="hub-resume-pill">💾 Lưu lúc ${escapeHtml(draft.savedAt)}</span>` : ''}
            `;
        }
        if (resumeCard) resumeCard.style.display = 'block';
    } else {
        _cachedHubDraft = null;
        if (resumeCard) resumeCard.style.display = 'none';
    }
}

function startNewAuditFromHub() {
    const dvkdInput = document.getElementById('hub_inp_dvkd');
    const dateInput = document.getElementById('hub_inp_date');
    const userInput = document.getElementById('hub_inp_user');
    const newDvkd = (dvkdInput?.value || '').trim();
    if (!newDvkd) {
        if (dvkdInput) {
            dvkdInput.classList.add('hub-field-error');
            dvkdInput.focus();
        }
        showToast("⚠️ Vui lòng chọn hoặc nhập Tên ĐVKD trước khi bắt đầu đánh giá!");
        return;
    }
    const newDate = (dateInput?.value || '') || getLocalDateISO(0);
    const newUser = (userInput?.value || '') || (currentUser ? currentUser.fullName : '');

    const launchBlankAudit = () => {
        confirmClearDraft(true, true);
        document.getElementById('inp_dvkd').value = newDvkd;
        document.getElementById('inp_date').value = newDate;
        document.getElementById('inp_user').value = newUser;
        updateUnitSummaryBar();

        const card = document.getElementById('unit_info_card');
        const btn = document.getElementById('unit_toggle_btn');
        if (card) card.classList.remove('expanded');
        if (btn) btn.innerText = 'Sửa ▼';

        if (dvkdInput) dvkdInput.value = '';
        _cachedHubDraft = null;
        setAppScreen('audit');
        saveDraft();
        showToast(`🚀 Bắt đầu đánh giá ${newDvkd}!`);
    };

    if (_cachedHubDraft && hasMeaningfulDraft(_cachedHubDraft)) {
        const oldUnit = (_cachedHubDraft.dvkd || '').trim() || 'Phiếu cũ';
        openConfirmActionModal(
            '📌 Có phiếu đang đánh giá dở',
            `Bạn đang có phiếu chấm dở của <b>${escapeHtml(oldUnit)}</b>.<br><br>Khi tạo phiếu trắng mới cho <b>${escapeHtml(newDvkd)}</b>, hệ thống sẽ <b>tự động cất phiếu cũ vào Giỏ ĐVKD</b> để tránh mất dữ liệu. Bạn muốn tiếp tục?`,
            () => {
                archiveDraftObjectToBasket(_cachedHubDraft);
                launchBlankAudit();
            },
            '#0052cc',
            'Cất phiếu cũ & Bắt đầu mới'
        );
    } else {
        launchBlankAudit();
    }
}

async function resumeUserDraftFromHub() {
    if (!currentUser) return;
    const ok = await loadDraft(currentUser.username);
    if (!ok) {
        showToast("⚠️ Không tìm thấy bản nháp. Mời tạo phiếu đánh giá mới!");
        refreshStartHubUI();
        return;
    }
    const card = document.getElementById('unit_info_card');
    const btn = document.getElementById('unit_toggle_btn');
    if (card) card.classList.remove('expanded');
    if (btn) btn.innerText = 'Sửa ▼';
    setAppScreen('audit');
    showToast(`▶ Đang tiếp tục chấm: ${document.getElementById('inp_dvkd').value || 'Phiếu nháp'}!`);
}

function archiveDraftAndFocusNew() {
    if (_cachedHubDraft && hasMeaningfulDraft(_cachedHubDraft)) {
        const archived = archiveDraftObjectToBasket(_cachedHubDraft);
        clearUserDraftStorage(currentUser?.username);
        _cachedHubDraft = null;
        refreshStartHubUI();
        showToast(archived ? "📥 Đã cất phiếu dở vào Giỏ ĐVKD! Mời chọn ĐVKD mới." : "✔ Đã dọn bản nháp! Mời chọn ĐVKD mới.");
    }
    const inp = document.getElementById('hub_inp_dvkd');
    if (inp) inp.focus();
}

function discardUserDraftFromHub() {
    if (!_cachedHubDraft) return;
    const oldUnit = (_cachedHubDraft.dvkd || '').trim() || 'Phiếu nháp';
    openConfirmActionModal(
        'Xác nhận hủy bản nháp',
        `Bạn có chắc muốn xóa bản nháp đang chấm dở của <b>${escapeHtml(oldUnit)}</b>? (Nếu muốn giữ lại, hãy bấm <b>Cất Giỏ & Tạo mới</b>.)`,
        () => {
            clearUserDraftStorage(currentUser?.username);
            _cachedHubDraft = null;
            confirmClearDraft(true, false);
            refreshStartHubUI();
            showToast("🗑 Đã hủy bản nháp cũ!");
        },
        '#dc2626',
        'Xóa bản nháp'
    );
}

function backToStartHubScreen() {
    if (!currentUser) {
        setAppScreen('login');
        return;
    }
    if (isAuditSessionActive) {
        saveDraft();
    }
    setAppScreen('hub');
}

async function setActiveSessionUser(userObj, options = {}) {
    currentUser = userObj;
    adminInlineEditActive = false;
    applyUserPermissionsToUI();

    if (options.resumeAuditIfPossible) {
        const restored = await loadDraft(userObj.username);
        if (restored && hasMeaningfulDraft(collectCurrentFormState())) {
            const card = document.getElementById('unit_info_card');
            const btn = document.getElementById('unit_toggle_btn');
            if (card) card.classList.remove('expanded');
            if (btn) btn.innerText = 'Sửa ▼';
            setAppScreen('audit');
            return;
        }
    }
    // Mặc định khi vừa đăng nhập mới: đưa về form trắng nền & mở Màn hình 2 (Khởi tạo phiên chấm)
    confirmClearDraft(true, false);
    setAppScreen('hub');
}

function logoutCurrentUser() {
    if (currentUser && isAuditSessionActive) {
        saveDraft();
    }
    closeUserProfileModal();
    closeAdminCenterModal();
    closeMobileMenuSheet();
    currentUser = null;
    adminInlineEditActive = false;
    _cachedHubDraft = null;
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
    document.getElementById('login_password').value = '';
    confirmClearDraft(true, false);
    setAppScreen('login');
    showToast("🚪 Đã đăng xuất khỏi phiên làm việc!");
}

let adminInlineEditActive = false;

function openMobileMenuSheet() {
    const ov = document.getElementById('mobileMenuOverlay');
    if (ov) ov.classList.add('open');
}

function closeMobileMenuSheet() {
    const ov = document.getElementById('mobileMenuOverlay');
    if (ov) ov.classList.remove('open');
}

function syncWatermarkCheckbox(checked) {
    const deskChk = document.getElementById('chk_watermark_img');
    const mobChk = document.getElementById('mob_chk_watermark_img');
    if (deskChk && deskChk.checked !== checked) deskChk.checked = checked;
    if (mobChk && mobChk.checked !== checked) mobChk.checked = checked;
}

function updateMobileSearchToggleUI() {
    const wrap = document.getElementById('step_tabs_wrapper');
    const btn = document.getElementById('btn_mob_search_toggle');
    const hasFilter = isFilterIssuesOnly || isFilterUnverifiedOnly || (currentSearchQuery && currentSearchQuery.length > 0);
    if (btn) {
        const isOpen = wrap ? wrap.classList.contains('mobile-search-open') : false;
        btn.classList.toggle('active', isOpen && !hasFilter);
        btn.classList.toggle('has-filter', !!hasFilter);
    }
    const mobErrBtn = document.getElementById('btn_mob_filter_issues');
    const mobUnvBtn = document.getElementById('btn_mob_filter_unverified');
    if (mobErrBtn) mobErrBtn.classList.toggle('active-err', !!isFilterIssuesOnly);
    if (mobUnvBtn) mobUnvBtn.classList.toggle('active-unv', !!isFilterUnverifiedOnly);
}

function toggleMobileSearchBar(forceState) {
    const wrap = document.getElementById('step_tabs_wrapper');
    if (!wrap) return;
    const willOpen = (forceState !== undefined) ? !!forceState : !wrap.classList.contains('mobile-search-open');
    wrap.classList.toggle('mobile-search-open', willOpen);
    updateMobileSearchToggleUI();
    if (willOpen) {
        setTimeout(() => {
            const inp = document.getElementById('inp_search_criteria');
            if (inp) inp.focus();
        }, 60);
    }
}

function toggleAdminInlineEditMode(forceState) {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (systemSettings.showQuickEditOnRow === false) {
        adminInlineEditActive = false;
        showToast("ℹ️ Chế độ sửa nhanh trên từng dòng đang bị tắt trong Cài đặt chung!");
    } else {
        adminInlineEditActive = (forceState !== undefined) ? !!forceState : !adminInlineEditActive;
    }
    document.body.classList.toggle('is-admin-mode', adminInlineEditActive);

    const deskBtn = document.getElementById('btn_toggle_admin_inline_edit');
    if (deskBtn) {
        deskBtn.style.background = adminInlineEditActive ? '#fff7ed' : '';
        deskBtn.style.color = adminInlineEditActive ? '#c2410c' : '';
        deskBtn.style.borderColor = adminInlineEditActive ? '#fb923c' : '';
        deskBtn.innerHTML = adminInlineEditActive ? '🛠️ Đang sửa tiêu chí' : '🛠️ Sửa tiêu chí';
    }
    const mobChk = document.getElementById('mob_chk_admin_inline_edit');
    if (mobChk) mobChk.checked = adminInlineEditActive;
    const mobMenuBtn = document.getElementById('btn_mob_menu_open');
    if (mobMenuBtn) mobMenuBtn.classList.toggle('has-active-dot', adminInlineEditActive);

    showToast(adminInlineEditActive ? "🛠️ Đã BẬT chế độ sửa/ẩn mẫu trên từng dòng tiêu chí!" : "✔ Đã TẮT chế độ sửa tiêu chí (Giao diện chấm gọn sạch)!");
}

function applyUserPermissionsToUI() {
    if (!currentUser) return;
    const isAdmin = currentUser.role === 'admin';
    const perms = currentUser.perms || { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, allowedSecs: [1,2,3,4,5,6] };

    const canQuickEdit = isAdmin && systemSettings.showQuickEditOnRow !== false;
    if (!canQuickEdit) adminInlineEditActive = false;
    document.body.classList.toggle('is-admin-mode', canQuickEdit && adminInlineEditActive);

    const dispName = document.getElementById('cur_user_display_name');
    const roleTag = document.getElementById('cur_user_role_tag');
    if (dispName) dispName.innerText = currentUser.fullName;
    if (roleTag) {
        roleTag.innerText = isAdmin ? 'ADMIN' : 'USER';
        roleTag.classList.toggle('admin', isAdmin);
    }

    // Đồng bộ tên & vai trò trong Menu Mobile
    const mobName = document.getElementById('mob_menu_user_name');
    const mobRole = document.getElementById('mob_menu_role_tag');
    if (mobName) mobName.innerText = currentUser.fullName;
    if (mobRole) {
        mobRole.innerText = isAdmin ? 'ADMIN' : 'USER';
        mobRole.classList.toggle('admin', isAdmin);
    }

    const btnAdmin = document.getElementById('btn_open_admin_center');
    if (btnAdmin) btnAdmin.style.display = isAdmin ? 'inline-flex' : 'none';
    const btnToggleInline = document.getElementById('btn_toggle_admin_inline_edit');
    if (btnToggleInline) btnToggleInline.style.display = canQuickEdit ? 'inline-flex' : 'none';
    const mobAdminBtn = document.getElementById('mob_menu_admin_btn');
    if (mobAdminBtn) mobAdminBtn.style.display = isAdmin ? 'flex' : 'none';
    const mobAdminToggleRow = document.getElementById('mob_admin_edit_toggle_row');
    if (mobAdminToggleRow) mobAdminToggleRow.style.display = canQuickEdit ? 'flex' : 'none';
    const mobChkInline = document.getElementById('mob_chk_admin_inline_edit');
    if (mobChkInline) mobChkInline.checked = canQuickEdit && adminInlineEditActive;

    // Tự động gán Đánh giá viên theo tài khoản đang đăng nhập (nếu ô Đánh giá viên đang trống hoặc đang bật chế độ khóa tên)
    const inpUser = document.getElementById('inp_user');
    if (inpUser) {
        const curVal = inpUser.value;
        syncEvaluatorDropdownFromUsersDB();
        if (!curVal || (!isAdmin && systemSettings.lockEvaluatorName !== false)) {
            inpUser.value = currentUser.fullName;
        } else {
            inpUser.value = curVal;
        }
        inpUser.disabled = (!isAdmin && systemSettings.lockEvaluatorName !== false);
        updateUnitSummaryBar();
    }

    // Phân quyền nút Đặt lại Đạt cả khu vực
    document.querySelectorAll('.btn-batch-pass').forEach(btn => {
        btn.style.display = (isAdmin || perms.batchPass) ? 'inline-block' : 'none';
    });

    // Phân quyền nút Bỏ qua khu vực
    document.querySelectorAll('.sec-eval-switch').forEach(sw => {
        sw.style.display = (isAdmin || perms.skipSec) ? 'inline-flex' : 'none';
    });

    // Phân quyền Thay ảnh mẫu
    const sampleWrap = document.getElementById('sampleModalUploadWrap');
    if (sampleWrap) {
        sampleWrap.style.display = (isAdmin || perms.editSample) ? 'block' : 'none';
    }

    // Phân quyền Xem & Xuất PDF
    document.querySelectorAll('.btn-preview').forEach(btn => {
        btn.style.display = (isAdmin || perms.printPdf !== false) ? 'inline-flex' : 'none';
    });

    // Phân quyền đổi mức điểm trừ (-1đ đến -5đ) và hình thức xử lý
    document.querySelectorAll('[id^="itype_"], [id^="ipt_"], #st_level_type, #st_level_point, #err_type, #err_point').forEach(sel => {
        sel.disabled = !(isAdmin || perms.customDeduct !== false);
    });

    // Phân quyền thêm lỗi phát sinh ngoài danh mục
    const btnAddManualErr = document.querySelector('button[onclick="toggleManualErrorBox()"]');
    if (btnAddManualErr) {
        btnAddManualErr.style.display = (isAdmin || perms.addManualErr !== false) ? 'inline-block' : 'none';
    }

    // Phân quyền Khu vực được phép đánh giá (ánh xạ sang 9 chặng hướng dẫn)
    const allowedSecs = perms.allowedSecs || [1,2,3,4,5,6];
    const allowedSteps = [];
    AUDIT_STAGES.forEach(st => {
        const tabBtn = document.getElementById('tab_btn_' + st.step);
        const isAllowed = isAdmin || allowedSecs.includes(st.permSec);
        if (tabBtn) tabBtn.style.display = isAllowed ? 'inline-flex' : 'none';
        if (isAllowed) allowedSteps.push(st.step);
    });
    if (!isAdmin && !allowedSteps.includes(currentActiveTab) && allowedSteps.length > 0) {
        switchStepTab(allowedSteps[0]);
    }
    updateBasketCountBadge();
}

function openUserProfileModal() {
    if (!currentUser) return;
    const p = currentUser.perms || {};
    const sumBox = document.getElementById('user_profile_summary');
    if (sumBox) {
        sumBox.innerHTML = `
            <div><b>Họ và tên:</b> ${escapeHtml(currentUser.fullName)}</div>
            <div><b>Username:</b> <code>${escapeHtml(currentUser.username)}</code> • <b>Vai trò:</b> ${currentUser.role === 'admin' ? '👑 Quản trị viên (Admin)' : '👤 Đánh giá viên'}</div>
            <div><b>Chức danh:</b> ${escapeHtml(currentUser.title || 'Chuyên viên')}</div>
            <div style="margin-top:4px; color:#0052cc; font-size:11.5px;">
                <b>Khu vực được phân quyền:</b> Mục ${(p.allowedSecs || [1,2,3,4,5,6]).join(', ')}
            </div>
        `;
    }
    document.getElementById('inp_new_pwd').value = '';
    document.getElementById('userProfileModal').style.display = 'flex';
}

function closeUserProfileModal() {
    document.getElementById('userProfileModal').style.display = 'none';
}

function changeCurrentUserPassword() {
    if (!currentUser) return;
    const newPwd = (document.getElementById('inp_new_pwd').value || '').trim();
    if (!newPwd) {
        showToast("⚠ Vui lòng nhập mật khẩu mới!");
        return;
    }
    const hashed = hashPassword(newPwd);
    const idx = usersDB.findIndex(u => u.username === currentUser.username);
    if (idx >= 0) {
        usersDB[idx].password = hashed;
        currentUser.password = hashed;
        saveUsersDB();
        appendAuditLog("Đổi mật khẩu cá nhân (SHA-256 cục bộ)");
        closeUserProfileModal();
        showToast("🔑 Đã mã hóa & cập nhật mật khẩu mới trên thiết bị này!");
    }
}

// === TRUNG TÂM QUẢN TRỊ ADMIN (5 TABS) ===
function openAdminCenterModal() {
    if (!currentUser || currentUser.role !== 'admin') {
        showToast("⛔ Chỉ tài khoản Admin mới có quyền truy cập Trung tâm Quản trị!");
        return;
    }
    renderAdminUsersList();
    renderAdminCriteriaList();
    loadSystemSettingsToUI();
    renderAdminUnitsList();
    renderAdminAuditLogs();
    loadGitHubSettingsToUI();
    document.getElementById('adminCenterModal').style.display = 'flex';
}

function closeAdminCenterModal() {
    document.getElementById('adminCenterModal').style.display = 'none';
}

function switchAdminTab(tabName) {
    ['users', 'criteria', 'settings', 'units', 'logs'].forEach(t => {
        document.getElementById('adm_tab_btn_' + t)?.classList.toggle('active', t === tabName);
        document.getElementById('adm_pane_' + t)?.classList.toggle('active', t === tabName);
    });
    if (tabName === 'logs') {
        renderAdminAuditLogs();
        loadGitHubSettingsToUI();
    }
}

// === HỆ THỐNG ĐỒNG BỘ CẤU HÌNH QUA GITHUB API (BẢO MẬT SHA-256 CHO REPO PUBLIC) ===
function detectDefaultGitHubRepo() {
    let defaultOwner = '';
    let defaultRepo = '';
    try {
        const host = window.location.hostname;
        const pathParts = window.location.pathname.split('/').filter(Boolean);
        if (host.endsWith('.github.io')) {
            defaultOwner = host.replace('.github.io', '');
            if (pathParts.length > 0 && !pathParts[0].endsWith('.html')) {
                defaultRepo = pathParts[0];
            }
        }
    } catch (e) {}
    return { owner: defaultOwner, repo: defaultRepo, branch: 'main', path: 'config.json', token: '', includeSamples: true };
}

function getGitHubRepoSettings() {
    try {
        const raw = localStorage.getItem(GH_SETTINGS_KEY);
        if (raw) return Object.assign(detectDefaultGitHubRepo(), JSON.parse(raw));
    } catch (e) {}
    return detectDefaultGitHubRepo();
}

function loadGitHubSettingsToUI() {
    const s = getGitHubRepoSettings();
    if (document.getElementById('gh_owner')) document.getElementById('gh_owner').value = s.owner || '';
    if (document.getElementById('gh_repo')) document.getElementById('gh_repo').value = s.repo || '';
    if (document.getElementById('gh_branch')) document.getElementById('gh_branch').value = s.branch || 'main';
    if (document.getElementById('gh_path')) document.getElementById('gh_path').value = s.path || 'config.json';
    if (document.getElementById('gh_token')) document.getElementById('gh_token').value = s.token || '';
    if (document.getElementById('gh_include_samples')) document.getElementById('gh_include_samples').checked = s.includeSamples !== false;
}

function saveGitHubRepoSettings() {
    const settings = {
        owner: (document.getElementById('gh_owner')?.value || '').trim(),
        repo: (document.getElementById('gh_repo')?.value || '').trim(),
        branch: (document.getElementById('gh_branch')?.value || 'main').trim(),
        path: (document.getElementById('gh_path')?.value || 'config.json').trim(),
        token: (document.getElementById('gh_token')?.value || '').trim(),
        includeSamples: document.getElementById('gh_include_samples') ? document.getElementById('gh_include_samples').checked : true
    };
    try {
        localStorage.setItem(GH_SETTINGS_KEY, JSON.stringify(settings));
        showToast("💾 Đã lưu thông tin kết nối GitHub trên máy Admin!");
    } catch (e) {}
    return settings;
}

function utf8ToBase64(str) {
    return window.btoa(unescape(encodeURIComponent(str)));
}

function buildMasterCloudConfigPayload() {
    const includeSamples = document.getElementById('gh_include_samples') ? document.getElementById('gh_include_samples').checked : true;
    const customSamples = {};
    if (includeSamples) {
        Object.assign(customSamples, sampleImagesCache);
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('cldv_sample_') && !customSamples[k]) {
                    customSamples[k] = localStorage.getItem(k);
                }
            }
        } catch (e) {}
    }
    return {
        updatedAt: new Date().toLocaleString('vi-VN'),
        updatedBy: currentUser ? currentUser.fullName : 'Admin',
        timestamp: Date.now(),
        securityVersion: 'sha256-v1',
        usersDB: ensureUsersPasswordsHashed(usersDB),
        customCriteriaConfig,
        systemSettings,
        unitList,
        customSamples
    };
}

async function applyMasterCloudConfig(pkg, forceReRender = false) {
    if (!pkg || typeof pkg !== 'object') return false;
    const prevSig = JSON.stringify({ customCriteriaConfig, unitList });
    if (Array.isArray(pkg.usersDB) && pkg.usersDB.length > 0) {
        usersDB = ensureUsersPasswordsHashed(pkg.usersDB);
        saveUsersDB();
    }
    if (pkg.customCriteriaConfig && typeof pkg.customCriteriaConfig === 'object') {
        customCriteriaConfig = Object.assign({ added: [], overrides: {}, deletedIds: [], hiddenSampleIds: [] }, pkg.customCriteriaConfig);
        try { localStorage.setItem(CUSTOM_CRITERIA_KEY, JSON.stringify(customCriteriaConfig)); } catch (e) {}
    }
    if (pkg.systemSettings && typeof pkg.systemSettings === 'object') {
        systemSettings = Object.assign({}, systemSettings, pkg.systemSettings);
        try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    }
    if (Array.isArray(pkg.unitList) && pkg.unitList.length > 0) {
        unitList = pkg.unitList;
        try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
        updateUnitCountBadgeUI();
    }
    if (pkg.customSamples && typeof pkg.customSamples === 'object') {
        let hasNewSample = false;
        Object.keys(pkg.customSamples).forEach(k => {
            if (pkg.customSamples[k]) {
                sampleImagesCache[k] = pkg.customSamples[k];
                hasNewSample = true;
            }
        });
        if (hasNewSample) {
            await idbSetItem(SAMPLE_IDB_KEY, sampleImagesCache);
        }
    }

    const nextSig = JSON.stringify({ customCriteriaConfig, unitList });
    if (forceReRender || prevSig !== nextSig) {
        const currentState = collectCurrentFormState();
        renderAllSectionsOnce();
        restoreStateObject(currentState);
    }
    applySystemSettingsToDOM();
    if (currentUser) {
        const refreshed = usersDB.find(u => u.username.toLowerCase() === currentUser.username.toLowerCase());
        if (refreshed) currentUser = refreshed;
        applyUserPermissionsToUI();
    }
    countFail();
    return true;
}

async function pullConfigFromCloud(showNotification = false) {
    const badge = document.getElementById('gh_sync_status_badge');
    const s = getGitHubRepoSettings();
    const configPath = s.path || 'config.json';

    const urlsToTry = [`./${configPath}?t=${Date.now()}`];
    if (s.owner && s.repo) {
        urlsToTry.unshift(`https://raw.githubusercontent.com/${s.owner}/${s.repo}/${s.branch || 'main'}/${configPath}?t=${Date.now()}`);
    }

    for (const url of urlsToTry) {
        try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
            const res = await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
            if (timer) clearTimeout(timer);
            if (res.ok) {
                const cloudData = await res.json();
                await applyMasterCloudConfig(cloudData, showNotification);
                if (badge) {
                    badge.innerText = `✔ Đã đồng bộ (${cloudData.updatedAt || 'Mới nhất'})`;
                    badge.style.background = '#d1fae5';
                    badge.style.color = '#047857';
                }
                if (showNotification) {
                    showToast(`☁️ Đã nạp cấu hình Cloud mới nhất (${cloudData.updatedAt || ''})!`);
                }
                return true;
            }
        } catch (err) {}
    }
    if (showNotification) {
        showToast("ℹ Chưa có file config.json trên GitHub. Admin hãy bấm 'Đẩy cấu hình lên GitHub' lần đầu!");
    }
    return false;
}

async function pushConfigToGitHub() {
    const s = saveGitHubRepoSettings();
    if (!s.owner || !s.repo || !s.token) {
        showToast("⚠ Vui lòng nhập đủ: Tài khoản GitHub (Owner), Tên Repo và mã Token!");
        return;
    }

    const badge = document.getElementById('gh_sync_status_badge');
    if (badge) {
        badge.innerText = "⏳ Đang đẩy lên GitHub...";
        badge.style.background = "#fef3c7";
        badge.style.color = "#b45309";
    }

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(s.owner)}/${encodeURIComponent(s.repo)}/contents/${s.path || 'config.json'}`;
    const headers = {
        'Authorization': `Bearer ${s.token}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
    };

    try {
        let existingSha = null;
        const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(s.branch || 'main')}&t=${Date.now()}`, { headers });
        if (getRes.ok) {
            const fileMeta = await getRes.json();
            existingSha = fileMeta.sha;
        }

        const payloadObj = buildMasterCloudConfigPayload();
        const jsonString = JSON.stringify(payloadObj, null, 2);
        const sizeKB = Math.round(jsonString.length / 1024);
        const bodyData = {
            message: `Cập nhật cấu hình CLDV bảo mật SHA-256 bởi Admin (${payloadObj.updatedAt})`,
            content: utf8ToBase64(jsonString),
            branch: s.branch || 'main'
        };
        if (existingSha) bodyData.sha = existingSha;

        const putRes = await fetch(apiUrl, {
            method: 'PUT',
            headers: headers,
            body: JSON.stringify(bodyData)
        });

        if (!putRes.ok) {
            const errJson = await putRes.json().catch(() => ({}));
            throw new Error(errJson.message || `Lỗi HTTP ${putRes.status}`);
        }

        if (badge) {
            badge.innerText = `✔ Đã đẩy (${sizeKB} KB • ${payloadObj.updatedAt})`;
            badge.style.background = "#d1fae5";
            badge.style.color = "#047857";
        }
        appendAuditLog(`Đồng bộ cấu hình lên GitHub Cloud (${s.owner}/${s.repo}/${s.path} • ${sizeKB} KB • SHA-256)`);
        renderAdminAuditLogs();
        showToast(`☁️ Đã đẩy cấu hình bảo mật (${sizeKB} KB) lên GitHub thành công!`);
    } catch (err) {
        if (badge) {
            badge.innerText = "✖ Lỗi đồng bộ";
            badge.style.background = "#fee2e2";
            badge.style.color = "#b91c1c";
        }
        showToast("⚠ Không thể đẩy lên GitHub: " + err.message);
    }
}

function onAdminRoleSelectChange(roleVal) {
    if (roleVal === 'admin') {
        document.getElementById('perm_eval').checked = true;
        document.getElementById('perm_skip_sec').checked = true;
        document.getElementById('perm_batch_pass').checked = true;
        document.getElementById('perm_basket_del').checked = true;
        document.getElementById('perm_edit_sample').checked = true;
        document.getElementById('perm_print_pdf').checked = true;
        document.getElementById('perm_view_all_basket').checked = true;
        document.getElementById('perm_edit_print_report').checked = true;
        document.getElementById('perm_custom_deduct').checked = true;
        document.getElementById('perm_add_manual_err').checked = true;
        document.querySelectorAll('.perm-sec-chk').forEach(cb => cb.checked = true);
    }
}

function renderAdminUsersList() {
    const wrap = document.getElementById('adm_users_list_wrap');
    if (!wrap) return;
    wrap.innerHTML = usersDB.map((u, idx) => {
        const p = u.perms || {};
        const secs = (p.allowedSecs || [1,2,3,4,5,6]).join(',');
        return `
        <div class="basket-item" style="border-left-color:${u.role==='admin'?'#f59e0b':'#0052cc'}; background:#fff;">
            <div class="basket-item-info">
                <b>${u.role === 'admin' ? '👑' : '👤'} ${escapeHtml(u.fullName)}</b>
                <span style="font-size:11.5px; color:#64748b;">(@${escapeHtml(u.username)} • 🔒 MK đã mã hóa • ${escapeHtml(u.title || '')})</span>
                ${u.active === false ? `<span style="background:#fee2e2; color:#dc2626; font-size:10.5px; padding:1px 6px; border-radius:8px; font-weight:700;">Đã khóa</span>` : ''}
                <br>
                <span style="font-size:11.5px; color:#334155;">
                    Quyền: Khu vực [${secs}]
                    ${p.skipSec ? ' • Bỏ qua KV' : ''}
                    ${p.batchPass ? ' • Đặt Đạt nhanh' : ''}
                    ${p.editSample ? ' • Sửa ảnh mẫu' : ''}
                    ${p.viewAllBasket ? ' • Xem toàn bộ Giỏ' : ' • Giỏ cá nhân'}
                    ${p.editPrintReport !== false ? ' • Sửa trang A4' : ' • Khóa sửa A4'}
                </span>
            </div>
            <div class="basket-item-btns">
                <button type="button" class="btn-basket-sm" onclick="editAdminUser(${idx})">✏️ Sửa / Phân quyền</button>
                ${u.username !== 'admin' ? `<button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="deleteAdminUser(${idx})">🗑 Xóa</button>` : ''}
            </div>
        </div>`;
    }).join('');
}

function editAdminUser(idx) {
    const u = usersDB[idx];
    if (!u) return;
    document.getElementById('adm_edit_user_idx').value = idx;
    document.getElementById('adm_user_form_title').innerText = `✏️ Cập nhật & Phân quyền User: ${u.fullName}`;
    document.getElementById('adm_u_username').value = u.username;
    document.getElementById('adm_u_fullname').value = u.fullName;
    const pwdEl = document.getElementById('adm_u_password');
    if (pwdEl) {
        pwdEl.value = '';
        pwdEl.placeholder = 'Để trống để giữ mật khẩu cũ...';
    }
    document.getElementById('adm_u_role').value = u.role || 'user';
    document.getElementById('adm_u_title').value = u.title || '';
    document.getElementById('adm_u_active').value = u.active === false ? '0' : '1';

    const p = u.perms || { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] };
    document.getElementById('perm_eval').checked = p.eval !== false;
    document.getElementById('perm_skip_sec').checked = !!p.skipSec;
    document.getElementById('perm_batch_pass').checked = !!p.batchPass;
    document.getElementById('perm_basket_del').checked = !!p.basketDel;
    document.getElementById('perm_edit_sample').checked = !!p.editSample;
    document.getElementById('perm_print_pdf').checked = p.printPdf !== false;
    document.getElementById('perm_view_all_basket').checked = !!p.viewAllBasket;
    document.getElementById('perm_edit_print_report').checked = p.editPrintReport !== false;
    document.getElementById('perm_custom_deduct').checked = p.customDeduct !== false;
    document.getElementById('perm_add_manual_err').checked = p.addManualErr !== false;

    const allowed = p.allowedSecs || [1,2,3,4,5,6];
    document.querySelectorAll('.perm-sec-chk').forEach(cb => {
        cb.checked = allowed.includes(parseInt(cb.value, 10));
    });
    document.getElementById('btn_adm_cancel_user').style.display = 'inline-block';
}

function resetAdminUserForm() {
    document.getElementById('adm_edit_user_idx').value = '-1';
    document.getElementById('adm_user_form_title').innerText = '➕ Thêm / Cập nhật Tài khoản User';
    document.getElementById('adm_u_username').value = '';
    document.getElementById('adm_u_fullname').value = '';
    const pwdEl = document.getElementById('adm_u_password');
    if (pwdEl) {
        pwdEl.value = '';
        pwdEl.placeholder = 'Nhập mật khẩu mới...';
    }
    document.getElementById('adm_u_role').value = 'user';
    document.getElementById('adm_u_title').value = 'Chuyên viên CLDV';
    document.getElementById('adm_u_active').value = '1';
    document.getElementById('btn_adm_cancel_user').style.display = 'none';
}

function saveAdminUser() {
    const editIdx = parseInt(document.getElementById('adm_edit_user_idx').value, 10);
    const username = (document.getElementById('adm_u_username').value || '').trim();
    const fullName = (document.getElementById('adm_u_fullname').value || '').trim();
    const rawPassword = (document.getElementById('adm_u_password').value || '').trim();
    const role = document.getElementById('adm_u_role').value;
    const title = (document.getElementById('adm_u_title').value || '').trim();
    const active = document.getElementById('adm_u_active').value === '1';

    if (!username || !fullName) {
        showToast("⚠ Vui lòng nhập đầy đủ Username và Họ tên!");
        return;
    }
    if (editIdx < 0 && !rawPassword) {
        showToast("⚠ Vui lòng nhập mật khẩu cho tài khoản mới!");
        return;
    }

    const dupIdx = usersDB.findIndex((u, i) => i !== editIdx && u.username.toLowerCase() === username.toLowerCase());
    if (dupIdx >= 0) {
        showToast("⚠ Username này đã tồn tại!");
        return;
    }

    const finalPassword = rawPassword
        ? hashPassword(rawPassword)
        : (editIdx >= 0 && usersDB[editIdx] ? hashPassword(usersDB[editIdx].password) : hashPassword('123'));

    const allowedSecs = Array.from(document.querySelectorAll('.perm-sec-chk:checked')).map(cb => parseInt(cb.value, 10));
    const userObj = {
        username,
        password: finalPassword,
        fullName,
        role,
        title,
        active,
        perms: {
            eval: document.getElementById('perm_eval').checked,
            skipSec: document.getElementById('perm_skip_sec').checked,
            batchPass: document.getElementById('perm_batch_pass').checked,
            basketDel: document.getElementById('perm_basket_del').checked,
            editSample: document.getElementById('perm_edit_sample').checked,
            printPdf: document.getElementById('perm_print_pdf').checked,
            viewAllBasket: document.getElementById('perm_view_all_basket').checked,
            editPrintReport: document.getElementById('perm_edit_print_report').checked,
            customDeduct: document.getElementById('perm_custom_deduct').checked,
            addManualErr: document.getElementById('perm_add_manual_err').checked,
            allowedSecs: allowedSecs.length > 0 ? allowedSecs : [1]
        }
    };

    if (editIdx >= 0) {
        usersDB[editIdx] = userObj;
        if (currentUser && currentUser.username === userObj.username) {
            currentUser = userObj;
            applyUserPermissionsToUI();
        }
        appendAuditLog(`Cập nhật phân quyền User @${username} (${fullName})`);
        showToast(`✔ Đã cập nhật phân quyền cho [${fullName}]!`);
    } else {
        usersDB.push(userObj);
        appendAuditLog(`Tạo mới tài khoản @${username} (${fullName})`);
        showToast(`➕ Đã tạo tài khoản mới [${fullName}]!`);
    }

    saveUsersDB();
    resetAdminUserForm();
    renderAdminUsersList();
}

function deleteAdminUser(idx) {
    const u = usersDB[idx];
    if (!u || u.username === 'admin') return;
    openConfirmActionModal(
        "Xác nhận xóa tài khoản",
        `Bạn có chắc chắn muốn xóa tài khoản <b>${escapeHtml(u.fullName)} (@${escapeHtml(u.username)})</b> khỏi danh sách không?`,
        () => {
            usersDB.splice(idx, 1);
            saveUsersDB();
            renderAdminUsersList();
            appendAuditLog(`Xóa tài khoản @${u.username} (${u.fullName})`);
            showToast(`🗑 Đã xóa tài khoản ${u.fullName}!`);
        },
        '#dc2626',
        'Xóa tài khoản'
    );
}

// === QUẢN TRỊ THÊM / SỬA / XÓA TIÊU CHUẨN & BẬT/TẮT ẢNH MẪU TỪNG TIÊU CHÍ ===
let baseCriteriaCatalog = [];

function captureBaseCriteriaCatalogIfNeeded() {
    if (baseCriteriaCatalog.length > 0) return;
    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach(secKey => {
        const container = document.getElementById(`${secKey}_container`);
        if (!container) return;
        container.querySelectorAll('.row-item').forEach(row => {
            const st = row.querySelector('.val-storage');
            if (!st) return;
            const id = st.getAttribute('data-id');
            if (customCriteriaConfig.added && customCriteriaConfig.added.some(a => a.id === id)) return;
            const shortTitle = document.getElementById('short_lbl_' + id)?.innerText || id;
            const specText = getCriteriaStandardRequirement(id);
            baseCriteriaCatalog.push({ id, secKey, shortTitle, spec: specText });
        });
    });
}

function saveCustomCriteriaAndReRender() {
    try { localStorage.setItem(CUSTOM_CRITERIA_KEY, JSON.stringify(customCriteriaConfig)); } catch (e) {}
    const currentState = collectCurrentFormState();
    renderAllSectionsOnce();
    restoreStateObject(currentState);
    applyUserPermissionsToUI();
    renderAdminCriteriaList();
    countFail();
}

function confirmSaveCriteriaListChanges(alsoPushCloud = false) {
    // Nếu Admin đang gõ dở tiêu chí mới trên ô input mà bấm nút Lưu danh sách thì tự động lưu luôn tiêu chí đó
    const pendingShort = (document.getElementById('adm_c_short')?.value || '').trim();
    if (pendingShort) {
        saveAdminCriterion();
    } else {
        saveCustomCriteriaAndReRender();
    }
    saveUsersDB();
    try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}

    const delCnt = (customCriteriaConfig.deletedIds || []).length;
    const addCnt = (customCriteriaConfig.added || []).length;
    appendAuditLog(`Lưu cấu hình danh sách tiêu chí (Đã thêm: ${addCnt}, Đã xóa/ẩn: ${delCnt})`);

    const hintEl = document.getElementById('adm_footer_status_hint');
    if (hintEl) {
        hintEl.innerHTML = `<b style="color:#059669;">💾 Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN')} (Đang ẩn/xóa: ${delCnt} mục, Thêm mới: ${addCnt} mục)</b>`;
    }

    if (alsoPushCloud) {
        pushConfigToGitHub();
    } else {
        showToast(`💾 Đã lưu cấu hình danh sách tiêu chí thành công! (Đang xóa/ẩn: ${delCnt} mục)`);
    }
}

// Bật / Tắt hiển thị nút "Mẫu" cho 1 tiêu chí bất kỳ
function adminToggleCriterionSampleQuick(id) {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (!Array.isArray(customCriteriaConfig.hiddenSampleIds)) {
        customCriteriaConfig.hiddenSampleIds = [];
    }
    const idx = customCriteriaConfig.hiddenSampleIds.indexOf(id);
    let nowVisible = true;
    if (idx >= 0) {
        customCriteriaConfig.hiddenSampleIds.splice(idx, 1);
        nowVisible = true;
    } else {
        customCriteriaConfig.hiddenSampleIds.push(id);
        nowVisible = false;
    }
    try { localStorage.setItem(CUSTOM_CRITERIA_KEY, JSON.stringify(customCriteriaConfig)); } catch (e) {}

    // Cập nhật tức thì trên DOM mà không cần reload lại toàn bộ danh sách
    const sampleBtn = document.getElementById('btn_sample_' + id);
    if (sampleBtn) sampleBtn.style.display = nowVisible ? 'inline-flex' : 'none';
    const rowLblWrap = document.getElementById('row_lbl_wrap_' + id);
    if (rowLblWrap) rowLblWrap.classList.toggle('has-sample-visible', nowVisible);

    const admMiniBtn = document.getElementById('adm_tgl_smp_' + id);
    if (admMiniBtn) {
        admMiniBtn.className = `btn-admin-mini ${nowVisible ? 'sample-on' : 'sample-off'}`;
        admMiniBtn.innerText = nowVisible ? '✔ Hiện Mẫu' : '🚫 Ẩn Mẫu';
    }

    renderAdminCriteriaList();
    appendAuditLog(`${nowVisible ? 'Bật' : 'Tắt'} hiển thị nút Ảnh mẫu cho tiêu chí [${id}]`);
    showToast(nowVisible ? `👁️ Đã BẬT nút Ảnh mẫu cho mục ${id.replace(/_/g, '.')} (Đã lưu)!` : `🚫 Đã TẮT nút Ảnh mẫu ở mục ${id.replace(/_/g, '.')} (Đã lưu)!`);
}

function adminHideSampleFromModal() {
    if (!currentSampleId) return;
    const id = currentSampleId;
    closeSampleModal();
    if (isSampleVisibleForCriterion(id)) {
        adminToggleCriterionSampleQuick(id);
    }
}

function batchSetSampleVisibility(mode) {
    if (!currentUser || currentUser.role !== 'admin') return;
    const allIds = Array.from(document.querySelectorAll('.val-storage')).map(el => el.getAttribute('data-id'));
    if (mode === 'show_all') {
        customCriteriaConfig.hiddenSampleIds = [];
        showToast("👁️ Đã BẬT hiển thị nút Ảnh mẫu cho toàn bộ tiêu chí!");
    } else if (mode === 'hide_all') {
        customCriteriaConfig.hiddenSampleIds = [...allIds];
        showToast("🚫 Đã ẨN nút Ảnh mẫu ở toàn bộ tiêu chí!");
    } else if (mode === 'only_has_img') {
        customCriteriaConfig.hiddenSampleIds = allIds.filter(id => !hasCustomOrDefaultSampleImg(id));
        showToast("✨ Đã ẩn các mục trống, chỉ hiện nút Mẫu ở những tiêu chí đã có ảnh thực tế!");
    }
    appendAuditLog(`Thiết lập hàng loạt hiển thị nút Ảnh mẫu (${mode})`);
    saveCustomCriteriaAndReRender();
}

function handleAdminCritSampleUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    compressImage(file, 900, 0.75, function(base64) {
        stagedAdminCritSampleBase64 = base64;
        const st = document.getElementById('adm_c_sample_status');
        if (st) {
            st.innerHTML = `<b style="color:#059669;">✔ Đã nạp ảnh mẫu mới</b>`;
        }
        document.getElementById('adm_c_show_sample').checked = true;
    }, false);
    event.target.value = "";
}

// Xác định chính xác Khu vực (sec1..sec5) cho cả tiêu chí gốc và tiêu chí tự thêm có mã bất kỳ
function getSecKeyForCriterionId(id) {
    if (!id) return 'sec5';
    if (customCriteriaConfig && Array.isArray(customCriteriaConfig.added)) {
        const added = customCriteriaConfig.added.find(x => x.id === id);
        if (added && added.secKey) return added.secKey;
    }
    if (Array.isArray(baseCriteriaCatalog)) {
        const base = baseCriteriaCatalog.find(x => x.id === id);
        if (base && base.secKey) return base.secKey;
    }
    const rowEl = document.getElementById('row_box_' + id);
    if (rowEl) {
        const cont = rowEl.closest('[id$="_container"]');
        if (cont && /^sec[1-5]_container$/.test(cont.id)) {
            return cont.id.replace('_container', '');
        }
    }
    const secNum = String(id).split('_')[0];
    return ['1','2','3','4','5'].includes(secNum) ? `sec${secNum}` : 'sec5';
}

function renderAdminCriteriaList() {
    const wrap = document.getElementById('adm_criteria_list_wrap');
    if (!wrap) return;
    captureBaseCriteriaCatalogIfNeeded();
    const cntSpan = document.getElementById('adm_base_crit_cnt');
    if (cntSpan && baseCriteriaCatalog.length > 0) cntSpan.innerText = baseCriteriaCatalog.length;

    const filterSec = document.getElementById('adm_filter_crit_sec')?.value || 'all';
    const secKeys = filterSec === 'all' ? ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'] : [filterSec];
    const deletedIds = customCriteriaConfig.deletedIds || [];

    const delBadge = document.getElementById('adm_deleted_count_badge');
    if (delBadge) {
        if (deletedIds.length > 0) {
            delBadge.style.display = 'inline-block';
            delBadge.innerText = `Đang xóa/ẩn: ${deletedIds.length} tiêu chí`;
        } else {
            delBadge.style.display = 'none';
        }
    }

    // Kết hợp danh mục gốc + danh mục Admin tự thêm để hiển thị cả những mục đã bị đánh dấu Xóa
    const allCatalogItems = [
        ...baseCriteriaCatalog.map(item => {
            const ov = (customCriteriaConfig.overrides && customCriteriaConfig.overrides[item.id]) ? customCriteriaConfig.overrides[item.id] : null;
            return {
                id: item.id,
                secKey: item.secKey,
                shortTitle: ov ? ov.shortTitle : item.shortTitle,
                spec: ov ? ov.spec : item.spec,
                isCustomAdded: false
            };
        }),
        ...(customCriteriaConfig.added || []).map(item => ({
            id: item.id,
            secKey: item.secKey,
            shortTitle: item.shortTitle,
            spec: item.spec || '',
            isCustomAdded: true
        }))
    ];

    let html = '';
    secKeys.forEach(secKey => {
        const itemsInSec = allCatalogItems.filter(x => x.secKey === secKey);
        itemsInSec.forEach(item => {
            const id = item.id;
            const isDeleted = deletedIds.includes(id);
            const showSmp = isSampleVisibleForCriterion(id);
            const hasRealImg = hasCustomOrDefaultSampleImg(id);

            if (isDeleted) {
                html += `
                <div class="basket-item" style="background:#fef2f2; padding:8px 10px; margin-bottom:6px; border-left:4px solid #ef4444; opacity:0.88;">
                    <div class="basket-item-info">
                        <span style="font-size:10.5px; font-weight:700; color:#b91c1c; background:#fee2e2; padding:1px 6px; border-radius:6px;">${secKey.toUpperCase()} • Mã: ${escapeHtml(id)} (ĐÃ XÓA / ẨN KHỎI PHIẾU)</span>
                        <b style="display:block; margin-top:2px; text-decoration:line-through; color:#7f1d1d;">${escapeHtml(item.shortTitle)}</b>
                    </div>
                    <div class="basket-item-btns">
                        <button type="button" class="btn-basket-sm" style="background:#059669; color:#fff; border-color:#059669;" onclick="adminRestoreDeletedCriterion('${id}')">
                            ↩ Khôi phục lại
                        </button>
                        ${item.isCustomAdded ? `<button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="adminPermanentlyRemoveCustomCriterion('${id}')">🗑 Xóa hẳn</button>` : ''}
                    </div>
                </div>`;
            } else {
                html += `
                <div class="basket-item" style="background:#fff; padding:8px 10px; margin-bottom:6px; border-left-color:${showSmp ? '#10b981' : '#94a3b8'};">
                    <div class="basket-item-info">
                        <span style="font-size:10.5px; font-weight:700; color:#0052cc; background:#eff6ff; padding:1px 6px; border-radius:6px;">${secKey.toUpperCase()} • Mã: ${escapeHtml(id)}${item.isCustomAdded ? ' (Mới thêm)' : ''}</span>
                        <span style="font-size:10.5px; font-weight:700; padding:1px 6px; border-radius:6px; background:${showSmp ? '#ecfdf5' : '#f1f5f9'}; color:${showSmp ? '#047857' : '#64748b'};">
                            ${showSmp ? (hasRealImg ? '🖼️ Đang hiện Mẫu (Có ảnh)' : '👁️ Đang hiện Mẫu (Mặc định)') : '🚫 Đã tắt nút Mẫu'}
                        </span>
                        <b style="display:block; margin-top:2px;">${escapeHtml(item.shortTitle)}</b>
                        ${item.spec ? `<span style="font-size:11.5px; color:#64748b;">Quy chuẩn: ${escapeHtml(item.spec)}</span>` : ''}
                    </div>
                    <div class="basket-item-btns">
                        <button type="button" class="btn-basket-sm" style="background:${showSmp ? '#ecfdf5' : '#f8fafc'}; color:${showSmp ? '#047857' : '#64748b'}; border-color:${showSmp ? '#a7f3d0' : '#cbd5e1'};" onclick="adminToggleCriterionSampleQuick('${id}')">
                            ${showSmp ? '✔ Hiện Mẫu' : '🚫 Ẩn Mẫu'}
                        </button>
                        <button type="button" class="btn-basket-sm" onclick="openAdminEditCriterionQuick('${id}', true)">✏️ Sửa</button>
                        <button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="adminDeleteCriterionQuick('${id}')">🗑 Xóa</button>
                    </div>
                </div>`;
            }
        });
    });
    wrap.innerHTML = html || `<p style="color:#64748b; text-align:center;">Không có tiêu chí nào trong khu vực này.</p>`;
}

function adminRestoreDeletedCriterion(id) {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (Array.isArray(customCriteriaConfig.deletedIds)) {
        customCriteriaConfig.deletedIds = customCriteriaConfig.deletedIds.filter(x => x !== id);
    }
    appendAuditLog(`Khôi phục lại tiêu chí [${id}]`);
    saveCustomCriteriaAndReRender();
    showToast(`↩ Đã khôi phục tiêu chí [${id}] vào phiếu đánh giá!`);
}

function adminPermanentlyRemoveCustomCriterion(id) {
    if (!currentUser || currentUser.role !== 'admin') return;
    openConfirmActionModal(
        "Xóa vĩnh viễn tiêu chí tự thêm",
        `Bạn có chắc chắn muốn xóa hẳn tiêu chí tự thêm <b>[${escapeHtml(id)}]</b> không?`,
        () => {
            if (Array.isArray(customCriteriaConfig.added)) {
                customCriteriaConfig.added = customCriteriaConfig.added.filter(x => x.id !== id);
            }
            if (Array.isArray(customCriteriaConfig.deletedIds)) {
                customCriteriaConfig.deletedIds = customCriteriaConfig.deletedIds.filter(x => x !== id);
            }
            appendAuditLog(`Xóa vĩnh viễn tiêu chí tự thêm [${id}]`);
            saveCustomCriteriaAndReRender();
            showToast(`🗑 Đã xóa vĩnh viễn tiêu chí [${id}]!`);
        },
        '#dc2626',
        'Xóa hẳn'
    );
}

function openAdminEditCriterionQuick(id, alreadyInModal = false) {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (!alreadyInModal) {
        openAdminCenterModal();
        switchAdminTab('criteria');
    }
    const secKey = getSecKeyForCriterionId(id);
    const shortTitle = document.getElementById('short_lbl_' + id)?.innerText || '';
    const specText = getCriteriaStandardRequirement(id);
    stagedAdminCritSampleBase64 = null;

    document.getElementById('adm_edit_crit_id').value = id;
    document.getElementById('adm_crit_form_title').innerText = `✏️ Chỉnh sửa Tiêu chí & Ảnh Mẫu (Mã: ${id})`;
    document.getElementById('adm_c_sec').value = secKey;
    document.getElementById('adm_c_id').value = id;
    document.getElementById('adm_c_id').disabled = true;
    document.getElementById('adm_c_short').value = shortTitle;
    document.getElementById('adm_c_spec').value = specText;
    document.getElementById('adm_c_show_sample').checked = isSampleVisibleForCriterion(id);
    document.getElementById('adm_c_sample_status').innerText = hasCustomOrDefaultSampleImg(id) ? 'Đã có ảnh mẫu' : 'Chưa có ảnh riêng';
    document.getElementById('btn_adm_cancel_crit').style.display = 'inline-block';
}

function resetAdminCritForm() {
    stagedAdminCritSampleBase64 = null;
    document.getElementById('adm_edit_crit_id').value = '';
    document.getElementById('adm_crit_form_title').innerText = '➕ Thêm / Chỉnh sửa Tiêu chí & Cấu hình Ảnh Mẫu';
    document.getElementById('adm_c_id').value = '';
    document.getElementById('adm_c_id').disabled = false;
    document.getElementById('adm_c_short').value = '';
    document.getElementById('adm_c_spec').value = '';
    document.getElementById('adm_c_show_sample').checked = true;
    document.getElementById('adm_c_sample_status').innerText = 'Chưa chọn ảnh mới';
    document.getElementById('btn_adm_cancel_crit').style.display = 'none';
}

async function saveAdminCriterion() {
    const editId = document.getElementById('adm_edit_crit_id').value;
    const secKey = document.getElementById('adm_c_sec').value || 'sec5';
    const shortTitle = (document.getElementById('adm_c_short').value || '').trim();
    const spec = (document.getElementById('adm_c_spec').value || '').trim();
    const wantShowSample = document.getElementById('adm_c_show_sample').checked;
    if (!shortTitle) {
        showToast("⚠ Vui lòng nhập Tên ngắn tiêu chí (hoặc bấm nút '💾 Lưu danh sách tiêu chí' màu xanh ở dưới nếu bạn chỉ xóa/ẩn tiêu chí)!");
        return;
    }

    let targetId = editId;
    if (editId) {
        const addedIdx = customCriteriaConfig.added.findIndex(x => x.id === editId);
        if (addedIdx >= 0) {
            customCriteriaConfig.added[addedIdx] = { id: editId, secKey, shortTitle, spec };
        } else {
            customCriteriaConfig.overrides[editId] = { shortTitle, spec };
        }
        appendAuditLog(`Cập nhật tiêu chí [${editId}] ${shortTitle}`);
        showToast(`✔ Đã cập nhật nội dung tiêu chí [${shortTitle}]!`);
    } else {
        const secNum = secKey.replace('sec', '');
        const rawCustomId = (document.getElementById('adm_c_id').value || '').trim().replace(/\W+/g, '_');
        targetId = rawCustomId || `${secNum}_custom_${Date.now().toString().slice(-4)}`;
        const existingIds = new Set([
            ...baseCriteriaCatalog.map(x => x.id),
            ...(customCriteriaConfig.added || []).map(x => x.id)
        ]);
        if (existingIds.has(targetId)) {
            showToast(`⚠ Mã tiêu chí [${targetId}] đã tồn tại! Vui lòng nhập mã khác hoặc để trống để tự sinh.`);
            return;
        }
        customCriteriaConfig.added.push({ id: targetId, secKey, shortTitle, spec });
        appendAuditLog(`Thêm mới tiêu chí [${targetId}] ${shortTitle}`);
        showToast(`➕ Đã thêm tiêu chí mới [${shortTitle}] vào ${secKey.toUpperCase()}!`);
    }

    if (!Array.isArray(customCriteriaConfig.hiddenSampleIds)) {
        customCriteriaConfig.hiddenSampleIds = [];
    }
    const hIdx = customCriteriaConfig.hiddenSampleIds.indexOf(targetId);
    if (wantShowSample && hIdx >= 0) {
        customCriteriaConfig.hiddenSampleIds.splice(hIdx, 1);
    } else if (!wantShowSample && hIdx === -1) {
        customCriteriaConfig.hiddenSampleIds.push(targetId);
    }

    if (stagedAdminCritSampleBase64 && targetId) {
        await saveSampleImageForId(targetId, stagedAdminCritSampleBase64);
    }

    resetAdminCritForm();
    saveCustomCriteriaAndReRender();
}

function adminDeleteCriterionQuick(id) {
    if (!currentUser || currentUser.role !== 'admin') return;
    captureBaseCriteriaCatalogIfNeeded();
    if (!customCriteriaConfig.deletedIds) customCriteriaConfig.deletedIds = [];
    if (!customCriteriaConfig.deletedIds.includes(id)) {
        customCriteriaConfig.deletedIds.push(id);
    }
    removeInlineRowFromErrorList(id);
    appendAuditLog(`Xóa/Ẩn tiêu chí [${id}]`);
    saveCustomCriteriaAndReRender();
    const hintEl = document.getElementById('adm_footer_status_hint');
    if (hintEl) {
        hintEl.innerHTML = `<b style="color:#d97706;">⚠️ Đã đánh dấu xóa mục [${escapeHtml(id)}]. Bấm "💾 Lưu toàn bộ thay đổi" hoặc "☁️ Lưu & Đẩy lên GitHub Cloud" để hoàn tất!</b>`;
    }
    showToast(`🗑 Đã xóa/ẩn tiêu chí [${id}]! Bấm '💾 Lưu danh sách tiêu chí' hoặc '☁️ Lưu & Đồng bộ GitHub' để áp dụng.`);
}

function resetDefaultCriteriaCatalog() {
    const totalBase = baseCriteriaCatalog.length || 70;
    openConfirmActionModal(
        "Khôi phục bộ tiêu chí gốc",
        `Thao tác này sẽ xóa các chỉnh sửa/tiêu chí tự thêm và khôi phục nguyên bản <b>${totalBase} tiêu chí chuẩn 2026</b> (không ảnh hưởng đến Giỏ hồ sơ đã lưu). Bạn có chắc chắn không?`,
        () => {
            customCriteriaConfig = { added: [], overrides: {}, deletedIds: [], hiddenSampleIds: [] };
            appendAuditLog(`Khôi phục bộ ${totalBase} tiêu chí mặc định gốc`);
            saveCustomCriteriaAndReRender();
            showToast(`🔄 Đã khôi phục nguyên bản bộ ${totalBase} tiêu chí chuẩn 2026!`);
        },
        '#dc2626',
        'Khôi phục gốc'
    );
}

// === TINH CHỈNH TÍNH NĂNG HỆ THỐNG & QUẢN LÝ ĐVKD ===
function loadSystemSettingsToUI() {
    document.getElementById('cfg_base_score').value = systemSettings.baseScore || 100;
    document.getElementById('cfg_default_deadline_days').value = systemSettings.defaultDeadlineDays ?? 7;
    document.getElementById('cfg_header_subtitle').value = systemSettings.headerSubtitle || 'Tiêu chuẩn 2026';
    document.getElementById('cfg_auto_watermark').checked = systemSettings.autoWatermark !== false;
    document.getElementById('cfg_lock_evaluator_name').checked = systemSettings.lockEvaluatorName !== false;
    document.getElementById('cfg_require_note_on_fail').checked = !!systemSettings.requireNoteOnFail;
    document.getElementById('cfg_require_photo_on_fail').checked = !!systemSettings.requirePhotoOnFail;
    document.getElementById('cfg_require_signature_on_print').checked = !!systemSettings.requireSignatureOnPrint;
    document.getElementById('cfg_show_quick_edit_on_row').checked = systemSettings.showQuickEditOnRow !== false;
}

function applySystemSettingsToDOM() {
    const subLbl = document.getElementById('header_subtitle_label');
    if (subLbl) subLbl.innerText = systemSettings.headerSubtitle || 'Tiêu chuẩn 2026';
    const wmChk = document.getElementById('chk_watermark_img');
    if (wmChk) wmChk.checked = systemSettings.autoWatermark !== false;
}

function saveSystemSettingsFromUI() {
    const rawBase = parseInt(document.getElementById('cfg_base_score').value, 10);
    systemSettings.baseScore = (!Number.isNaN(rawBase) && rawBase > 0) ? rawBase : 100;
    const rawDays = parseInt(document.getElementById('cfg_default_deadline_days').value, 10);
    systemSettings.defaultDeadlineDays = Number.isNaN(rawDays) ? 7 : Math.max(0, rawDays);
    systemSettings.headerSubtitle = (document.getElementById('cfg_header_subtitle').value || '').trim() || 'Tiêu chuẩn 2026';
    systemSettings.autoWatermark = document.getElementById('cfg_auto_watermark').checked;
    systemSettings.lockEvaluatorName = document.getElementById('cfg_lock_evaluator_name').checked;
    systemSettings.requireNoteOnFail = document.getElementById('cfg_require_note_on_fail').checked;
    systemSettings.requirePhotoOnFail = document.getElementById('cfg_require_photo_on_fail').checked;
    systemSettings.requireSignatureOnPrint = document.getElementById('cfg_require_signature_on_print').checked;
    systemSettings.showQuickEditOnRow = document.getElementById('cfg_show_quick_edit_on_row').checked;

    try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    applySystemSettingsToDOM();
    applyUserPermissionsToUI();
    countFail();
    appendAuditLog("Cập nhật cấu hình quy tắc hệ thống");
    showToast("🎛️ Đã lưu và áp dụng cấu hình hệ thống!");
}

function renderAdminUnitsList() {
    const wrap = document.getElementById('adm_units_list_wrap');
    if (!wrap) return;
    updateUnitCountBadgeUI();
    wrap.innerHTML = unitList.map((u, idx) => `
        <span style="display:inline-flex; align-items:center; gap:4px; background:#f1f5f9; border:1px solid #cbd5e1; padding:3px 8px; border-radius:14px; font-size:11.5px;">
            ${escapeHtml(u)}
            <button type="button" onclick="removeAdminUnit(${idx})" style="border:none; background:none; color:#dc2626; font-weight:bold; cursor:pointer; padding:0 2px;">×</button>
        </span>
    `).join('');
}

function addAdminUnit() {
    const val = (document.getElementById('adm_new_unit_inp').value || '').trim();
    if (!val) return;
    if (!unitList.includes(val)) {
        unitList.unshift(val);
        try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
        const datalist = document.getElementById('dvkd_list');
        if (datalist) datalist.innerHTML = unitList.map(u => `<option value="${escapeHtml(u)}"></option>`).join('');
        document.getElementById('adm_new_unit_inp').value = '';
        renderAdminUnitsList();
        showToast(`🏢 Đã thêm đơn vị [${val}]!`);
    } else {
        showToast(`ℹ Đơn vị [${val}] đã có trong danh sách!`);
    }
}

function removeAdminUnit(idx) {
    const unitName = unitList[idx];
    if (!unitName) return;
    openConfirmActionModal(
        "Xóa Đơn vị kinh doanh",
        `Bạn có chắc chắn muốn bỏ <b>${escapeHtml(unitName)}</b> khỏi danh mục chọn nhanh ĐVKD không?`,
        () => {
            unitList.splice(idx, 1);
            try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
            const datalist = document.getElementById('dvkd_list');
            if (datalist) datalist.innerHTML = unitList.map(u => `<option value="${escapeHtml(u)}"></option>`).join('');
            renderAdminUnitsList();
            showToast(`🗑 Đã bỏ đơn vị [${unitName}]!`);
        },
        '#dc2626',
        'Xóa ĐVKD'
    );
}
