// =========================================================================
// 02-auth-admin-github.js: Đăng nhập, Phân quyền RBAC, Start Hub, Admin Center, GitHub Sync
// =========================================================================

let lastLocalConfigTimestamp = 0;

function isAdminAccessGranted() {
    return !!(isAdminUnlocked || (currentUser && currentUser.role === 'admin'));
}

function touchLocalConfigTimestamp(ts) {
    lastLocalConfigTimestamp = Number(ts) || Date.now();
    if (systemSettings && typeof systemSettings === 'object') {
        systemSettings._localUpdatedAt = lastLocalConfigTimestamp;
        try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    }
}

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
    if (!isAdminAccessGranted()) return;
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
            touchLocalConfigTimestamp();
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
    lastLocalConfigTimestamp = Number(systemSettings._localUpdatedAt) || 0;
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
    const optionsHtml = `<option value="">-- Chọn Cán bộ --</option>` + activeUsers.map(u =>
        `<option value="${escapeHtml(u.fullName)}">${escapeHtml(u.fullName)}${u.role === 'admin' ? ' (Admin)' : ''}</option>`
    ).join('');
    ['inp_user', 'hub_inp_user'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const curVal = sel.value;
        sel.innerHTML = optionsHtml;
        if (curVal) {
            const exists = Array.from(sel.options || []).some(o => o.value === curVal);
            if (!exists) {
                const opt = document.createElement('option');
                opt.value = curVal;
                opt.textContent = curVal;
                sel.appendChild(opt);
            }
            sel.value = curVal;
        }
    });
    renderLoginQuickChips();
}

// Chỉ hiển thị các tài khoản Đánh giá viên (role !== 'admin') ngoài màn hình đăng nhập
function renderLoginQuickChips() {
    const mount = document.getElementById('login_quick_chips_mount');
    if (!mount) return;
    const evaluators = usersDB.filter(u => u.active !== false && u.role !== 'admin');
    mount.innerHTML = evaluators.map(u =>
        `<button type="button" class="quick-acc-btn" onclick="fillQuickLogin('${escapeJsInAttr(u.username || '')}', '')">👤 ${escapeHtml(u.fullName)}</button>`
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
    await setActiveSessionUser(found, { openScreen: 'hub' });
    appendAuditLog(`Đăng nhập hệ thống (${found.role === 'admin' ? 'Admin' : 'User'})`);
    showToast(`👋 Xin chào ${found.fullName} (${found.role === 'admin' ? 'Quản trị viên' : 'Đánh giá viên'})!`);
}

// === LUỒNG 1-CHẠM KHÔNG CẦN ĐĂNG NHẬP MẬT KHẨU CHO CÁN BỘ ĐÁNH GIÁ (V2.1) ===
let _needsFirstRunEvaluatorPrompt = false;

function hasAnyOpenModal() {
    const ids = [
        'confirmActionModal', 'adminUnlockModal', 'adminCenterModal',
        'basketModal', 'sampleModal', 'resetConfirmModal',
        'annotatorModal', 'signatureModal', 'staffSheetModal',
        'userProfileModal', 'evaluatorPickerModal'
    ];
    return ids.some(id => {
        const el = document.getElementById(id);
        return !!(el && el.style.display === 'flex');
    });
}

async function initDefaultEvaluatorSession() {
    let targetUser = null;
    let resumeAudit = false;
    let rawSess = null;
    try {
        rawSess = localStorage.getItem(SESSION_STORAGE_KEY);
        if (rawSess) {
            const sess = JSON.parse(rawSess);
            if (sess && sess.username) {
                const found = usersDB.find(u => u.username.toLowerCase() === String(sess.username).toLowerCase() && u.active !== false);
                if (found) {
                    targetUser = found;
                    resumeAudit = !!sess.inAudit;
                }
            }
        }
    } catch (e) {}

    if (!rawSess) {
        _needsFirstRunEvaluatorPrompt = true;
    }

    if (!targetUser) {
        targetUser = usersDB.find(u => u.active !== false && u.role !== 'admin')
            || usersDB.find(u => u.active !== false)
            || usersDB[0]
            || null;
    }

    if (targetUser) {
        await setActiveSessionUser(targetUser, {
            resumeAuditIfPossible: resumeAudit,
            openScreen: 'hub'
        });
    } else {
        setAppScreen('hub');
    }
}

function openEvaluatorPickerModal() {
    const listEl = document.getElementById('evaluator_picker_list');
    const modal = document.getElementById('evaluatorPickerModal');
    if (!listEl || !modal) return;

    let evaluators = usersDB.filter(u => u.active !== false && u.role !== 'admin');
    if (evaluators.length === 0) {
        evaluators = usersDB.filter(u => u.active !== false);
    }
    const curUsername = (currentUser && currentUser.username) ? currentUser.username.toLowerCase() : '';
    const checkSvg = `<svg class="ic-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
    listEl.innerHTML = evaluators.map(u => {
        const isCurrent = curUsername && u.username.toLowerCase() === curUsername;
        return `
            <button type="button" class="eval-picker-item${isCurrent ? ' active' : ''}" onclick="selectEvaluatorFromPicker('${escapeJsInAttr(u.username)}')">
                <div style="text-align:left; min-width:0; flex:1;">
                    <div class="eval-picker-name">${escapeHtml(u.fullName)}</div>
                    <div class="eval-picker-sub">${escapeHtml(u.title || 'Cán bộ đánh giá CLDV')}</div>
                </div>
                ${isCurrent ? `<span class="eval-picker-check" aria-label="Đang chọn">${checkSvg}</span>` : ''}
            </button>
        `;
    }).join('');
    modal.style.display = 'flex';
}

function closeEvaluatorPickerModal() {
    _needsFirstRunEvaluatorPrompt = false;
    const modal = document.getElementById('evaluatorPickerModal');
    if (modal) modal.style.display = 'none';
}

async function selectEvaluatorFromPicker(username) {
    const target = usersDB.find(u => u.username.toLowerCase() === String(username || '').toLowerCase() && u.active !== false);
    if (!target) return;

    const isSwitchingToAnotherUser = !!(currentUser && currentUser.username.toLowerCase() !== target.username.toLowerCase());

    const applyEvaluatorSwitch = async (archiveTargetOldDraft) => {
        if (isAuditSessionActive && isSwitchingToAnotherUser) {
            saveDraft();
        }
        if (archiveTargetOldDraft) {
            archiveDraftObjectToBasket(archiveTargetOldDraft, target);
            clearUserDraftStorage(target.username);
        }

        _needsFirstRunEvaluatorPrompt = false;
        currentUser = target;
        isAdminUnlocked = (target.role === 'admin');
        adminInlineEditActive = false;
        persistSessionState();

        const hubName = document.getElementById('hub_user_name');
        if (hubName) hubName.innerText = target.fullName;
        const mobName = document.getElementById('mob_menu_user_name');
        if (mobName) mobName.innerText = target.fullName;
        const curDisp = document.getElementById('cur_user_display_name');
        if (curDisp) curDisp.innerText = target.fullName;

        syncEvaluatorDropdownFromUsersDB();
        const hubUser = document.getElementById('hub_inp_user');
        if (hubUser) hubUser.value = target.fullName;
        const inpUser = document.getElementById('inp_user');
        if (inpUser) inpUser.value = target.fullName;

        applyUserPermissionsToUI();
        closeEvaluatorPickerModal();

        if (isAuditSessionActive) {
            if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
            if (typeof updateTopbarV2 === 'function') updateTopbarV2();
            if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200);
        } else {
            await refreshStartHubUI();
        }
        showToast(archiveTargetOldDraft
            ? `Đã cất phiếu cũ của ${target.fullName} vào Giỏ và chuyển sang: ${target.fullName}`
            : `Đã chọn Cán bộ đánh giá: ${target.fullName}`);
    };

    if (isAuditSessionActive && isSwitchingToAnotherUser) {
        const existingB = await readUserDraftRaw(target.username);
        if (hasMeaningfulDraft(existingB)) {
            const bUnit = (existingB.dvkd || '').trim() || 'Chưa chọn ĐVKD';
            closeEvaluatorPickerModal();
            openConfirmActionModal(
                'Cán bộ này đang có phiếu chấm dở',
                `Cán bộ <b>${escapeHtml(target.fullName)}</b> đang có phiếu chấm dở <b>${escapeHtml(bUnit)}</b>. Bạn có muốn cất phiếu cũ của <b>${escapeHtml(target.fullName)}</b> vào Giỏ trước khi chuyển tên sang phiếu này không?`,
                () => { applyEvaluatorSwitch(existingB); },
                '#0b4ea2',
                'Cất phiếu cũ & Chuyển tên'
            );
            return;
        }
    }

    await applyEvaluatorSwitch(null);
}

function onHubEvaluatorSelectChange(fullName) {
    const clean = String(fullName || '').trim();
    if (!clean) return;
    const match = usersDB.find(u => u.active !== false && u.fullName.toLowerCase() === clean.toLowerCase());
    if (match) {
        if (!currentUser || currentUser.username.toLowerCase() !== match.username.toLowerCase()) {
            selectEvaluatorFromPicker(match.username);
        }
    } else {
        const inpUser = document.getElementById('inp_user');
        if (inpUser) inpUser.value = clean;
    }
}

// === CẬP NHẬT TRẠNG THÁI ICON KHÓA QUẢN TRỊ ADMIN (#hub_btn_admin_lock) ===
function updateHubAdminLockUI() {
    const isAdmin = isAdminAccessGranted();
    const lockBtn = document.getElementById('hub_btn_admin_lock');
    if (lockBtn) {
        lockBtn.classList.toggle('unlocked', isAdmin);
        const titleText = isAdmin ? 'Quản trị Admin (Đã mở khóa)' : 'Quản trị Admin';
        lockBtn.title = titleText;
        lockBtn.setAttribute('aria-label', titleText);
        lockBtn.innerHTML = isAdmin
            ? `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`
            : `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
    }
    const hubRole = document.getElementById('hub_user_role_tag');
    if (hubRole) {
        hubRole.innerText = isAdmin ? 'ADMIN' : 'CBCQ';
        hubRole.classList.toggle('admin', isAdmin);
    }
    const hubAdminBtn = document.getElementById('hub_btn_admin');
    if (hubAdminBtn) {
        hubAdminBtn.style.display = 'inline-flex';
        hubAdminBtn.innerText = isAdmin ? 'Quản trị Admin (Đã mở)' : 'Quản trị Admin';
    }
}

