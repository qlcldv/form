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
    const isStaffActiveNow = (Array.isArray(staffList) && staffList.length > 0) || document.getElementById('staff_eval_status')?.value === 'Yes';
    const totalIssues = m.totalFail + m.pendingCount + (isStaffActiveNow ? staffList.length : 0);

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

function formatIssuePenaltySummary(type, detail) {
    if (type === 'Ghi nhận trừ điểm tuân thủ') {
        const pts = detail ? String(detail).replace(/^Trừ\s*/i, '') : '1 điểm';
        return `Trừ ${pts}`;
    }
    if (type === 'Nhắc nhở (không trừ điểm)') {
        return `Nhắc nhở${detail ? ' ' + String(detail).toLowerCase() : ''}`;
    }
    if (type === 'Theo dõi') {
        return 'Theo dõi';
    }
    return type || 'Ghi nhận';
}

async function copyZaloSummaryReport() {
    const dvkd = (document.getElementById('inp_dvkd')?.value || '').trim() || 'Chưa chọn ĐVKD';
    const rawDate = document.getElementById('inp_date')?.value || '';
    const dStr = rawDate ? rawDate.split('-').reverse().join('/') : '--/--/----';
    const evaluator = (document.getElementById('inp_user')?.value || '').trim() || 'Chưa chọn';
    const m = calculateScoreMetrics();
    const activeErrs = getActiveErrorList();
    const isStaffEval = (Array.isArray(staffList) && staffList.length > 0)
        || document.getElementById('staff_eval_status')?.value === 'Yes';
    const activeStaff = isStaffEval ? staffList : [];

    const lines = [
        `BÁO CÁO NHANH ĐÁNH GIÁ CLDV — VIETABANK`,
        `• ĐVKD: ${dvkd}`,
        `• Ngày đánh giá: ${dStr}`,
        `• Cán bộ đánh giá: ${evaluator}`,
        `• Điểm tuân thủ: ${m.remainingScore}/${m.baseScore} điểm (Trừ -${m.totalDeductPoints}đ)`,
        `• Xếp loại: ${m.rankLabel}`,
        `• Tiến độ kiểm tra: ${m.verifiedCount}/${m.totalActiveRows} tiêu chí (Đạt ${m.complianceRate}%)`,
        ``
    ];

    lines.push(`I. Tồn tại CSVC / Nhận diện / 5S (${activeErrs.length} mục):`);
    if (activeErrs.length === 0) {
        lines.push(`- Không ghi nhận tồn tại, toàn bộ hạng mục đạt quy chuẩn.`);
    } else {
        activeErrs.forEach((e, idx) => {
            const title = e.itemTitle ? `${e.itemTitle}` : (e.desc || 'Hạng mục');
            const rawNote = e.linkedCriteriaId ? (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim() : '';
            const actual = rawNote || e.actualIssue || '';
            const pen = formatIssuePenaltySummary(e.type, e.detail);
            const dl = e.date ? ` | Hạn: ${e.date}` : '';
            const body = (e.itemTitle && actual) ? `${title}: ${actual}` : (e.desc || title);
            lines.push(`${idx + 1}. ${body} (${pen}${dl})`);
        });
    }

    lines.push(``);
    lines.push(`II. Ghi nhận Nhân sự / Tác phong (${activeStaff.length} mục):`);
    if (activeStaff.length === 0) {
        lines.push(`- Không ghi nhận vi phạm đồng phục, diện mạo hay tác phong.`);
    } else {
        activeStaff.forEach((st, idx) => {
            const meta = [st.code && st.code !== 'N/A' ? st.code : '', st.title || ''].filter(Boolean).join(' - ');
            const pen = formatIssuePenaltySummary(st.levelType, st.levelDetail);
            lines.push(`${idx + 1}. ${st.name || 'Nhân sự'}${meta ? ` (${meta})` : ''}: ${st.fault || ''} (${pen})`);
        });
    }

    const summaryText = lines.join('\n');
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
            await navigator.clipboard.writeText(summaryText);
            copied = true;
        } catch (e) {}
    }
    if (!copied) {
        try {
            const ta = document.createElement('textarea');
            ta.value = summaryText;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-9999px';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            ta.setSelectionRange(0, summaryText.length);
            copied = document.execCommand('copy');
            document.body.removeChild(ta);
        } catch (e2) {
            copied = false;
        }
    }

    if (copied) {
        appendAuditLog(`Copy báo cáo tóm tắt Zalo [${dvkd}]`);
        showToast("Đã copy báo cáo tóm tắt để dán vào Zalo!");
    } else {
        showToast("⚠ Trình duyệt chặn tự động copy — vui lòng thử lại hoặc xuất PDF.");
    }
}

