// =========================================================================
// 06-export-startup.js: Export Hub, Xuất Excel/Backup, Xem trước/In PDF A4 & Khởi động (LUÔN NẠP CUỐI)
// =========================================================================

// === BƯỚC 4: EXPORT HUB (RÀ SOÁT CHỐNG SÓT, TÙY CHỌN XUẤT PDF, EXCEL LẺ, CHẤM ĐV TIẾP) ===
function getStandardPdfBaseFilename(dvkd, dateIso) {
    if (typeof buildStandardPdfFilename === 'function') {
        return buildStandardPdfFilename(dvkd, dateIso);
    }
    const norm = (typeof normalizeVN === 'function')
        ? normalizeVN(dvkd || 'Chua_co_don_vi')
        : String(dvkd || 'Chua_co_don_vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
    const slug = norm.trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Chua_co_don_vi';
    const dStr = dateIso ? String(dateIso).split('-').reverse().join('-') : getLocalDateISO(0).split('-').reverse().join('-');
    return `BB_CLDV_${slug}_${dStr}`;
}

function syncExportOptionToPreview(type, checked) {
    const map = {
        sec_overview: 'chk_show_sec_overview',
        std_quote: 'chk_show_std_quote',
        images: 'chk_show_images',
        appendix: 'chk_show_appendix'
    };
    const previewChk = document.getElementById(map[type]);
    if (previewChk) previewChk.checked = checked;
    togglePreviewOption(type, checked);
    updateExportPresetButtonsUI();
}

function syncExportImageSizeToPreview(sizeVal) {
    const previewSel = document.getElementById('sel_report_img_size');
    if (previewSel) previewSel.value = sizeVal;
    changeReportImageSize(sizeVal);
}

function updateExportPresetButtonsUI() {
    const imgOn = document.getElementById('exp_opt_images')?.checked;
    const appOn = document.getElementById('exp_opt_appendix')?.checked;
    const btnFull = document.getElementById('btn_preset_full');
    const btnCompact = document.getElementById('btn_preset_compact');
    if (btnFull) btnFull.classList.toggle('active', !!(imgOn && appOn));
    if (btnCompact) btnCompact.classList.toggle('active', !imgOn && !appOn);
}

function applyExportPreset(mode) {
    const isFull = (mode === 'full');
    const pairs = [
        ['exp_opt_sec_overview', 'sec_overview', true],
        ['exp_opt_std_quote', 'std_quote', isFull],
        ['exp_opt_images', 'images', isFull],
        ['exp_opt_appendix', 'appendix', isFull]
    ];
    pairs.forEach(([expId, type, val]) => {
        const el = document.getElementById(expId);
        if (el) el.checked = val;
        syncExportOptionToPreview(type, val);
    });
    showToast(isFull ? "Đã chọn mẫu Bản đầy đủ (Có ảnh + Phụ lục)." : "Đã chọn mẫu Bản gọn nhẹ (không ảnh).");
}

function toggleExportAdvOptions(forceState) {
    const panel = document.getElementById('exp_pdf_adv_panel');
    const btn = document.getElementById('btn_exp_pdf_adv');
    if (!panel) return;
    const willOpen = (typeof forceState === 'boolean') ? forceState : (panel.style.display === 'none' || !panel.style.display);
    panel.style.display = willOpen ? 'block' : 'none';
    if (btn) {
        btn.innerText = willOpen
            ? 'Thu gọn tùy chỉnh nâng cao PDF ▲'
            : 'Tùy chỉnh nâng cao PDF ▾';
    }
}

function refreshExportHubPanel(metrics) {
    const rawDvkd = document.getElementById('inp_dvkd')?.value.trim() || '';
    const dvkd = rawDvkd || 'Chưa chọn ĐVKD';
    const rawDate = document.getElementById('inp_date')?.value || '';
    const dateStr = rawDate ? rawDate.split('-').reverse().join('/') : '--/--/----';
    const user = document.getElementById('inp_user')?.value || 'Chưa chọn CB';
    const m = metrics || calculateScoreMetrics();

    let totalActiveRows = 0;
    let verifiedCount = 0;
    let missingNoteRid = null;
    let missingPhotoRid = null;
    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach((secId, idx) => {
        if (typeof isZoneActiveForCurrentUser === 'function' && !isZoneActiveForCurrentUser(idx + 1)) return;
        if (document.getElementById(`${secId}_eval_status`)?.value !== 'Yes') return;
        const c = document.getElementById(`${secId}_container`);
        if (!c) return;
        c.querySelectorAll('.val-storage').forEach(el => {
            totalActiveRows++;
            const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
            if (verifiedCriteriaMap[rid]) verifiedCount++;
            if (el.value === 'Không đạt') {
                const note = (document.getElementById('inote_' + rid)?.value || '').trim();
                if (!note && !missingNoteRid) missingNoteRid = rid;
                const imgs = inlineCriteriaImages[rid] || [];
                if (imgs.length === 0 && !missingPhotoRid) missingPhotoRid = rid;
            }
        });
    });
    const unverifiedCount = Math.max(0, totalActiveRows - verifiedCount);
    const totalIssues = m.totalFail + m.pendingCount + (document.getElementById('staff_eval_status')?.value === 'Yes' ? staffList.length : 0);

    const heroUnit = document.getElementById('exp_hero_unit');
    const heroSub = document.getElementById('exp_hero_sub');
    const kpiScore = document.getElementById('exp_kpi_score');
    const kpiProg = document.getElementById('exp_kpi_progress');
    const kpiIss = document.getElementById('exp_kpi_issues');
    const kpiRank = document.getElementById('exp_kpi_rank');
    if (heroUnit) heroUnit.innerText = dvkd;
    if (heroSub) heroSub.innerText = `${dateStr} · ${user}`;
    if (kpiScore) kpiScore.innerText = `${m.remainingScore}/${m.baseScore}`;
    if (kpiProg) kpiProg.innerText = `${verifiedCount}/${totalActiveRows}`;
    if (kpiIss) kpiIss.innerText = `${totalIssues} mục`;
    if (kpiRank) kpiRank.innerText = `Xếp loại: ${m.rankLabel}`;

    const pdfNameEl = document.getElementById('exp_pdf_filename_preview');
    if (pdfNameEl) {
        pdfNameEl.innerText = getStandardPdfBaseFilename(rawDvkd, rawDate) + '.pdf';
    }

    const expMgrEl = document.getElementById('exp_mgr_signer_name');
    if (expMgrEl && document.activeElement !== expMgrEl) {
        const dir = (typeof getUnitDirectory === 'function') ? getUnitDirectory() : { managers: {} };
        const savedMgr = (rawDvkd && dir.managers && dir.managers[rawDvkd]) ? dir.managers[rawDvkd] : '';
        if (!expMgrEl.value.trim() || expMgrEl.getAttribute('data-unit') !== rawDvkd) {
            expMgrEl.value = savedMgr;
            expMgrEl.setAttribute('data-unit', rawDvkd);
        }
    }

    if (typeof setReportSignMode === 'function') {
        setReportSignMode('clean', true);
    }

    // Tự động viết sẵn nhận xét nếu người dùng chưa nhập (đỡ phải bấm thêm bước)
    const evalEl = document.getElementById('inp_evaluator');
    if (evalEl && !evalEl.value.trim() && rawDvkd && typeof generateSmartEvaluatorSummary === 'function') {
        generateSmartEvaluatorSummary();
    }

    const warnings = [];
    if (unverifiedCount > 0) {
        warnings.push(`<div class="preflight-item warn">
            <span>⚠️ Còn <b>${unverifiedCount}/${totalActiveRows} tiêu chí chưa tick Đã kiểm</b>.</span>
            <span class="preflight-btns">
                <button type="button" class="btn-preflight-act" onclick="jumpToFirstUncheckedCriterion()">🔎 Xem mục sót</button>
                <button type="button" class="btn-preflight-act" onclick="markAllRemainingPassGlobal()">✔ Đạt hết còn lại</button>
            </span>
        </div>`);
    }
    if (missingNoteRid) {
        const safeDispNote = escapeHtml(String(missingNoteRid).replace(/_/g, '.'));
        const safeJsNote = escJsInAttr(missingNoteRid);
        warnings.push(`<div class="preflight-item ${systemSettings.requireNoteOnFail ? 'err' : 'warn'}">
            <span>${systemSettings.requireNoteOnFail ? '⛔' : '⚠️'} Mục <b>${safeDispNote}</b> chưa có mô tả lỗi.</span>
            <button type="button" class="btn-preflight-act" onclick="focusMissingCriterion('${safeJsNote}')">✏️ Bổ sung</button>
        </div>`);
    } else if (missingPhotoRid) {
        const safeDispPhoto = escapeHtml(String(missingPhotoRid).replace(/_/g, '.'));
        const safeJsPhoto = escJsInAttr(missingPhotoRid);
        warnings.push(`<div class="preflight-item ${systemSettings.requirePhotoOnFail ? 'err' : 'warn'}">
            <span>${systemSettings.requirePhotoOnFail ? '⛔' : '📸'} Mục <b>${safeDispPhoto}</b> chưa có ảnh minh chứng.</span>
            <button type="button" class="btn-preflight-act" onclick="focusMissingCriterion('${safeJsPhoto}')">📸 Thêm ảnh</button>
        </div>`);
    }

    const preflightCard = document.getElementById('exp_preflight_card');
    const listEl = document.getElementById('exp_preflight_list');
    if (preflightCard) {
        preflightCard.style.display = warnings.length > 0 ? 'block' : 'none';
    }
    if (listEl) listEl.innerHTML = warnings.join('');

    // Trạng thái chữ ký điện tử (trong phần tùy chỉnh nâng cao)
    const sigEval = document.getElementById('exp_sig_eval_status');
    const sigMgr = document.getElementById('exp_sig_mgr_status');
    if (sigEval) {
        sigEval.innerHTML = signaturesData.evaluator ? '<b style="color:#059669;">✔ Đã ký</b>' : 'Chưa ký';
    }
    if (sigMgr) {
        sigMgr.innerHTML = signaturesData.manager ? '<b style="color:#059669;">✔ Đã ký</b>' : 'Chưa ký';
    }
    updateExportPresetButtonsUI();
}

function exportSingleUnitToExcelCSV() {
    const state = collectCurrentFormState();
    const m = calculateScoreMetrics();
    const dvkd = state.dvkd || 'Chua_co_don_vi';
    const dStr = state.date ? state.date.split('-').reverse().join('/') : '';
    const activeErrs = getActiveErrorList();
    const isStaffEval = document.getElementById('staff_eval_status')?.value === 'Yes';
    const activeStaff = isStaffEval ? staffList : [];

    const rows = [
        ["BIÊN BẢN TỔNG HỢP ĐÁNH GIÁ CHẤT LƯỢNG DỊCH VỤ ĐVKD"],
        ["Đơn vị kinh doanh", dvkd, "Ngày đánh giá", dStr, "Cán bộ đánh giá", state.user || ''],
        ["Điểm CLDV", `${m.remainingScore}/${m.baseScore}`, "Tổng điểm trừ", m.totalDeductPoints || 0, "Xếp loại", m.rankLabel],
        [],
        ["STT", "Nhóm", "Khu vực / Đối tượng", "Nội dung ghi nhận thực tế", "Hình thức xử lý", "Chi tiết điểm/nhắc", "Hướng xử lý", "Thời hạn / Trạng thái"]
    ];
    let stt = 1;
    activeErrs.forEach(e => {
        rows.push([stt++, 'CSVC / 5S', e.areaTitle || '', e.desc || e.actualIssue || '', e.type || '', e.detail || '', e.solution || '', e.date || '']);
    });
    activeStaff.forEach(st => {
        rows.push([stt++, 'Nhân sự', `${st.name || ''} (${st.code || 'N/A'} - ${st.title || ''})`, st.fault || '', st.levelType || '', st.levelDetail || '', '', '']);
    });
    if (stt === 1) {
        rows.push([1, 'Tổng hợp', 'Toàn đơn vị', 'Toàn bộ các hạng mục kiểm tra đều Đạt quy chuẩn', 'Đạt chuẩn', '', '', '']);
    }

    const csvContent = '\uFEFF' + rows.map(r => r.map(csvEscapeCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CLDV_${dvkd.replace(/[^\w\u00C0-\u024F\u1E00-\u1EFF-]+/g, '_')}_${state.date || getLocalDateISO(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAuditLog(`Xuất Excel phiếu đơn ĐVKD [${dvkd}]`);
    showToast(`📊 Đã xuất file Excel của [${dvkd}]!`);
}


function saveCurrentToBasketAndNextUnit() {
    const dvkd = document.getElementById('inp_dvkd')?.value.trim();
    if (!dvkd) {
        showToast("⚠ Chưa có Tên ĐVKD để lưu!");
        return;
    }
    const dateVal = document.getElementById('inp_date')?.value || getLocalDateISO(0);
    const key = `${dvkd}__${dateVal}`;
    const basket = getUnitBasket();

    const performSaveAndNext = () => {
        const state = collectCurrentFormState();
        const metrics = calculateScoreMetrics();
        state.summaryMetrics = metrics;
        state.ownerUsername = currentUser ? currentUser.username : 'guest';
        state.ownerFullName = currentUser ? currentUser.fullName : (state.user || '');
        basket[key] = state;
        persistUnitBasket(basket);
        updateBasketCountBadge();
        clearUserDraftStorage(currentUser?.username);
        _cachedHubDraft = null;
        confirmClearDraft(true, false);
        setAppScreen('hub');
        appendAuditLog(`Hoàn tất & Lưu Giỏ ĐVKD [${dvkd}] (${metrics.remainingScore}/${metrics.baseScore}đ)`);
        showToast(`📥 Đã lưu [${dvkd}] vào Giỏ ĐVKD! Mời chọn ĐVKD tiếp theo.`);
    };

    if (basket[key]) {
        const oldSaved = basket[key].savedDateFull || basket[key].savedAt || '';
        const oldOwner = basket[key].user || basket[key].ownerFullName || '';
        openConfirmActionModal(
            "Phiếu đã tồn tại trong Giỏ hồ sơ",
            `Giỏ hồ sơ đã có phiếu của <b>${escapeHtml(dvkd)}</b> ngày <b>${dateVal.split('-').reverse().join('/')}</b>${oldOwner ? ` (CB: ${escapeHtml(oldOwner)})` : ''}${oldSaved ? ` lưu lúc ${escapeHtml(oldSaved)}` : ''}.<br><br>Bạn có muốn <b>ghi đè phiếu này</b> và chuyển sang chấm ĐVKD tiếp theo không?`,
            performSaveAndNext,
            '#0052cc',
            'Ghi đè & Chấm ĐV tiếp'
        );
    } else {
        performSaveAndNext();
    }
}


// === XUẤT EXCEL (.CSV CHUẨN TIẾNG VIỆT UTF-8 BOM) & SAO LƯU / NẠP GIỎ HỒ SƠ ===
function csvEscapeCell(val) {
    let s = String(val ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@]/.test(s)) {
        s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
}

function isBasketErrorActiveForItem(item, err) {
    const toggles = item && item.secToggles ? item.secToggles : null;
    if (toggles && toggles.csvc && toggles.csvc.status !== 'Yes') return false;
    if (err && err.linkedCriteriaId && toggles) {
        const secKey = (typeof getSecKeyForCriterionId === 'function')
            ? getSecKeyForCriterionId(err.linkedCriteriaId)
            : ('sec' + String(err.linkedCriteriaId).split('_')[0]);
        if (toggles[secKey] && toggles[secKey].status !== 'Yes') return false;
    }
    return true;
}

function isBasketStaffActiveForItem(item) {
    const toggles = item && item.secToggles ? item.secToggles : null;
    if (toggles && toggles.staff && toggles.staff.status !== 'Yes') return false;
    return true;
}

function exportBasketToExcelCSV() {
    const basket = getUnitBasket();
    const keys = getVisibleBasketKeys(basket);
    if (keys.length === 0) {
        showToast("⚠ Chưa có phiếu nào trong Giỏ hồ sơ để xuất Excel!");
        return;
    }
    const defaultBase = systemSettings.baseScore || 100;
    const rows = [];
    rows.push(["BẢNG 1: TỔNG HỢP ĐIỂM TUÂN THỦ CLDV THEO ĐVKD"]);
    rows.push(["STT", "ĐVKD", "Ngày đánh giá", "Cán bộ đánh giá", "Điểm đạt", "Thang điểm", "Tổng điểm trừ", "Số mục trừ điểm", "Số mục nhắc nhở", "Theo dõi/Đang KP", "Số lỗi CSVC/5S", "Số lỗi Nhân sự", "Xếp loại tuân thủ"]);
    keys.forEach((k, idx) => {
        const item = basket[k];
        const m = item.summaryMetrics || { baseScore: defaultBase, remainingScore: defaultBase, totalDeductPoints: 0, failDeductCount: 0, failRemindCount: 0, followUpCount: 0, rankLabel: '' };
        const dStr = item.date ? item.date.split('-').reverse().join('/') : '';
        const activeErrs = (item.errorList || []).filter(e => isBasketErrorActiveForItem(item, e));
        const activeStaff = isBasketStaffActiveForItem(item) ? (item.staffList || []) : [];
        rows.push([
            idx + 1,
            item.dvkd || '',
            dStr,
            item.user || item.ownerFullName || '',
            m.remainingScore,
            m.baseScore || defaultBase,
            m.totalDeductPoints || 0,
            m.failDeductCount || 0,
            m.failRemindCount || 0,
            m.followUpCount || 0,
            activeErrs.length,
            activeStaff.length,
            m.rankLabel || ''
        ]);
    });

    rows.push([]);
    rows.push(["BẢNG 2: CHI TIẾT TỒN TẠI CSVC/5S & NHÂN SỰ"]);
    rows.push(["STT", "ĐVKD", "Ngày", "Nhóm", "Khu vực / Đối tượng", "Nội dung ghi nhận thực tế", "Hình thức xử lý", "Chi tiết điểm/nhắc", "Hướng xử lý", "Thời hạn / Trạng thái"]);
    let stt = 1;
    keys.forEach(k => {
        const item = basket[k];
        const dStr = item.date ? item.date.split('-').reverse().join('/') : '';
        const activeErrs = (item.errorList || []).filter(e => isBasketErrorActiveForItem(item, e));
        const activeStaff = isBasketStaffActiveForItem(item) ? (item.staffList || []) : [];
        activeErrs.forEach(e => {
            rows.push([
                stt++,
                item.dvkd || '',
                dStr,
                'CSVC / 5S',
                e.areaTitle || '',
                e.desc || e.actualIssue || '',
                e.type || '',
                e.detail || '',
                e.solution || '',
                e.date || ''
            ]);
        });
        activeStaff.forEach(st => {
            rows.push([
                stt++,
                item.dvkd || '',
                dStr,
                'Nhân sự',
                `${st.name || ''} (${st.code || 'N/A'} - ${st.title || ''})`,
                st.fault || '',
                st.levelType || '',
                st.levelDetail || '',
                '',
                ''
            ]);
        });
    });

    const csvContent = '\uFEFF' + rows.map(r => r.map(csvEscapeCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TongHop_CLDV_${getLocalDateISO(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAuditLog(`Xuất Excel tổng hợp ${keys.length} ĐVKD từ Giỏ hồ sơ`);
    showToast(`📊 Đã xuất file Excel tổng hợp (${keys.length} ĐVKD)!`);
}

function exportBasketBackupJSON() {
    const basket = getUnitBasket();
    const keys = getVisibleBasketKeys(basket);
    if (keys.length === 0) {
        showToast("⚠ Chưa có phiếu nào trong Giỏ hồ sơ để sao lưu!");
        return;
    }
    const subset = {};
    keys.forEach(k => { subset[k] = basket[k]; });
    const pkg = {
        type: 'VAB_CLDV_BASKET_BACKUP',
        exportedAt: new Date().toLocaleString('vi-VN'),
        exportedBy: currentUser ? currentUser.fullName : 'User',
        count: keys.length,
        basket: subset
    };
    const blob = new Blob([JSON.stringify(pkg)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SaoLuu_GioHoSo_CLDV_${getLocalDateISO(0)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAuditLog(`Sao lưu Giỏ hồ sơ (${keys.length} phiếu)`);
    showToast(`📤 Đã tải xuống tệp sao lưu ${keys.length} phiếu trong Giỏ!`);
}

function importBasketBackupJSON(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const pkg = JSON.parse(e.target.result);
            const incoming = (pkg && pkg.basket && typeof pkg.basket === 'object') ? pkg.basket : (pkg && typeof pkg === 'object' ? pkg : null);
            if (!incoming) throw new Error('Invalid');
            const incomingKeys = Object.keys(incoming).filter(k => incoming[k] && typeof incoming[k] === 'object' && ('criteriaStates' in incoming[k] || 'dvkd' in incoming[k]));
            if (incomingKeys.length === 0) {
                showToast("⚠ Tệp không chứa dữ liệu phiếu Giỏ hồ sơ hợp lệ!");
                return;
            }
            const basket = getUnitBasket();
            incomingKeys.forEach(k => { basket[k] = incoming[k]; });
            persistUnitBasket(basket);
            updateBasketCountBadge();
            renderBasketList();
            renderBasketDashboard();
            appendAuditLog(`Nạp gộp ${incomingKeys.length} phiếu từ tệp sao lưu Giỏ`);
            showToast(`📥 Đã nạp gộp thành công ${incomingKeys.length} phiếu vào Giỏ hồ sơ!`);
        } catch (err) {
            showToast("⚠ Không thể đọc tệp sao lưu Giỏ hồ sơ!");
        }
    };
    reader.readAsText(file);
    event.target.value = "";
}

function openResetModal() {
    document.getElementById('resetConfirmModal').style.display = 'flex';
}

function closeResetModal() {
    document.getElementById('resetConfirmModal').style.display = 'none';
}

function confirmClearDraft(silent = false, clearStorage = true) {
    closeResetModal();
    if (clearStorage && currentUser) {
        clearUserDraftStorage(currentUser.username);
        _cachedHubDraft = null;
    }

    isRestoringDraft = true;
    inlineCriteriaImages = {};
    inlineCriteriaOrigImages = {};
    inlineCriteriaImgTags = {};
    verifiedCriteriaMap = {};
    signaturesData = { manager: null, evaluator: null };
    cancelEditStaff();
    cancelEditError();

    document.getElementById('inp_dvkd').value = '';
    document.getElementById('inp_date').value = getLocalDateISO(0);
    document.getElementById('inp_user').value = currentUser ? currentUser.fullName : '';
    document.getElementById('inp_evaluator').value = '';
    document.getElementById('inp_manager').value = '';
    const expMgrEl = document.getElementById('exp_mgr_signer_name');
    if (expMgrEl) {
        expMgrEl.value = '';
        expMgrEl.removeAttribute('data-unit');
    }
    updateUnitSummaryBar();

    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'csvc'].forEach(k => {
        toggleSectionState(k, true, true);
        const rsEl = document.getElementById(`${k}_reason`);
        if (rsEl) rsEl.value = '';
    });
    toggleSectionState('staff', false, true);
    const stRs = document.getElementById('staff_reason');
    if (stRs) stRs.value = '';

    document.querySelectorAll('.val-storage').forEach(el => {
        const id = el.getAttribute('data-id') || el.id.replace('s_', '');
        applyCriteriaUI(id, {
            val: 'Đạt',
            note: '',
            sol: 'Đơn vị chủ động khắc phục theo đúng quy chuẩn.',
            type: 'Ghi nhận trừ điểm tuân thủ',
            pt: 'Trừ 1 điểm',
            rmd: 'Lần 1',
            dtype: 'date',
            date: ''
        });
        const rowBox = document.getElementById('row_box_' + id);
        if (rowBox) rowBox.classList.remove('is-verified-row');
    });

    document.querySelectorAll('.sub-check-3_1_6').forEach(cb => { cb.checked = false; });

    if (isFilterIssuesOnly) {
        isFilterIssuesOnly = false;
        const btn = document.getElementById('btn_filter_issues');
        if (btn) btn.classList.remove('active-filter');
    }
    if (isFilterUnverifiedOnly) {
        isFilterUnverifiedOnly = false;
        const btnU = document.getElementById('btn_filter_unverified');
        if (btnU) btnU.classList.remove('active-unverified', 'active-filter');
    }
    clearSearchCriteria();

    staffList = [];
    errorList = [];
    renderStaff();
    renderErrors();
    if (typeof setReportSignMode === 'function') {
        setReportSignMode('clean', true);
    } else if (typeof reportSignMode !== 'undefined') {
        reportSignMode = 'clean';
    }
    countFail();
    stageViewMode = 'list';
    focusCardIndex = 0;
    if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet();
    const firstActiveZ = (typeof getActiveZoneNumbers === 'function' && getActiveZoneNumbers()[0]) || 1;
    if (typeof switchAuditZone === 'function') switchAuditZone(firstActiveZ);
    else if (typeof openAuditMap === 'function') openAuditMap(true);
    isRestoringDraft = false;

    const statusEl = document.getElementById('draft_status_text');
    if (statusEl) {
        statusEl.innerHTML = `✨ Phiếu đánh giá mới`;
    }
    if (!silent) {
        if (currentUser) {
            setAppScreen('hub');
        }
        showToast("✔ Đã làm mới phiếu! Mời chọn ĐVKD để bắt đầu đánh giá mới.");
    }
}

// Tự động tính toán tỷ lệ thu phóng (Zoom Fit) cho trang A4 trên màn hình điện thoại (không dư khoảng trống & không thanh cuộn kép)
let _a4PaperResizeObserver = null;
function ensureA4PaperResizeObserver() {
    if (_a4PaperResizeObserver || typeof ResizeObserver === 'undefined') return;
    const paper = document.getElementById('a4_paper');
    if (!paper) return;
    _a4PaperResizeObserver = new ResizeObserver(() => {
        if (document.getElementById('print-section')?.style.display === 'block') {
            syncA4ViewportScaledHeight();
        }
    });
    _a4PaperResizeObserver.observe(paper);
}

function syncA4ViewportScaledHeight() {
    const paper = document.getElementById('a4_paper');
    const viewport = document.getElementById('a4_scroll_viewport');
    if (!paper || !viewport) return;
    if (!paper.classList.contains('a4-zoom-fit')) return;
    const screenW = window.innerWidth;
    const a4WidthPx = 794;
    if (screenW < a4WidthPx) {
        const scale = (screenW - 12) / a4WidthPx;
        const scaledH = Math.ceil(paper.offsetHeight * scale);
        viewport.style.height = (scaledH > 0 ? scaledH + 6 : 0) + 'px';
    }
}

function updateA4MobileScale() {
    const paper = document.getElementById('a4_paper');
    const viewport = document.getElementById('a4_scroll_viewport');
    if (!paper || !viewport) return;

    ensureA4PaperResizeObserver();

    if (!paper.classList.contains('a4-zoom-fit')) {
        paper.style.transform = '';
        paper.style.marginLeft = '';
        paper.style.marginRight = '';
        viewport.style.height = 'auto';
        viewport.style.overflow = '';
        viewport.style.overflowX = 'auto';
        return;
    }
    const screenW = window.innerWidth;
    const a4WidthPx = 794; // 210mm chuẩn
    if (screenW < a4WidthPx) {
        const scale = (screenW - 12) / a4WidthPx;
        paper.style.transform = `scale(${scale})`;
        paper.style.marginLeft = '6px';
        paper.style.marginRight = '';
        // Khóa cả 2 chiều overflow để triệt tiêu hoàn toàn khoảng trống ảo và thanh cuộn kép bên trong
        viewport.style.overflow = 'hidden';
        syncA4ViewportScaledHeight();
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(syncA4ViewportScaledHeight);
        }
        setTimeout(syncA4ViewportScaledHeight, 120);
    } else {
        paper.style.transform = '';
        paper.style.marginLeft = 'auto';
        paper.style.marginRight = 'auto';
        viewport.style.height = 'auto';
        viewport.style.overflow = '';
        viewport.style.overflowX = 'auto';
    }
}

window.addEventListener('resize', function() {
    countFail();
    if (document.getElementById('print-section')?.style.display === 'block') {
        updateA4MobileScale();
    }
});

function togglePreviewOption(type, checked) {
    const paper = document.getElementById('a4_paper');
    const viewport = document.getElementById('a4_scroll_viewport');
    if (type === 'a4_zoom') {
        if (paper) {
            paper.classList.toggle('a4-zoom-fit', checked);
        }
    } else if (type === 'std_quote') {
        if (paper) paper.classList.toggle('hide-std-quote', !checked);
        const expEl = document.getElementById('exp_opt_std_quote');
        if (expEl) expEl.checked = checked;
    } else if (type === 'sec_overview') {
        const el = document.getElementById('print_sec_overview_wrap');
        if (el) el.style.display = checked ? 'block' : 'none';
        const expEl = document.getElementById('exp_opt_sec_overview');
        if (expEl) expEl.checked = checked;
    } else if (type === 'images') {
        if (paper) paper.classList.toggle('hide-report-images', !checked);
        const expEl = document.getElementById('exp_opt_images');
        if (expEl) expEl.checked = checked;
    } else if (type === 'appendix') {
        if (paper) paper.classList.toggle('hide-appendix', !checked);
        const expEl = document.getElementById('exp_opt_appendix');
        if (expEl) expEl.checked = checked;
    }
    if (viewport && (!paper || !paper.classList.contains('a4-zoom-fit'))) {
        viewport.style.height = 'auto';
    }
    updateExportPresetButtonsUI();
    updateA4MobileScale();
}

function changeReportImageSize(sizeVal) {
    const paper = document.getElementById('a4_paper');
    if (!paper) return;
    paper.classList.remove('img-size-md', 'img-size-lg', 'img-size-xl');
    paper.classList.add('img-size-' + (sizeVal || 'lg'));
    const expSel = document.getElementById('exp_opt_img_size');
    if (expSel) expSel.value = sizeVal || 'lg';
    updateA4MobileScale();
}

// === ĐIỀU HƯỚNG NÚT BACK TRÊN ĐIỆN THOẠI & TRẠNG THÁI MẠNG ONLINE/OFFLINE ===
let _isHandlingPopState = false;
function pushNavHistoryState(tag) {
    if (_isHandlingPopState) return;
    try {
        const curTag = history.state && history.state.cldvNav;
        if (curTag !== tag) {
            history.pushState({ cldvNav: tag }, '');
        }
    } catch (e) {}
}

function getCurrentNavHistoryTag() {
    const printEl = document.getElementById('print-section');
    if (printEl && printEl.style.display === 'block') return 'print';
    const inputEl = document.getElementById('inputScreen');
    if (inputEl && inputEl.style.display !== 'none') {
        return (typeof auditSubView !== 'undefined' && auditSubView === 'export') ? 'export' : 'zone';
    }
    return 'hub';
}

function updateOnlineStatusPill() {
    const pill = document.getElementById('hub_net_status_pill');
    if (!pill) return;
    const isOnline = navigator.onLine !== false;
    pill.innerText = isOnline ? 'Sẵn sàng' : 'Ngoại tuyến';
    pill.classList.toggle('offline', !isOnline);
    pill.style.color = '';
}

window.addEventListener('online', updateOnlineStatusPill);
window.addEventListener('offline', updateOnlineStatusPill);

window.addEventListener('popstate', function() {
    _isHandlingPopState = true;
    try {
        // 1. Đóng Xem trước Biên bản A4 nếu đang mở
        const printEl = document.getElementById('print-section');
        if (printEl && printEl.style.display === 'block') {
            closePreview();
            return;
        }
        // 2. Đóng Bottom Sheet ghi lỗi nếu đang mở
        const sheetEl = document.getElementById('issueBottomSheet');
        if (sheetEl && sheetEl.classList.contains('open')) {
            if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet(false);
            return;
        }
        // 3. Đóng Menu tiện ích Mobile nếu đang mở
        const mobMenu = document.getElementById('mobileMenuOverlay');
        if (mobMenu && mobMenu.classList.contains('open')) {
            if (typeof closeMobileMenuSheet === 'function') closeMobileMenuSheet();
            try { history.pushState({ cldvNav: getCurrentNavHistoryTag() }, ''); } catch (e) {}
            return;
        }
        // 4. Đóng bất kỳ Modal nào đang hiển thị
        const modalCloseMap = [
            ['confirmActionModal', 'closeConfirmActionModal'],
            ['staffSheetModal', 'closeStaffSheetModal'],
            ['annotatorModal', 'closeAnnotatorModal'],
            ['signatureModal', 'closeSignatureModal'],
            ['sampleModal', 'closeSampleModal'],
            ['evaluatorPickerModal', 'closeEvaluatorPickerModal'],
            ['adminUnlockModal', 'closeAdminUnlockModal'],
            ['adminCenterModal', 'closeAdminCenterModal'],
            ['userProfileModal', 'closeUserProfileModal'],
            ['basketModal', 'closeBasketModal'],
            ['resetConfirmModal', 'closeResetModal']
        ];
        for (let i = 0; i < modalCloseMap.length; i++) {
            const [mId, fnName] = modalCloseMap[i];
            const mEl = document.getElementById(mId);
            if (mEl && mEl.style.display === 'flex') {
                if (typeof window[fnName] === 'function') window[fnName]();
                else mEl.style.display = 'none';
                try { history.pushState({ cldvNav: getCurrentNavHistoryTag() }, ''); } catch (e) {}
                return;
            }
        }
        // 5. Đang ở Màn hình 3 (Export) -> quay về Màn hình 2 (Khu vực chấm gần nhất)
        const inputEl = document.getElementById('inputScreen');
        if (inputEl && inputEl.style.display !== 'none') {
            if (typeof auditSubView !== 'undefined' && auditSubView === 'export') {
                const targetZone = (typeof lastCriteriaZone !== 'undefined' && lastCriteriaZone) ? lastCriteriaZone : 1;
                if (typeof switchAuditZone === 'function') switchAuditZone(targetZone);
                return;
            }
            // 6. Đang ở Màn hình 2 (Khu vực chấm) -> quay về Màn hình 1 (Sảnh chọn ĐVKD)
            if (typeof backToStartHubScreen === 'function') {
                backToStartHubScreen();
                return;
            }
        }
    } finally {
        _isHandlingPopState = false;
    }
});

// KHỞI TẠO CHÍNH KHI MỞ TRANG & TỰ ĐỘNG KHÔI PHỤC BẢN NHÁP ĐANG LÀM DỞ
window.addEventListener('DOMContentLoaded', async function() {
    loadRBACAndConfigFromStorage();
    await initSampleImagesFromStorage();

    // Lưu danh mục tiêu chí chuẩn gốc trước khi áp dụng bộ lọc xóa của Admin
    const savedDeleted = customCriteriaConfig.deletedIds ? [...customCriteriaConfig.deletedIds] : [];
    customCriteriaConfig.deletedIds = [];
    renderAllSectionsOnce();
    captureBaseCriteriaCatalogIfNeeded();
    customCriteriaConfig.deletedIds = savedDeleted;
    if (savedDeleted.length > 0) {
        renderAllSectionsOnce();
    }

    await initUnitBasketFromStorage();

    // Khởi tạo giao diện form trắng sạch trước khi nạp phiên đánh giá viên
    confirmClearDraft(true, false);

    // Gắn mốc lịch sử trình duyệt cho nút Back trên điện thoại
    try { history.replaceState({ cldvNav: 'hub' }, ''); } catch (e) {}
    if (typeof window.switchAuditZone === 'function' && !window.switchAuditZone._navWrapped) {
        const origSwitchZone = window.switchAuditZone;
        const wrappedSwitchZone = function(zoneNum) {
            const res = origSwitchZone.apply(this, arguments);
            if (!isRestoringDraft && isAuditSessionActive) pushNavHistoryState('zone');
            return res;
        };
        wrappedSwitchZone._navWrapped = true;
        window.switchAuditZone = wrappedSwitchZone;
    }
    if (typeof window.openSummaryExportScreen === 'function' && !window.openSummaryExportScreen._navWrapped) {
        const origOpenExport = window.openSummaryExportScreen;
        const wrappedOpenExport = function() {
            const res = origOpenExport.apply(this, arguments);
            if (!isRestoringDraft && isAuditSessionActive) pushNavHistoryState('export');
            return res;
        };
        wrappedOpenExport._navWrapped = true;
        window.openSummaryExportScreen = wrappedOpenExport;
    }
    if (typeof window.openIssueBottomSheet === 'function' && !window.openIssueBottomSheet._navWrapped) {
        const origOpenSheet = window.openIssueBottomSheet;
        const wrappedOpenSheet = function() {
            const res = origOpenSheet.apply(this, arguments);
            pushNavHistoryState('sheet');
            return res;
        };
        wrappedOpenSheet._navWrapped = true;
        window.openIssueBottomSheet = wrappedOpenSheet;
    }

    // Luồng 1 chạm không cần đăng nhập mật khẩu cho CBCQ
    if (typeof initDefaultEvaluatorSession === 'function') {
        await initDefaultEvaluatorSession();
    } else {
        try {
            const rawSess = localStorage.getItem(SESSION_STORAGE_KEY);
            let targetUser = null;
            let resumeFlag = false;
            if (rawSess) {
                const sess = JSON.parse(rawSess);
                targetUser = usersDB.find(u => u.username === sess.username && u.active !== false);
                resumeFlag = !!sess.inAudit;
            }
            if (!targetUser) {
                targetUser = usersDB.find(u => u.active !== false && u.role !== 'admin') || usersDB[0];
            }
            if (targetUser) {
                await setActiveSessionUser(targetUser, { resumeAuditIfPossible: resumeFlag, openHub: true });
            }
        } catch (e) {}
    }

    updateOnlineStatusPill();

    // Tự động tải file config.json từ GitHub Pages (nếu đang chạy qua HTTP/HTTPS) để đồng bộ User, Tiêu chí & Ảnh mẫu mới nhất
    if (window.location.protocol !== 'file:') {
        pullConfigFromCloud(false);
    }

    // Mặc định thu gọn khối Thông tin ĐVKD thành 1 dòng vì đã chọn ở Màn hình Khởi tạo
    const card = document.getElementById('unit_info_card');
    const btn = document.getElementById('unit_toggle_btn');
    if (card) card.classList.remove('expanded');
    if (btn) btn.innerText = 'Sửa ▼';

    const aCanvas = document.getElementById('annotatorCanvas');
    if (aCanvas) {
        const getPos = (e) => {
            const rect = aCanvas.getBoundingClientRect();
            const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
            const clientX = touch ? touch.clientX : e.clientX;
            const clientY = touch ? touch.clientY : e.clientY;
            return {
                x: (clientX - rect.left) * (aCanvas.width / rect.width),
                y: (clientY - rect.top) * (aCanvas.height / rect.height)
            };
        };
        const drawArrowhead = (ctx, fromX, fromY, toX, toY, headLen) => {
            const angle = Math.atan2(toY - fromY, toX - fromX);
            ctx.beginPath();
            ctx.moveTo(fromX, fromY);
            ctx.lineTo(toX, toY);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(toX, toY);
            ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fillStyle = annotatorColor;
            ctx.fill();
        };
        const startDraw = (e) => {
            e.preventDefault();
            isDrawingAnnot = true;
            annotStartPos = getPos(e);
            const ctx = aCanvas.getContext('2d');
            annotSnapshotBeforeDrag = ctx.getImageData(0, 0, aCanvas.width, aCanvas.height);
            ctx.strokeStyle = annotatorColor;
            ctx.lineWidth = Math.max(4, Math.round(aCanvas.width * 0.008));
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            if (annotatorTool === 'pen') {
                ctx.beginPath();
                ctx.moveTo(annotStartPos.x, annotStartPos.y);
            }
        };
        const moveDraw = (e) => {
            if (!isDrawingAnnot) return;
            e.preventDefault();
            const pos = getPos(e);
            const ctx = aCanvas.getContext('2d');
            if (annotatorTool === 'pen') {
                ctx.lineTo(pos.x, pos.y);
                ctx.stroke();
            } else if (annotSnapshotBeforeDrag) {
                ctx.putImageData(annotSnapshotBeforeDrag, 0, 0);
                const lw = Math.max(4, Math.round(aCanvas.width * 0.008));
                ctx.strokeStyle = annotatorColor;
                ctx.lineWidth = lw;
                if (annotatorTool === 'rect') {
                    ctx.strokeRect(annotStartPos.x, annotStartPos.y, pos.x - annotStartPos.x, pos.y - annotStartPos.y);
                } else if (annotatorTool === 'circle') {
                    const rx = Math.abs(pos.x - annotStartPos.x) / 2;
                    const ry = Math.abs(pos.y - annotStartPos.y) / 2;
                    const cx = (annotStartPos.x + pos.x) / 2;
                    const cy = (annotStartPos.y + pos.y) / 2;
                    ctx.beginPath();
                    ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
                    ctx.stroke();
                } else if (annotatorTool === 'arrow') {
                    drawArrowhead(ctx, annotStartPos.x, annotStartPos.y, pos.x, pos.y, lw * 3.8);
                }
            }
        };
        const endDraw = () => {
            if (!isDrawingAnnot) return;
            isDrawingAnnot = false;
            const ctx = aCanvas.getContext('2d');
            annotatorHistory.push(ctx.getImageData(0, 0, aCanvas.width, aCanvas.height));
            if (annotatorHistory.length > 12) {
                annotatorHistory.shift();
            }
        };

        aCanvas.addEventListener('mousedown', startDraw);
        aCanvas.addEventListener('mousemove', moveDraw);
        window.addEventListener('mouseup', endDraw);
        aCanvas.addEventListener('touchstart', startDraw, { passive: false });
        aCanvas.addEventListener('touchmove', moveDraw, { passive: false });
        aCanvas.addEventListener('touchend', endDraw);
    }

    const sCanvas = document.getElementById('signaturePadCanvas');
    if (sCanvas) {
        let isSigning = false;
        const getSigPos = (e) => {
            const rect = sCanvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            return {
                x: (clientX - rect.left) * (sCanvas.width / rect.width),
                y: (clientY - rect.top) * (sCanvas.height / rect.height)
            };
        };
        const startSig = (e) => {
            e.preventDefault();
            isSigning = true;
            hasSignatureStroke = true;
            const pos = getSigPos(e);
            const ctx = sCanvas.getContext('2d');
            const dprScale = Math.min(window.devicePixelRatio || 1, 2);
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.6 * dprScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        };
        const moveSig = (e) => {
            if (!isSigning) return;
            e.preventDefault();
            const pos = getSigPos(e);
            const ctx = sCanvas.getContext('2d');
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        };
        const endSig = () => { isSigning = false; };

        sCanvas.addEventListener('mousedown', startSig);
        sCanvas.addEventListener('mousemove', moveSig);
        window.addEventListener('mouseup', endSig);
        sCanvas.addEventListener('touchstart', startSig, { passive: false });
        sCanvas.addEventListener('touchmove', moveSig, { passive: false });
        sCanvas.addEventListener('touchend', endSig);
    }

    const inputScreenEl = document.getElementById('inputScreen');
    if (inputScreenEl) {
        inputScreenEl.addEventListener('input', function(ev) {
            const tid = ev.target && ev.target.id ? ev.target.id : '';
            if (tid.startsWith('inote_') || tid.startsWith('isol_')) return;
            scheduleSaveDraft(400);
        });
        inputScreenEl.addEventListener('change', function() {
            countFail();
            scheduleSaveDraft(120);
        });
    }

    window.addEventListener('beforeunload', function() {
        if (_draftDebounceTimer) {
            saveDraft();
        }
    });
});

function focusMissingCriterion(rid) {
    if (!rid) return;
    const secKey = (typeof getSecKeyForCriterionId === 'function')
        ? getSecKeyForCriterionId(rid)
        : ('sec' + String(rid).split('_')[0]);
    const zoneNum = parseInt(String(secKey).replace(/\D/g, ''), 10) || 1;

    if (typeof switchAuditZone === 'function') {
        switchAuditZone(zoneNum);
    } else {
        const targetStage = getStageForCriterionId(rid);
        stageViewMode = 'list';
        switchStepTab(targetStage);
    }

    const rowBox = document.getElementById('row_box_' + rid);
    if (!rowBox) return;

    if (rowBox.classList.contains('filtered-hidden')) {
        if (typeof clearAllMapFilters === 'function') clearAllMapFilters();
        if (typeof switchAuditZone === 'function') switchAuditZone(zoneNum);
    }
    if (rowBox.classList.contains('collapsed-by-sub')) {
        const subId = rowBox.getAttribute('data-parent-sub');
        if (subId && typeof toggleSubHeaderGroup === 'function') toggleSubHeaderGroup(subId);
    }

    const curVal = document.getElementById('s_' + rid)?.value || 'Đạt';
    setTimeout(() => {
        rowBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        rowBox.classList.remove('row-focus-pulse');
        void rowBox.offsetWidth;
        rowBox.classList.add('row-focus-pulse');
        if ((curVal === 'Không đạt' || curVal === 'Đang khắc phục') && typeof openIssueBottomSheet === 'function') {
            openIssueBottomSheet(rid, curVal, false);
        }
        setTimeout(() => rowBox.classList.remove('row-focus-pulse'), 2400);
    }, 120);
}

// === ĐỒNG BỘ CHỈNH SỬA TRỰC TIẾP TRÊN BẢNG A4 NGƯỢC VỀ DỮ LIỆU & BẢN NHÁP ===
function syncPrintErrorFieldBack(origIdx, field, rawText) {
    const err = errorList[origIdx];
    if (!err) return;
    const clean = (rawText || '').trim();
    const linkedId = err.linkedCriteriaId;

    if (field === 'actualIssue') {
        err.actualIssue = clean;
        if (err.itemTitle) {
            err.desc = `[${err.areaTitle || 'CSVC/5S'}] ${err.itemTitle}: ${clean}`;
        } else {
            err.desc = clean;
        }
        if (linkedId) {
            const noteEl = document.getElementById('inote_' + linkedId);
            if (noteEl) noteEl.value = clean;
        }
    } else if (field === 'desc') {
        err.desc = clean;
        err.actualIssue = clean;
        if (linkedId) {
            const noteEl = document.getElementById('inote_' + linkedId);
            if (noteEl) noteEl.value = clean;
        }
    } else if (field === 'stdSpec') {
        err.stdSpec = clean.replace(/^📌?\s*Quy chuẩn VAB yêu cầu:\s*/i, '').trim();
    } else if (field === 'solution') {
        err.solution = clean;
        if (linkedId) {
            const solEl = document.getElementById('isol_' + linkedId);
            if (solEl) solEl.value = clean;
        }
    } else if (field === 'date') {
        err.date = clean;
        if (linkedId) {
            const dtEl = document.getElementById('idtype_' + linkedId);
            const dEl = document.getElementById('idate_' + linkedId);
            if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean) && dtEl && dEl) {
                dtEl.value = 'date';
                dEl.value = clean.split('/').reverse().join('-');
            }
        }
    }

    if (linkedId && typeof syncRowIssueSummaryPill === 'function') {
        syncRowIssueSummaryPill(linkedId);
    }
    if (typeof renderErrors === 'function') renderErrors();
    scheduleSaveDraft(350);
}

function syncPrintStaffFieldBack(staffIdx, field, rawText) {
    const st = staffList[staffIdx];
    if (!st) return;
    const clean = (rawText || '').trim();
    if (field === 'name') {
        st.name = clean;
    } else if (field === 'fault') {
        st.fault = clean;
    }
    if (typeof renderStaff === 'function') renderStaff();
    scheduleSaveDraft(350);
}

function openPreview(skipUnitCheck = false, options = {}) {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.printPdf === false) {
        showToast("⛔ Tài khoản của bạn chưa được cấp quyền Xuất biên bản PDF!");
        return;
    }
    if (systemSettings.requireNoteOnFail) {
        const missingNoteRow = Array.from(document.querySelectorAll('.val-storage')).find(el => {
            if (el.value !== 'Không đạt') return false;
            const rid = el.getAttribute('data-id');
            if (!isCriteriaSectionActive(rid)) return false;
            const note = (document.getElementById('inote_' + rid)?.value || '').trim();
            return !note;
        });
        if (missingNoteRow) {
            const rid = missingNoteRow.getAttribute('data-id');
            focusMissingCriterion(rid);
            showToast(`⚠️ Vui lòng nhập ghi chú thực tế cho Mục ${rid.replace(/_/g, '.')} trước khi xuất biên bản!`);
            return;
        }
    }
    if (systemSettings.requirePhotoOnFail) {
        const missingPhotoRow = Array.from(document.querySelectorAll('.val-storage')).find(el => {
            if (el.value !== 'Không đạt') return false;
            const rid = el.getAttribute('data-id');
            if (!isCriteriaSectionActive(rid)) return false;
            const imgs = inlineCriteriaImages[rid] || [];
            return imgs.length === 0;
        });
        if (missingPhotoRow) {
            const rid = missingPhotoRow.getAttribute('data-id');
            focusMissingCriterion(rid);
            showToast(`📸 Bắt buộc chụp/đính kèm ít nhất 1 ảnh minh chứng cho Mục ${rid.replace(/_/g, '.')} (Không đạt)!`);
            return;
        }
    }
    if (!skipUnitCheck && !document.getElementById('inp_dvkd').value.trim()) {
        openConfirmActionModal(
            '⚠️ Chưa chọn Tên ĐVKD',
            'Bạn chưa chọn hoặc nhập <b>Tên ĐVKD</b> cho phiếu đánh giá này. Bạn có muốn tiếp tục xem trước biên bản tạm thời không?<br><br><small style="color:#64748b;">(Bấm <b>Hủy</b> để quay lại điền Tên ĐVKD trước khi xuất PDF.)</small>',
            () => openPreview(true),
            '#d97706',
            'Tiếp tục xem biên bản'
        );
        return;
    }

    const inputDvkd = document.getElementById('inp_dvkd').value.trim() || "Chua_co_don_vi";
    const inputDate = document.getElementById('inp_date').value;
    document.title = getStandardPdfBaseFilename(inputDvkd, inputDate);

    // Đảm bảo ảnh Header.jpg tải ngay (eager) khi mở Preview A4 để in PDF không bị thiếu tiêu đề
    const hdrImg = document.getElementById('pdf_header_img');
    if (hdrImg) {
        hdrImg.loading = 'eager';
        if (hdrImg.style.display === 'none' && hdrImg.complete && hdrImg.naturalWidth > 0) {
            hdrImg.style.display = 'inline-block';
        }
    }

    document.getElementById('p_dvkd').innerText = document.getElementById('inp_dvkd').value || "....................................................";
    let d = document.getElementById('inp_date').value;
    document.getElementById('p_date').innerText = d ? d.split('-').reverse().join('/') : "...../...../2026";
    let user = document.getElementById('inp_user').value;
    document.getElementById('p_user').innerText = user || "....................................................";
    document.getElementById('signer_name').innerText = user || "";
    
    document.getElementById('p_evaluator').innerText = document.getElementById('inp_evaluator').value || "";
    document.getElementById('p_manager').innerText = document.getElementById('inp_manager').value || "";

    const curUnit = document.getElementById('inp_dvkd').value.trim();
    const dir = getUnitDirectory();
    const expMgrVal = (document.getElementById('exp_mgr_signer_name')?.value || '').trim();
    const savedMgrName = expMgrVal || ((curUnit && dir.managers[curUnit]) ? dir.managers[curUnit] : "");
    const mgrSignerEl = document.getElementById('manager_signer_name');
    if (mgrSignerEl && (!mgrSignerEl.innerText.trim() || mgrSignerEl.getAttribute('data-auto-unit') !== curUnit || expMgrVal)) {
        mgrSignerEl.innerText = savedMgrName;
        mgrSignerEl.setAttribute('data-auto-unit', curUnit);
    }

    if (typeof setReportSignMode === 'function') {
        setReportSignMode('clean', true);
    } else if (typeof renderSignatureBoxesOnPreview === 'function') {
        renderSignatureBoxesOnPreview();
    }

    const scoreMetrics = calculateScoreMetrics();
    document.getElementById('p_rank_label').innerText = scoreMetrics.rankLabel;

    let summaryBoard = `
        <table class="summary-board">
            <thead><tr><th colspan="4">TỔNG HỢP KẾT QUẢ ĐÁNH GIÁ CHẤT LƯỢNG DỊCH VỤ</th></tr></thead>
            <tbody>
                <tr>
                    <td width="26%">Điểm CLDV Đạt Được<span class="val-highlight">${scoreMetrics.remainingScore} / ${scoreMetrics.baseScore}</span><small style="font-size:9.5pt;">(Thang điểm chuẩn: ${scoreMetrics.baseScore} điểm)</small></td>
                    <td width="24%">Tổng Điểm Trừ Tuân Thủ<span class="val-highlight">-${scoreMetrics.totalDeductPoints} điểm</span><small style="font-size:9.5pt;">(${scoreMetrics.failDeductCount} hạng mục trừ điểm)</small></td>
                    <td width="25%">Hạng Mục Nhắc Nhở<span class="val-highlight">${scoreMetrics.failRemindCount} mục</span><small style="font-size:9.5pt;">(Nhắc nhở khắc phục, chưa trừ điểm)</small></td>
                    <td width="25%">Đang Xử Lý / Theo Dõi<span class="val-highlight">${scoreMetrics.followUpCount} mục</span><small style="font-size:9.5pt;">(Theo dõi tiến độ hoàn thành)</small></td>
                </tr>
            </tbody>
        </table>
    `;
    document.getElementById('print_summary_board').innerHTML = summaryBoard;

    let secOverviewHtml = `
        <table class="sec-overview-table">
            <thead>
                <tr>
                    <th width="36%" class="text-left">Khu vực / Nội dung kiểm tra</th>
                    <th width="22%">Đánh giá chung</th>
                    <th class="text-left">Tóm tắt hiện trạng ghi nhận tại Đơn vị</th>
                </tr>
            </thead>
            <tbody>
                ${scoreMetrics.secStats.map(s => {
                    if (!s.evaluated) {
                        return `<tr>
                            <td><b>${escapeHtml(s.name)}</b></td>
                            <td class="text-center"><i>Không đánh giá</i></td>
                            <td><i>${s.reason ? 'Lý do: ' + escapeHtml(s.reason) : 'Không phát sinh đánh giá tại thời điểm kiểm tra.'}</i></td>
                        </tr>`;
                    }
                    const totalIssues = s.fail + s.pending;
                    if (totalIssues === 0) {
                        return `<tr>
                            <td><b>${escapeHtml(s.name)}</b></td>
                            <td class="text-center"><b>✔ Đạt quy chuẩn</b></td>
                            <td>Đảm bảo tốt các yêu cầu về cơ sở vật chất, nhận diện thương hiệu và 5S theo quy định.</td>
                        </tr>`;
                    }
                    let statusText = [];
                    if (s.fail > 0) statusText.push(`${s.fail} mục chưa đạt`);
                    if (s.pending > 0) statusText.push(`${s.pending} mục đang xử lý`);
                    return `<tr>
                        <td><b>${escapeHtml(s.name)}</b></td>
                        <td class="text-center"><b>⚠ Cần khắc phục (${totalIssues})</b></td>
                        <td>Ghi nhận ${statusText.join(', ')}: <i>${escapeHtml(s.issueNames.join('; '))}</i> (Chi tiết đối chiếu tại Mục I).</td>
                    </tr>`;
                }).join('')}
            </tbody>
        </table>
    `;
    document.getElementById('print_sec_overview_wrap').innerHTML = secOverviewHtml;

    const checkEval = (id) => {
        const el = document.getElementById(id);
        return el ? (el.value === 'Yes') : true;
    };
    const setupTable = (isEval, reasonId, tableId, noneId, dataList, renderFn, colCount = 6, emptyMsg = "Không có ghi nhận tồn tại.") => {
        const tbl = document.getElementById(tableId);
        const noneDiv = document.getElementById(noneId);
        const reason = document.getElementById(reasonId)?.value || '';
        if (!isEval) {
            tbl.style.display = 'none';
            noneDiv.style.display = 'block';
            noneDiv.innerHTML = `(Không có phát sinh / Không thực hiện đánh giá)${reason ? ` - Lý do: ${escapeHtml(reason)}` : ''}`;
        } else {
            tbl.style.display = 'table';
            noneDiv.style.display = 'none';
            document.getElementById(tableId.replace('table', 'body')).innerHTML = dataList.length === 0
                ? `<tr><td colspan="${colCount}" class="text-center" style="padding:10px; font-style:italic;">${emptyMsg}</td></tr>`
                : dataList.map(renderFn).join('');
        }
    };

    const activeErrList = getActiveErrorList();

    setupTable(checkEval('csvc_eval_status'), 'csvc_reason', 'print_error_table', 'print_error_none', activeErrList, (e, i) => {
        const origIdx = errorList.indexOf(e);
        let formattedType = escapeHtml(e.type || '');
        if (e.type === 'Ghi nhận trừ điểm tuân thủ' && e.detail) {
            let pts = escapeHtml(e.detail.replace('Trừ ', ''));
            formattedType = `Trừ <b>${pts}</b> tuân thủ`;
        } else if (e.type === 'Nhắc nhở (không trừ điểm)' && e.detail) {
            formattedType = `Nhắc nhở <b>${escapeHtml(e.detail.toLowerCase())}</b>`;
        } else if (e.type === 'Theo dõi') {
            formattedType = `<b>Theo dõi khắc phục</b>`;
        }

        const stdReq = e.stdSpec || (e.linkedCriteriaId ? getCriteriaStandardRequirement(e.linkedCriteriaId) : '');
        const areaName = e.areaTitle || (e.linkedCriteriaId ? getAreaTitleForCriteria(e.linkedCriteriaId) : '');
        const itemTitle = e.itemTitle || '';

        let contentCellHtml = '';
        if (itemTitle) {
            const rawNote = (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim();
            const displayActual = rawNote || e.actualIssue || 'Chưa đảm bảo đúng quy chuẩn';
            contentCellHtml = `
                <div>
                    ${areaName ? `<div style="font-size:9.5pt; color:#334155; text-transform:uppercase; font-weight:bold;">▪ ${escapeHtml(areaName)}</div>` : ''}
                    <div style="margin-top:2px;"><b>Hạng mục: ${escapeHtml(itemTitle)}</b></div>
                    <div style="margin-top:3px;"><b>Thực tế ghi nhận:</b> <span contenteditable="true" class="editable-print-field" oninput="syncPrintErrorFieldBack(${origIdx}, 'actualIssue', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'actualIssue', this.innerText)">${escapeHtml(displayActual)}</span></div>
                </div>
                ${stdReq ? `<div class="std-quote-box" contenteditable="true" oninput="syncPrintErrorFieldBack(${origIdx}, 'stdSpec', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'stdSpec', this.innerText)"><b>Quy chuẩn VAB yêu cầu:</b> ${escapeHtml(stdReq)}</div>` : ''}
            `;
        } else {
            contentCellHtml = `
                <div contenteditable="true" class="editable-print-field" oninput="syncPrintErrorFieldBack(${origIdx}, 'desc', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'desc', this.innerText)">${escapeHtml(e.desc || '')}</div>
                ${stdReq ? `<div class="std-quote-box" contenteditable="true" oninput="syncPrintErrorFieldBack(${origIdx}, 'stdSpec', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'stdSpec', this.innerText)"><b>Quy chuẩn VAB yêu cầu:</b> ${escapeHtml(stdReq)}</div>` : ''}
            `;
        }

        let solutionCell = `<div contenteditable="true" class="editable-print-field" oninput="syncPrintErrorFieldBack(${origIdx}, 'solution', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'solution', this.innerText)">${escapeHtml(e.solution || '-')}</div>`;
        if (e.date) {
            solutionCell += `<div style="margin-top:6px; font-size:10pt; border-top:1px dashed #cbd5e1; padding-top:4px;">Thời hạn/Trạng thái: <b contenteditable="true" class="editable-print-field deadline-nowrap" oninput="syncPrintErrorFieldBack(${origIdx}, 'date', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'date', this.innerText)">${escapeHtml(e.date)}</b></div>`;
        }
        const imgsArr = e.imgs || [];
        const tagsArr = e.imgTags || (e.linkedCriteriaId && inlineCriteriaImgTags[e.linkedCriteriaId]) || [];
        const hasAfterTag = tagsArr.some(t => t === 'Sau KP');
        const gridClass = imgsArr.length === 1 ? 'print-img-grid single-img' : 'print-img-grid';
        const safeErrImgCap = escJsInAttr(`Hình ảnh thực tế Mục ${i + 1}`);
        const imgsHtml = imgsArr.length > 0
            ? `<div class="${gridClass}">${imgsArr.map((img, idxImg) => {
                const tag = tagsArr[idxImg];
                const badgeHtml = (hasAfterTag || e.date === 'Khắc phục ngay trong ngày') && tag
                    ? `<div style="font-size:8.5pt; font-weight:bold; color:${tag === 'Sau KP' ? '#047857' : '#b91c1c'}; margin-bottom:2px;">[${escapeHtml(tag)}]</div>`
                    : '';
                return `<div style="display:inline-block; text-align:center;">${badgeHtml}<img src="${img}" class="img-print" onclick="openReportImageLightbox(this.src, '${safeErrImgCap}')"></div>`;
            }).join('')}</div>`
            : '-';

        return `<tr>
                    <td class="text-center">${i+1}</td>
                    <td>${contentCellHtml}</td>
                    <td class="text-center" style="color: #000;">${formattedType}</td>
                    <td>${solutionCell}</td>
                    <td class="text-center col-img-cell">${imgsHtml}</td>
                </tr>`;
    }, 5, "Toàn bộ các hạng mục Cơ sở vật chất, Nhận diện thương hiệu & 5S tại Đơn vị đều Đạt quy chuẩn.");

    const shouldEvalStaff = staffList.length > 0 || checkEval('staff_eval_status');
    setupTable(shouldEvalStaff, 'staff_reason', 'print_staff_table', 'print_staff_none', staffList, (e, i) => {
        let formattedStaffLevel = escapeHtml(e.levelType || 'Nhắc nhở');
        if (e.levelType === 'Ghi nhận trừ điểm tuân thủ' && e.levelDetail) {
            formattedStaffLevel = `Trừ <b>${escapeHtml(e.levelDetail.replace('Trừ ', ''))}</b>`;
        } else if (e.levelType === 'Nhắc nhở (không trừ điểm)' && e.levelDetail) {
            formattedStaffLevel = `Nhắc nhở <b>${escapeHtml(e.levelDetail.toLowerCase())}</b>`;
        } else if (e.levelType === 'Theo dõi') {
            formattedStaffLevel = `<b>Theo dõi</b>`;
        }
        const safeCaption = escJsInAttr(e.name || 'Nhân sự');
        return `
        <tr>
            <td class="text-center">${i+1}</td>
            <td contenteditable="true" class="editable-print-field" oninput="syncPrintStaffFieldBack(${i}, 'name', this.innerText)" onblur="syncPrintStaffFieldBack(${i}, 'name', this.innerText)"><b>${escapeHtml(e.name || '')}</b></td>
            <td class="text-center">${escapeHtml(e.code || '')}</td>
            <td class="text-center">${escapeHtml(e.title || '')}</td>
            <td contenteditable="true" class="editable-print-field" oninput="syncPrintStaffFieldBack(${i}, 'fault', this.innerText)" onblur="syncPrintStaffFieldBack(${i}, 'fault', this.innerText)">${escapeHtml(e.fault || '')}</td>
            <td class="text-center">${formattedStaffLevel}</td>
            <td class="text-center col-img-cell">
                ${e.img ? `<div class="print-img-grid single-img"><img src="${e.img}" class="img-print" onclick="openReportImageLightbox(this.src, '${safeCaption}')"></div>` : '-'}
            </td>
        </tr>`;
    }, 7, "Toàn bộ CBNV tại Đơn vị tuân thủ tốt quy định về đồng phục, diện mạo và tác phong giao dịch.");

    const appendixWrap = document.getElementById('print_photo_appendix_wrap');
    if (appendixWrap) {
        let appendixCards = [];

        if (checkEval('csvc_eval_status')) {
            activeErrList.forEach((e, idx) => {
                const imgsArr = e.imgs || [];
                if (imgsArr.length === 0) return;
                const tagsArr = e.imgTags || (e.linkedCriteriaId && inlineCriteriaImgTags[e.linkedCriteriaId]) || [];
                const titleText = e.itemTitle ? `[${e.areaTitle || 'CSVC/5S'}] ${e.itemTitle}` : (e.desc || '');
                const rawNote = e.linkedCriteriaId ? (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim() : '';
                const noteText = rawNote || e.actualIssue || '';

                imgsArr.forEach((imgSrc, imgIdx) => {
                    const tagLabel = tagsArr[imgIdx] ? ` (${tagsArr[imgIdx]})` : '';
                    const safeCap = escJsInAttr(`Mục I.${idx + 1} - Ảnh ${imgIdx + 1}${tagLabel}`);
                    appendixCards.push(`
                        <div class="appendix-card">
                            <div class="appendix-card-header">
                                <b>Mục I.${idx + 1} — Ảnh ${imgIdx + 1}${escapeHtml(tagLabel)}:</b> ${escapeHtml(titleText)}<br>
                                ${noteText ? `<span style="color:#334155;"><i>Ghi nhận: ${escapeHtml(noteText)}</i></span>` : ''}
                            </div>
                            <div class="appendix-img-box">
                                <img src="${imgSrc}" onclick="openReportImageLightbox(this.src, '${safeCap}')" alt="Ảnh phóng to Mục I.${idx+1}">
                            </div>
                        </div>
                    `);
                });
            });
        }

        if (shouldEvalStaff) {
            staffList.forEach((st, idx) => {
                if (!st.img) return;
                const safeCap = escJsInAttr(`Nhân sự II.${idx + 1} - ${st.name || ''}`);
                appendixCards.push(`
                    <div class="appendix-card">
                        <div class="appendix-card-header">
                            <b>Mục II.${idx + 1} (Nhân sự): ${escapeHtml(st.name || '')}</b> (${escapeHtml(st.title || 'CBNV')})<br>
                            <span style="color:#334155;"><i>Nội dung: ${escapeHtml(st.fault || '')}</i></span>
                        </div>
                        <div class="appendix-img-box">
                            <img src="${st.img}" onclick="openReportImageLightbox(this.src, '${safeCap}')" alt="Ảnh nhân sự II.${idx+1}">
                        </div>
                    </div>
                `);
            });
        }

        if (appendixCards.length > 0) {
            appendixWrap.innerHTML = `
                <div class="photo-appendix-section">
                    <div style="text-align:center; font-weight:bold; font-size:13pt; text-transform:uppercase; margin-bottom:4px;">
                        PHỤ LỤC HÌNH ẢNH MINH CHỨNG HIỆN TRƯỜNG CHI TIẾT (${appendixCards.length} ẢNH)
                    </div>
                    <div style="text-align:center; font-style:italic; font-size:10pt; margin-bottom:10px;">
                        (Hình ảnh phóng to giữ nguyên tỷ lệ gốc để Đơn vị đối chiếu vị trí và chi tiết cần khắc phục)
                    </div>
                    <div class="appendix-grid">
                        ${appendixCards.join('')}
                    </div>
                </div>
            `;
        } else {
            appendixWrap.innerHTML = '';
        }
    }

    // Cập nhật tên file trên thanh đầu Xem trước
    const fnLbl = document.getElementById('preview_filename_label');
    if (fnLbl) fnLbl.innerText = getStandardPdfBaseFilename(inputDvkd, inputDate) + '.pdf';

    // Cập nhật thanh nhắc mảnh nếu còn tiêu chí chưa tick Đã kiểm
    const unvStrip = document.getElementById('preview_unverified_strip');
    const unvTxt = document.getElementById('preview_unverified_text');
    if (unvStrip && unvTxt) {
        const unvCnt = Math.max(0, (scoreMetrics.totalActiveRows || 0) - (scoreMetrics.verifiedCount || 0));
        if (unvCnt > 0) {
            unvTxt.innerText = `Còn ${unvCnt}/${scoreMetrics.totalActiveRows} tiêu chí chưa tick Đã kiểm`;
            unvStrip.style.display = 'flex';
        } else {
            unvStrip.style.display = 'none';
        }
    }

    // Đóng popover Tùy chọn nếu đang mở
    if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);

    // Đồng bộ toàn bộ checkbox tùy chọn hiển thị trên thanh Xem trước A4 (bao gồm mặc định A4 trên điện thoại)
    [
        ['chk_show_sec_overview', 'sec_overview'],
        ['chk_show_std_quote', 'std_quote'],
        ['chk_show_images', 'images'],
        ['chk_show_appendix', 'appendix'],
        ['chk_a4_zoom_fit', 'a4_zoom']
    ].forEach(([chkId, type]) => {
        const el = document.getElementById(chkId);
        if (el) togglePreviewOption(type, el.checked);
    });

    setAppScreen('print');
    pushNavHistoryState('print');

    // Áp dụng quyền cho phép hoặc khóa sửa chữ trực tiếp trên Biên bản A4
    const canEditA4 = !currentUser || currentUser.role === 'admin' || (currentUser.perms && currentUser.perms.editPrintReport !== false);
    document.querySelectorAll('#a4_paper .editable-print-field, #a4_paper .std-quote-box').forEach(el => {
        el.setAttribute('contenteditable', canEditA4 ? 'true' : 'false');
    });

    updateA4MobileScale();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
            updateA4MobileScale();
            if (options && options.openOptionsPopup && typeof toggleMobilePreviewOptions === 'function') {
                toggleMobilePreviewOptions(true);
            }
        });
    } else if (options && options.openOptionsPopup && typeof toggleMobilePreviewOptions === 'function') {
        setTimeout(() => toggleMobilePreviewOptions(true), 0);
    }
}

function openDirectA4Preview() {
    const evalEl = document.getElementById('inp_evaluator');
    if (evalEl && !evalEl.value.trim() && typeof generateSmartEvaluatorSummary === 'function') {
        generateSmartEvaluatorSummary();
    }
    const mgrEl = document.getElementById('inp_manager');
    if (mgrEl && !mgrEl.value.trim() && typeof generateDefaultManagerResponse === 'function') {
        generateDefaultManagerResponse();
    }
    openPreview(false, { openOptionsPopup: true });
}

function markAllRemainingPassFromPreview() {
    const m = calculateScoreMetrics();
    const unvCnt = Math.max(0, (m.totalActiveRows || 0) - (m.verifiedCount || 0));
    if (unvCnt === 0) {
        const unvStrip = document.getElementById('preview_unverified_strip');
        if (unvStrip) unvStrip.style.display = 'none';
        return;
    }
    openConfirmActionModal(
        'Xác nhận Đạt các tiêu chí còn lại',
        `Xác nhận <b>${unvCnt} tiêu chí</b> chưa tick đều Đạt chuẩn và đánh dấu Đã kiểm?`,
        () => {
            ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach((secKey, idx) => {
                if (typeof isZoneActiveForCurrentUser === 'function' && !isZoneActiveForCurrentUser(idx + 1)) return;
                if (document.getElementById(`${secKey}_eval_status`)?.value !== 'Yes') return;
                document.querySelectorAll(`#${secKey}_container .val-storage`).forEach(el => {
                    const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
                    if (rid && !verifiedCriteriaMap[rid]) {
                        verifiedCriteriaMap[rid] = true;
                        if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(rid);
                    }
                });
            });
            countFail();
            if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200);
            openPreview(true);
            showToast(`Đã xác nhận Đạt ${unvCnt} tiêu chí còn lại.`);
        },
        '#059669',
        'Xác nhận Đạt'
    );
}

function closePreview() {
    if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);
    setAppScreen('audit', { preserveSubView: true });
    if (typeof syncFabVisibility === 'function') syncFabVisibility();
    document.title = "Đánh Giá CLDV tại ĐVKD — VietABank";
}

function openPrintExportOptions(ev) {
    if (ev && typeof ev.stopPropagation === 'function') {
        ev.stopPropagation();
    }
    if (typeof toggleMobilePreviewOptions === 'function') {
        toggleMobilePreviewOptions(true);
    }
}

function executePrint() {
    if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);

    const inputDvkd = document.getElementById('inp_dvkd')?.value.trim() || "Chua_co_don_vi";
    const inputDate = document.getElementById('inp_date')?.value || "";
    document.title = getStandardPdfBaseFilename(inputDvkd, inputDate);

    if (typeof setReportSignMode === 'function') {
        setReportSignMode('clean', true);
    }

    // Tạm gỡ inline transform/height của chế độ thu nhỏ mobile để trình in luôn dựng đúng khổ A4 210mm
    const paper = document.getElementById('a4_paper');
    const viewport = document.getElementById('a4_scroll_viewport');
    if (paper) {
        paper.style.transform = '';
        paper.style.marginLeft = '';
        paper.style.marginRight = '';
    }
    if (viewport) {
        viewport.style.height = 'auto';
        viewport.style.overflow = 'visible';
    }

    const restoreMobileScale = () => {
        if (document.getElementById('print-section')?.style.display === 'block') {
            updateA4MobileScale();
        }
    };
    window.addEventListener('afterprint', restoreMobileScale, { once: true });
    setTimeout(restoreMobileScale, 1500);

    appendAuditLog(`Xuất PDF biên bản ĐVKD [${inputDvkd}]`);
    if (typeof window.print !== 'function') {
        showToast("Trình duyệt hiện tại không hỗ trợ xuất PDF. Vui lòng mở trang bằng Chrome hoặc Safari.");
        return;
    }
    try {
        window.print();
    } catch (err) {
        showToast("Không thể mở hộp thoại in PDF. Vui lòng mở trang bằng Chrome hoặc Safari rồi thử lại.");
    }
}

// Đóng Popover Tùy chọn trên thanh Xem trước A4 khi chạm ra ngoài
document.addEventListener('click', function(ev) {
    const pop = document.getElementById('preview_options_bar');
    if (!pop || !pop.classList.contains('open')) return;
    if (!ev.target.closest('.a4-popover-anchor, #btn_topbar_export_pdf, #btn_fab_finish_export, #btn_stage_complete_next, #btn_stage_skip_next')) {
        if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);
    }
});