// === MỞ KHÓA QUẢN TRỊ ADMIN RIÊNG BIỆT ===
function openAdminAccessModal() {
    if (isAdminAccessGranted()) {
        openAdminCenterModal();
        return;
    }
    const modal = document.getElementById('adminUnlockModal');
    const pwdEl = document.getElementById('adm_unlock_pwd');
    const errEl = document.getElementById('adm_unlock_err');
    if (pwdEl) {
        pwdEl.value = '';
        pwdEl.type = 'password';
    }
    if (errEl) {
        errEl.style.display = 'none';
        errEl.innerText = '';
    }
    if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => { if (pwdEl) pwdEl.focus(); }, 60);
    }
}

function closeAdminUnlockModal() {
    const modal = document.getElementById('adminUnlockModal');
    const pwdEl = document.getElementById('adm_unlock_pwd');
    const errEl = document.getElementById('adm_unlock_err');
    if (modal) modal.style.display = 'none';
    if (pwdEl) pwdEl.value = '';
    if (errEl) errEl.style.display = 'none';
}

function handleAdminUnlockSubmit(e) {
    if (e) e.preventDefault();
    const pwdEl = document.getElementById('adm_unlock_pwd');
    const errEl = document.getElementById('adm_unlock_err');
    const pwd = (pwdEl?.value || '').trim();

    const adminAccounts = usersDB.filter(acc => acc.active !== false && acc.role === 'admin');
    const matchedAdmin = adminAccounts.find(acc => verifyPassword(pwd, acc.password));
    if (!matchedAdmin) {
        if (errEl) {
            errEl.innerText = 'Mật khẩu Quản trị Admin không chính xác!';
            errEl.style.display = 'block';
        }
        if (pwdEl) {
            pwdEl.focus();
            pwdEl.select();
        }
        return;
    }

    if (matchedAdmin.password && !String(matchedAdmin.password).startsWith('sha256:')) {
        matchedAdmin.password = hashPassword(pwd);
        saveUsersDB();
    }

    isAdminUnlocked = true;
    updateHubAdminLockUI();
    const mobAdminToggleRow = document.getElementById('mob_admin_edit_toggle_row');
    if (mobAdminToggleRow && systemSettings.showQuickEditOnRow !== false) {
        mobAdminToggleRow.style.display = 'flex';
    }

    applyUserPermissionsToUI();
    closeAdminUnlockModal();
    appendAuditLog(`Mở khóa quyền Quản trị Admin (${matchedAdmin.username})`);
    showToast('Đã mở khóa quyền Quản trị Admin');
    openAdminCenterModal();
}

// === TÌM KIẾM ĐVKD KHÔNG DẤU 1 CHẠM TRÊN MÀN HÌNH 1 (START HUB V3.0) ===
function updateHubNetworkStatusUI() {
    const pill = document.getElementById('hub_net_status_pill');
    if (!pill) return;
    const isOnline = (typeof navigator === 'undefined') ? true : (navigator.onLine !== false);
    pill.innerText = isOnline ? 'Sẵn sàng' : 'Ngoại tuyến';
    pill.classList.toggle('offline', !isOnline);
    pill.title = isOnline ? 'Trạng thái kết nối: Sẵn sàng' : 'Ngoại tuyến (Dữ liệu tự lưu trên thiết bị)';
}

function findMatchingOfficialUnits(query, limit = 8) {
    const rawTrim = String(query || '').trim();
    const qNorm = normalizeVN(rawTrim);
    if (!qNorm) return [];
    const qCodeNoZero = qNorm.replace(/^0+/, '') || qNorm;
    const exactMatches = [];
    const startsMatches = [];
    const containsMatches = [];
    unitList.forEach(u => {
        const uNorm = normalizeVN(u);
        const uCode = (typeof getUnitCodeByName === 'function') ? String(getUnitCodeByName(u) || '').trim().toLowerCase() : '';
        const uCodeNoZero = uCode.replace(/^0+/, '') || uCode;
        const codeExact = !!(uCode && (uCode === qNorm || uCodeNoZero === qCodeNoZero));
        const codeStarts = !!(uCode && (uCode.startsWith(qNorm) || uCodeNoZero.startsWith(qCodeNoZero)));
        const nameMatches = uNorm.includes(qNorm);

        if (!codeExact && !codeStarts && !nameMatches) return;
        if (codeExact || uNorm === qNorm) {
            exactMatches.push(u);
        } else if (codeStarts || uNorm.startsWith(qNorm) || uNorm.split(' ').some(w => w.startsWith(qNorm))) {
            startsMatches.push(u);
        } else {
            containsMatches.push(u);
        }
    });
    const combined = exactMatches.concat(startsMatches, containsMatches);
    return limit > 0 ? combined.slice(0, limit) : combined;
}

function syncHubCustomStartRow(val) {
    const customRow = document.getElementById('hub_custom_start_row');
    if (!customRow) return;
    const trimmed = String(val || '').trim();
    if (!trimmed) {
        customRow.style.display = 'none';
        return;
    }
    const matches = findMatchingOfficialUnits(trimmed, 1);
    customRow.style.display = matches.length > 0 ? 'none' : 'block';
}

function handleHubSearchEnter() {
    const inp = document.getElementById('hub_inp_dvkd');
    const val = (inp?.value || '').trim();
    if (!val) {
        startNewAuditFromHub();
        return;
    }
    const matches = findMatchingOfficialUnits(val, 1);
    if (matches.length > 0) {
        startAuditForUnit(matches[0]);
    } else {
        startNewAuditFromHub();
    }
}

function onHubUnitSearchInput(val) {
    const inp = document.getElementById('hub_inp_dvkd');
    const clrBtn = document.getElementById('btn_clear_hub_dvkd');
    const text = String(val || '');
    if (inp) inp.classList.remove('hub-field-error');
    if (clrBtn) clrBtn.style.display = text.trim().length > 0 ? 'inline-flex' : 'none';
    renderHubUnitChips(text);
    syncHubCustomStartRow(text);
}

function clearHubUnitSearch() {
    const inp = document.getElementById('hub_inp_dvkd');
    const clrBtn = document.getElementById('btn_clear_hub_dvkd');
    if (inp) {
        inp.value = '';
        inp.classList.remove('hub-field-error');
        inp.focus();
    }
    if (clrBtn) clrBtn.style.display = 'none';
    renderHubUnitChips('');
    syncHubCustomStartRow('');
}