function exportSingleUnitToExcelCSV() {
    const state = collectCurrentFormState();
    const m = calculateScoreMetrics();
    const dvkd = state.dvkd || 'Chua_co_don_vi';
    const dStr = state.date ? state.date.split('-').reverse().join('/') : '';
    const activeErrs = getActiveErrorList();
    const isStaffEval = (Array.isArray(staffList) && staffList.length > 0)
        || document.getElementById('staff_eval_status')?.value === 'Yes';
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
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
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

    const performSaveAndNext = async () => {
        const state = collectCurrentFormState();
        const metrics = calculateScoreMetrics();
        state.summaryMetrics = metrics;
        state.ownerUsername = currentUser ? currentUser.username : 'guest';
        state.ownerFullName = currentUser ? currentUser.fullName : (state.user || '');
        basket[key] = (typeof deepCloneAuditData === 'function') ? deepCloneAuditData(state) : state;
        const savedOk = await persistUnitBasket(basket);
        updateBasketCountBadge();
        if (savedOk === false) {
            showToast("⚠ Bộ nhớ trình duyệt sắp đầy — chưa thể lưu an toàn vào Giỏ ĐVKD! Bản nháp hiện tại vẫn được giữ nguyên.");
            return;
        }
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
    if (/^[\s\t\r]*[=+\-@]/.test(s)) {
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
    if (item && Array.isArray(item.staffList) && item.staffList.length > 0) return true;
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
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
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
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    appendAuditLog(`Sao lưu Giỏ hồ sơ (${keys.length} phiếu)`);
    showToast(`📤 Đã tải xuống tệp sao lưu ${keys.length} phiếu trong Giỏ!`);
}

function importBasketBackupJSON(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = function() {
        showToast("⚠ Không thể đọc tệp sao lưu Giỏ hồ sơ!");
    };
    reader.onload = function(e) {
        try {
            const pkg = JSON.parse(e.target.result);
            const incoming = (pkg && pkg.basket && typeof pkg.basket === 'object') ? pkg.basket : (pkg && typeof pkg === 'object' ? pkg : null);
            if (!incoming || Array.isArray(incoming)) throw new Error('Invalid');
            const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
            const incomingKeys = Object.keys(incoming).filter(k =>
                !FORBIDDEN_KEYS.has(k)
                && Object.prototype.hasOwnProperty.call(incoming, k)
                && incoming[k]
                && typeof incoming[k] === 'object'
                && ('criteriaStates' in incoming[k] || 'dvkd' in incoming[k])
            );
            if (incomingKeys.length === 0) {
                showToast("⚠ Tệp không chứa dữ liệu phiếu Giỏ hồ sơ hợp lệ!");
                return;
            }

            const basket = getUnitBasket();
            const collidingKeys = incomingKeys.filter(k => Object.prototype.hasOwnProperty.call(basket, k));

            const applyImport = async () => {
                incomingKeys.forEach(k => {
                    basket[k] = (typeof deepCloneAuditData === 'function') ? deepCloneAuditData(incoming[k]) : incoming[k];
                });
                const savedOk = await persistUnitBasket(basket);
                updateBasketCountBadge();
                renderBasketList();
                renderBasketDashboard();
                if (savedOk === false) {
                    showToast("⚠ Bộ nhớ trình duyệt sắp đầy — một số ảnh trong tệp sao lưu có thể chưa được lưu an toàn!");
                    return;
                }
                appendAuditLog(`Nạp gộp ${incomingKeys.length} phiếu từ tệp sao lưu Giỏ`);
                showToast(`📥 Đã nạp gộp thành công ${incomingKeys.length} phiếu vào Giỏ hồ sơ!`);
            };

            if (collidingKeys.length > 0) {
                openConfirmActionModal(
                    "Phát hiện phiếu trùng trong Giỏ hồ sơ",
                    `Phát hiện <b>${collidingKeys.length}</b> phiếu trùng ĐVKD &amp; ngày (trong tổng số ${incomingKeys.length} phiếu). Ghi đè các phiếu trùng này?`,
                    applyImport,
                    '#d97706',
                    'Ghi đè & Nạp'
                );
            } else {
                applyImport();
            }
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

let _resizeRafId = null;
let _resizeDebounceTimer = null;
window.addEventListener('resize', function() {
    if (!_resizeRafId && typeof requestAnimationFrame === 'function') {
        _resizeRafId = requestAnimationFrame(() => {
            _resizeRafId = null;
            if (document.getElementById('print-section')?.style.display === 'block') {
                updateA4MobileScale();
            }
        });
    }
    clearTimeout(_resizeDebounceTimer);
    _resizeDebounceTimer = setTimeout(() => {
        _resizeDebounceTimer = null;
        countFail();
        if (document.getElementById('print-section')?.style.display === 'block') {
            updateA4MobileScale();
        }
    }, 180);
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
        const modeRow = document.getElementById('row_pl02_eval_mode');
        if (modeRow) modeRow.style.display = checked ? '' : 'none';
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
        let annotMoved = false;
        const getAnnotPos = (e) => {
            const rect = aCanvas.getBoundingClientRect();
            const touch = (e.touches && e.touches.length > 0)
                ? e.touches[0]
                : ((e.changedTouches && e.changedTouches.length > 0) ? e.changedTouches[0] : null);
            const clientX = touch ? touch.clientX : e.clientX;
            const clientY = touch ? touch.clientY : e.clientY;
            if (!rect.width || !rect.height || typeof clientX !== 'number' || typeof clientY !== 'number') return null;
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
            if (typeof _annotImgReady !== 'undefined' && !_annotImgReady) return;
            const pos = getAnnotPos(e);
            if (!pos) return;
            e.preventDefault();
            isDrawingAnnot = true;
            annotMoved = false;
            annotStartPos = pos;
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
            const pos = getAnnotPos(e);
            if (!pos) return;
            e.preventDefault();
            annotMoved = true;
            if (typeof annotatorDirty !== 'undefined') annotatorDirty = true;
            else window.annotatorDirty = true;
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
            if (!annotMoved) return;
            if (typeof annotatorDirty !== 'undefined') annotatorDirty = true;
            else window.annotatorDirty = true;
            const ctx = aCanvas.getContext('2d');
            annotatorHistory.push(ctx.getImageData(0, 0, aCanvas.width, aCanvas.height));
            if (annotatorHistory.length > 12) {
                annotatorHistory.shift();
            }
        };
        const cancelDraw = () => {
            if (!isDrawingAnnot) return;
            isDrawingAnnot = false;
            annotMoved = false;
            if (annotSnapshotBeforeDrag) {
                const ctx = aCanvas.getContext('2d');
                try { ctx.putImageData(annotSnapshotBeforeDrag, 0, 0); } catch (err) {}
            }
            if (!Array.isArray(annotatorHistory) || annotatorHistory.length <= 1) {
                if (typeof annotatorDirty !== 'undefined') annotatorDirty = false;
                else window.annotatorDirty = false;
            }
        };

        aCanvas.addEventListener('mousedown', startDraw);
        aCanvas.addEventListener('mousemove', moveDraw);
        window.addEventListener('mouseup', endDraw);
        aCanvas.addEventListener('touchstart', startDraw, { passive: false });
        aCanvas.addEventListener('touchmove', moveDraw, { passive: false });
        aCanvas.addEventListener('touchend', endDraw);
        aCanvas.addEventListener('touchcancel', cancelDraw);
    }

    const sCanvas = document.getElementById('signaturePadCanvas');
    if (sCanvas) {
        let isSigning = false;
        let sigStartPos = null;
        const getSigPos = (e) => {
            const rect = sCanvas.getBoundingClientRect();
            const touch = (e.touches && e.touches.length > 0)
                ? e.touches[0]
                : ((e.changedTouches && e.changedTouches.length > 0) ? e.changedTouches[0] : null);
            const clientX = touch ? touch.clientX : e.clientX;
            const clientY = touch ? touch.clientY : e.clientY;
            if (!rect.width || !rect.height || typeof clientX !== 'number' || typeof clientY !== 'number') return null;
            return {
                x: (clientX - rect.left) * (sCanvas.width / rect.width),
                y: (clientY - rect.top) * (sCanvas.height / rect.height)
            };
        };
        const startSig = (e) => {
            const pos = getSigPos(e);
            if (!pos) return;
            e.preventDefault();
            isSigning = true;
            sigStartPos = pos;
            const ctx = sCanvas.getContext('2d');
            const dprScale = Math.min(window.devicePixelRatio || 1, 2);
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.6 * dprScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        };
        const drawSig = (e) => {
            if (!isSigning) return;
            const pos = getSigPos(e);
            if (!pos) return;
            e.preventDefault();
            if (sigStartPos && Math.hypot(pos.x - sigStartPos.x, pos.y - sigStartPos.y) >= 2) {
                hasSignatureStroke = true;
            }
            const ctx = sCanvas.getContext('2d');
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        };
        const endSig = () => {
            isSigning = false;
            sigStartPos = null;
        };

        sCanvas.addEventListener('mousedown', startSig);
        sCanvas.addEventListener('mousemove', drawSig);
        window.addEventListener('mouseup', endSig);
        sCanvas.addEventListener('touchstart', startSig, { passive: false });
        sCanvas.addEventListener('touchmove', drawSig, { passive: false });
        sCanvas.addEventListener('touchend', endSig);
        sCanvas.addEventListener('touchcancel', endSig);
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

    const flushPendingDraftImmediately = () => {
        if (typeof isRestoringDraft !== 'undefined' && isRestoringDraft) return;
        if (typeof currentUser === 'undefined' || !currentUser || typeof isAuditSessionActive === 'undefined' || !isAuditSessionActive) return;
        if (_draftDebounceTimer) {
            saveDraft();
        } else {
            saveDraft();
        }
    };

    document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden') {
            flushPendingDraftImmediately();
        }
    });
    window.addEventListener('pagehide', function() {
        flushPendingDraftImmediately();
    });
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

// =========================================================================
// BỘ HÀM CHUẨN HÓA BIÊN BẢN THEO MẪU PHỤ LỤC 02 (PL02/QT.QLCL.08)
// =========================================================================
function syncPl02UnitTitle(rawUnit) {
    const titleEl = document.getElementById('p_dvkd_title');
    if (!titleEl) return;
    const clean = String(rawUnit || '').replace(/^\.+|\.+$/g, '').trim();
    titleEl.innerText = clean ? clean.toUpperCase() : '…………..';
}

function extractPl02UnitCodeHint(rawUnit) {
    const s = String(rawUnit || '').trim();
    if (!s) return '';
    const mBracket = s.match(/\[([A-Za-z0-9._-]{2,15})\]/);
    if (mBracket) return mBracket[1];
    const mPrefix = s.match(/^([0-9]{2,6})\s*[-–]/);
    if (mPrefix) return mPrefix[1];
    return '';
}

function isPl02ImmediateFixedItem(err) {
    if (!err) return false;
    const dStr = String(err.date || '').trim().toLowerCase();
    if (dStr.includes('khắc phục ngay') || dStr.includes('đã khắc phục') || dStr.includes('xử lý ngay')) {
        return true;
    }
    const tagsArr = err.imgTags || (err.linkedCriteriaId && typeof inlineCriteriaImgTags !== 'undefined' && inlineCriteriaImgTags[err.linkedCriteriaId]) || [];
    return Array.isArray(tagsArr) && tagsArr.some(t => t === 'Sau KP');
}

function computePl02ReportSummary(scoreMetrics, activeErrList, activeStaffList) {
    const errs = Array.isArray(activeErrList) ? activeErrList : [];
    const staffs = Array.isArray(activeStaffList) ? activeStaffList : [];
    const fixedNow = errs.filter(isPl02ImmediateFixedItem).length;
    const totalIssues = errs.length + staffs.length;
    const trackingCount = Math.max(0, totalIssues - fixedNow);
    const totalChecked = (scoreMetrics && (scoreMetrics.totalActiveRows || scoreMetrics.totalApplicable)) || 0;
    const totalNA = (scoreMetrics && scoreMetrics.totalNA) || 0;
    const totalDeductPoints = (scoreMetrics && scoreMetrics.totalDeductPoints) || 0;
    const baseScore = (scoreMetrics && scoreMetrics.baseScore) || 100;
    const remainingScore = (scoreMetrics && typeof scoreMetrics.remainingScore === 'number')
        ? scoreMetrics.remainingScore
        : Math.max(0, baseScore - totalDeductPoints);
    return {
        totalChecked,
        totalNA,
        totalIssues,
        fixedNow,
        trackingCount,
        totalDeductPoints,
        baseScore,
        remainingScore
    };
}

function formatPl02HandlingHtml(type, detail) {
    if (type === 'Ghi nhận trừ điểm tuân thủ') {
        const pts = detail ? escapeHtml(String(detail).replace(/^Trừ\s*/i, '')) : '1 điểm';
        return `<b>Trừ điểm CLDV</b><br><span style="font-size:9.5pt;">(-${pts})</span>`;
    }
    if (type === 'Nhắc nhở (không trừ điểm)') {
        const extra = detail ? `<br><span style="font-size:9.5pt;">(${escapeHtml(String(detail))})</span>` : '';
        return `<b>Nhắc nhở</b>${extra}`;
    }
    if (type === 'Theo dõi') {
        return `<b>Nhắc nhở</b><br><span style="font-size:9.5pt;">(Đang theo dõi)</span>`;
    }
    return escapeHtml(type || 'Nhắc nhở');
}

function formatPl02HandlingPdf(type, detail) {
    if (type === 'Ghi nhận trừ điểm tuân thủ') {
        const pts = sanitizePdfText(detail ? String(detail).replace(/^Trừ\s*/i, '') : '1 điểm');
        return {
            alignment: 'center',
            stack: [
                { text: 'Trừ điểm CLDV', bold: true },
                { text: `(-${pts})`, fontSize: 8.6 }
            ]
        };
    }
    if (type === 'Nhắc nhở (không trừ điểm)') {
        const stack = [{ text: 'Nhắc nhở', bold: true }];
        if (detail) stack.push({ text: `(${sanitizePdfText(detail)})`, fontSize: 8.6 });
        return { alignment: 'center', stack };
    }
    if (type === 'Theo dõi') {
        return {
            alignment: 'center',
            stack: [
                { text: 'Nhắc nhở', bold: true },
                { text: '(Đang theo dõi)', fontSize: 8.6 }
            ]
        };
    }
    return { text: sanitizePdfText(type || 'Nhắc nhở'), alignment: 'center' };
}

function collectPl02DetailedCriteriaGroups(activeStaffList) {
    const secNames = [
        "1. Khu vực Tiền sảnh & Bảo vệ",
        "2. Không gian chung & Tiếp đón Khách hàng",
        "3. Khu vực Quầy giao dịch & Diện mạo tác phong",
        "4. Khu vực phụ trợ (NVS, Phòng họp, Phòng máy chủ, Kho...)",
        "5. Kiểm tra theo Chuyên đề trong kỳ"
    ];
    const groups = [];
    let runningStt = 1;

    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach((secId, idx) => {
        if (typeof isZoneActiveForCurrentUser === 'function' && !isZoneActiveForCurrentUser(idx + 1)) {
            return;
        }
        const stEl = document.getElementById(`${secId}_eval_status`);
        const reasonVal = (document.getElementById(`${secId}_reason`)?.value || '').trim();
        const zoneTitle = secNames[idx];

        if (!stEl || stEl.value !== 'Yes') {
            groups.push({
                zoneTitle,
                evaluated: false,
                reason: reasonVal,
                items: [{
                    stt: runningStt++,
                    name: zoneTitle,
                    resultText: 'Không có',
                    summaryText: reasonVal ? `Không đánh giá - Lý do: ${reasonVal}` : 'Không phát sinh đánh giá tại thời điểm kiểm tra.'
                }]
            });
            return;
        }

        const container = document.getElementById(`${secId}_container`);
        if (!container) return;

        const items = [];
        container.querySelectorAll('.val-storage').forEach(el => {
            const val = el.value;
            const rowId = el.getAttribute('data-id') || el.id.replace('s_', '');
            const lblEl = document.getElementById('lbl_' + rowId);
            const critName = (typeof extractCriteriaItemName === 'function')
                ? extractCriteriaItemName(rowId, lblEl, true)
                : ('Hạng mục ' + rowId.replace(/_/g, '.'));
            const isNA = (typeof isCriterionNAValue === 'function')
                ? isCriterionNAValue(val)
                : (val === 'K.Áp dụng' || val === 'Không áp dụng' || val === 'Không có');

            let resultText = 'Đạt';
            let summaryText = 'Đạt quy chuẩn.';

            if (isNA) {
                resultText = 'Không có';
                summaryText = 'Không phát sinh tại Đơn vị.';
            } else if (val === 'Đang khắc phục') {
                resultText = 'Đang xử lý';
                const rawNote = (document.getElementById('inote_' + rowId)?.value || '').trim();
                const linkedErr = Array.isArray(errorList) ? errorList.find(e => e.linkedCriteriaId === rowId) : null;
                const noteTxt = rawNote || (linkedErr && linkedErr.actualIssue) || 'Đơn vị đang thực hiện khắc phục.';
                const fixedTag = linkedErr && isPl02ImmediateFixedItem(linkedErr) ? ' (Đã khắc phục ngay)' : '';
                summaryText = noteTxt + fixedTag;
            } else if (val === 'Không đạt') {
                resultText = 'Không đạt';
                const rawNote = (document.getElementById('inote_' + rowId)?.value || '').trim();
                const linkedErr = Array.isArray(errorList) ? errorList.find(e => e.linkedCriteriaId === rowId) : null;
                const noteTxt = rawNote || (linkedErr && linkedErr.actualIssue) || 'Chưa đảm bảo quy chuẩn (chi tiết tại Mục III).';
                const fixedTag = linkedErr && isPl02ImmediateFixedItem(linkedErr) ? ' (Đã khắc phục ngay)' : '';
                summaryText = noteTxt + fixedTag;
            } else {
                const rawNote = (document.getElementById('inote_' + rowId)?.value || '').trim();
                if (rawNote) summaryText = rawNote;
            }

            items.push({
                stt: runningStt++,
                id: rowId,
                name: critName,
                resultText,
                summaryText
            });
        });

        if (items.length > 0) {
            groups.push({ zoneTitle, evaluated: true, reason: '', items });
        }
    });

    const staffs = Array.isArray(activeStaffList) ? activeStaffList : [];
    if (staffs.length > 0) {
        const staffNamesSummary = staffs.map(st => `${st.name || 'CBNV'}: ${st.fault || 'Vi phạm quy chuẩn'}`).join('; ');
        groups.push({
            zoneTitle: '6. Diện mạo, Tác phong & Nghiệp vụ Nhân sự',
            evaluated: true,
            reason: '',
            items: [{
                stt: runningStt++,
                name: 'Tuân thủ đồng phục, diện mạo & tác phong giao dịch của CBNV',
                resultText: 'Không đạt',
                summaryText: `Ghi nhận ${staffs.length} trường hợp: ${staffNamesSummary}`
            }]
        });
    }

    return groups;
}

function buildPl02EvalTableHtml(scoreMetrics, activeStaffList) {
    const mode = document.getElementById('sel_pl02_eval_mode')?.value || 'detail';
    let rowsHtml = '';

    if (mode === 'summary') {
        let stt = 1;
        const secStats = (scoreMetrics && Array.isArray(scoreMetrics.secStats)) ? scoreMetrics.secStats : [];
        secStats.forEach(s => {
            if (!s.evaluated) {
                rowsHtml += `<tr>
                    <td class="text-center">${stt++}</td>
                    <td><b>${escapeHtml(s.name)}</b></td>
                    <td class="text-center"><i>Không có</i></td>
                    <td><i>${s.reason ? 'Lý do: ' + escapeHtml(s.reason) : 'Không phát sinh đánh giá tại thời điểm kiểm tra.'}</i></td>
                </tr>`;
            } else if (s.fail > 0) {
                const parts = [`${s.fail} tiêu chí chưa đạt`];
                if (s.pending > 0) parts.push(`${s.pending} tiêu chí đang xử lý`);
                rowsHtml += `<tr>
                    <td class="text-center">${stt++}</td>
                    <td><b>${escapeHtml(s.name)}</b></td>
                    <td class="text-center"><b>Không đạt</b></td>
                    <td>Ghi nhận ${parts.join(', ')}: <i>${escapeHtml((s.issueNames || []).join('; '))}</i> (Chi tiết tại Mục III).</td>
                </tr>`;
            } else if (s.pending > 0) {
                rowsHtml += `<tr>
                    <td class="text-center">${stt++}</td>
                    <td><b>${escapeHtml(s.name)}</b></td>
                    <td class="text-center"><b>Đang xử lý</b></td>
                    <td>Ghi nhận ${s.pending} tiêu chí đang xử lý: <i>${escapeHtml((s.issueNames || []).join('; '))}</i> (Chi tiết tại Mục III).</td>
                </tr>`;
            } else {
                rowsHtml += `<tr>
                    <td class="text-center">${stt++}</td>
                    <td><b>${escapeHtml(s.name)}</b></td>
                    <td class="text-center"><b>Đạt</b></td>
                    <td>Đảm bảo tốt các tiêu chuẩn về cơ sở vật chất, nhận diện thương hiệu và 5S theo quy định.</td>
                </tr>`;
            }
        });
        if (Array.isArray(activeStaffList) && activeStaffList.length > 0) {
            rowsHtml += `<tr>
                <td class="text-center">${stt++}</td>
                <td><b>6. Diện mạo, Tác phong &amp; Nghiệp vụ Nhân sự</b></td>
                <td class="text-center"><b>Không đạt</b></td>
                <td>Ghi nhận ${activeStaffList.length} trường hợp vi phạm đồng phục/tác phong (Chi tiết tại Mục III).</td>
            </tr>`;
        }
    } else {
        const groups = collectPl02DetailedCriteriaGroups(activeStaffList);
        groups.forEach(g => {
            rowsHtml += `<tr class="pl02-zone-row"><td colspan="4">${escapeHtml(g.zoneTitle)}</td></tr>`;
            g.items.forEach(it => {
                const isBoldRes = it.resultText === 'Không đạt' || it.resultText === 'Đang xử lý';
                rowsHtml += `<tr>
                    <td class="text-center">${it.stt}</td>
                    <td>${escapeHtml(it.name)}</td>
                    <td class="text-center">${isBoldRes ? `<b>${escapeHtml(it.resultText)}</b>` : escapeHtml(it.resultText)}</td>
                    <td>${escapeHtml(it.summaryText)}</td>
                </tr>`;
            });
        });
    }

    if (!rowsHtml) {
        rowsHtml = `<tr><td colspan="4" class="text-center" style="font-style:italic;">Không có tiêu chí nào trong phạm vi đánh giá.</td></tr>`;
    }

    return `
        <div class="pl02-sec-heading">II. Nội dung đánh giá</div>
        <table class="sec-overview-table">
            <thead>
                <tr>
                    <th style="width: 7%;">STT</th>
                    <th style="width: 28%;">Tiêu chí đánh giá</th>
                    <th style="width: 25%;">Kết quả đánh giá<br><span style="font-weight:normal; font-size:9.5pt;">(Đạt/Đang xử lý/Không đạt/Không có)</span></th>
                    <th style="width: 40%;">Tóm tắt hiện trạng ghi nhận</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
}

function changePl02EvalTableMode() {
    const wrap = document.getElementById('print_sec_overview_wrap');
    if (!wrap) return;
    const scoreMetrics = calculateScoreMetrics();
    const isStaffEval = (Array.isArray(staffList) && staffList.length > 0)
        || (document.getElementById('staff_eval_status')?.value === 'Yes');
    const activeStaffList = isStaffEval ? staffList : [];
    wrap.innerHTML = buildPl02EvalTableHtml(scoreMetrics, activeStaffList);
    updateA4MobileScale();
}

function buildPl02RulesHtml(baseScore = 100) {
    return `
        <p>Quy tắc:</p>
        <p>Lỗi vi phạm được định nghĩa là những nội dung của tiêu chí không đúng với quy định của VAB trong từng thời kỳ. Tùy tình hình thực tế nội dung vi phạm, nhân sự đánh giá có thể lựa chọn một trong hai hình thức xử lý tại cột “Hình thức xử lý”:</p>
        <p class="pl02-rule-bullet">- <b>Nhắc nhở</b>: Nhân sự đánh giá chỉ nhắc nhở đơn vị khắc phục, không trừ điểm CLDV</p>
        <p class="pl02-rule-bullet">- <b>Trừ điểm CLDV</b>: Nhân sự thực hiện trừ điểm CLDV</p>
        <p class="pl02-rule-bullet">- Nguyên tắc Trừ điểm CLDV:</p>
        <p class="pl02-rule-sub">+ Mỗi lỗi vi phạm bị trừ 01 điểm CLDV, không giới hạn điểm trừ ở mỗi nội dung vi phạm.</p>
        <p class="pl02-rule-sub">+ Đối với lỗi Cơ sở vật chất: Cùng 01 nội dung vi phạm nhưng xảy ra ở những khu vực khác nhau thì được tính là những lỗi vi phạm khác nhau (VD: Lỗi tường nhà bị ố vàng xảy ra ở sảnh giao dịch và phía trước Đơn vị thì được tính là 02 lỗi vi phạm)</p>
        <p class="pl02-rule-sub">+ Đối với lỗi lặp lại lần thứ <b>n</b> trong kỳ đánh giá, điểm trừ lần thứ <b>n</b> được tính như sau: <b>1*n</b> (lỗi lặp lại là những lỗi cùng 01 nội dung vi phạm nhưng xảy ra tại các ngày/các khu vực/các Khách hàng khác nhau trong kỳ đánh giá).</p>
        <p class="pl02-rule-bullet">- Điểm đánh giá CLDV = ${baseScore} – tổng điểm trừ CLDV.</p>
    `;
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

    const rawUnitVal = document.getElementById('inp_dvkd').value.trim();
    document.getElementById('p_dvkd').innerText = rawUnitVal || "……………………………";
    syncPl02UnitTitle(rawUnitVal);

    const unitCodeEl = document.getElementById('p_unit_code');
    if (unitCodeEl && unitCodeEl.getAttribute('data-unit-for') !== rawUnitVal) {
        unitCodeEl.innerText = extractPl02UnitCodeHint(rawUnitVal);
        unitCodeEl.setAttribute('data-unit-for', rawUnitVal);
    }

    let d = document.getElementById('inp_date').value;
    document.getElementById('p_date').innerText = d ? d.split('-').reverse().join('/') : "...../...../2026";
    let user = document.getElementById('inp_user').value;
    document.getElementById('p_user').innerText = user || "……………………………";
    document.getElementById('signer_name').innerText = user || "";
    
    document.getElementById('p_evaluator').innerText = document.getElementById('inp_evaluator').value || "";
    document.getElementById('p_manager').innerText = document.getElementById('inp_manager').value || "";

    const curUnit = rawUnitVal;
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

    const checkEval = (id) => {
        const el = document.getElementById(id);
        return el ? (el.value === 'Yes') : true;
    };
    const isCsvcEval = checkEval('csvc_eval_status');
    const activeErrList = isCsvcEval ? getActiveErrorList() : [];
    const shouldEvalStaff = staffList.length > 0 || checkEval('staff_eval_status');
    const activeStaffList = shouldEvalStaff ? staffList : [];

    const scoreMetrics = calculateScoreMetrics();
    const rankEl = document.getElementById('p_rank_label');
    if (rankEl) rankEl.innerText = scoreMetrics.rankLabel;

    // MỤC I: TỔNG HỢP KẾT QUẢ ĐÁNH GIÁ CLDV (CHUẨN PHỤ LỤC 02)
    const pl02Sum = computePl02ReportSummary(scoreMetrics, activeErrList, activeStaffList);
    const checkedLabel = pl02Sum.totalNA > 0
        ? `${pl02Sum.totalChecked} tiêu chí (${pl02Sum.totalNA} không có)`
        : `${pl02Sum.totalChecked} tiêu chí`;
    const summaryBoard = `
        <div class="pl02-summary-list">
            <div class="pl02-summary-line">- Tổng số tiêu chí kiểm tra: <b>${escapeHtml(checkedLabel)}</b></div>
            <div class="pl02-summary-sub">+ Tổng hạng mục ghi nhận chưa đạt: <b>${pl02Sum.totalIssues}</b></div>
            <div class="pl02-summary-sub">+ Tổng hạng mục đã khắc phục (xử lý ngay): <b>${pl02Sum.fixedNow}</b></div>
            <div class="pl02-summary-sub">+ Tổng hạng mục đang theo dõi/cần xử lý: <b>${pl02Sum.trackingCount}</b></div>
            <div class="pl02-summary-line">- Tổng điểm trừ ghi nhận: <b>${pl02Sum.totalDeductPoints} điểm</b> (Điểm đánh giá CLDV: <b>${pl02Sum.remainingScore}/${pl02Sum.baseScore} điểm</b>)</div>
        </div>
    `;
    document.getElementById('print_summary_board').innerHTML = summaryBoard;

    // MỤC II: NỘI DUNG ĐÁNH GIÁ (BẢNG 4 CỘT CHUẨN PL02)
    document.getElementById('print_sec_overview_wrap').innerHTML = buildPl02EvalTableHtml(scoreMetrics, activeStaffList);

    // MỤC III: CHI TIẾT CÁC TỒN ĐỌNG CẦN XỬ LÝ/THEO DÕI (BẢNG 5 CỘT HỢP NHẤT CSVC + NHÂN SỰ)
    const errTable = document.getElementById('print_error_table');
    const errBody = document.getElementById('print_error_body');
    const errNone = document.getElementById('print_error_none');
    const hasAnyEval = isCsvcEval || shouldEvalStaff;

    if (!hasAnyEval) {
        if (errTable) errTable.style.display = 'none';
        if (errNone) {
            const reason = (document.getElementById('csvc_reason')?.value || '').trim();
            errNone.style.display = 'block';
            errNone.innerHTML = `(Không có phát sinh / Không thực hiện đánh giá)${reason ? ` - Lý do: ${escapeHtml(reason)}` : ''}`;
        }
    } else {
        if (errTable) errTable.style.display = 'table';
        if (errNone) errNone.style.display = 'none';

        const issueRowsHtml = [];
        let issueStt = 1;

        activeErrList.forEach((e) => {
            const origIdx = errorList.indexOf(e);
            const curStt = issueStt++;
            const formattedType = formatPl02HandlingHtml(e.type, e.detail);

            const stdReq = e.stdSpec || (e.linkedCriteriaId ? getCriteriaStandardRequirement(e.linkedCriteriaId) : '');
            const areaName = e.areaTitle || (e.linkedCriteriaId ? getAreaTitleForCriteria(e.linkedCriteriaId) : '');
            const itemTitle = e.itemTitle || '';

            let contentCellHtml = '';
            if (itemTitle) {
                const rawNote = (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim();
                const displayActual = rawNote || e.actualIssue || 'Chưa đảm bảo đúng quy chuẩn';
                contentCellHtml = `
                    <div>
                        ${areaName ? `<div style="font-size:9pt; color:#334155; text-transform:uppercase; font-weight:bold;">▪ ${escapeHtml(areaName)}</div>` : ''}
                        <div style="margin-top:2px;"><b>${escapeHtml(itemTitle)}</b></div>
                        <div style="margin-top:3px;"><b>Hiện trạng:</b> <span contenteditable="true" class="editable-print-field" oninput="syncPrintErrorFieldBack(${origIdx}, 'actualIssue', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'actualIssue', this.innerText)">${escapeHtml(displayActual)}</span></div>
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
                solutionCell += `<div style="margin-top:5px; font-size:9.8pt; border-top:1px dashed #cbd5e1; padding-top:4px;">Thời hạn: <b contenteditable="true" class="editable-print-field deadline-nowrap" oninput="syncPrintErrorFieldBack(${origIdx}, 'date', this.innerText)" onblur="syncPrintErrorFieldBack(${origIdx}, 'date', this.innerText)">${escapeHtml(e.date)}</b></div>`;
            }

            const imgsArr = e.imgs || [];
            const tagsArr = e.imgTags || (e.linkedCriteriaId && inlineCriteriaImgTags[e.linkedCriteriaId]) || [];
            const hasAfterTag = tagsArr.some(t => t === 'Sau KP');
            const gridClass = imgsArr.length === 1 ? 'print-img-grid single-img' : 'print-img-grid';
            const safeErrImgCap = escJsInAttr(`Hình ảnh ghi nhận Mục III.${curStt}`);
            const imgsHtml = imgsArr.length > 0
                ? `<div class="${gridClass}">${imgsArr.map((img, idxImg) => {
                    const tag = tagsArr[idxImg];
                    const badgeHtml = (hasAfterTag || e.date === 'Khắc phục ngay trong ngày') && tag
                        ? `<div style="font-size:8.5pt; font-weight:bold; color:${tag === 'Sau KP' ? '#047857' : '#b91c1c'}; margin-bottom:2px;">[${escapeHtml(tag)}]</div>`
                        : '';
                    return `<div style="display:inline-block; text-align:center;">${badgeHtml}<img src="${img}" class="img-print" onclick="openReportImageLightbox(this.src, '${safeErrImgCap}')"></div>`;
                }).join('')}</div>`
                : '-';

            issueRowsHtml.push(`<tr>
                <td class="text-center">${curStt}</td>
                <td>${contentCellHtml}</td>
                <td class="text-center" style="color: #000;">${formattedType}</td>
                <td>${solutionCell}</td>
                <td class="text-center col-img-cell">${imgsHtml}</td>
            </tr>`);
        });

        if (activeStaffList.length > 0) {
            if (activeErrList.length > 0) {
                issueRowsHtml.push(`<tr class="pl02-group-row"><td colspan="5">Tồn đọng về Diện mạo, Tác phong &amp; Nghiệp vụ Nhân sự</td></tr>`);
            }
            activeStaffList.forEach((st, stIdx) => {
                const curStt = issueStt++;
                const metaParts = [];
                if (st.code && st.code !== 'N/A') metaParts.push(`MSNV: ${st.code}`);
                if (st.title) metaParts.push(st.title);
                const metaStr = metaParts.length > 0 ? ` (${escapeHtml(metaParts.join(' - '))})` : '';
                const formattedStaffLevel = formatPl02HandlingHtml(st.levelType || 'Nhắc nhở (không trừ điểm)', st.levelDetail);
                const safeCaption = escJsInAttr(`Nhân sự Mục III.${curStt} - ${st.name || ''}`);

                const staffDescHtml = `
                    <div>
                        <div style="font-size:9pt; color:#334155; text-transform:uppercase; font-weight:bold;">▪ NHÂN SỰ / TÁC PHONG</div>
                        <div style="margin-top:2px;"><b contenteditable="true" class="editable-print-field" oninput="syncPrintStaffFieldBack(${stIdx}, 'name', this.innerText)" onblur="syncPrintStaffFieldBack(${stIdx}, 'name', this.innerText)">${escapeHtml(st.name || '')}</b>${metaStr}</div>
                        <div style="margin-top:3px;"><b>Nội dung:</b> <span contenteditable="true" class="editable-print-field" oninput="syncPrintStaffFieldBack(${stIdx}, 'fault', this.innerText)" onblur="syncPrintStaffFieldBack(${stIdx}, 'fault', this.innerText)">${escapeHtml(st.fault || '')}</span></div>
                    </div>
                `;
                const staffImgHtml = st.img
                    ? `<div class="print-img-grid single-img"><img src="${st.img}" class="img-print" onclick="openReportImageLightbox(this.src, '${safeCaption}')"></div>`
                    : '-';

                issueRowsHtml.push(`<tr>
                    <td class="text-center">${curStt}</td>
                    <td>${staffDescHtml}</td>
                    <td class="text-center">${formattedStaffLevel}</td>
                    <td>Chấn chỉnh, tuân thủ đúng quy định về đồng phục, diện mạo và tác phong giao dịch.<div style="margin-top:5px; font-size:9.8pt; border-top:1px dashed #cbd5e1; padding-top:4px;">Thời hạn: <b class="deadline-nowrap">Khắc phục ngay</b></div></td>
                    <td class="text-center col-img-cell">${staffImgHtml}</td>
                </tr>`);
            });
        }

        if (errBody) {
            errBody.innerHTML = issueRowsHtml.length === 0
                ? `<tr><td colspan="5" class="text-center" style="padding:10px; font-style:italic;">Không ghi nhận tồn đọng cần xử lý/theo dõi. Toàn bộ các hạng mục kiểm tra đều Đạt quy chuẩn.</td></tr>`
                : issueRowsHtml.join('');
        }
    }

    // KHỐI QUY TẮC CHUẨN PL02 CUỐI BIÊN BẢN
    const rulesWrap = document.getElementById('print_pl02_rules_wrap');
    if (rulesWrap) {
        rulesWrap.innerHTML = buildPl02RulesHtml(pl02Sum.baseScore);
    }

    // PHỤ LỤC HÌNH ẢNH MINH CHỨNG PHÓNG TO (NẾU BẬT)
    const appendixWrap = document.getElementById('print_photo_appendix_wrap');
    if (appendixWrap) {
        let appendixCards = [];
        let appendixSeq = 0;

        if (isCsvcEval) {
            activeErrList.forEach((e) => {
                appendixSeq++;
                const imgsArr = e.imgs || [];
                if (imgsArr.length === 0) return;
                const tagsArr = e.imgTags || (e.linkedCriteriaId && inlineCriteriaImgTags[e.linkedCriteriaId]) || [];
                const titleText = e.itemTitle ? `[${e.areaTitle || 'CSVC/5S'}] ${e.itemTitle}` : (e.desc || '');
                const rawNote = e.linkedCriteriaId ? (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim() : '';
                const noteText = rawNote || e.actualIssue || '';

                imgsArr.forEach((imgSrc, imgIdx) => {
                    const tagLabel = tagsArr[imgIdx] ? ` (${tagsArr[imgIdx]})` : '';
                    const safeCap = escJsInAttr(`Mục III.${appendixSeq} - Ảnh ${imgIdx + 1}${tagLabel}`);
                    appendixCards.push(`
                        <div class="appendix-card">
                            <div class="appendix-card-header">
                                <b>Mục III.${appendixSeq} — Ảnh ${imgIdx + 1}${escapeHtml(tagLabel)}:</b> ${escapeHtml(titleText)}<br>
                                ${noteText ? `<span style="color:#334155;"><i>Ghi nhận: ${escapeHtml(noteText)}</i></span>` : ''}
                            </div>
                            <div class="appendix-img-box">
                                <img src="${imgSrc}" onclick="openReportImageLightbox(this.src, '${safeCap}')" alt="Ảnh phóng to Mục III.${appendixSeq}">
                            </div>
                        </div>
                    `);
                });
            });
        }

        if (shouldEvalStaff) {
            activeStaffList.forEach((st) => {
                appendixSeq++;
                if (!st.img) return;
                const safeCap = escJsInAttr(`Nhân sự Mục III.${appendixSeq} - ${st.name || ''}`);
                appendixCards.push(`
                    <div class="appendix-card">
                        <div class="appendix-card-header">
                            <b>Mục III.${appendixSeq} (Nhân sự): ${escapeHtml(st.name || '')}</b> (${escapeHtml(st.title || 'CBNV')})<br>
                            <span style="color:#334155;"><i>Nội dung: ${escapeHtml(st.fault || '')}</i></span>
                        </div>
                        <div class="appendix-img-box">
                            <img src="${st.img}" onclick="openReportImageLightbox(this.src, '${safeCap}')" alt="Ảnh nhân sự Mục III.${appendixSeq}">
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

    // Hiển thị nút Chia sẻ PDF (Zalo) chỉ khi trình duyệt hỗ trợ chia sẻ tệp PDF qua Web Share API
    const shareBtn = document.getElementById('btn_share_pdf_native');
    if (shareBtn) {
        let canSharePdf = false;
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function') {
                const probeFile = new File(['%PDF-1.4'], 'probe.pdf', { type: 'application/pdf' });
                canSharePdf = !!navigator.canShare({ files: [probeFile] });
            }
        } catch (e) {
            canSharePdf = false;
        }
        shareBtn.style.display = canSharePdf ? '' : 'none';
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
    if (typeof prefetchUnifiedPdfEngine === 'function') {
        prefetchUnifiedPdfEngine();
    }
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

// =========================================================================
// BỘ XUẤT FILE PDF ĐỘC LẬP CHUẨN A4 (ĐỒNG NHẤT 100% IPHONE / ANDROID / PC)
// - Font LiberationSerif (chuẩn Times New Roman, đủ 100% dấu tiếng Việt)
// - Tự động lặp lại Header.jpg ở đầu MỌI trang (Trang 1, 2, 3...)
// - Không dính link web ở đáy trang, không vỡ bảng / gãy chữ trên iPhone Safari
// =========================================================================
let _pdfEngineLoadPromise = null;
let _cachedPdfHeaderDataUrl = null;
let _cachedPdfLogoDataUrl = null;
let _isGeneratingPdf = false;

function loadExternalScriptOnce(src) {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-cldv-src="${src}"]`);
        if (existing) {
            if (existing.getAttribute('data-loaded') === '1') { resolve(); return; }
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error('Load failed: ' + src)), { once: true });
            return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.async = false;
        s.setAttribute('data-cldv-src', src);
        s.onload = () => { s.setAttribute('data-loaded', '1'); resolve(); };
        s.onerror = () => { try { s.remove(); } catch (e) {} reject(new Error('Load failed: ' + src)); };
        document.head.appendChild(s);
    });
}

function ensureUnifiedPdfEngineLoaded() {
    if (typeof window.pdfMake !== 'undefined' && window.CLDV_SERIF_VFS) {
        window.pdfMake.vfs = Object.assign(window.pdfMake.vfs || {}, window.CLDV_SERIF_VFS);
        window.pdfMake.fonts = {
            VietSerif: {
                normal: 'LiberationSerif-Regular.ttf',
                bold: 'LiberationSerif-Bold.ttf',
                italics: 'LiberationSerif-Italic.ttf',
                bolditalics: 'LiberationSerif-BoldItalic.ttf'
            }
        };
        return Promise.resolve(window.pdfMake);
    }
    if (_pdfEngineLoadPromise) return _pdfEngineLoadPromise;

    _pdfEngineLoadPromise = loadExternalScriptOnce('./vendor/pdfmake.min.js?v=3.6')
        .then(() => loadExternalScriptOnce('./vendor/vfs_fonts_serif.js?v=3.6'))
        .then(() => {
            if (typeof window.pdfMake === 'undefined' || !window.CLDV_SERIF_VFS) {
                throw new Error('PDF engine unavailable');
            }
            window.pdfMake.vfs = Object.assign(window.pdfMake.vfs || {}, window.CLDV_SERIF_VFS);
            window.pdfMake.fonts = {
                VietSerif: {
                    normal: 'LiberationSerif-Regular.ttf',
                    bold: 'LiberationSerif-Bold.ttf',
                    italics: 'LiberationSerif-Italic.ttf',
                    bolditalics: 'LiberationSerif-BoldItalic.ttf'
                }
            };
            return window.pdfMake;
        })
        .catch((err) => {
            _pdfEngineLoadPromise = null;
            throw err;
        });

    return _pdfEngineLoadPromise;
}

function prefetchUnifiedPdfEngine() {
    ensureUnifiedPdfEngineLoaded().catch(() => {});
    loadHeaderImageForPdf().catch(() => {});
    loadLogoImageForPdf().catch(() => {});
}

function normalizeImageToPdfDataUrl(src, maxW = 1400, maxH = 1400, asPng = false) {
    return new Promise((resolve) => {
        if (!src || typeof src !== 'string') { resolve(null); return; }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() {
            try {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (!w || !h) { resolve(null); return; }
                const ratio = Math.min(1, maxW / w, maxH / h);
                const tw = Math.max(1, Math.round(w * ratio));
                const th = Math.max(1, Math.round(h * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = tw;
                canvas.height = th;
                const ctx = canvas.getContext('2d');
                if (!asPng) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, tw, th);
                }
                ctx.drawImage(img, 0, 0, tw, th);
                const dataUrl = asPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86);
                resolve({ dataUrl, width: tw, height: th });
            } catch (e) {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

async function loadHeaderImageForPdf() {
    if (_cachedPdfHeaderDataUrl) return _cachedPdfHeaderDataUrl;
    const hdrEl = document.getElementById('pdf_header_img');
    const src = (hdrEl && hdrEl.getAttribute('src')) || 'Header.jpg';
    const res = await normalizeImageToPdfDataUrl(src, 1600, 320, false);
    if (res && res.dataUrl) {
        _cachedPdfHeaderDataUrl = res;
        return res;
    }
    return null;
}

async function loadLogoImageForPdf() {
    if (_cachedPdfLogoDataUrl) return _cachedPdfLogoDataUrl;
    const res = await normalizeImageToPdfDataUrl('Logo.png', 520, 160, true);
    if (res && res.dataUrl) {
        _cachedPdfLogoDataUrl = res;
        return res;
    }
    return null;
}

function sanitizePdfText(val) {
    return String(val == null ? '' : val)
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/→/g, '->')
        .replace(/←/g, '<-')
        .replace(/[\uFE0E\uFE0F\u200D]/g, '')
        .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
        .replace(/[\u2190-\u21FF\u2300-\u23FF\u2460-\u27BF\u2900-\u2BFF]/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .trim();
}

async function buildCldvPdfDocDefinition() {
    const [headerImg, logoImg] = await Promise.all([
        loadHeaderImageForPdf(),
        loadLogoImageForPdf()
    ]);

    const readDomOrInput = (domId, fallbackInputId, fallbackStr = '') => {
        const domEl = document.getElementById(domId);
        const domTxt = domEl ? (domEl.innerText || '').trim() : '';
        if (domTxt) return domTxt;
        if (fallbackInputId) {
            const inpVal = (document.getElementById(fallbackInputId)?.value || '').trim();
            if (inpVal) return inpVal;
        }
        return fallbackStr;
    };

    const rawDvkd = (document.getElementById('inp_dvkd')?.value || '').trim();
    const rawDate = document.getElementById('inp_date')?.value || '';
    const displayDvkd = sanitizePdfText(readDomOrInput('p_dvkd', 'inp_dvkd', '……………………………'));
    const displayDvkdTitle = sanitizePdfText(readDomOrInput('p_dvkd_title', 'inp_dvkd', '…………..')).toUpperCase();
    const displayUnitCode = sanitizePdfText(readDomOrInput('p_unit_code', null, '')) || '……………………';
    const displayDate = sanitizePdfText(readDomOrInput('p_date', null, rawDate ? rawDate.split('-').reverse().join('/') : '...../...../2026'));
    const displayUser = sanitizePdfText(readDomOrInput('p_user', 'inp_user', '……………………………'));
    const scoreMetrics = calculateScoreMetrics();
    const displayEvalNote = sanitizePdfText(readDomOrInput('p_evaluator', 'inp_evaluator', ''));
    const displayMgrNote = sanitizePdfText(readDomOrInput('p_manager', 'inp_manager', ''));
    const displayMgrSigner = sanitizePdfText(readDomOrInput('manager_signer_name', 'exp_mgr_signer_name', ''));
    const displayEvalSigner = sanitizePdfText((readDomOrInput('signer_name', 'inp_user', '') || displayUser).toUpperCase());

    const rawDecisionEl = document.getElementById('p_decision_ref');
    const rawDecisionText = rawDecisionEl ? (rawDecisionEl.innerText || '').replace(/\r\n/g, '\n').trim() : '';
    const displayDecisionRef = rawDecisionText || '(Ban hành kèm theo Quy định số         /2026/QĐ-TGĐ ngày       /      /2026\ncủa Tổng Giám đốc Ngân hàng TMCP Việt Á)';

    const showSecOverview = document.getElementById('chk_show_sec_overview')?.checked !== false;
    const pl02EvalMode = document.getElementById('sel_pl02_eval_mode')?.value || 'detail';
    const showStdQuote = document.getElementById('chk_show_std_quote')?.checked !== false;
    const showImages = document.getElementById('chk_show_images')?.checked !== false;
    const showAppendix = document.getElementById('chk_show_appendix')?.checked !== false;
    const imgSizeMode = document.getElementById('sel_report_img_size')?.value || 'lg';

    const imgColWidth = imgSizeMode === 'md' ? 92 : (imgSizeMode === 'xl' ? 132 : 112);
    const cellImgFit = imgSizeMode === 'md' ? [82, 66] : (imgSizeMode === 'xl' ? [122, 98] : [102, 82]);

    const checkEval = (id) => {
        const el = document.getElementById(id);
        return el ? (el.value === 'Yes') : true;
    };
    const isCsvcEval = checkEval('csvc_eval_status');
    const activeErrList = isCsvcEval ? getActiveErrorList() : [];
    const shouldEvalStaff = staffList.length > 0 || checkEval('staff_eval_status');
    const activeStaffList = shouldEvalStaff ? staffList : [];
    const pl02Sum = computePl02ReportSummary(scoreMetrics, activeErrList, activeStaffList);

    // Từ điển ảnh dùng chung (docDef.images) để mỗi ảnh chỉ nhúng 1 lần trong file PDF
    const pdfImages = {};
    if (headerImg && headerImg.dataUrl) {
        pdfImages.hdr_banner = headerImg.dataUrl;
    }
    if (logoImg && logoImg.dataUrl) {
        pdfImages.hdr_logo = logoImg.dataUrl;
    }

    const normalizedErrImgs = [];
    const appendixItems = [];
    let appendixSeq = 0;

    if (showImages && isCsvcEval) {
        for (let i = 0; i < activeErrList.length; i++) {
            appendixSeq++;
            const e = activeErrList[i];
            const rawImgs = Array.isArray(e.imgs) ? e.imgs : [];
            const tagsArr = e.imgTags || (e.linkedCriteriaId && inlineCriteriaImgTags[e.linkedCriteriaId]) || [];
            const conv = [];
            const titleText = e.itemTitle ? `[${e.areaTitle || 'CSVC/5S'}] ${e.itemTitle}` : (e.desc || '');
            const rawNote = e.linkedCriteriaId ? (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim() : '';
            const noteText = rawNote || e.actualIssue || '';

            for (let j = 0; j < rawImgs.length; j++) {
                const norm = await normalizeImageToPdfDataUrl(rawImgs[j], 1100, 1100, false);
                if (norm && norm.dataUrl) {
                    const imgKey = `img_e_${i}_${j}`;
                    pdfImages[imgKey] = norm.dataUrl;
                    const tag = sanitizePdfText(tagsArr[j] || '');
                    conv.push({ imgKey, tag });
                    if (showAppendix) {
                        appendixItems.push({
                            header: `Mục III.${appendixSeq} — Ảnh ${j + 1}${tag ? ` (${tag})` : ''}: ${sanitizePdfText(titleText)}`,
                            note: noteText ? `Ghi nhận: ${sanitizePdfText(noteText)}` : '',
                            imgKey
                        });
                    }
                }
            }
            normalizedErrImgs.push(conv);
        }
    }

    const normalizedStaffImgs = [];
    if (showImages && shouldEvalStaff) {
        for (let i = 0; i < activeStaffList.length; i++) {
            appendixSeq++;
            const st = activeStaffList[i];
            if (st && st.img) {
                const norm = await normalizeImageToPdfDataUrl(st.img, 1100, 1100, false);
                if (norm && norm.dataUrl) {
                    const imgKey = `img_s_${i}`;
                    pdfImages[imgKey] = norm.dataUrl;
                    normalizedStaffImgs.push(imgKey);
                    if (showAppendix) {
                        appendixItems.push({
                            header: `Mục III.${appendixSeq} (Nhân sự): ${sanitizePdfText(st.name || '')} (${sanitizePdfText(st.title || 'CBNV')})`,
                            note: st.fault ? `Nội dung: ${sanitizePdfText(st.fault)}` : '',
                            imgKey
                        });
                    }
                } else {
                    normalizedStaffImgs.push(null);
                }
            } else {
                normalizedStaffImgs.push(null);
            }
        }
    }

    const sigMgrImg = signaturesData && signaturesData.manager
        ? await normalizeImageToPdfDataUrl(signaturesData.manager, 500, 220, true)
        : null;
    if (sigMgrImg && sigMgrImg.dataUrl) {
        pdfImages.sig_mgr = sigMgrImg.dataUrl;
    }
    const sigEvalImg = signaturesData && signaturesData.evaluator
        ? await normalizeImageToPdfDataUrl(signaturesData.evaluator, 500, 220, true)
        : null;
    if (sigEvalImg && sigEvalImg.dataUrl) {
        pdfImages.sig_eval = sigEvalImg.dataUrl;
    }

    const borderedLayout = {
        hLineWidth: () => 0.65,
        vLineWidth: () => 0.65,
        hLineColor: () => '#000000',
        vLineColor: () => '#000000',
        paddingLeft: () => 5,
        paddingRight: () => 5,
        paddingTop: () => 4,
        paddingBottom: () => 4
    };

    const content = [];

    // 1. TIÊU ĐỀ CHUẨN PHỤ LỤC 02
    content.push({
        stack: [
            { text: 'PHỤ LỤC 02', bold: true, fontSize: 11.5, alignment: 'center' },
            { text: 'BIÊN BẢN ĐÁNH GIÁ CLDV TRỰC TIẾP', bold: true, fontSize: 12, alignment: 'center', margin: [0, 1, 0, 1] },
            { text: `TẠI ${displayDvkdTitle}`, bold: true, fontSize: 12, alignment: 'center', margin: [0, 0, 0, 3] },
            { text: displayDecisionRef, italics: true, fontSize: 10.2, alignment: 'center', lineHeight: 1.28 }
        ],
        margin: [0, 0, 0, 10]
    });

    // 2. BẢNG THÔNG TIN CHUNG 2x2 CHUẨN PL02
    content.push({
        table: {
            widths: ['54%', '46%'],
            body: [
                [
                    { text: [{ text: 'Đơn vị được đánh giá: ' }, { text: displayDvkd, bold: true }], margin: [0, 1.5, 6, 1.5] },
                    { text: [{ text: 'Ngày đánh giá: ' }, { text: displayDate, bold: true }], margin: [0, 1.5, 0, 1.5] }
                ],
                [
                    { text: [{ text: 'Mã Đơn vị: ' }, { text: displayUnitCode, bold: displayUnitCode !== '……………………' }], margin: [0, 1.5, 6, 1.5] },
                    { text: [{ text: 'Đánh giá viên: ' }, { text: displayUser, bold: true }], margin: [0, 1.5, 0, 1.5] }
                ]
            ]
        },
        layout: 'noBorders',
        fontSize: 10.5,
        margin: [0, 0, 0, 8]
    });

    // 3. MỤC I: TỔNG HỢP KẾT QUẢ ĐÁNH GIÁ CLDV
    const checkedLabel = pl02Sum.totalNA > 0
        ? `${pl02Sum.totalChecked} tiêu chí (${pl02Sum.totalNA} không có)`
        : `${pl02Sum.totalChecked} tiêu chí`;

    content.push({
        text: 'I. Tổng hợp kết quả đánh giá CLDV',
        bold: true,
        fontSize: 10.8,
        margin: [0, 2, 0, 4]
    });
    content.push({
        stack: [
            { text: [{ text: '- Tổng số tiêu chí kiểm tra: ' }, { text: checkedLabel, bold: true }], margin: [8, 1, 0, 1] },
            { text: [{ text: '+ Tổng hạng mục ghi nhận chưa đạt: ' }, { text: String(pl02Sum.totalIssues), bold: true }], margin: [22, 1, 0, 1] },
            { text: [{ text: '+ Tổng hạng mục đã khắc phục (xử lý ngay): ' }, { text: String(pl02Sum.fixedNow), bold: true }], margin: [22, 1, 0, 1] },
            { text: [{ text: '+ Tổng hạng mục đang theo dõi/cần xử lý: ' }, { text: String(pl02Sum.trackingCount), bold: true }], margin: [22, 1, 0, 1] },
            {
                text: [
                    { text: '- Tổng điểm trừ ghi nhận: ' },
                    { text: `${pl02Sum.totalDeductPoints} điểm`, bold: true },
                    { text: ' (Điểm đánh giá CLDV: ' },
                    { text: `${pl02Sum.remainingScore}/${pl02Sum.baseScore} điểm`, bold: true },
                    { text: ')' }
                ],
                margin: [8, 1, 0, 1]
            }
        ],
        fontSize: 10.3,
        lineHeight: 1.35,
        margin: [0, 0, 0, 8]
    });

    // 4. MỤC II: NỘI DUNG ĐÁNH GIÁ (BẢNG 4 CỘT CHUẨN PL02)
    if (showSecOverview) {
        content.push({
            text: 'II. Nội dung đánh giá',
            bold: true,
            fontSize: 10.8,
            margin: [0, 2, 0, 5]
        });

        const evalBody = [[
            { text: 'STT', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Tiêu chí đánh giá', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Kết quả đánh giá\n(Đạt/Đang xử lý/Không đạt/Không có)', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Tóm tắt hiện trạng ghi nhận', bold: true, alignment: 'center', fillColor: '#f1f5f9' }
        ]];

        if (pl02EvalMode === 'summary') {
            let stt = 1;
            const secStats = Array.isArray(scoreMetrics.secStats) ? scoreMetrics.secStats : [];
            secStats.forEach(s => {
                if (!s.evaluated) {
                    evalBody.push([
                        { text: String(stt++), alignment: 'center' },
                        { text: sanitizePdfText(s.name), bold: true },
                        { text: 'Không có', italics: true, alignment: 'center' },
                        { text: s.reason ? `Lý do: ${sanitizePdfText(s.reason)}` : 'Không phát sinh đánh giá tại thời điểm kiểm tra.', italics: true }
                    ]);
                } else if (s.fail > 0) {
                    const stParts = [`${s.fail} tiêu chí chưa đạt`];
                    if (s.pending > 0) stParts.push(`${s.pending} tiêu chí đang xử lý`);
                    evalBody.push([
                        { text: String(stt++), alignment: 'center' },
                        { text: sanitizePdfText(s.name), bold: true },
                        { text: 'Không đạt', bold: true, alignment: 'center' },
                        {
                            text: [
                                { text: `Ghi nhận ${stParts.join(', ')}: ` },
                                { text: sanitizePdfText((s.issueNames || []).join('; ')), italics: true },
                                { text: ' (Chi tiết tại Mục III).' }
                            ]
                        }
                    ]);
                } else if (s.pending > 0) {
                    evalBody.push([
                        { text: String(stt++), alignment: 'center' },
                        { text: sanitizePdfText(s.name), bold: true },
                        { text: 'Đang xử lý', bold: true, alignment: 'center' },
                        {
                            text: [
                                { text: `Ghi nhận ${s.pending} tiêu chí đang xử lý: ` },
                                { text: sanitizePdfText((s.issueNames || []).join('; ')), italics: true },
                                { text: ' (Chi tiết tại Mục III).' }
                            ]
                        }
                    ]);
                } else {
                    evalBody.push([
                        { text: String(stt++), alignment: 'center' },
                        { text: sanitizePdfText(s.name), bold: true },
                        { text: 'Đạt', bold: true, alignment: 'center' },
                        { text: 'Đảm bảo tốt các tiêu chuẩn về cơ sở vật chất, nhận diện thương hiệu và 5S theo quy định.' }
                    ]);
                }
            });
            if (activeStaffList.length > 0) {
                evalBody.push([
                    { text: String(stt++), alignment: 'center' },
                    { text: '6. Diện mạo, Tác phong & Nghiệp vụ Nhân sự', bold: true },
                    { text: 'Không đạt', bold: true, alignment: 'center' },
                    { text: `Ghi nhận ${activeStaffList.length} trường hợp vi phạm đồng phục/tác phong (Chi tiết tại Mục III).` }
                ]);
            }
        } else {
            const groups = collectPl02DetailedCriteriaGroups(activeStaffList);
            groups.forEach(g => {
                evalBody.push([
                    { text: sanitizePdfText(g.zoneTitle), colSpan: 4, bold: true, fillColor: '#f1f5f9', alignment: 'left' },
                    {}, {}, {}
                ]);
                g.items.forEach(it => {
                    const isBoldRes = it.resultText === 'Không đạt' || it.resultText === 'Đang xử lý';
                    evalBody.push([
                        { text: String(it.stt), alignment: 'center' },
                        { text: sanitizePdfText(it.name) },
                        { text: sanitizePdfText(it.resultText), alignment: 'center', bold: isBoldRes },
                        { text: sanitizePdfText(it.summaryText) }
                    ]);
                });
            });
        }

        if (evalBody.length === 1) {
            evalBody.push([
                { text: 'Không có tiêu chí nào trong phạm vi đánh giá.', colSpan: 4, alignment: 'center', italics: true },
                {}, {}, {}
            ]);
        }

        content.push({
            table: {
                headerRows: 1,
                dontBreakRows: true,
                widths: [28, '28%', '24%', '*'],
                body: evalBody
            },
            layout: borderedLayout,
            fontSize: 9.2,
            margin: [0, 0, 0, 10]
        });
    }

    // 5. MỤC III: CHI TIẾT CÁC TỒN ĐỌNG CẦN XỬ LÝ/THEO DÕI (BẢNG 5 CỘT HỢP NHẤT CSVC + NHÂN SỰ)
    content.push({
        text: 'III. Chi tiết các tồn đọng cần xử lý/theo dõi',
        bold: true,
        fontSize: 10.8,
        margin: [0, 2, 0, 5]
    });

    const hasAnyEval = isCsvcEval || shouldEvalStaff;
    if (!hasAnyEval) {
        const csvcReason = sanitizePdfText((document.getElementById('csvc_reason')?.value || '').trim());
        content.push({
            text: `(Không có phát sinh / Không thực hiện đánh giá)${csvcReason ? ' - Lý do: ' + csvcReason : ''}`,
            italics: true,
            alignment: 'center',
            fontSize: 9.8,
            margin: [0, 4, 0, 10]
        });
    } else {
        const errWidths = showImages ? [28, '*', 74, 106, imgColWidth] : [28, '*', 84, 134];
        const errHeaderRow = [
            { text: 'STT', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Hạng mục tồn đọng', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Hình thức xử lý', bold: true, alignment: 'center', fillColor: '#f1f5f9' },
            { text: 'Yêu cầu xử lý và thời hạn', bold: true, alignment: 'center', fillColor: '#f1f5f9' }
        ];
        if (showImages) {
            errHeaderRow.push({ text: 'Hình ảnh ghi nhận', bold: true, alignment: 'center', fillColor: '#f1f5f9' });
        }

        const errBody = [errHeaderRow];
        let issueStt = 1;

        activeErrList.forEach((e, idx) => {
            const curStt = issueStt++;
            const areaName = sanitizePdfText(e.areaTitle || (e.linkedCriteriaId ? getAreaTitleForCriteria(e.linkedCriteriaId) : ''));
            const itemTitle = sanitizePdfText(e.itemTitle || '');
            const rawNote = e.linkedCriteriaId ? (document.getElementById('inote_' + e.linkedCriteriaId)?.value || '').trim() : '';
            const displayActual = sanitizePdfText(rawNote || e.actualIssue || 'Chưa đảm bảo đúng quy chuẩn');
            const stdReq = sanitizePdfText(e.stdSpec || (e.linkedCriteriaId ? getCriteriaStandardRequirement(e.linkedCriteriaId) : ''));

            const contentStack = [];
            if (itemTitle) {
                if (areaName) {
                    contentStack.push({ text: `- ${areaName.toUpperCase()}`, bold: true, fontSize: 8.4, color: '#334155', margin: [0, 0, 0, 2] });
                }
                contentStack.push({ text: itemTitle, bold: true, margin: [0, 0, 0, 2] });
                contentStack.push({ text: [{ text: 'Hiện trạng: ', bold: true }, { text: displayActual }] });
            } else {
                contentStack.push({ text: sanitizePdfText(e.desc || '') });
            }

            if (showStdQuote && stdReq) {
                contentStack.push({
                    table: {
                        widths: ['*'],
                        body: [[{
                            text: [{ text: 'Quy chuẩn VAB yêu cầu: ', bold: true }, { text: stdReq }],
                            italics: true,
                            fontSize: 8.6,
                            fillColor: '#f8fafc',
                            color: '#1e293b'
                        }]]
                    },
                    layout: {
                        hLineWidth: () => 0,
                        vLineWidth: (i) => (i === 0 ? 1.8 : 0),
                        vLineColor: () => '#64748b',
                        paddingLeft: () => 5,
                        paddingRight: () => 4,
                        paddingTop: () => 3,
                        paddingBottom: () => 3
                    },
                    margin: [0, 4, 0, 0]
                });
            }

            const typeNode = formatPl02HandlingPdf(e.type, e.detail);
            const solStack = [{ text: sanitizePdfText(e.solution || '-') }];
            if (e.date) {
                solStack.push({
                    text: [{ text: 'Thời hạn: ' }, { text: sanitizePdfText(e.date), bold: true }],
                    fontSize: 8.8,
                    margin: [0, 4, 0, 0]
                });
            }

            const rowCells = [
                { text: String(curStt), alignment: 'center' },
                { stack: contentStack },
                typeNode,
                { stack: solStack }
            ];

            if (showImages) {
                const imgs = normalizedErrImgs[idx] || [];
                const hasAfterTag = imgs.some(x => x.tag === 'Sau KP');
                if (imgs.length === 0) {
                    rowCells.push({ text: '-', alignment: 'center' });
                } else {
                    const imgStack = imgs.map((im, imIdx) => {
                        const blk = [];
                        if ((hasAfterTag || e.date === 'Khắc phục ngay trong ngày') && im.tag) {
                            blk.push({
                                text: `[${im.tag}]`,
                                bold: true,
                                fontSize: 7.8,
                                color: im.tag === 'Sau KP' ? '#047857' : '#b91c1c',
                                alignment: 'center',
                                margin: [0, imIdx > 0 ? 4 : 0, 0, 1]
                            });
                        }
                        blk.push({
                            image: im.imgKey,
                            fit: cellImgFit,
                            alignment: 'center',
                            margin: [0, imIdx > 0 && !im.tag ? 4 : 0, 0, 0]
                        });
                        return { stack: blk };
                    });
                    rowCells.push({ stack: imgStack, alignment: 'center' });
                }
            }
            errBody.push(rowCells);
        });

        if (activeStaffList.length > 0) {
            if (activeErrList.length > 0) {
                const groupRow = [{
                    text: 'Tồn đọng về Diện mạo, Tác phong & Nghiệp vụ Nhân sự',
                    colSpan: errWidths.length,
                    bold: true,
                    fillColor: '#f1f5f9',
                    alignment: 'left'
                }];
                for (let c = 1; c < errWidths.length; c++) groupRow.push({});
                errBody.push(groupRow);
            }

            activeStaffList.forEach((st, stIdx) => {
                const curStt = issueStt++;
                const metaParts = [];
                if (st.code && st.code !== 'N/A') metaParts.push(`MSNV: ${sanitizePdfText(st.code)}`);
                if (st.title) metaParts.push(sanitizePdfText(st.title));
                const metaStr = metaParts.length > 0 ? ` (${metaParts.join(' - ')})` : '';

                const staffStack = [
                    { text: '- NHÂN SỰ / TÁC PHONG', bold: true, fontSize: 8.4, color: '#334155', margin: [0, 0, 0, 2] },
                    { text: [{ text: sanitizePdfText(st.name || ''), bold: true }, { text: metaStr }], margin: [0, 0, 0, 2] },
                    { text: [{ text: 'Nội dung: ', bold: true }, { text: sanitizePdfText(st.fault || '') }] }
                ];

                const stSolStack = [
                    { text: 'Chấn chỉnh, tuân thủ đúng quy định về đồng phục, diện mạo và tác phong giao dịch.' },
                    { text: [{ text: 'Thời hạn: ' }, { text: 'Khắc phục ngay', bold: true }], fontSize: 8.8, margin: [0, 4, 0, 0] }
                ];

                const rowCells = [
                    { text: String(curStt), alignment: 'center' },
                    { stack: staffStack },
                    formatPl02HandlingPdf(st.levelType || 'Nhắc nhở (không trừ điểm)', st.levelDetail),
                    { stack: stSolStack }
                ];

                if (showImages) {
                    const stImgKey = normalizedStaffImgs[stIdx];
                    rowCells.push(stImgKey
                        ? { image: stImgKey, fit: cellImgFit, alignment: 'center' }
                        : { text: '-', alignment: 'center' });
                }
                errBody.push(rowCells);
            });
        }

        if (errBody.length === 1) {
            const emptyRow = [{
                text: 'Không ghi nhận tồn đọng cần xử lý/theo dõi. Toàn bộ các hạng mục kiểm tra đều Đạt quy chuẩn.',
                colSpan: errWidths.length,
                alignment: 'center',
                italics: true,
                margin: [0, 4, 0, 4]
            }];
            for (let c = 1; c < errWidths.length; c++) emptyRow.push({});
            errBody.push(emptyRow);
        }

        content.push({
            table: {
                headerRows: 1,
                dontBreakRows: true,
                widths: errWidths,
                body: errBody
            },
            layout: borderedLayout,
            fontSize: 9.2,
            margin: [0, 0, 0, 10]
        });
    }

    // 6. MỤC IV, MỤC V: Ý KIẾN HAI BÊN & KHỐI CHỮ KÝ CHUẨN PL02
    const opinionBox = (label, textVal) => ({
        unbreakable: true,
        stack: [
            { text: label, bold: true, fontSize: 10.5, margin: [0, 4, 0, 3] },
            {
                table: {
                    widths: ['*'],
                    body: [[{
                        text: textVal ? sanitizePdfText(textVal) : ' ',
                        italics: true,
                        fontSize: 10,
                        margin: [2, 3, 2, textVal ? 4 : 16]
                    }]]
                },
                layout: {
                    hLineWidth: (i) => (i === 1 ? 0.5 : 0),
                    vLineWidth: () => 0,
                    hLineColor: () => '#475569',
                    paddingLeft: () => 0,
                    paddingRight: () => 0,
                    paddingTop: () => 0,
                    paddingBottom: () => 0
                }
            }
        ],
        margin: [0, 0, 0, 6]
    });

    content.push(opinionBox('IV. Ý kiến của Đánh giá viên:', displayEvalNote));

    content.push({
        unbreakable: true,
        stack: [
            opinionBox('V. Ý kiến của Đơn vị:', displayMgrNote),
            {
                table: {
                    widths: ['50%', '50%'],
                    body: [[
                        {
                            alignment: 'center',
                            stack: [
                                { text: 'Trưởng Đơn vị', bold: true, fontSize: 10.5 },
                                { text: '(Ký, ghi rõ họ tên)', italics: true, fontSize: 9.8, margin: [0, 2, 0, 4] },
                                pdfImages.sig_mgr
                                    ? { image: 'sig_mgr', fit: [150, 62], alignment: 'center', margin: [0, 4, 0, 4] }
                                    : { text: ' ', margin: [0, 30, 0, 30] },
                                { text: displayMgrSigner, bold: true, fontSize: 10 }
                            ]
                        },
                        {
                            alignment: 'center',
                            stack: [
                                { text: 'Đánh giá viên', bold: true, fontSize: 10.5 },
                                { text: '(Ký, ghi rõ họ tên)', italics: true, fontSize: 9.8, margin: [0, 2, 0, 4] },
                                pdfImages.sig_eval
                                    ? { image: 'sig_eval', fit: [150, 62], alignment: 'center', margin: [0, 4, 0, 4] }
                                    : { text: ' ', margin: [0, 30, 0, 30] },
                                { text: displayEvalSigner, bold: true, fontSize: 10 }
                            ]
                        }
                    ]]
                },
                layout: 'noBorders',
                margin: [0, 10, 0, 8]
            }
        ]
    });

    // 7. QUY TẮC TÍNH ĐIỂM & XỬ LÝ VI PHẠM CHUẨN PL02
    content.push({
        unbreakable: true,
        margin: [0, 10, 0, 4],
        fontSize: 9.6,
        italics: true,
        lineHeight: 1.38,
        alignment: 'justify',
        stack: [
            { text: 'Quy tắc:', margin: [0, 0, 0, 2] },
            { text: 'Lỗi vi phạm được định nghĩa là những nội dung của tiêu chí không đúng với quy định của VAB trong từng thời kỳ. Tùy tình hình thực tế nội dung vi phạm, nhân sự đánh giá có thể lựa chọn một trong hai hình thức xử lý tại cột “Hình thức xử lý”:', margin: [0, 0, 0, 2] },
            { text: [{ text: '- ' }, { text: 'Nhắc nhở', bold: true }, { text: ': Nhân sự đánh giá chỉ nhắc nhở đơn vị khắc phục, không trừ điểm CLDV' }], margin: [10, 1, 0, 1] },
            { text: [{ text: '- ' }, { text: 'Trừ điểm CLDV', bold: true }, { text: ': Nhân sự thực hiện trừ điểm CLDV' }], margin: [10, 1, 0, 1] },
            { text: '- Nguyên tắc Trừ điểm CLDV:', margin: [10, 1, 0, 1] },
            { text: '+ Mỗi lỗi vi phạm bị trừ 01 điểm CLDV, không giới hạn điểm trừ ở mỗi nội dung vi phạm.', margin: [22, 1, 0, 1] },
            { text: '+ Đối với lỗi Cơ sở vật chất: Cùng 01 nội dung vi phạm nhưng xảy ra ở những khu vực khác nhau thì được tính là những lỗi vi phạm khác nhau (VD: Lỗi tường nhà bị ố vàng xảy ra ở sảnh giao dịch và phía trước Đơn vị thì được tính là 02 lỗi vi phạm)', margin: [22, 1, 0, 1] },
            {
                text: [
                    { text: '+ Đối với lỗi lặp lại lần thứ ' },
                    { text: 'n', bold: true },
                    { text: ' trong kỳ đánh giá, điểm trừ lần thứ ' },
                    { text: 'n', bold: true },
                    { text: ' được tính như sau: ' },
                    { text: '1*n', bold: true },
                    { text: ' (lỗi lặp lại là những lỗi cùng 01 nội dung vi phạm nhưng xảy ra tại các ngày/các khu vực/các Khách hàng khác nhau trong kỳ đánh giá).' }
                ],
                margin: [22, 1, 0, 1]
            },
            { text: `- Điểm đánh giá CLDV = ${pl02Sum.baseScore} – tổng điểm trừ CLDV.`, margin: [10, 1, 0, 0] }
        ]
    });

    // 8. PHỤ LỤC HÌNH ẢNH MINH CHỨNG PHÓNG TO (SANG TRANG MỚI VỚI HEADER/FOOTER CHUẨN PL02)
    if (showImages && showAppendix && appendixItems.length > 0) {
        content.push({
            text: `PHỤ LỤC HÌNH ẢNH MINH CHỨNG HIỆN TRƯỜNG CHI TIẾT (${appendixItems.length} ẢNH)`,
            pageBreak: 'before',
            alignment: 'center',
            bold: true,
            fontSize: 11.5,
            margin: [0, 0, 0, 3]
        });
        content.push({
            text: '(Hình ảnh phóng to giữ nguyên tỷ lệ gốc để Đơn vị đối chiếu vị trí và chi tiết cần khắc phục)',
            alignment: 'center',
            italics: true,
            fontSize: 9.2,
            margin: [0, 0, 0, 10]
        });

        const appRows = [];
        for (let i = 0; i < appendixItems.length; i += 2) {
            const makeCardCell = (item) => {
                if (!item) return { text: '', border: [false, false, false, false] };
                const cardStack = [
                    { text: item.header, bold: true, fontSize: 8.6, margin: [0, 0, 0, item.note ? 2 : 5] }
                ];
                if (item.note) {
                    cardStack.push({ text: item.note, italics: true, fontSize: 8.3, color: '#334155', margin: [0, 0, 0, 5] });
                }
                cardStack.push({ image: item.imgKey, fit: [232, 185], alignment: 'center' });
                return { stack: cardStack, margin: [4, 4, 4, 4] };
            };
            appRows.push([makeCardCell(appendixItems[i]), makeCardCell(appendixItems[i + 1])]);
        }

        content.push({
            table: {
                dontBreakRows: true,
                widths: ['50%', '50%'],
                body: appRows
            },
            layout: {
                hLineWidth: () => 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => '#cbd5e1',
                vLineColor: () => '#cbd5e1',
                paddingLeft: () => 4,
                paddingRight: () => 4,
                paddingTop: () => 4,
                paddingBottom: () => 4
            }
        });
    }

    const baseFilename = getStandardPdfBaseFilename(rawDvkd || 'Chua_co_don_vi', rawDate);

    return {
        info: {
            title: baseFilename,
            author: displayUser,
            subject: 'PL02 - Biên bản Đánh giá Chất lượng Dịch vụ trực tiếp — VietABank'
        },
        images: pdfImages,
        pageSize: 'A4',
        pageOrientation: 'portrait',
        pageMargins: [46, 76, 40, 46],
        defaultStyle: {
            font: 'VietSerif',
            fontSize: 10,
            lineHeight: 1.32,
            color: '#000000'
        },
        header: function(currentPage) {
            // Trang 1: Dùng Header trụ sở chính đầy đủ (giống header2.xml mẫu PL02)
            if (currentPage === 1) {
                if (pdfImages.hdr_banner) {
                    return {
                        margin: [46, 16, 40, 0],
                        stack: [{ image: 'hdr_banner', width: 509.28 }]
                    };
                }
                return {
                    stack: [
                        { text: 'NGÂN HÀNG TMCP VIỆT Á (VIETABANK)', bold: true, fontSize: 12, color: '#003380', alignment: 'center' },
                        { text: 'PL02: Biên bản đánh giá Chất lượng dịch vụ trực tiếp', italics: true, fontSize: 9, color: '#334155', alignment: 'center' }
                    ],
                    margin: [46, 18, 40, 0]
                };
            }
            // Trang 2 trở đi: Tiêu đề gọn PL02 bên trái + Logo VietABank bên phải (giống header1.xml mẫu PL02)
            return {
                margin: [46, 20, 40, 0],
                table: {
                    widths: ['*', 112],
                    body: [[
                        {
                            text: 'PL02: Biên bản đánh giá Chất lượng dịch vụ trực tiếp',
                            fontSize: 9.5,
                            color: '#1e293b',
                            margin: [0, 8, 0, 2]
                        },
                        pdfImages.hdr_logo
                            ? { image: 'hdr_logo', width: 102, alignment: 'right', margin: [0, 0, 0, 2] }
                            : { text: 'VIETABANK', bold: true, fontSize: 10, color: '#003380', alignment: 'right', margin: [0, 8, 0, 2] }
                    ]]
                },
                layout: {
                    hLineWidth: (i) => (i === 1 ? 0.5 : 0),
                    vLineWidth: () => 0,
                    hLineColor: () => '#94a3b8',
                    paddingLeft: () => 0,
                    paddingRight: () => 0,
                    paddingTop: () => 0,
                    paddingBottom: () => 3
                }
            };
        },
        footer: function(currentPage, pageCount) {
            // Chân trang chuẩn ISO 4 cột trên mọi trang (giống footer2.xml mẫu PL02)
            return {
                margin: [46, 8, 40, 0],
                table: {
                    widths: ['28%', '27%', '29%', '16%'],
                    body: [[
                        { text: 'Mã số: PL02/QT.QLCL.08', fontSize: 8.8 },
                        { text: 'Lần ban hành/sửa đổi: 05/00', fontSize: 8.8 },
                        { text: 'Ngày hiệu lực: … / … / …', fontSize: 8.8 },
                        { text: `Trang ${currentPage}/${pageCount}`, fontSize: 8.8, alignment: 'right' }
                    ]]
                },
                layout: {
                    hLineWidth: (i) => (i === 0 ? 0.6 : 0),
                    vLineWidth: () => 0,
                    hLineColor: () => '#000000',
                    paddingLeft: () => 0,
                    paddingRight: () => 0,
                    paddingTop: () => 4,
                    paddingBottom: () => 0
                }
            };
        },
        content
    };
}

function executeBrowserNativePrintFallback() {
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
    if (typeof window.print === 'function') {
        window.print();
    } else {
        showToast("Trình duyệt hiện tại không hỗ trợ in PDF. Vui lòng mở bằng Chrome hoặc Safari.");
    }
}

async function executePrint(opts) {
    if (_isGeneratingPdf) return;
    const options = (opts && typeof opts === 'object') ? opts : {};

    if (systemSettings && systemSettings.requireSignatureOnPrint && !options._skipSigCheck) {
        const hasAnySig = !!(signaturesData && (signaturesData.manager || signaturesData.evaluator));
        if (!hasAnySig) {
            if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);
            openConfirmActionModal(
                'Chưa có chữ ký điện tử',
                'Hệ thống đang bật tùy chọn yêu cầu ký xác nhận trước khi xuất biên bản, nhưng hiện <b>cả Trưởng ĐVKD và Cán bộ đánh giá đều chưa ký</b>.<br><br>Bạn vẫn muốn tiếp tục xuất PDF không?',
                () => executePrint(Object.assign({}, options, { _skipSigCheck: true })),
                '#d97706',
                'Vẫn xuất PDF'
            );
            return;
        }
    }

    if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);

    const inputDvkd = document.getElementById('inp_dvkd')?.value.trim() || "Chua_co_don_vi";
    const inputDate = document.getElementById('inp_date')?.value || "";
    const baseName = getStandardPdfBaseFilename(inputDvkd, inputDate);
    const filename = `${baseName}.pdf`;
    document.title = baseName;

    if (typeof setReportSignMode === 'function') {
        setReportSignMode('clean', true);
    }

    _isGeneratingPdf = true;
    const printBtns = document.querySelectorAll('#btn_topbar_export_pdf, #btn_confirm_export_pdf, #btn_share_pdf_native, #a4_bottom_cta_bar .a4-bottom-btn.primary');
    printBtns.forEach(b => { b.disabled = true; b.style.opacity = '0.7'; });
    showToast("Đang tạo file PDF chuẩn A4...");

    try {
        const pdfLib = await ensureUnifiedPdfEngineLoaded();
        const docDef = await buildCldvPdfDocDefinition();

        const blob = await new Promise((resolve, reject) => {
            let settled = false;
            const timeoutId = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    reject(new Error('PDF generation timed out after 25s'));
                }
            }, 25000);
            try {
                pdfLib.createPdf(docDef).getBlob((b) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeoutId);
                    if (b) resolve(b);
                    else reject(new Error('Empty PDF blob'));
                });
            } catch (e) {
                if (!settled) {
                    settled = true;
                    clearTimeout(timeoutId);
                    reject(e);
                }
            }
        });

        let handledByShare = false;
        if (options.preferShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
            try {
                const pdfFile = new File([blob], filename, { type: 'application/pdf' });
                if (!navigator.canShare || navigator.canShare({ files: [pdfFile] })) {
                    await navigator.share({ files: [pdfFile], title: baseName });
                    handledByShare = true;
                    appendAuditLog(`Chia sẻ file PDF chuẩn A4 [${inputDvkd}] (${filename})`);
                    showToast(`Đã mở chia sẻ file PDF: ${filename}`);
                }
            } catch (shareErr) {
                if (shareErr && shareErr.name === 'AbortError') {
                    handledByShare = true;
                    showToast("Đã hủy chia sẻ file PDF.");
                } else {
                    console.warn('Native PDF share fallback to download:', shareErr);
                }
            }
        }

        if (!handledByShare) {
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 60000);

            appendAuditLog(`Xuất file PDF chuẩn A4 [${inputDvkd}] (${filename})`);
            showToast(`Đã tải xuống file PDF: ${filename}`);
        }
    } catch (err) {
        console.warn('Unified PDF export fallback to native print:', err);
        appendAuditLog(`Xuất PDF (chế độ dự phòng trình duyệt) [${inputDvkd}]`);
        showToast("Đang chuyển sang chế độ in của trình duyệt...");
        executeBrowserNativePrintFallback();
    } finally {
        _isGeneratingPdf = false;
        printBtns.forEach(b => { b.disabled = false; b.style.opacity = ''; });
    }
}

// Đóng Popover Tùy chọn trên thanh Xem trước A4 khi chạm ra ngoài
document.addEventListener('click', function(ev) {
    const pop = document.getElementById('preview_options_bar');
    if (!pop || !pop.classList.contains('open')) return;
    if (!ev.target.closest('#preview_options_bar, .a4-popover-anchor, #btn_topbar_export_pdf, #btn_fab_finish_export, #btn_stage_complete_next, #btn_stage_skip_next')) {
        if (typeof toggleMobilePreviewOptions === 'function') toggleMobilePreviewOptions(false);
    }
});