function getHubDefaultUnits(limit = 8) {
    const picked = [];
    const seen = new Set();
    const pushUnique = (name) => {
        const clean = String(name || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        picked.push(clean);
    };

    try {
        if (typeof getUnitBasket === 'function') {
            const basket = getUnitBasket();
            if (basket && typeof basket === 'object') {
                Object.values(basket)
                    .filter(item => item && item.dvkd)
                    .sort((a, b) => getDraftTimestampMs(b) - getDraftTimestampMs(a))
                    .forEach(item => {
                        if (picked.length < limit) {
                            const canonical = unitList.find(u => u.toLowerCase() === String(item.dvkd).trim().toLowerCase());
                            if (canonical) pushUnique(canonical);
                        }
                    });
            }
        }
    } catch (e) {}

    for (let i = 0; i < unitList.length && picked.length < limit; i++) {
        pushUnique(unitList[i]);
    }
    return picked.slice(0, limit);
}

function renderHubUnitChips(query = '') {
    const wrap = document.getElementById('hub_unit_chips_wrap');
    if (!wrap) return;
    const qNorm = normalizeVN(query);
    const matches = !qNorm ? getHubDefaultUnits(8) : findMatchingOfficialUnits(query, 8);

    if (matches.length === 0) {
        wrap.innerHTML = `<div class="hub-unit-empty" style="font-size:12.5px; color:var(--ink-500, #64748b); padding:10px 4px;">Không có trong danh mục — chạm nút bên dưới để bắt đầu đánh giá tên đơn vị vừa nhập.</div>`;
        return;
    }

    const chevronSvg = `<svg class="ic-sm hub-unit-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    wrap.innerHTML = matches.map(u => {
        const code = (typeof getUnitCodeByName === 'function') ? getUnitCodeByName(u) : '';
        const codeBadge = code
            ? `<span style="margin-left:6px; padding:1px 6px; border-radius:999px; background:#eff6ff; color:#0b4ea2; border:1px solid #bfdbfe; font-size:11px; font-weight:700; flex-shrink:0;">${escapeHtml(code)}</span>`
            : '';
        return `
        <button type="button" class="hub-unit-row" role="option" onclick="selectAndStartHubUnit('${escapeJsInAttr(u)}')">
            <span class="hub-unit-row-name" style="display:inline-flex; align-items:center; flex-wrap:wrap;">${escapeHtml(u)}${codeBadge}</span>
            ${chevronSvg}
        </button>`;
    }).join('');
}

function startAuditForUnit(unitName) {
    selectAndStartHubUnit(unitName);
}

function selectAndStartHubUnit(unitName) {
    const clean = String(unitName || '').trim();
    if (!clean) return;
    const inp = document.getElementById('hub_inp_dvkd');
    if (inp) {
        inp.value = clean;
        inp.classList.remove('hub-field-error');
    }
    startNewAuditFromHub();
}

function pickHubUnitChip(unitName) {
    selectAndStartHubUnit(unitName);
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
        if (hubEl) hubEl.style.display = 'flex';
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
        if (!options.preserveSubView) {
            const activeZones = (typeof getActiveZoneNumbers === 'function') ? getActiveZoneNumbers() : [1, 2, 3, 4, 5];
            const targetZone = (lastCriteriaZone && activeZones.includes(lastCriteriaZone)) ? lastCriteriaZone : (activeZones[0] || 1);
            if (typeof switchAuditZone === 'function') {
                switchAuditZone(targetZone);
            } else if (typeof openAuditMap === 'function') {
                openAuditMap(true);
            }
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

function getDraftTimestampMs(d) {
    if (!d || typeof d !== 'object') return 0;
    if (typeof d.savedAtMs === 'number' && !Number.isNaN(d.savedAtMs)) return d.savedAtMs;
    if (typeof d.savedAt === 'number' && !Number.isNaN(d.savedAt)) return d.savedAt;
    const fullStr = String(d.savedDateFull || '').trim();
    if (fullStr) {
        const m1 = fullStr.match(/(\d{1,2}):(\d{2}):(\d{2})[\s,]+(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m1) {
            return new Date(Number(m1[6]), Number(m1[5]) - 1, Number(m1[4]), Number(m1[1]), Number(m1[2]), Number(m1[3])).getTime();
        }
        const m2 = fullStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[\s,]+(\d{1,2}):(\d{2}):(\d{2})/);
        if (m2) {
            return new Date(Number(m2[3]), Number(m2[2]) - 1, Number(m2[1]), Number(m2[4]), Number(m2[5]), Number(m2[6])).getTime();
        }
        const parsed = Date.parse(fullStr);
        if (!Number.isNaN(parsed)) return parsed;
    }
    const timeStr = String(d.savedAt || '').trim();
    const mt = timeStr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (mt) {
        const base = (d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) ? d.date.split('-').map(Number) : null;
        const now = new Date();
        const y = base ? base[0] : now.getFullYear();
        const mo = base ? base[1] - 1 : now.getMonth();
        const da = base ? base[2] : now.getDate();
        return new Date(y, mo, da, Number(mt[1]), Number(mt[2]), Number(mt[3] || 0)).getTime();
    }
    return 0;
}

function hasInlineMediaMap(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return false;
    return Object.keys(mapObj).some(k => Array.isArray(mapObj[k]) && mapObj[k].some(Boolean));
}

function hasAnyDraftMedia(draftObj) {
    if (!draftObj || typeof draftObj !== 'object') return false;
    if (hasInlineMediaMap(draftObj.inlineCriteriaImages)) return true;
    if (hasInlineMediaMap(draftObj.inlineCriteriaOrigImages)) return true;
    if (draftObj.signaturesData && (draftObj.signaturesData.manager || draftObj.signaturesData.evaluator)) return true;
    if (Array.isArray(draftObj.staffList) && draftObj.staffList.some(s => s && s.img)) return true;
    if (Array.isArray(draftObj.errorList) && draftObj.errorList.some(e => e && Array.isArray(e.imgs) && e.imgs.length > 0)) return true;
    return false;
}

function mergeDraftMediaFromIdb(lsData, idbData) {
    const merged = Object.assign({}, lsData);
    delete merged._isLightBackup;

    const critStates = (merged.criteriaStates && typeof merged.criteriaStates === 'object') ? merged.criteriaStates : null;
    const isCriterionStillIssue = (cid) => {
        if (!critStates || !critStates[cid]) return true;
        const st = critStates[cid];
        const val = (typeof st === 'object' && st !== null) ? st.val : st;
        return val === 'Không đạt' || val === 'Đang khắc phục';
    };

    if (!hasInlineMediaMap(merged.inlineCriteriaImages) && idbData.inlineCriteriaImages && typeof idbData.inlineCriteriaImages === 'object') {
        const restoredInline = {};
        Object.keys(idbData.inlineCriteriaImages).forEach(cid => {
            const arr = idbData.inlineCriteriaImages[cid];
            if (Array.isArray(arr) && arr.length > 0 && isCriterionStillIssue(cid)) {
                restoredInline[cid] = arr.slice();
            }
        });
        merged.inlineCriteriaImages = restoredInline;
    }

    if (!hasInlineMediaMap(merged.inlineCriteriaOrigImages) && idbData.inlineCriteriaOrigImages && typeof idbData.inlineCriteriaOrigImages === 'object') {
        const restoredOrig = {};
        Object.keys(idbData.inlineCriteriaOrigImages).forEach(cid => {
            const arr = idbData.inlineCriteriaOrigImages[cid];
            if (Array.isArray(arr) && arr.length > 0 && isCriterionStillIssue(cid)) {
                restoredOrig[cid] = arr.slice();
            }
        });
        merged.inlineCriteriaOrigImages = restoredOrig;
    } else if (!hasInlineMediaMap(merged.inlineCriteriaOrigImages) && hasInlineMediaMap(merged.inlineCriteriaImages)) {
        const fallbackOrig = {};
        Object.keys(merged.inlineCriteriaImages).forEach(cid => {
            fallbackOrig[cid] = merged.inlineCriteriaImages[cid].slice();
        });
        merged.inlineCriteriaOrigImages = fallbackOrig;
    }

    const lsSig = (merged.signaturesData && typeof merged.signaturesData === 'object') ? merged.signaturesData : {};
    const idbSig = (idbData.signaturesData && typeof idbData.signaturesData === 'object') ? idbData.signaturesData : {};
    merged.signaturesData = {
        manager: lsSig.manager || idbSig.manager || null,
        evaluator: lsSig.evaluator || idbSig.evaluator || null
    };

    if (Array.isArray(merged.staffList) && Array.isArray(idbData.staffList)) {
        merged.staffList = merged.staffList.map((st, idx) => {
            if (!st || st.img) return st;
            const byKey = idbData.staffList.find(old =>
                old && old.img && old.name === st.name && old.code === st.code
            );
            const byIdx = (idbData.staffList[idx] && idbData.staffList[idx].img)
                ? idbData.staffList[idx]
                : null;
            const matchedImg = (byKey && byKey.img) || (byIdx && byIdx.img) || null;
            return matchedImg ? Object.assign({}, st, { img: matchedImg }) : st;
        });
    }

    if (Array.isArray(merged.errorList) && Array.isArray(idbData.errorList)) {
        merged.errorList = merged.errorList.map((err, idx) => {
            if (!err || (Array.isArray(err.imgs) && err.imgs.length > 0)) return err;
            let matchedImgs = null;
            if (err.linkedCriteriaId) {
                const byCrit = idbData.errorList.find(old =>
                    old && old.linkedCriteriaId === err.linkedCriteriaId && Array.isArray(old.imgs) && old.imgs.length > 0
                );
                if (byCrit) {
                    matchedImgs = byCrit.imgs.slice();
                } else if (merged.inlineCriteriaImages && Array.isArray(merged.inlineCriteriaImages[err.linkedCriteriaId]) && merged.inlineCriteriaImages[err.linkedCriteriaId].length > 0) {
                    matchedImgs = merged.inlineCriteriaImages[err.linkedCriteriaId].slice();
                }
            }
            if (!matchedImgs && idbData.errorList[idx] && Array.isArray(idbData.errorList[idx].imgs) && idbData.errorList[idx].imgs.length > 0) {
                const oldAtIdx = idbData.errorList[idx];
                if (!err.linkedCriteriaId || !oldAtIdx.linkedCriteriaId || oldAtIdx.linkedCriteriaId === err.linkedCriteriaId) {
                    matchedImgs = oldAtIdx.imgs.slice();
                }
            }
            return matchedImgs ? Object.assign({}, err, { imgs: matchedImgs }) : err;
        });
    }

    return merged;
}

async function readUserDraftRaw(username) {
    const key = getUserDraftKey(username);
    if (!key) return null;
    let idbData = null;
    let lsData = null;
    try {
        const rawIdb = await idbGetItem(key);
        if (rawIdb && typeof rawIdb === 'object') idbData = rawIdb;
    } catch (e) {}
    try {
        const rawLs = localStorage.getItem(key);
        if (rawLs) {
            const parsed = JSON.parse(rawLs);
            if (parsed && typeof parsed === 'object') lsData = parsed;
        }
    } catch (e) {}

    if (idbData && lsData) {
        const idbTs = getDraftTimestampMs(idbData);
        const lsTs = getDraftTimestampMs(lsData);
        if (lsTs > idbTs) {
            const shouldMergeMedia = !!(lsData._isLightBackup) || (!hasAnyDraftMedia(lsData) && hasAnyDraftMedia(idbData));
            return shouldMergeMedia ? mergeDraftMediaFromIdb(lsData, idbData) : lsData;
        }
        return idbData;
    }
    return idbData || lsData || null;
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

function computeSummaryMetricsFromDraft(draftObj) {
    const baseScore = systemSettings.baseScore || 100;
    const secToggles = (draftObj && draftObj.secToggles && typeof draftObj.secToggles === 'object') ? draftObj.secToggles : {};
    const isSecEnabled = (secKey) => {
        const zMatch = String(secKey || '').match(/^sec([1-5])$/);
        if (zMatch) {
            const zNum = parseInt(zMatch[1], 10);
            if (typeof isZoneActiveForCurrentUser === 'function') {
                if (!isZoneActiveForCurrentUser(zNum)) return false;
            } else if (systemSettings && Array.isArray(systemSettings.enabledZones) && !systemSettings.enabledZones.includes(zNum)) {
                return false;
            }
        }
        return !secToggles[secKey] || secToggles[secKey].status === 'Yes';
    };
    const isCsvcEval = isSecEnabled('csvc');
    const rawStaff = Array.isArray(draftObj?.staffList) ? draftObj.staffList : [];
    const isStaffEval = (secToggles.staff && secToggles.staff.status === 'No')
        ? false
        : (rawStaff.length > 0 || !!(secToggles.staff && secToggles.staff.status === 'Yes'));

    const rawErrors = Array.isArray(draftObj?.errorList) ? draftObj.errorList : [];
    const activeErrors = isCsvcEval
        ? rawErrors.filter(e => !e || !e.linkedCriteriaId || isSecEnabled(getSecKeyForCriterionId(e.linkedCriteriaId)))
        : [];
    const activeStaff = isStaffEval ? rawStaff : [];

    let csvcDeductPoints = 0;
    let failDeductCount = 0;
    let failRemindCount = 0;
    let followUpCount = 0;
    activeErrors.forEach(err => {
        if (!err) return;
        if (err.type === 'Ghi nhận trừ điểm tuân thủ') {
            failDeductCount++;
            if (err.detail) {
                const m = String(err.detail).match(/(\d+)/);
                if (m) csvcDeductPoints += parseInt(m[1], 10);
            }
        } else if (err.type === 'Nhắc nhở (không trừ điểm)') {
            failRemindCount++;
        } else {
            followUpCount++;
        }
    });

    let staffDeductPoints = 0;
    let staffDeductCount = 0;
    let staffRemindCount = 0;
    activeStaff.forEach(st => {
        if (!st) return;
        if (st.levelType === 'Ghi nhận trừ điểm tuân thủ') {
            staffDeductCount++;
            failDeductCount++;
            if (st.levelDetail) {
                const mPt = String(st.levelDetail).match(/(\d+)/);
                if (mPt) staffDeductPoints += parseInt(mPt[1], 10);
            }
        } else if (st.levelType === 'Nhắc nhở (không trừ điểm)') {
            staffRemindCount++;
            failRemindCount++;
        } else {
            followUpCount++;
        }
    });

    let totalApplicable = 0;
    let totalNA = 0;
    let passedCount = 0;
    let totalFail = 0;
    let pendingCount = 0;

    const critStates = (draftObj && draftObj.criteriaStates && typeof draftObj.criteriaStates === 'object') ? draftObj.criteriaStates : null;
    if (critStates && Object.keys(critStates).length > 0) {
        Object.keys(critStates).forEach(rid => {
            const secKey = getSecKeyForCriterionId(rid);
            if (!isSecEnabled(secKey)) return;
            const st = critStates[rid];
            const val = (typeof st === 'object' && st !== null) ? (st.val || 'Đạt') : (st || 'Đạt');
            if (val === 'K.Áp dụng' || val === 'Không có' || val === 'Không áp dụng') {
                totalNA++;
            } else {
                totalApplicable++;
                if (val === 'Không đạt') totalFail++;
                else if (val === 'Đang khắc phục') pendingCount++;
                else passedCount++;
            }
        });
    } else {
        activeErrors.forEach(e => {
            if (e && e.evalState === 'Đang khắc phục') pendingCount++;
            else totalFail++;
        });
    }

    const totalDeductPoints = csvcDeductPoints + staffDeductPoints;
    const remainingScore = Math.max(0, baseScore - totalDeductPoints);
    const complianceRate = totalApplicable > 0 ? Math.round((passedCount / totalApplicable) * 100) : 100;

    const t95 = Math.round(baseScore * 0.95);
    const t85 = Math.round(baseScore * 0.85);
    const t75 = Math.round(baseScore * 0.75);
    let rankLabel = `Đạt chuẩn Tốt (≥ ${t95} điểm)`;
    if (remainingScore < t75) rankLabel = `Cần chấn chỉnh & khắc phục (< ${t75} điểm)`;
    else if (remainingScore < t85) rankLabel = `Đạt mức Khá (${t75} - ${t85 - 1} điểm)`;
    else if (remainingScore < t95) rankLabel = `Đạt mức Tốt (${t85} - ${t95 - 1} điểm)`;

    return {
        baseScore,
        score: remainingScore,
        remainingScore,
        totalDeductPoints,
        failDeductCount,
        failRemindCount,
        followUpCount,
        staffDeductPoints,
        staffDeductCount,
        staffRemindCount,
        staffCount: activeStaff.length,
        activeErrorCount: activeErrors.length,
        totalFail,
        failCount: totalFail,
        pendingCount,
        passedCount,
        totalApplicable,
        totalNA,
        complianceRate,
        rankLabel
    };
}

function archiveDraftObjectToBasket(draftObj, ownerOverride = null, options = {}) {
    if (!draftObj || typeof draftObj !== 'object') return false;
    const dvkd = String(draftObj.dvkd || '').trim() || 'Chưa chọn ĐVKD';
    const dateVal = draftObj.date || getLocalDateISO(0);
    const basket = getUnitBasket();
    let key = `${dvkd}__${dateVal}`;
    if (basket[key] && !options.replaceExisting) {
        const now = new Date();
        const pad2 = n => String(n).padStart(2, '0');
        const hhmmss = `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
        let candidate = `${key}__${hhmmss}`;
        let suffix = 1;
        while (basket[candidate]) {
            candidate = `${key}__${hhmmss}_${suffix++}`;
        }
        key = candidate;
    }
    const summaryMetrics = computeSummaryMetricsFromDraft(draftObj);
    const baseCopy = (typeof deepCloneAuditData === 'function')
        ? deepCloneAuditData(draftObj)
        : Object.assign({}, draftObj);
    const ownerUsername = (ownerOverride && ownerOverride.username)
        || baseCopy.ownerUsername
        || (currentUser ? currentUser.username : 'guest');
    const ownerFullName = (ownerOverride && ownerOverride.fullName)
        || baseCopy.ownerFullName
        || baseCopy.user
        || (currentUser ? currentUser.fullName : '');
    const item = Object.assign(baseCopy, {
        dvkd,
        date: dateVal,
        summaryMetrics,
        ownerUsername,
        ownerFullName,
        savedAt: baseCopy.savedAt || new Date().toLocaleTimeString('vi-VN'),
        savedDateFull: baseCopy.savedDateFull || new Date().toLocaleString('vi-VN')
    });
    basket[key] = item;
    persistUnitBasket(basket);
    updateBasketCountBadge();
    return true;
}

async function refreshStartHubUI() {
    if (!currentUser) return;
    const hubName = document.getElementById('hub_user_name');
    if (hubName) hubName.innerText = currentUser.fullName;
    updateHubAdminLockUI();
    updateUnitCountBadgeUI();
    updateBasketCountBadge();
    updateHubNetworkStatusUI();

    // Đồng bộ ngày mặc định hôm nay (tự làm mới nếu trống hoặc bị cũ sang ngày hôm sau) & cán bộ đánh giá
    const hubDate = document.getElementById('hub_inp_date');
    if (hubDate) {
        const todayIso = getLocalDateISO(0);
        if (!hubDate.dataset.listenerBound) {
            hubDate.dataset.listenerBound = '1';
            hubDate.addEventListener('change', () => {
                hubDate.dataset.userPickedDate = hubDate.value || '';
                hubDate.dataset.userPickedOnDay = getLocalDateISO(0);
            });
        }
        const pickedToday = (hubDate.dataset.userPickedOnDay === todayIso && !!hubDate.dataset.userPickedDate);
        if (!hubDate.value || (!pickedToday && hubDate.value !== todayIso)) {
            hubDate.value = todayIso;
            hubDate.dataset.userPickedDate = '';
            hubDate.dataset.userPickedOnDay = '';
        }
    }
    const hubUser = document.getElementById('hub_inp_user');
    if (hubUser) {
        syncEvaluatorDropdownFromUsersDB();
        hubUser.value = currentUser.fullName;
        hubUser.disabled = false;
    }
    const hubDvkd = document.getElementById('hub_inp_dvkd');
    if (hubDvkd) hubDvkd.classList.remove('hub-field-error');
    const curQuery = hubDvkd ? hubDvkd.value : '';
    const clrBtn = document.getElementById('btn_clear_hub_dvkd');
    if (clrBtn) clrBtn.style.display = curQuery.trim() ? 'inline-flex' : 'none';
    renderHubUnitChips(curQuery);
    syncHubCustomStartRow(curQuery);

    // Kiểm tra xem tài khoản NÀY có phiếu làm dở không
    const draft = await readUserDraftRaw(currentUser.username);
    const resumeCard = document.getElementById('hub_resume_card');
    if (hasMeaningfulDraft(draft)) {
        _cachedHubDraft = draft;
        const dvkdText = (draft.dvkd || '').trim() || 'Chưa đặt tên ĐVKD';
        const dateText = draft.date ? draft.date.split('-').reverse().join('/') : '--/--/----';
        const metrics = computeSummaryMetricsFromDraft(draft);
        const scoreVal = metrics.remainingScore;
        const baseVal = metrics.baseScore || systemSettings.baseScore || 100;
        const activeZones = (typeof getActiveZoneNumbers === 'function') ? getActiveZoneNumbers() : [1, 2, 3, 4, 5];
        const draftSecToggles = (draft && draft.secToggles && typeof draft.secToggles === 'object') ? draft.secToggles : {};
        const verMap = (draft && draft.verifiedCriteriaMap && typeof draft.verifiedCriteriaMap === 'object') ? draft.verifiedCriteriaMap : {};
        let totalCrit = 0;
        let verCnt = 0;
        activeZones.forEach(zNum => {
            const t = draftSecToggles[`sec${zNum}`];
            if (t && t.status !== 'Yes') return;
            const cont = document.getElementById(`sec${zNum}_container`);
            if (!cont) return;
            cont.querySelectorAll('.val-storage').forEach(el => {
                const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
                totalCrit++;
                if (verMap[rid]) verCnt++;
            });
        });
        if (totalCrit === 0) {
            totalCrit = document.querySelectorAll('.val-storage').length || 70;
        }
        const totalIssues = (metrics.activeErrorCount ?? 0) + (metrics.staffCount ?? 0);

        const dvkdEl = document.getElementById('hub_resume_dvkd');
        const dateEl = document.getElementById('hub_resume_date');
        const metaEl = document.getElementById('hub_resume_meta');
        if (dvkdEl) dvkdEl.innerText = dvkdText;
        if (dateEl) dateEl.innerText = dateText;
        if (metaEl) {
            metaEl.innerText = `${scoreVal}/${baseVal}đ · ${totalIssues} lỗi · Đã kiểm ${verCnt}/${totalCrit}`;
        }
        if (resumeCard) resumeCard.style.display = 'block';
    } else {
        _cachedHubDraft = null;
        if (resumeCard) resumeCard.style.display = 'none';
    }

    // Lần đầu mở ứng dụng trên thiết bị mới: mở nhẹ danh sách chọn tên Cán bộ đánh giá (1 chạm, không mật khẩu)
    if (_needsFirstRunEvaluatorPrompt && !isAuditSessionActive && !hasAnyOpenModal()) {
        const hubEl = document.getElementById('startHubScreen');
        const isHubVisible = !hubEl || hubEl.style.display !== 'none';
        if (isHubVisible) {
            _needsFirstRunEvaluatorPrompt = false;
            setTimeout(() => {
                if (!isAuditSessionActive && !hasAnyOpenModal()) {
                    openEvaluatorPickerModal();
                }
            }, 120);
        }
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
        showToast("Vui lòng chọn hoặc nhập Tên ĐVKD trước khi bắt đầu đánh giá.");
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
        if (btn) btn.innerText = 'Sửa';

        if (dvkdInput) dvkdInput.value = '';
        if (dateInput) {
            dateInput.dataset.userPickedDate = '';
            dateInput.dataset.userPickedOnDay = '';
        }
        const clrBtn = document.getElementById('btn_clear_hub_dvkd');
        if (clrBtn) clrBtn.style.display = 'none';
        const customRow = document.getElementById('hub_custom_start_row');
        if (customRow) customRow.style.display = 'none';
        _cachedHubDraft = null;
        const firstActiveZone = (typeof getActiveZoneNumbers === 'function' && getActiveZoneNumbers()[0]) || 1;
        lastCriteriaZone = firstActiveZone;
        setAppScreen('audit', { preserveSubView: true });
        if (typeof switchAuditZone === 'function') {
            switchAuditZone(firstActiveZone);
        }
        saveDraft();
        showToast(`Bắt đầu đánh giá ${newDvkd}`);
    };

    if (_cachedHubDraft && hasMeaningfulDraft(_cachedHubDraft)) {
        const oldUnit = (_cachedHubDraft.dvkd || '').trim() || 'Phiếu cũ';
        openConfirmActionModal(
            'Có phiếu đang đánh giá dở',
            `Bạn đang có phiếu chấm dở của <b>${escapeHtml(oldUnit)}</b>.<br><br>Khi tạo phiếu mới cho <b>${escapeHtml(newDvkd)}</b>, hệ thống sẽ <b>tự động cất phiếu cũ vào Giỏ ĐVKD</b> để tránh mất dữ liệu. Bạn muốn tiếp tục?`,
            () => {
                archiveDraftObjectToBasket(_cachedHubDraft);
                launchBlankAudit();
            },
            '#0b4ea2',
            'Cất phiếu cũ & Bắt đầu'
        );
    } else {
        launchBlankAudit();
    }
}

async function resumeUserDraftFromHub() {
    if (!currentUser) return;
    const draft = await readUserDraftRaw(currentUser.username);
    const ok = await loadDraft(currentUser.username);
    if (!ok) {
        showToast("Không tìm thấy bản nháp. Mời chọn ĐVKD để tạo phiếu mới.");
        refreshStartHubUI();
        return;
    }
    const card = document.getElementById('unit_info_card');
    const btn = document.getElementById('unit_toggle_btn');
    if (card) card.classList.remove('expanded');
    if (btn) btn.innerText = 'Sửa';
    const activeZones = (typeof getActiveZoneNumbers === 'function') ? getActiveZoneNumbers() : [1, 2, 3, 4, 5];
    const savedZone = draft && parseInt(draft.activeZone, 10);
    const targetZone = (savedZone && activeZones.includes(savedZone)) ? savedZone : (activeZones[0] || 1);
    lastCriteriaZone = targetZone;
    setAppScreen('audit', { preserveSubView: true });
    if (typeof switchAuditZone === 'function') {
        switchAuditZone(targetZone);
    }
    showToast(`Đang tiếp tục chấm: ${document.getElementById('inp_dvkd').value || 'Phiếu nháp'}`);
}

function archiveDraftAndFocusNew() {
    if (_cachedHubDraft && hasMeaningfulDraft(_cachedHubDraft)) {
        const archived = archiveDraftObjectToBasket(_cachedHubDraft);
        clearUserDraftStorage(currentUser?.username);
        _cachedHubDraft = null;
        refreshStartHubUI();
        showToast(archived ? "Đã cất phiếu dở vào Giỏ ĐVKD. Mời chọn ĐVKD mới." : "Đã dọn bản nháp. Mời chọn ĐVKD mới.");
    }
    const inp = document.getElementById('hub_inp_dvkd');
    if (inp) inp.focus();
}

function discardUserDraftFromHub() {
    if (!_cachedHubDraft) return;
    const oldUnit = (_cachedHubDraft.dvkd || '').trim() || 'Phiếu nháp';
    openConfirmActionModal(
        'Xác nhận hủy bản nháp',
        `Bạn có chắc muốn xóa bản nháp đang chấm dở của <b>${escapeHtml(oldUnit)}</b>? (Nếu muốn giữ lại, hãy bấm <b>Cất vào Giỏ</b>.)`,
        () => {
            clearUserDraftStorage(currentUser?.username);
            _cachedHubDraft = null;
            confirmClearDraft(true, false);
            refreshStartHubUI();
            showToast("Đã hủy bản nháp cũ");
        },
        '#dc2626',
        'Xóa bản nháp'
    );
}

function backToStartHubScreen() {
    if (!currentUser) {
        initDefaultEvaluatorSession();
        return;
    }
    if (isAuditSessionActive) {
        saveDraft();
    }
    setAppScreen('hub');
}

async function setActiveSessionUser(userObj, options = {}) {
    currentUser = userObj;
    isAdminUnlocked = !!(userObj && userObj.role === 'admin');
    adminInlineEditActive = false;
    applyUserPermissionsToUI();

    if (options.resumeAuditIfPossible) {
        const draft = await readUserDraftRaw(userObj.username);
        const restored = await loadDraft(userObj.username);
        if (restored && hasMeaningfulDraft(collectCurrentFormState())) {
            const card = document.getElementById('unit_info_card');
            const btn = document.getElementById('unit_toggle_btn');
            if (card) card.classList.remove('expanded');
            if (btn) btn.innerText = 'Sửa';
            const activeZones = (typeof getActiveZoneNumbers === 'function') ? getActiveZoneNumbers() : [1, 2, 3, 4, 5];
            const savedZone = draft && parseInt(draft.activeZone, 10);
            const targetZone = (savedZone && activeZones.includes(savedZone))
                ? savedZone
                : ((lastCriteriaZone && activeZones.includes(lastCriteriaZone)) ? lastCriteriaZone : (activeZones[0] || 1));
            lastCriteriaZone = targetZone;
            setAppScreen('audit', { preserveSubView: true });
            if (typeof switchAuditZone === 'function') {
                switchAuditZone(targetZone);
            }
            return;
        }
    }
    confirmClearDraft(true, false);
    setAppScreen(options.openScreen || 'hub');
}

function logoutCurrentUser() {
    if (currentUser && isAuditSessionActive) {
        saveDraft();
    }
    closeUserProfileModal();
    closeAdminCenterModal();
    closeMobileMenuSheet();
    currentUser = null;
    isAdminUnlocked = false;
    adminInlineEditActive = false;
    _cachedHubDraft = null;
    updateHubAdminLockUI();
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
    const lp = document.getElementById('login_password');
    if (lp) lp.value = '';
    confirmClearDraft(true, false);
    setAppScreen('login');
    showToast("Đã đăng xuất khỏi phiên làm việc");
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
    if (!isAdminAccessGranted()) return;
    if (systemSettings.showQuickEditOnRow === false) {
        adminInlineEditActive = false;
        showToast("Chế độ sửa nhanh trên từng dòng đang bị tắt trong Cài đặt chung.");
    } else {
        adminInlineEditActive = (forceState !== undefined) ? !!forceState : !adminInlineEditActive;
    }
    document.body.classList.toggle('is-admin-mode', adminInlineEditActive);

    const deskBtn = document.getElementById('btn_toggle_admin_inline_edit');
    if (deskBtn) {
        deskBtn.style.background = adminInlineEditActive ? '#fff7ed' : '';
        deskBtn.style.color = adminInlineEditActive ? '#c2410c' : '';
        deskBtn.style.borderColor = adminInlineEditActive ? '#fb923c' : '';
        deskBtn.innerText = adminInlineEditActive ? 'Đang sửa tiêu chí' : 'Sửa tiêu chí';
    }
    const mobChk = document.getElementById('mob_chk_admin_inline_edit');
    if (mobChk) mobChk.checked = adminInlineEditActive;
    const mobMenuBtn = document.getElementById('btn_mob_menu_open');
    if (mobMenuBtn) mobMenuBtn.classList.toggle('has-active-dot', adminInlineEditActive);

    showToast(adminInlineEditActive ? "Đã BẬT chế độ sửa tiêu chí nhanh" : "Đã TẮT chế độ sửa tiêu chí");
}

function applyUserPermissionsToUI() {
    if (!currentUser) return;
    const isAdmin = isAdminAccessGranted();
    const perms = currentUser.perms || { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, allowedSecs: [1,2,3,4,5,6] };

    const canQuickEdit = isAdmin && systemSettings.showQuickEditOnRow !== false;
    if (!canQuickEdit) adminInlineEditActive = false;
    document.body.classList.toggle('is-admin-mode', canQuickEdit && adminInlineEditActive);

    const dispName = document.getElementById('cur_user_display_name');
    const roleTag = document.getElementById('cur_user_role_tag');
    if (dispName) dispName.innerText = currentUser.fullName;
    if (roleTag) {
        roleTag.innerText = isAdmin ? 'ADMIN' : 'CBCQ';
        roleTag.classList.toggle('admin', isAdmin);
    }

    updateHubAdminLockUI();

    // Đồng bộ tên & vai trò trong Menu Mobile
    const mobName = document.getElementById('mob_menu_user_name');
    const mobRole = document.getElementById('mob_menu_role_tag');
    if (mobName) mobName.innerText = currentUser.fullName;
    if (mobRole) {
        mobRole.innerText = isAdmin ? 'ADMIN' : 'CBCQ';
        mobRole.classList.toggle('admin', isAdmin);
    }

    const btnAdmin = document.getElementById('btn_open_admin_center');
    if (btnAdmin) btnAdmin.style.display = isAdmin ? 'inline-flex' : 'none';
    const btnToggleInline = document.getElementById('btn_toggle_admin_inline_edit');
    if (btnToggleInline) btnToggleInline.style.display = canQuickEdit ? 'inline-flex' : 'none';
    const mobAdminBtn = document.getElementById('mob_menu_admin_btn');
    if (mobAdminBtn) {
        mobAdminBtn.style.display = 'flex';
        mobAdminBtn.innerHTML = isAdmin ? '<span>Quản trị Admin (Đã mở)</span>' : '<span>Quản trị Admin</span>';
        mobAdminBtn.classList.toggle('admin-btn', isAdmin);
    }
    const mobAdminToggleRow = document.getElementById('mob_admin_edit_toggle_row');
    if (mobAdminToggleRow) mobAdminToggleRow.style.display = canQuickEdit ? 'flex' : 'none';
    const mobChkInline = document.getElementById('mob_chk_admin_inline_edit');
    if (mobChkInline) mobChkInline.checked = canQuickEdit && adminInlineEditActive;

    // Tự động gán Đánh giá viên theo tài khoản đang chọn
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
    const stageCompleteBtn = document.getElementById('btn_stage_complete_next');
    if (stageCompleteBtn) {
        stageCompleteBtn.style.display = (isAdmin || perms.batchPass) ? '' : 'none';
    }

    // Phân quyền nút Bỏ qua khu vực
    document.querySelectorAll('.sec-eval-switch, .ws-skip-switch').forEach(sw => {
        sw.style.display = (isAdmin || perms.skipSec) ? 'inline-flex' : 'none';
    });

    // Phân quyền Thay ảnh mẫu
    const sampleWrap = document.getElementById('sampleModalUploadWrap');
    if (sampleWrap) {
        sampleWrap.style.display = (isAdmin || perms.editSample) ? 'block' : 'none';
    }

    // Phân quyền Xem & Xuất PDF
    document.querySelectorAll('.btn-preview, #btn_fab_finish_export').forEach(btn => {
        btn.style.display = (isAdmin || perms.printPdf !== false) ? 'inline-flex' : 'none';
    });

    // Phân quyền đổi mức điểm trừ (-1đ đến -5đ) và hình thức xử lý
    document.querySelectorAll('[id^="itype_"], [id^="ipt_"], #sheet_type, #sheet_pt, #st_level_type, #st_level_point, #err_type, #err_point').forEach(sel => {
        sel.disabled = !(isAdmin || perms.customDeduct !== false);
    });

    // Phân quyền thêm lỗi phát sinh ngoài danh mục
    const btnAddManualErr = document.querySelector('button[onclick="toggleManualErrorBox()"]');
    if (btnAddManualErr) {
        btnAddManualErr.style.display = (isAdmin || perms.addManualErr !== false) ? 'inline-block' : 'none';
    }

    // Phân quyền & cấu hình 5 Khu vực trên thanh tab V3.1 (tôn trọng tắt khu vực kể cả khi đang mở khóa Admin)
    const allowedSecs = perms.allowedSecs || [1,2,3,4,5,6];
    const activeZones = (typeof getActiveZoneNumbers === 'function') ? getActiveZoneNumbers() : [1,2,3,4,5];
    document.querySelectorAll('.ws-zone-tab[data-zone], .v2-area-tab[data-zone]').forEach(tabBtn => {
        const zNum = parseInt(tabBtn.getAttribute('data-zone'), 10);
        const isAllowed = (typeof isZoneActiveForCurrentUser === 'function')
            ? isZoneActiveForCurrentUser(zNum)
            : (isAdmin || allowedSecs.includes(zNum));
        tabBtn.style.display = isAllowed ? 'inline-flex' : 'none';
    });

    // Phân quyền khu vực 6 (Ghi nhận Nhân sự vi phạm)
    const btnStaffSheet = document.getElementById('btn_open_staff_sheet');
    if (btnStaffSheet) {
        btnStaffSheet.style.display = (isAdmin || allowedSecs.includes(6)) ? '' : 'none';
    }

    // Nếu đang đứng ở khu vực vừa bị tắt (VD: KV 5), tự động chuyển về khu vực đang bật đầu tiên
    if (typeof isAuditSessionActive !== 'undefined' && isAuditSessionActive && activeZones.length > 0) {
        const curZ = (typeof lastCriteriaZone !== 'undefined' && lastCriteriaZone) ? lastCriteriaZone : 1;
        if (!activeZones.includes(curZ) && typeof switchAuditZone === 'function') {
            switchAuditZone(activeZones[0], { silentScroll: true, keepFilters: true });
        }
    }

    // Tương thích ngược 9 chặng cũ (nếu còn tồn tại trên DOM)
    if (typeof AUDIT_STAGES !== 'undefined' && Array.isArray(AUDIT_STAGES)) {
        const allowedSteps = [];
        AUDIT_STAGES.forEach(st => {
            const tabBtn = document.getElementById('tab_btn_' + st.step);
            const isAllowed = (st.permSec >= 1 && st.permSec <= 5 && typeof isZoneActiveForCurrentUser === 'function')
                ? isZoneActiveForCurrentUser(st.permSec)
                : (isAdmin || allowedSecs.includes(st.permSec));
            if (tabBtn) tabBtn.style.display = isAllowed ? 'inline-flex' : 'none';
            if (isAllowed) allowedSteps.push(st.step);
        });
        if (!allowedSteps.includes(currentActiveTab) && allowedSteps.length > 0 && typeof switchStepTab === 'function') {
            switchStepTab(allowedSteps[0]);
        }
    }
    if (typeof updateV2ZoneTabsAndProgress === 'function') updateV2ZoneTabsAndProgress();
    updateBasketCountBadge();
}

function openUserProfileModal() {
    if (!currentUser) return;
    const p = currentUser.perms || {};
    const sumBox = document.getElementById('user_profile_summary');
    if (sumBox) {
        sumBox.innerHTML = `
            <div><b>Họ và tên:</b> ${escapeHtml(currentUser.fullName)}</div>
            <div><b>Username:</b> <code>${escapeHtml(currentUser.username)}</code> • <b>Vai trò:</b> ${isAdminAccessGranted() ? '👑 Quản trị viên (Admin)' : '👤 Đánh giá viên'}</div>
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
        touchLocalConfigTimestamp();
        appendAuditLog("Đổi mật khẩu cá nhân (SHA-256 cục bộ)");
        closeUserProfileModal();
        showToast("🔑 Đã mã hóa & cập nhật mật khẩu mới trên thiết bị này!");
    }
}

// === TRUNG TÂM QUẢN TRỊ ADMIN (5 TABS) ===
function openAdminCenterModal() {
    if (!isAdminAccessGranted()) {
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

function saveGitHubRepoSettings(silent = false) {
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
        if (!silent) showToast("💾 Đã lưu thông tin kết nối GitHub trên máy Admin!");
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
        if (pkg.timestamp) {
            lastLocalConfigTimestamp = Number(pkg.timestamp) || lastLocalConfigTimestamp;
            systemSettings._localUpdatedAt = lastLocalConfigTimestamp;
        }
        try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    } else if (pkg.timestamp) {
        touchLocalConfigTimestamp(Number(pkg.timestamp));
    }
    if (Array.isArray(pkg.unitList) && pkg.unitList.length > 0) {
        unitList = pkg.unitList;
        try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
        updateUnitCountBadgeUI();
        if (!isAuditSessionActive) renderHubUnitChips(document.getElementById('hub_inp_dvkd')?.value || '');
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
    if (!showNotification && isAuditSessionActive) {
        try {
            if (hasMeaningfulDraft(collectCurrentFormState())) {
                return false;
            }
        } catch (e) {}
    }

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
                const cloudTs = Number(cloudData && cloudData.timestamp) || 0;
                if (!showNotification && cloudTs > 0 && lastLocalConfigTimestamp > 0 && cloudTs < lastLocalConfigTimestamp) {
                    return false;
                }
                if (!showNotification && isAuditSessionActive) {
                    try {
                        if (hasMeaningfulDraft(collectCurrentFormState())) return false;
                    } catch (e) {}
                }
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
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền đẩy cấu hình lên GitHub!");
        return;
    }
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

        touchLocalConfigTimestamp(payloadObj.timestamp);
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

    const permDefaults = {
        perm_eval: true,
        perm_skip_sec: true,
        perm_batch_pass: true,
        perm_basket_del: true,
        perm_edit_sample: false,
        perm_print_pdf: true,
        perm_view_all_basket: false,
        perm_edit_print_report: true,
        perm_custom_deduct: true,
        perm_add_manual_err: true
    };
    Object.keys(permDefaults).forEach(pid => {
        const el = document.getElementById(pid);
        if (el) el.checked = permDefaults[pid];
    });
    document.querySelectorAll('.perm-sec-chk').forEach(cb => {
        cb.checked = true;
    });
    document.getElementById('btn_adm_cancel_user').style.display = 'none';
}

function saveAdminUser() {
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền quản lý tài khoản!");
        return false;
    }
    const editIdx = parseInt(document.getElementById('adm_edit_user_idx').value, 10);
    const username = (document.getElementById('adm_u_username').value || '').trim();
    const fullName = (document.getElementById('adm_u_fullname').value || '').trim();
    const rawPassword = (document.getElementById('adm_u_password').value || '').trim();
    const role = document.getElementById('adm_u_role').value;
    const title = (document.getElementById('adm_u_title').value || '').trim();
    const active = document.getElementById('adm_u_active').value === '1';

    if (!username || !fullName) {
        showToast("⚠ Vui lòng nhập đầy đủ Username và Họ tên!");
        return false;
    }
    if (editIdx < 0 && !rawPassword) {
        showToast("⚠ Vui lòng nhập mật khẩu cho tài khoản mới!");
        return false;
    }

    const dupIdx = usersDB.findIndex((u, i) => i !== editIdx && u.username.toLowerCase() === username.toLowerCase());
    if (dupIdx >= 0) {
        showToast("⚠ Username này đã tồn tại!");
        return false;
    }

    // Chống tự khóa mất quyền Admin cuối cùng đang hoạt động
    if (editIdx >= 0 && usersDB[editIdx]) {
        const prevUser = usersDB[editIdx];
        const wasActiveAdmin = prevUser.role === 'admin' && prevUser.active !== false;
        const willBeActiveAdmin = role === 'admin' && active;
        if (wasActiveAdmin && !willBeActiveAdmin) {
            const otherActiveAdmins = usersDB.filter((u, i) => i !== editIdx && u.role === 'admin' && u.active !== false);
            if (otherActiveAdmins.length === 0) {
                showToast("⛔ Không thể tạm khóa hoặc hạ quyền tài khoản Admin hoạt động cuối cùng!");
                return false;
            }
        }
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
            if (typeof countFail === 'function') countFail();
        }
        appendAuditLog(`Cập nhật phân quyền User @${username} (${fullName})`);
        showToast(`✔ Đã cập nhật phân quyền cho [${fullName}]!`);
    } else {
        usersDB.push(userObj);
        appendAuditLog(`Tạo mới tài khoản @${username} (${fullName})`);
        showToast(`➕ Đã tạo tài khoản mới [${fullName}]!`);
    }

    saveUsersDB();
    touchLocalConfigTimestamp();
    resetAdminUserForm();
    renderAdminUsersList();
    return true;
}

function deleteAdminUser(idx) {
    if (!isAdminAccessGranted()) return;
    const u = usersDB[idx];
    if (!u || u.username === 'admin') return;
    if (u.role === 'admin' && u.active !== false) {
        const otherActiveAdmins = usersDB.filter((acc, i) => i !== idx && acc.role === 'admin' && acc.active !== false);
        if (otherActiveAdmins.length === 0) {
            showToast("⛔ Không thể xóa tài khoản Admin hoạt động cuối cùng!");
            return;
        }
    }
    openConfirmActionModal(
        "Xác nhận xóa tài khoản",
        `Bạn có chắc chắn muốn xóa tài khoản <b>${escapeHtml(u.fullName)} (@${escapeHtml(u.username)})</b> khỏi danh sách không?`,
        () => {
            usersDB.splice(idx, 1);
            saveUsersDB();
            touchLocalConfigTimestamp();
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
    touchLocalConfigTimestamp();
    const currentState = collectCurrentFormState();
    renderAllSectionsOnce();
    restoreStateObject(currentState);
    applyUserPermissionsToUI();
    renderAdminCriteriaList();
    countFail();
}

function hasPendingSystemSettingsChanges() {
    const baseEl = document.getElementById('cfg_base_score');
    if (!baseEl) return false;
    const rawBase = parseInt(baseEl.value, 10);
    const uiBase = (!Number.isNaN(rawBase) && rawBase > 0) ? rawBase : 100;
    const rawDays = parseInt(document.getElementById('cfg_default_deadline_days')?.value, 10);
    const uiDays = Number.isNaN(rawDays) ? 7 : Math.max(0, rawDays);
    const uiSub = (document.getElementById('cfg_header_subtitle')?.value || '').trim() || 'Tiêu chuẩn 2026';
    const uiZones = Array.from(document.querySelectorAll('.cfg-zone-chk:checked'))
        .map(cb => parseInt(cb.value, 10))
        .filter(n => n >= 1 && n <= 5)
        .sort((a, b) => a - b);
    const curZones = (Array.isArray(systemSettings.enabledZones) ? systemSettings.enabledZones : [1, 2, 3, 4, 5])
        .slice()
        .sort((a, b) => a - b);

    if (uiBase !== (systemSettings.baseScore || 100)) return true;
    if (uiDays !== (systemSettings.defaultDeadlineDays ?? 7)) return true;
    if (uiSub !== (systemSettings.headerSubtitle || 'Tiêu chuẩn 2026')) return true;
    if (!!document.getElementById('cfg_auto_watermark')?.checked !== (systemSettings.autoWatermark !== false)) return true;
    if (!!document.getElementById('cfg_lock_evaluator_name')?.checked !== (systemSettings.lockEvaluatorName !== false)) return true;
    if (!!document.getElementById('cfg_require_note_on_fail')?.checked !== !!systemSettings.requireNoteOnFail) return true;
    if (!!document.getElementById('cfg_require_photo_on_fail')?.checked !== !!systemSettings.requirePhotoOnFail) return true;
    if (!!document.getElementById('cfg_require_signature_on_print')?.checked !== !!systemSettings.requireSignatureOnPrint) return true;
    if (!!document.getElementById('cfg_show_quick_edit_on_row')?.checked !== (systemSettings.showQuickEditOnRow !== false)) return true;
    if (JSON.stringify(uiZones) !== JSON.stringify(curZones)) return true;
    return false;
}

async function confirmSaveCriteriaListChanges(alsoPushCloud = false) {
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền lưu thay đổi cấu hình!");
        return;
    }

    const activeTab = ['users', 'criteria', 'settings', 'units', 'logs'].find(t =>
        document.getElementById('adm_pane_' + t)?.classList.contains('active')
    ) || 'criteria';

    // 1. Luôn lưu Tab 3 Cài đặt nếu đang mở tab Cài đặt hoặc có thay đổi chưa áp dụng
    if (activeTab === 'settings' || hasPendingSystemSettingsChanges()) {
        const okSettings = saveSystemSettingsFromUI(true);
        if (okSettings === false) return;
    }

    // 2. Lưu tài khoản đang nhập dở trên Tab 1 (nếu có)
    const pendingUser = (document.getElementById('adm_u_username')?.value || '').trim();
    if (pendingUser) {
        const okUser = saveAdminUser();
        if (okUser === false) return;
    }

    // 3. Lưu tiêu chí đang nhập dở trên Tab 2 (nếu có) và đồng bộ danh sách tiêu chí
    const pendingShort = (document.getElementById('adm_c_short')?.value || '').trim();
    if (pendingShort) {
        const okCrit = await saveAdminCriterion();
        if (okCrit === false) return;
    } else {
        saveCustomCriteriaAndReRender();
    }

    // 4. Lưu ĐVKD đang nhập dở trên Tab 4 (nếu có)
    const pendingUnit = (document.getElementById('adm_new_unit_inp')?.value || '').trim();
    if (pendingUnit) {
        addAdminUnit(true);
    }

    // 5. Lưu cấu hình kết nối GitHub nếu đang ở Tab 5 Nhật ký & GitHub
    if (activeTab === 'logs') {
        saveGitHubRepoSettings(true);
    }

    saveUsersDB();
    try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
    try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    touchLocalConfigTimestamp();

    const delCnt = (customCriteriaConfig.deletedIds || []).length;
    const addCnt = (customCriteriaConfig.added || []).length;
    appendAuditLog(`Lưu toàn bộ thay đổi cấu hình Admin (Tab: ${activeTab}, Tiêu chí thêm: ${addCnt}, ẩn/xóa: ${delCnt})`);

    const hintEl = document.getElementById('adm_footer_status_hint');
    if (hintEl) {
        hintEl.innerHTML = `<b style="color:#059669;">💾 Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN')} (Đang ẩn/xóa: ${delCnt} mục, Thêm mới: ${addCnt} mục)</b>`;
    }

    if (alsoPushCloud) {
        await pushConfigToGitHub();
    } else {
        showToast(`💾 Đã lưu toàn bộ thay đổi cấu hình thành công!`);
    }
}

// Bật / Tắt hiển thị nút "Mẫu" cho 1 tiêu chí bất kỳ
function adminToggleCriterionSampleQuick(id) {
    if (!isAdminAccessGranted()) return;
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
    touchLocalConfigTimestamp();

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
    if (!isAdminAccessGranted()) return;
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
        if (!base64) return;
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
            const safeIdAttr = escapeJsInAttr(id);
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
                        <button type="button" class="btn-basket-sm" style="background:#059669; color:#fff; border-color:#059669;" onclick="adminRestoreDeletedCriterion('${safeIdAttr}')">
                            ↩ Khôi phục lại
                        </button>
                        ${item.isCustomAdded ? `<button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="adminPermanentlyRemoveCustomCriterion('${safeIdAttr}')">🗑 Xóa hẳn</button>` : ''}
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
                        <button type="button" class="btn-basket-sm" style="background:${showSmp ? '#ecfdf5' : '#f8fafc'}; color:${showSmp ? '#047857' : '#64748b'}; border-color:${showSmp ? '#a7f3d0' : '#cbd5e1'};" onclick="adminToggleCriterionSampleQuick('${safeIdAttr}')">
                            ${showSmp ? '✔ Hiện Mẫu' : '🚫 Ẩn Mẫu'}
                        </button>
                        <button type="button" class="btn-basket-sm" onclick="openAdminEditCriterionQuick('${safeIdAttr}', true)">✏️ Sửa</button>
                        <button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="adminDeleteCriterionQuick('${safeIdAttr}')">🗑 Xóa</button>
                    </div>
                </div>`;
            }
        });
    });
    wrap.innerHTML = html || `<p style="color:#64748b; text-align:center;">Không có tiêu chí nào trong khu vực này.</p>`;
}

function adminRestoreDeletedCriterion(id) {
    if (!isAdminAccessGranted()) return;
    if (Array.isArray(customCriteriaConfig.deletedIds)) {
        customCriteriaConfig.deletedIds = customCriteriaConfig.deletedIds.filter(x => x !== id);
    }
    appendAuditLog(`Khôi phục lại tiêu chí [${id}]`);
    saveCustomCriteriaAndReRender();
    showToast(`↩ Đã khôi phục tiêu chí [${id}] vào phiếu đánh giá!`);
}

function adminPermanentlyRemoveCustomCriterion(id) {
    if (!isAdminAccessGranted()) return;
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
    if (!isAdminAccessGranted()) return;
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
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền chỉnh sửa tiêu chí!");
        return false;
    }
    const editId = document.getElementById('adm_edit_crit_id').value;
    const secKey = document.getElementById('adm_c_sec').value || 'sec5';
    const shortTitle = (document.getElementById('adm_c_short').value || '').trim();
    const spec = (document.getElementById('adm_c_spec').value || '').trim();
    const wantShowSample = document.getElementById('adm_c_show_sample').checked;
    if (!shortTitle) {
        showToast("⚠ Vui lòng nhập Tên ngắn tiêu chí (hoặc bấm nút '💾 Lưu danh sách tiêu chí' màu xanh ở dưới nếu bạn chỉ xóa/ẩn tiêu chí)!");
        return false;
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
            return false;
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
    return true;
}

function adminDeleteCriterionQuick(id) {
    if (!isAdminAccessGranted()) return;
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
    if (!isAdminAccessGranted()) return;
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

    const enabledZones = Array.isArray(systemSettings.enabledZones) ? systemSettings.enabledZones : [1, 2, 3, 4, 5];
    document.querySelectorAll('.cfg-zone-chk').forEach(cb => {
        cb.checked = enabledZones.includes(parseInt(cb.value, 10));
    });
}

function applySystemSettingsToDOM() {
    const subLbl = document.getElementById('header_subtitle_label');
    if (subLbl) subLbl.innerText = systemSettings.headerSubtitle || 'Tiêu chuẩn 2026';
    const wmOn = systemSettings.autoWatermark !== false;
    const wmChk = document.getElementById('chk_watermark_img');
    if (wmChk) wmChk.checked = wmOn;
    const mobWmChk = document.getElementById('mob_chk_watermark_img');
    if (mobWmChk) mobWmChk.checked = wmOn;
}

function saveSystemSettingsFromUI(silent = false) {
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền cập nhật cấu hình hệ thống!");
        return false;
    }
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

    const checkedZones = Array.from(document.querySelectorAll('.cfg-zone-chk:checked'))
        .map(cb => parseInt(cb.value, 10))
        .filter(n => n >= 1 && n <= 5);
    if (checkedZones.length === 0) {
        showToast("Cần bật ít nhất 1 khu vực đánh giá.");
        return false;
    }
    systemSettings.enabledZones = checkedZones;

    touchLocalConfigTimestamp();
    applySystemSettingsToDOM();
    applyUserPermissionsToUI();
    if (typeof updateV2ZoneTabsAndProgress === 'function') updateV2ZoneTabsAndProgress();
    countFail();
    if (typeof updateTopbarV2 === 'function') updateTopbarV2();
    if (!isAuditSessionActive) refreshStartHubUI();
    appendAuditLog(`Cập nhật cấu hình hệ thống (Khu vực bật: ${checkedZones.join(', ')})`);
    if (!silent) showToast("Đã lưu và áp dụng cài đặt hệ thống!");
    return true;
}

function renderAdminUnitsList() {
    const wrap = document.getElementById('adm_units_list_wrap');
    if (!wrap) return;
    updateUnitCountBadgeUI();
    wrap.innerHTML = unitList.map((u, idx) => {
        const code = (typeof getUnitCodeByName === 'function') ? getUnitCodeByName(u) : '';
        const codeTag = code ? `<b style="color:#0b4ea2; font-size:11px;">[${escapeHtml(code)}]</b> ` : '';
        return `
        <span style="display:inline-flex; align-items:center; gap:4px; background:#f1f5f9; border:1px solid #cbd5e1; padding:3px 8px; border-radius:14px; font-size:11.5px;" title="${escapeAttr(code ? `${code} - ${u}` : u)}">
            <span>${codeTag}${escapeHtml(u)}</span>
            <button type="button" onclick="removeAdminUnit(${idx})" aria-label="Xóa ${escapeAttr(u)}" style="border:none; background:none; color:#dc2626; font-weight:bold; cursor:pointer; padding:0 2px;">×</button>
        </span>`;
    }).join('');
}

function addAdminUnit(silent = false) {
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền thêm ĐVKD!");
        return false;
    }
    const val = (document.getElementById('adm_new_unit_inp')?.value || '').trim();
    const codeVal = (document.getElementById('adm_new_unit_code_inp')?.value || '').trim();
    if (!val) return false;

    const saveCodeIfProvided = () => {
        if (!codeVal) return;
        if (!systemSettings.unitCodeOverrides || typeof systemSettings.unitCodeOverrides !== 'object') {
            systemSettings.unitCodeOverrides = {};
        }
        systemSettings.unitCodeOverrides[val] = codeVal;
        try { localStorage.setItem(SYS_SETTINGS_KEY, JSON.stringify(systemSettings)); } catch (e) {}
    };

    if (!unitList.includes(val)) {
        unitList.unshift(val);
        saveCodeIfProvided();
        try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
        touchLocalConfigTimestamp();
        const datalist = document.getElementById('dvkd_list');
        if (datalist) {
            datalist.innerHTML = (typeof buildUnitDatalistOptionsHtml === 'function')
                ? buildUnitDatalistOptionsHtml(unitList)
                : unitList.map(u => `<option value="${escapeAttr(u)}"></option>`).join('');
        }
        document.getElementById('adm_new_unit_inp').value = '';
        const codeInp = document.getElementById('adm_new_unit_code_inp');
        if (codeInp) codeInp.value = '';
        renderAdminUnitsList();
        renderHubUnitChips(document.getElementById('hub_inp_dvkd')?.value || '');
        if (!silent) showToast(`🏢 Đã thêm đơn vị [${val}]${codeVal ? ` (Mã ${codeVal})` : ''}!`);
        return true;
    } else if (codeVal) {
        saveCodeIfProvided();
        touchLocalConfigTimestamp();
        const datalist = document.getElementById('dvkd_list');
        if (datalist && typeof buildUnitDatalistOptionsHtml === 'function') {
            datalist.innerHTML = buildUnitDatalistOptionsHtml(unitList);
        }
        const codeInp = document.getElementById('adm_new_unit_code_inp');
        if (codeInp) codeInp.value = '';
        renderAdminUnitsList();
        renderHubUnitChips(document.getElementById('hub_inp_dvkd')?.value || '');
        if (!silent) showToast(`✔ Đã cập nhật Mã ĐV [${codeVal}] cho [${val}]!`);
        return true;
    } else {
        if (!silent) showToast(`ℹ Đơn vị [${val}] đã có trong danh sách!`);
        return false;
    }
}

function resetAdminUnitsToDefaultCatalog() {
    if (!isAdminAccessGranted()) {
        showToast("⛔ Chỉ Admin mới có quyền cập nhật danh mục ĐVKD chuẩn!");
        return;
    }
    openConfirmActionModal(
        "Cập nhật danh mục ĐVKD chuẩn",
        `Nạp lại toàn bộ danh mục <b>${defaultUnitList.length} ĐVKD</b> chuẩn kèm Mã Đơn vị mới nhất (bao gồm 97 ĐVKD từ bảng danh mục và Trụ Sở chính)?<br><br><small style="color:#64748b;">(Các phiếu cũ đã lưu trong Giỏ hồ sơ không bị ảnh hưởng.)</small>`,
        () => {
            unitList = [...defaultUnitList];
            try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
            touchLocalConfigTimestamp();
            const datalist = document.getElementById('dvkd_list');
            if (datalist) {
                datalist.innerHTML = (typeof buildUnitDatalistOptionsHtml === 'function')
                    ? buildUnitDatalistOptionsHtml(unitList)
                    : unitList.map(u => `<option value="${escapeAttr(u)}"></option>`).join('');
            }
            renderAdminUnitsList();
            renderHubUnitChips(document.getElementById('hub_inp_dvkd')?.value || '');
            showToast(`✔ Đã nạp danh mục ${unitList.length} ĐVKD chuẩn kèm Mã Đơn vị!`);
        },
        '#0b4ea2',
        'Nạp danh mục chuẩn'
    );
}

function removeAdminUnit(idx) {
    if (!isAdminAccessGranted()) return;
    const unitName = unitList[idx];
    if (!unitName) return;
    openConfirmActionModal(
        "Xóa Đơn vị kinh doanh",
        `Bạn có chắc chắn muốn bỏ <b>${escapeHtml(unitName)}</b> khỏi danh mục chọn nhanh ĐVKD không?`,
        () => {
            unitList.splice(idx, 1);
            try { localStorage.setItem(CUSTOM_UNITS_KEY, JSON.stringify(unitList)); } catch (e) {}
            touchLocalConfigTimestamp();
            const datalist = document.getElementById('dvkd_list');
            if (datalist) {
                datalist.innerHTML = (typeof buildUnitDatalistOptionsHtml === 'function')
                    ? buildUnitDatalistOptionsHtml(unitList)
                    : unitList.map(u => `<option value="${escapeAttr(u)}"></option>`).join('');
            }
            renderAdminUnitsList();
            renderHubUnitChips(document.getElementById('hub_inp_dvkd')?.value || '');
            showToast(`🗑 Đã bỏ đơn vị [${unitName}]!`);
        },
        '#dc2626',
        'Xóa ĐVKD'
    );
}
