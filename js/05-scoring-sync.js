// =========================================================================
// 05-scoring-sync.js: Chấm điểm tiêu chí, Tính điểm, Đồng bộ Inline <-> Tab 6, Nháp & Giỏ ĐVKD
// =========================================================================

// === TIỆN ÍCH ESCAPE AN TOÀN CHO THUỘC TÍNH ONCLICK (CHỐNG XSS / VỠ DẤU NHÁY) ===
function escJsInAttr(str) {
    return String(str ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// === TIỆN ÍCH CLONE SÂU DỮ LIỆU PHIẾU (CHỐNG GHI ĐÈ THAM CHIẾU TRONG GIỎ HỒ SƠ) ===
function deepCloneAuditData(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    try {
        if (typeof structuredClone === 'function') {
            return structuredClone(obj);
        }
    } catch (e) {}
    try {
        return JSON.parse(JSON.stringify(obj));
    } catch (e2) {
        return obj;
    }
}

function isCriterionNAValue(val) {
    return val === 'K.Áp dụng' || val === 'Không có' || val === 'Không áp dụng';
}

// Tự động hẹn lưu nháp khi người dùng chỉnh sửa ĐVKD / Ngày / Cán bộ ở ngăn kéo Workspace
if (typeof window !== 'undefined' && typeof window.updateUnitSummaryBar === 'function' && !window.updateUnitSummaryBar._draftWrapped) {
    const _origUpdateUnitSummaryBar = window.updateUnitSummaryBar;
    const _wrappedUpdateUnitSummaryBar = function() {
        const res = _origUpdateUnitSummaryBar.apply(this, arguments);
        if (typeof isRestoringDraft !== 'undefined' && !isRestoringDraft && typeof isAuditSessionActive !== 'undefined' && isAuditSessionActive) {
            if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(300);
        }
        return res;
    };
    _wrappedUpdateUnitSummaryBar._draftWrapped = true;
    window.updateUnitSummaryBar = _wrappedUpdateUnitSummaryBar;
}

// === KIỂM TRA LOGIC KHU VỰC CÓ ĐƯỢC ĐÁNH GIÁ HAY BỎ QUA ===
function isCriteriaSectionActive(rowId) {
    if (!rowId) return true;
    const secKey = getSecKeyForCriterionId(rowId);
    const zMatch = String(secKey).match(/^sec([1-5])$/);
    if (zMatch && typeof isZoneActiveForCurrentUser === 'function' && !isZoneActiveForCurrentUser(parseInt(zMatch[1], 10))) {
        return false;
    }
    const stEl = document.getElementById(`${secKey}_eval_status`);
    return !stEl || stEl.value === 'Yes';
}

function getActiveErrorList() {
    const isCsvcEval = !document.getElementById('csvc_eval_status') || document.getElementById('csvc_eval_status').value === 'Yes';
    if (!isCsvcEval) return [];
    return errorList.filter(e => !e.linkedCriteriaId || isCriteriaSectionActive(e.linkedCriteriaId));
}

function generateSmartEvaluatorSummary(silent = false) {
    const dvkd = document.getElementById('inp_dvkd')?.value.trim() || 'Đơn vị';
    const m = calculateScoreMetrics();
    const activeErrs = getActiveErrorList();
    const isStaffEval = (Array.isArray(staffList) && staffList.length > 0)
        || document.getElementById('staff_eval_status')?.value === 'Yes';
    const activeStaff = isStaffEval ? staffList : [];

    let text = `Qua kiểm tra thực tế Chất lượng dịch vụ tại ${dvkd}, `;

    if (activeErrs.length === 0 && activeStaff.length === 0) {
        text += `toàn bộ các hạng mục kiểm tra đều Đạt quy chuẩn. Đơn vị duy trì rất tốt quy chuẩn nhận diện thương hiệu, không gian giao dịch 5S sạch sẽ, gọn gàng và tác phong CBNV chuyên nghiệp. Đề nghị Đơn vị tiếp tục phát huy.`;
    } else {
        const parts = [];
        if (activeErrs.length > 0) parts.push(`${activeErrs.length} tồn tại về CSVC/Nhận diện & 5S`);
        if (activeStaff.length > 0) parts.push(`${activeStaff.length} ghi nhận về diện mạo/tác phong nhân sự`);
        const detailParts = [];
        if (m.totalDeductPoints > 0) detailParts.push(`trừ ${m.totalDeductPoints} điểm CLDV`);
        if (m.failRemindCount > 0) detailParts.push(`nhắc nhở ${m.failRemindCount} mục`);
        if (m.followUpCount > 0) detailParts.push(`theo dõi ${m.followUpCount} mục`);
        const detailStr = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : '';
        text += `ghi nhận ${parts.join(' và ')}${detailStr}. Đề nghị Lãnh đạo Đơn vị chỉ đạo khắc phục dứt điểm các hạng mục đã nêu trong biên bản đúng thời hạn cam kết.`;
    }
    const evalEl = document.getElementById('inp_evaluator');
    if (evalEl) evalEl.value = text;
    saveDraft();
    if (!silent) showToast("✨ Đã tự động tổng hợp nhận xét dựa trên kết quả chấm!");
}

function generateDefaultManagerResponse(silent = false) {
    const text = `Đơn vị thống nhất với các nội dung ghi nhận của Cán bộ đánh giá trong biên bản; cam kết chấn chỉnh và khắc phục dứt điểm các tồn tại đúng thời hạn quy định.`;
    const mgrEl = document.getElementById('inp_manager');
    if (mgrEl) mgrEl.value = text;
    saveDraft();
    if (!silent) showToast("✔ Đã điền mẫu cam kết phản hồi của ĐVKD!");
}

function toggleSectionState(key, isYes, skipSave) {
    const c = document.getElementById(`${key}_container`);
    const bY = document.getElementById(`btn_${key}_yes`);
    const bN = document.getElementById(`btn_${key}_no`);
    const hI = document.getElementById(`${key}_eval_status`);
    const rB = document.getElementById(`${key}_reason`);
    if (!c || !bY || !bN || !hI || !rB) return;

    const keepModalStaffVisible = (key === 'staff' && typeof c.closest === 'function' && !!c.closest('#staffSheetModal'));

    if (isYes) {
        c.style.display = 'block';
        rB.style.display = 'none';
        bY.className = 'btn-sec-toggle active-yes';
        bN.className = 'btn-sec-toggle';
        hI.value = 'Yes';
    } else {
        c.style.display = keepModalStaffVisible ? 'block' : 'none';
        rB.style.display = 'block';
        bY.className = 'btn-sec-toggle';
        bN.className = 'btn-sec-toggle active-no';
        hI.value = 'No';
    }
    renderErrors();
    countFail();
    if (!skipSave) saveDraft();
}

function setStaffMode(mode) {
    document.getElementById('st_type_val').value = mode;
    const btnInd = document.getElementById('btn_st_mode_ind');
    const btnGrp = document.getElementById('btn_st_mode_grp');
    if (btnInd) btnInd.classList.toggle('active', mode === 'individual');
    if (btnGrp) btnGrp.classList.toggle('active', mode === 'group');
    document.getElementById('staff_individual_inputs').style.display = (mode === 'individual') ? 'grid' : 'none';
    document.getElementById('staff_group_inputs').style.display = (mode === 'individual') ? 'none' : 'grid';
}

function toggleStaffLevelDetail() {
    const lvType = document.getElementById('st_level_type').value;
    document.getElementById('st_level_point').style.display = (lvType === 'Ghi nhận trừ điểm tuân thủ') ? 'inline-block' : 'none';
    document.getElementById('st_level_remind').style.display = (lvType === 'Nhắc nhở (không trừ điểm)') ? 'inline-block' : 'none';
}

function previewStaffStagedFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    compressImage(file, 1000, 0.72, function(res) {
        if (!res) return;
        stagedStaffImage = res;
        const prevDiv = document.getElementById('st_edit_img_preview');
        if (prevDiv) {
            prevDiv.style.display = 'inline-block';
            prevDiv.innerHTML = `<div class="inline-thumb-wrap" style="width:42px;height:42px;"><img src="${stagedStaffImage}" onclick="openReportImageLightbox(this.src, 'Ảnh nhân sự')"><button type="button" class="inline-thumb-del" onclick="stagedStaffImage=null; document.getElementById('st_edit_img_preview').style.display='none'; document.getElementById('st_img').value=''; if(document.getElementById('st_img_cam')) document.getElementById('st_img_cam').value='';">×</button></div>`;
        }
    });
    event.target.value = "";
}

async function handleManualErrorImgSelect(event) {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length === 0) return;
    const newImgs = [];
    for (const f of files) {
        const res = await new Promise(resolve => compressImage(f, 1000, 0.72, resolve, true));
        if (res) newImgs.push(res);
    }
    if (newImgs.length === 0) return;
    stagedErrorImages = (stagedErrorImages || []).concat(newImgs);
    stagedErrorOrigImgs = (stagedErrorOrigImgs || []).concat(newImgs);
    newImgs.forEach(() => (stagedErrorImgTags = stagedErrorImgTags || []).push('Trước KP'));
    renderStagedErrorImages();
    showToast(`📷 Đã thêm ${newImgs.length} ảnh minh chứng!`);
}

function toggleErrDetail() {
    let type = document.getElementById('err_type').value;
    document.getElementById('err_detail_point_container').style.display = (type === 'Ghi nhận trừ điểm tuân thủ') ? 'block' : 'none';
    document.getElementById('err_detail_remind_container').style.display = (type === 'Nhắc nhở (không trừ điểm)') ? 'block' : 'none';
}

function toggleDateInput() {
    let type = document.getElementById('err_date_type').value;
    document.getElementById('err_date').style.display = (type === 'date') ? 'block' : 'none';
    document.getElementById('err_date_text').style.display = (type === 'Khác') ? 'block' : 'none';
}

function extractCriteriaItemName(rowId, labelEl, stripNumberPrefix = false) {
    let result = '';
    if (rowId === '3_1_6') {
        const checkedSubs = Array.from(document.querySelectorAll('.sub-check-3_1_6:checked')).map(cb => cb.value.split(' (')[0]);
        if (checkedSubs.length > 0) {
            result = `6. Sắp xếp mặt bàn quầy giao dịch (${checkedSubs.join(', ')})`;
        } else {
            result = '6. Sắp xếp mặt bàn quầy giao dịch';
        }
    } else if (!labelEl) {
        result = 'Hạng mục ' + rowId.replace(/_/g, '.');
    } else {
        let clone = labelEl.cloneNode(true);
        clone.querySelectorAll('.sub-list-items, .sub-list-req').forEach(el => el.remove());
        let fullText = (clone.innerText || '').replace(/\s+/g, ' ').trim();
        let colonIdx = fullText.indexOf(':');
        result = colonIdx > 0 ? fullText.substring(0, colonIdx).trim() : fullText;
    }
    if (stripNumberPrefix) {
        return result.replace(/^\d+\.\s*/, '').trim();
    }
    return result;
}

function getCriteriaStandardRequirement(rowId) {
    if (!rowId) return '';
    if (rowId === '3_1_6') {
        const checkedSubs = Array.from(document.querySelectorAll('.sub-check-3_1_6:checked')).map(cb => cb.value);
        if (checkedSubs.length > 0) {
            return `Vị trí chuẩn trên mặt quầy: ${checkedSubs.join('; ')}. Tất cả sạch sẽ, không dán giấy stick/note.`;
        }
        return 'Các vật dụng trên mặt bàn quầy GDV (biển số quầy, máy tính, máy đếm tiền, kệ LS, khay tờ rơi, bình hoa, rổ dấu...) phải đặt đúng sơ đồ vị trí quy chuẩn, sạch sẽ, không dán giấy stick/note.';
    }
    const specBox = document.getElementById('spec_box_' + rowId);
    if (specBox) {
        return (specBox.innerText || '').replace(/\s+/g, ' ').trim();
    }
    const lblEl = document.getElementById('lbl_' + rowId);
    if (lblEl) {
        const parts = splitLabelSpec(lblEl.innerHTML);
        const tmp = document.createElement('div');
        tmp.innerHTML = parts.specDetail || '';
        return (tmp.innerText || '').replace(/\s+/g, ' ').trim();
    }
    return '';
}

function getAreaTitleForCriteria(rowId) {
    if (!rowId) return 'Hạng mục kiểm tra chung';
    if (rowId.startsWith('1_')) return 'Khu vực Tiền sảnh & Bảo vệ';
    if (rowId.startsWith('2_1_')) return 'Không gian chung sảnh KH';
    if (rowId.startsWith('2_2_')) return 'Trang thiết bị & Ấn phẩm sảnh KH';
    if (rowId.startsWith('3_1_')) return 'Khu vực Quầy giao dịch';
    if (rowId.startsWith('3_2_')) return 'Diện mạo & Tác phong giao dịch';
    if (rowId.startsWith('4_')) return 'Khu vực phụ trợ (NVS, Phòng họp, Kho, Máy chủ...)';
    if (rowId.startsWith('5_')) return 'Chuyên đề kiểm tra trong kỳ';
    const secKey = getSecKeyForCriterionId(rowId);
    const secMap = {
        sec1: 'Khu vực Tiền sảnh & Bảo vệ',
        sec2: 'Không gian chung & Tiếp đón KH',
        sec3: 'Khu vực Quầy giao dịch & Tác phong',
        sec4: 'Khu vực phụ trợ (NVS, Phòng họp, Kho, Máy chủ...)',
        sec5: 'Chuyên đề kiểm tra trong kỳ'
    };
    return secMap[secKey] || 'Hạng mục kiểm tra';
}

const DEFAULT_SOL_FAIL = 'Đơn vị chủ động khắc phục theo đúng quy chuẩn.';
const DEFAULT_SOL_LEGACY = 'Đơn vị chủ động khắc phục theo quy định.';
const DEFAULT_SOL_PENDING = 'Đơn vị đã báo/chủ động phối hợp xử lý, tiếp tục theo dõi tiến độ.';

function setRate(id, value, btn, silentSheet = false) {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền chấm điểm!");
        return;
    }
    const sEl = document.getElementById('s_' + id);
    if (!sEl) return;
    const prevVal = sEl.value || 'Đạt';
    sEl.value = value;
    const rowBox = document.getElementById('row_box_' + id);
    if (btn && btn.parentElement) {
        btn.parentElement.querySelectorAll('.btn-eval').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    } else if (rowBox) {
        rowBox.querySelectorAll('.btn-eval').forEach(b => b.classList.remove('active'));
        const selClass = value === 'Đạt' ? '.pass'
            : (value === 'Đang khắc phục' ? '.pending'
            : (value === 'Không đạt' ? '.fail'
            : (isCriterionNAValue(value) ? '.na' : '')));
        if (selClass) {
            const targetBtn = rowBox.querySelector('.btn-eval' + selClass);
            if (targetBtn) targetBtn.classList.add('active');
        }
    }

    verifiedCriteriaMap[id] = true;
    if (rowBox) {
        rowBox.classList.add('is-verified-row');
        rowBox.classList.remove('is-unchecked-row');
    }

    const isIssue = (value === 'Không đạt' || value === 'Đang khắc phục');
    if (rowBox) rowBox.classList.toggle('is-issue-row', isIssue);

    let failSub = document.getElementById('fail_sub_' + id);
    if (failSub) {
        failSub.style.display = isIssue ? 'flex' : 'none';
        failSub.classList.toggle('pending-mode', value === 'Đang khắc phục');
    }

    let subPicker = document.getElementById('sub_picker_' + id);
    if (subPicker) subPicker.style.display = isIssue ? 'block' : 'none';

    const itype = document.getElementById('itype_' + id);
    const isol = document.getElementById('isol_' + id);
    const idtype = document.getElementById('idtype_' + id);
    const idate = document.getElementById('idate_' + id);

    if (isIssue) {
        if (value === 'Không đạt' && prevVal !== 'Không đạt') {
            if (itype && itype.value === 'Theo dõi') {
                itype.value = 'Ghi nhận trừ điểm tuân thủ';
            }
            if (isol && (isol.value.trim() === '' || isol.value.trim() === DEFAULT_SOL_PENDING)) {
                isol.value = DEFAULT_SOL_FAIL;
            }
            if (idtype && prevVal === 'Đang khắc phục' && idtype.value === 'Cần phối hợp Phòng ban liên quan') {
                idtype.value = 'date';
            }
            if (idtype && idtype.value === 'date' && idate && !idate.value) {
                idate.value = getOffsetDateISO(systemSettings.defaultDeadlineDays ?? 7);
            }

            onInlineTypeChange(id, true);
            onInlineDateTypeChange(id, true);
        } else if (value === 'Đang khắc phục' && prevVal !== 'Đang khắc phục') {
            if (itype) {
                itype.value = 'Theo dõi';
            }
            if (isol && (isol.value.trim() === '' || isol.value.trim() === DEFAULT_SOL_FAIL || isol.value.trim() === DEFAULT_SOL_LEGACY)) {
                isol.value = DEFAULT_SOL_PENDING;
            }
            if (idtype && idtype.value === 'date' && (!idate || !idate.value)) {
                idtype.value = 'Cần phối hợp Phòng ban liên quan';
            }
            onInlineTypeChange(id, true);
            onInlineDateTypeChange(id, true);
        }
        syncInlineRowToErrorList(id);
    } else {
        if (isol && (isol.value.trim() === DEFAULT_SOL_PENDING || isol.value.trim() === DEFAULT_SOL_LEGACY)) {
            isol.value = DEFAULT_SOL_FAIL;
        }
        if (itype && itype.value === 'Theo dõi') {
            itype.value = 'Ghi nhận trừ điểm tuân thủ';
            onInlineTypeChange(id, true);
        }
        if (idtype && idtype.value === 'Cần phối hợp Phòng ban liên quan') {
            idtype.value = 'date';
            onInlineDateTypeChange(id, true);
        }
        removeInlineRowFromErrorList(id);
    }

    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    if (typeof syncRowIssueSummaryPill === 'function') syncRowIssueSummaryPill(id);
    countFail();
    scheduleSaveDraft(350);
    if (isFilterIssuesOnly || isFilterUnverifiedOnly || currentSearchQuery) applyFilterIssuesView();
    if (!isRestoringDraft && !silentSheet && isIssue && typeof openIssueBottomSheet === 'function') {
        openIssueBottomSheet(id, value, false);
    }
}

function onInlineTypeChange(id, skipSync) {
    const typeEl = document.getElementById('itype_' + id);
    const ptEl = document.getElementById('ipt_' + id);
    const rmdEl = document.getElementById('irmd_' + id);
    const isol = document.getElementById('isol_' + id);
    const idtype = document.getElementById('idtype_' + id);
    if (!typeEl || !ptEl || !rmdEl) return;

    ptEl.style.display = (typeEl.value === 'Ghi nhận trừ điểm tuân thủ') ? 'inline-block' : 'none';
    rmdEl.style.display = (typeEl.value === 'Nhắc nhở (không trừ điểm)') ? 'inline-block' : 'none';

    if (!skipSync && isol) {
        if (typeEl.value === 'Theo dõi' && (isol.value.trim() === DEFAULT_SOL_FAIL || isol.value.trim() === DEFAULT_SOL_LEGACY)) {
            isol.value = DEFAULT_SOL_PENDING;
        } else if (typeEl.value !== 'Theo dõi' && isol.value.trim() === DEFAULT_SOL_PENDING) {
            isol.value = DEFAULT_SOL_FAIL;
            if (idtype && idtype.value === 'Cần phối hợp Phòng ban liên quan') {
                idtype.value = 'date';
                onInlineDateTypeChange(id, true);
            }
        }
    }

    if (!skipSync) onInlineIssueChange(id);
}

function onInlineDateTypeChange(id, skipSync) {
    const dtEl = document.getElementById('idtype_' + id);
    const dInput = document.getElementById('idate_' + id);
    const dlPills = document.getElementById('dl_pills_' + id);
    if (!dtEl || !dInput) return;
    const isDateMode = (dtEl.value === 'date');
    dInput.style.display = isDateMode ? 'inline-block' : 'none';
    if (dlPills) dlPills.style.display = isDateMode ? 'inline-flex' : 'none';
    if (!skipSync) onInlineIssueChange(id);
}

async function handleInlineImgUpload(id, event) {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length === 0) return;
    if (!inlineCriteriaImages[id]) inlineCriteriaImages[id] = [];
    if (!inlineCriteriaOrigImages[id]) inlineCriteriaOrigImages[id] = [];
    if (!inlineCriteriaImgTags[id]) inlineCriteriaImgTags[id] = [];

    const dtType = document.getElementById('idtype_' + id)?.value || '';
    const added = [];
    for (const f of files) {
        const res = await new Promise(resolve => compressImage(f, 1000, 0.72, resolve, true));
        if (res) {
            const tag = (dtType === 'Khắc phục ngay trong ngày' && (inlineCriteriaImages[id].length + added.length) > 0) ? 'Sau KP' : 'Trước KP';
            added.push({ src: res, tag });
        }
    }
    if (added.length === 0) return;
    added.forEach(item => {
        inlineCriteriaImages[id].push(item.src);
        inlineCriteriaOrigImages[id].push(item.src);
        inlineCriteriaImgTags[id].push(item.tag);
    });
    renderInlineThumbs(id);
    onInlineIssueChange(id);
    showToast(`📷 Đã đính kèm ${added.length} ảnh (chạm nhãn để đổi Trước/Sau KP, chạm ảnh để vẽ)`);
}

function toggleInlineImgTag(id, idx) {
    if (!inlineCriteriaImgTags[id]) inlineCriteriaImgTags[id] = [];
    const cur = inlineCriteriaImgTags[id][idx] || 'Trước KP';
    inlineCriteriaImgTags[id][idx] = (cur === 'Trước KP') ? 'Sau KP' : 'Trước KP';
    renderInlineThumbs(id);
    if (typeof activeSheetCritId !== 'undefined' && activeSheetCritId === id) {
        if (typeof renderSheetThumbs === 'function') renderSheetThumbs(id);
        return;
    }
    onInlineIssueChange(id);
}

function removeInlineThumb(id, idx) {
    if (!inlineCriteriaImages[id]) return;
    inlineCriteriaImages[id].splice(idx, 1);
    if (inlineCriteriaOrigImages[id]) inlineCriteriaOrigImages[id].splice(idx, 1);
    if (inlineCriteriaImgTags[id]) inlineCriteriaImgTags[id].splice(idx, 1);
    renderInlineThumbs(id);
    if (typeof activeSheetCritId !== 'undefined' && activeSheetCritId === id) {
        if (typeof renderSheetThumbs === 'function') renderSheetThumbs(id);
        return;
    }
    onInlineIssueChange(id);
}

function renderInlineThumbs(id) {
    const imgs = inlineCriteriaImages[id] || [];
    const tags = inlineCriteriaImgTags[id] || [];
    const cntEl = document.getElementById('icam_cnt_' + id);
    const thumbsEl = document.getElementById('ithumbs_' + id);
    const safeId = escJsInAttr(id);
    if (cntEl) cntEl.innerText = imgs.length;
    if (thumbsEl) {
        thumbsEl.innerHTML = imgs.map((src, i) => {
            const tag = tags[i] || 'Trước KP';
            const isAfter = tag === 'Sau KP';
            return `
            <div class="inline-thumb-wrap" title="Chạm vào ảnh để vẽ khoanh đỏ vị trí lỗi">
                <img src="${src}" onclick="openAnnotatorModal('inline', '${safeId}', ${i})">
                <button type="button" class="inline-thumb-tag ${isAfter ? 'after' : ''}" onclick="toggleInlineImgTag('${safeId}', ${i})" title="Chạm để đổi nhãn Trước KP / Sau KP">${escapeHtml(tag)}</button>
                <button type="button" class="inline-thumb-edit" onclick="openAnnotatorModal('inline', '${safeId}', ${i})">🖍️ Vẽ</button>
                <button type="button" class="inline-thumb-del" onclick="removeInlineThumb('${safeId}', ${i})">×</button>
            </div>
        `}).join('');
    }
    if (typeof syncRowIssueSummaryPill === 'function') syncRowIssueSummaryPill(id);
    if (typeof activeSheetCritId !== 'undefined' && activeSheetCritId === id && typeof sheetRenderThumbs === 'function') sheetRenderThumbs();
}

function onInlineIssueChange(id, useDebounce = false) {
    syncInlineRowToErrorList(id);
    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    if (typeof syncRowIssueSummaryPill === 'function') syncRowIssueSummaryPill(id);
    countFail();
    scheduleSaveDraft(useDebounce ? 400 : 350);
}

function syncInlineRowToErrorList(id) {
    const val = document.getElementById('s_' + id) ? document.getElementById('s_' + id).value : 'Đạt';
    if (val !== 'Không đạt' && val !== 'Đang khắc phục') {
        removeInlineRowFromErrorList(id);
        return;
    }

    const labelEl = document.getElementById('lbl_' + id);
    const cleanItemName = extractCriteriaItemName(id, labelEl, true);
    const areaTitle = getAreaTitleForCriteria(id);
    const stdReqText = getCriteriaStandardRequirement(id);
    const noteVal = (document.getElementById('inote_' + id)?.value || '').trim();
    const solVal = (document.getElementById('isol_' + id)?.value || '').trim();
    const typeVal = document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ';

    let detailVal = '';
    if (typeVal === 'Ghi nhận trừ điểm tuân thủ') {
        detailVal = document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm';
    } else if (typeVal === 'Nhắc nhở (không trừ điểm)') {
        detailVal = document.getElementById('irmd_' + id)?.value || 'Lần 1';
    }

    const dtType = document.getElementById('idtype_' + id)?.value || 'date';
    let dateFormatted = '';
    if (dtType === 'date') {
        const rawD = document.getElementById('idate_' + id)?.value || '';
        dateFormatted = rawD ? rawD.split('-').reverse().join('/') : '';
    } else {
        dateFormatted = dtType;
    }

    const actualNote = noteVal || (val === 'Đang khắc phục' ? 'Đang trong quá trình xử lý / khắc phục' : 'Chưa đảm bảo theo quy chuẩn hiện hành');
    const fullDesc = `[${areaTitle}] ${cleanItemName}: ${actualNote}`;
    const imgs = inlineCriteriaImages[id] ? [...inlineCriteriaImages[id]] : [];
    const imgTags = inlineCriteriaImgTags[id] ? [...inlineCriteriaImgTags[id]] : [];

    const errObj = {
        desc: fullDesc,
        areaTitle: areaTitle,
        itemTitle: cleanItemName,
        actualIssue: actualNote,
        stdSpec: stdReqText,
        evalState: val,
        solution: solVal || 'Đơn vị chủ động khắc phục theo đúng quy chuẩn.',
        type: typeVal,
        detail: detailVal,
        date: dateFormatted,
        imgs: imgs,
        imgTags: imgTags,
        linkedCriteriaId: id
    };

    const existingIdx = errorList.findIndex(e => e.linkedCriteriaId === id);
    if (existingIdx >= 0) {
        errorList[existingIdx] = errObj;
    } else {
        errorList.push(errObj);
    }
    renderErrors();
}

function removeInlineRowFromErrorList(id) {
    const idx = errorList.findIndex(e => e.linkedCriteriaId === id);
    if (idx >= 0) {
        errorList.splice(idx, 1);
        renderErrors();
    }
    if (id && (inlineCriteriaImages[id] || inlineCriteriaOrigImages[id] || inlineCriteriaImgTags[id])) {
        delete inlineCriteriaImages[id];
        delete inlineCriteriaOrigImages[id];
        delete inlineCriteriaImgTags[id];
        renderInlineThumbs(id);
    }
}

// === TÍNH ĐIỂM TUÂN THỦ CHUẨN LOGIC (HỖ TRỢ THANG ĐIỂM ĐỘNG) ===
function calculateScoreMetrics() {
    let totalApplicable = 0;
    let totalNA = 0;
    let passedCount = 0;
    let totalFail = 0;
    let pendingCount = 0;

    let csvcDeductPoints = 0;
    let failDeductCount = 0;
    let failRemindCount = 0;
    let followUpCount = 0;

    const activeErrList = getActiveErrorList();
    activeErrList.forEach(err => {
        if (err.type === 'Ghi nhận trừ điểm tuân thủ') {
            failDeductCount++;
            if (err.detail) {
                const match = err.detail.match(/(\d+)/);
                if (match) csvcDeductPoints += parseInt(match[1], 10);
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
    const isStaffEval = (Array.isArray(staffList) && staffList.length > 0)
        || !!(document.getElementById('staff_eval_status') && document.getElementById('staff_eval_status').value === 'Yes');
    if (isStaffEval) {
        staffList.forEach(st => {
            if (st.levelType === 'Ghi nhận trừ điểm tuân thủ') {
                staffDeductCount++;
                failDeductCount++;
                if (st.levelDetail) {
                    const mPt = st.levelDetail.match(/(\d+)/);
                    if (mPt) staffDeductPoints += parseInt(mPt[1], 10);
                }
            } else if (st.levelType === 'Nhắc nhở (không trừ điểm)') {
                staffRemindCount++;
                failRemindCount++;
            } else {
                followUpCount++;
            }
        });
    }

    const secStats = [];
    const secNames = [
        "1. Khu vực Tiền sảnh & Bảo vệ",
        "2. Không gian chung & Tiếp đón Khách hàng",
        "3. Khu vực Quầy giao dịch & Diện mạo tác phong",
        "4. Khu vực phụ trợ (NVS, Phòng họp, Phòng máy chủ, Kho...)",
        "5. Kiểm tra theo Chuyên đề trong kỳ"
    ];
    let totalActiveRows = 0;
    let verifiedCount = 0;

    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach((secId, idx) => {
        if (typeof isZoneActiveForCurrentUser === 'function' && !isZoneActiveForCurrentUser(idx + 1)) {
            return;
        }
        const stEl = document.getElementById(`${secId}_eval_status`);
        const reasonVal = document.getElementById(`${secId}_reason`)?.value || '';
        if (!stEl || stEl.value !== 'Yes') {
            secStats.push({
                name: secNames[idx],
                evaluated: false,
                reason: reasonVal,
                total: 0, pass: 0, pending: 0, fail: 0, na: 0,
                issueNames: []
            });
            return;
        }
        const container = document.getElementById(`${secId}_container`);
        if (!container) return;

        let secIssueCount = 0;
        let secTotalCount = 0;
        let sPass = 0, sPend = 0, sFail = 0, sNA = 0;
        let issueNames = [];

        container.querySelectorAll('.val-storage').forEach(el => {
            const val = el.value;
            const rowId = el.getAttribute('data-id') || el.id.replace('s_', '');
            const lblEl = document.getElementById('lbl_' + rowId);
            totalActiveRows++;
            if (verifiedCriteriaMap[rowId]) verifiedCount++;
            if (isCriterionNAValue(val)) {
                totalNA++;
                sNA++;
            } else {
                totalApplicable++;
                secTotalCount++;
                if (val === 'Đạt') {
                    passedCount++;
                    sPass++;
                } else if (val === 'Đang khắc phục') {
                    pendingCount++;
                    secIssueCount++;
                    sPend++;
                    issueNames.push(extractCriteriaItemName(rowId, lblEl, true));
                } else if (val === 'Không đạt') {
                    totalFail++;
                    secIssueCount++;
                    sFail++;
                    issueNames.push(extractCriteriaItemName(rowId, lblEl, true));
                }
            }
        });

        secStats.push({
            name: secNames[idx],
            evaluated: true,
            reason: '',
            total: secTotalCount,
            pass: sPass,
            pending: sPend,
            fail: sFail,
            na: sNA,
            issueNames: issueNames
        });
    });

    const activeErrCount = Math.max(totalFail + pendingCount, activeErrList.length);
    const activeStaffCount = isStaffEval ? staffList.length : 0;
    const totalIssues = activeErrCount + activeStaffCount;

    const badge8 = document.getElementById('tab_badge_8');
    if (badge8) {
        const totalExtra = activeStaffCount + activeErrList.length;
        badge8.innerText = totalExtra;
        badge8.classList.toggle('has-fail', totalExtra > 0);
    }

    const baseScore = systemSettings.baseScore || 100;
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
        totalApplicable,
        totalNA,
        totalActiveRows,
        verifiedCount,
        passedCount,
        failDeductCount,
        failRemindCount,
        followUpCount,
        staffDeductPoints,
        staffDeductCount,
        staffRemindCount,
        activeErrCount,
        activeStaffCount,
        totalIssues,
        totalFail,
        pendingCount,
        totalDeductPoints,
        remainingScore,
        complianceRate,
        rankLabel,
        secStats
    };
}

function updateStaffCountBadge() {
    const badge = document.getElementById('ws_staff_count_badge');
    if (!badge) return;
    const cnt = Array.isArray(staffList) ? staffList.length : 0;
    badge.innerText = cnt;
    badge.style.display = cnt > 0 ? 'inline-flex' : 'none';
}

function syncFilterPillsActiveState() {
    const btnAll = document.getElementById('btn_filter_all');
    const btnUnv = document.getElementById('btn_filter_unverified');
    const btnIss = document.getElementById('btn_filter_issues');
    const isAllActive = !isFilterIssuesOnly && !isFilterUnverifiedOnly;
    if (btnAll) btnAll.classList.toggle('active', isAllActive);
    if (btnUnv) {
        btnUnv.classList.toggle('active', !!isFilterUnverifiedOnly);
        btnUnv.classList.toggle('active-unverified', !!isFilterUnverifiedOnly);
        btnUnv.classList.toggle('active-filter', !!isFilterUnverifiedOnly);
    }
    if (btnIss) {
        btnIss.classList.toggle('active', !!isFilterIssuesOnly);
        btnIss.classList.toggle('active-filter', !!isFilterIssuesOnly);
    }
}

function countFail() {
    const m = calculateScoreMetrics();
    const criteriaIssues = (m.totalFail || 0) + (m.pendingCount || 0);
    const activeErrCount = (typeof m.activeErrCount === 'number') ? m.activeErrCount : criteriaIssues;
    const activeStaffCount = (typeof m.activeStaffCount === 'number') ? m.activeStaffCount : (Array.isArray(staffList) ? staffList.length : 0);
    const totalIssues = activeErrCount + activeStaffCount;
    let info = `${totalIssues}`;
    const isSmallMobile = window.innerWidth <= 640;
    let details = [];
    if (!isSmallMobile) {
        if (m.failDeductCount > 0) details.push(`Trừ điểm: ${m.failDeductCount}`);
        if (m.failRemindCount > 0) details.push(`Nhắc: ${m.failRemindCount}`);
        if (m.pendingCount > 0) details.push(`Đang KP: ${m.pendingCount}`);
        if (details.length > 0) {
            info += ` (${details.join(' • ')})`;
        }
    }
    const failEl = document.getElementById('count_fail');
    if (failEl) failEl.innerText = info;

    const fabErrCntBtn = document.getElementById('fab_err_cnt_btn');
    if (fabErrCntBtn) fabErrCntBtn.innerText = totalIssues;
    const fabErrCntWrap = document.getElementById('fab_err_cnt_wrap');
    if (fabErrCntWrap) fabErrCntWrap.style.display = totalIssues > 0 ? 'inline' : 'none';

    updateStaffCountBadge();
    syncFilterPillsActiveState();

    const fabScore = document.getElementById('fab_score_summary');
    if (fabScore) {
        fabScore.innerText = isSmallMobile
            ? `⭐ ${m.remainingScore}/${m.baseScore} (-${m.totalDeductPoints}đ)`
            : `⭐ Điểm CLDV: ${m.remainingScore}/${m.baseScore} (Trừ: -${m.totalDeductPoints}đ)`;
    }

    const totalActiveRows = m.totalActiveRows || 0;
    const verifiedCount = m.verifiedCount || 0;

    if (typeof AUDIT_STAGES !== 'undefined' && Array.isArray(AUDIT_STAGES)) {
        AUDIT_STAGES.forEach(st => {
            if (!st.filterFn) return;
            const badgeEl = document.getElementById('tab_badge_' + st.step);
            if (!badgeEl) return;
            const isSecEval = document.getElementById(`${st.secKey}_eval_status`)?.value === 'Yes';
            if (!isSecEval) {
                badgeEl.innerText = 'Bỏ qua';
                badgeEl.classList.remove('has-fail', 'all-done');
                return;
            }
            const rows = typeof getStageRows === 'function' ? getStageRows(st.step) : [];
            let stChecked = 0;
            let stIssues = 0;
            rows.forEach(r => {
                const el = r.querySelector('.val-storage');
                if (!el) return;
                const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
                if (verifiedCriteriaMap[rid]) stChecked++;
                if (el.value === 'Không đạt' || el.value === 'Đang khắc phục') stIssues++;
            });
            if (stIssues > 0) {
                badgeEl.innerText = `${stIssues} lỗi`;
                badgeEl.classList.add('has-fail');
                badgeEl.classList.remove('all-done');
            } else if (rows.length > 0 && stChecked === rows.length) {
                badgeEl.innerText = `✔ ${stChecked}/${rows.length}`;
                badgeEl.classList.remove('has-fail');
                badgeEl.classList.add('all-done');
            } else {
                badgeEl.innerText = `${stChecked}/${rows.length}`;
                badgeEl.classList.remove('has-fail', 'all-done');
            }
        });
    }

    const unverifiedCount = Math.max(0, totalActiveRows - verifiedCount);
    const unvBadge = document.getElementById('unverified_count_badge');
    if (unvBadge) unvBadge.innerText = unverifiedCount;
    const mobUnvBadge = document.getElementById('mob_unverified_count_badge');
    if (mobUnvBadge) mobUnvBadge.innerText = unverifiedCount;

    const pctDone = totalActiveRows > 0 ? Math.round((verifiedCount / totalActiveRows) * 100) : 100;
    const fillEl = document.getElementById('wiz_progress_fill');
    if (fillEl) fillEl.style.width = `${pctDone}%`;

    const badge9 = document.getElementById('tab_badge_9');
    if (badge9) {
        badge9.innerText = unverifiedCount === 0 ? '✅' : '🏁';
        badge9.classList.toggle('all-done', unverifiedCount === 0);
    }

    const progPill = document.getElementById('fab_progress_pill');
    if (progPill) {
        progPill.innerText = `✔ Đã kiểm: ${verifiedCount}/${totalActiveRows} • Đạt: ${m.complianceRate}%`;
    }
    const filterCountEl = document.getElementById('filter_issue_count');
    if (filterCountEl) {
        filterCountEl.innerText = criteriaIssues;
    }
    const mobFilterCountEl = document.getElementById('mob_filter_issue_count');
    if (mobFilterCountEl) {
        mobFilterCountEl.innerText = criteriaIssues;
    }
    const mobFabPill = document.getElementById('mob_fab_compact_pill');
    if (mobFabPill) {
        mobFabPill.innerText = `⭐ ${m.remainingScore}đ • ${totalIssues} lỗi • ${verifiedCount}/${totalActiveRows}`;
        mobFabPill.classList.toggle('has-issues', totalIssues > 0);
    }
    if (typeof updateSubHeaderBadges === 'function') updateSubHeaderBadges();
    if (typeof updateV2ZoneTabsAndProgress === 'function') updateV2ZoneTabsAndProgress();
    if (typeof updateWizardAndStageFooter === 'function') updateWizardAndStageFooter();

    const mapViewEl = document.getElementById('auditMapView');
    if (typeof renderAuditMapCards === 'function' && mapViewEl && mapViewEl.style.display !== 'none' && mapViewEl.offsetParent !== null) {
        renderAuditMapCards(m);
    }
    if (typeof updateTopbarV2 === 'function') updateTopbarV2(m);
    if (typeof auditSubView !== 'undefined' && auditSubView === 'stage' && typeof stageViewMode !== 'undefined' && stageViewMode === 'focus' && typeof renderFocusCard === 'function') {
        renderFocusCard();
    }
    if (currentActiveTab === 9 || (typeof auditSubView !== 'undefined' && auditSubView === 'export')) {
        if (typeof refreshExportHubPanel === 'function') refreshExportHubPanel(m);
    }
}

function toggleFilterIssues() {
    isFilterIssuesOnly = !isFilterIssuesOnly;
    if (isFilterIssuesOnly && isFilterUnverifiedOnly) {
        isFilterUnverifiedOnly = false;
    }
    syncFilterPillsActiveState();
    if (typeof updateMobileSearchToggleUI === 'function') updateMobileSearchToggleUI();
    applyFilterIssuesView();
}

function ensureFilterEmptyCardElement() {
    let el = document.getElementById('ws_filter_empty_card');
    if (el) return el;
    const wsBody = document.querySelector('#inputScreen .ws-body');
    if (!wsBody) return null;
    el = document.createElement('div');
    el.id = 'ws_filter_empty_card';
    el.className = 'ws-filter-empty-card';
    el.style.display = 'none';
    const footer = document.getElementById('stage_smart_footer');
    if (footer && footer.parentNode === wsBody) {
        wsBody.insertBefore(el, footer);
    } else {
        wsBody.appendChild(el);
    }
    return el;
}

let _isApplyingFilterView = false;
function applyFilterIssuesView() {
    if (_isApplyingFilterView) return;
    _isApplyingFilterView = true;
    try {
        syncFilterPillsActiveState();
        const foldVN = (typeof normalizeVN === 'function')
            ? normalizeVN
            : (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
        const rawQuery = (currentSearchQuery || '').trim();
        const normQuery = foldVN(rawQuery).trim();
        const isFiltering = isFilterIssuesOnly || isFilterUnverifiedOnly || (normQuery.length > 0);
        document.body.classList.toggle('is-filtering-active', !!isFiltering);

        const journeySec = document.getElementById('map_journey_sections');
        const filterBanner = document.getElementById('map_filter_active_banner');
        const bannerText = document.getElementById('map_filter_banner_text');
        const areaTabsBar = document.getElementById('v2AreaTabsBar');
        const zoneProgStrip = document.getElementById('v2ZoneProgressStrip');
        const smartFooter = document.getElementById('stage_smart_footer');
        const curSubView = (typeof auditSubView !== 'undefined') ? auditSubView : 'zone';

        let totalMatched = 0;

        ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach((secId, idx) => {
            const container = document.getElementById(`${secId}_container`);
            const grp = document.getElementById(`grp${idx + 1}`);
            if (!container) return;

            const isZoneAllowed = (typeof isZoneActiveForCurrentUser === 'function')
                ? isZoneActiveForCurrentUser(idx + 1)
                : true;
            const isSecActive = isZoneAllowed && (document.getElementById(`${secId}_eval_status`)?.value === 'Yes');

            if (isFiltering) {
                container.querySelectorAll('.stage-hidden').forEach(el => el.classList.remove('stage-hidden'));
            }

            let hasVisibleInSec = false;
            let currentSubHeader = null;
            let currentSubHasVisible = false;

            Array.from(container.children).forEach(child => {
                if (child.classList.contains('sub-header')) {
                    if (currentSubHeader && isFiltering) {
                        currentSubHeader.classList.toggle('filtered-hidden', !currentSubHasVisible);
                    }
                    currentSubHeader = child;
                    currentSubHasVisible = false;
                    if (!isFiltering) child.classList.remove('filtered-hidden');
                } else if (child.classList.contains('row-item')) {
                    if (!isFiltering) {
                        child.classList.remove('filtered-hidden', 'filter-force-show');
                        if (child.getAttribute('data-was-collapsed-sub') === '1') {
                            child.classList.add('collapsed-by-sub');
                            child.removeAttribute('data-was-collapsed-sub');
                        }
                        return;
                    }
                    if (!isSecActive) {
                        child.classList.add('filtered-hidden');
                        child.classList.remove('filter-force-show');
                        return;
                    }
                    const storage = child.querySelector('.val-storage');
                    if (!storage) return;
                    const rid = storage.getAttribute('data-id') || storage.id.replace('s_', '');
                    const isIssue = (storage.value === 'Không đạt' || storage.value === 'Đang khắc phục');
                    const isUnverified = !verifiedCriteriaMap[rid];

                    // Chỉ trích xuất nội dung hiển thị thực của tiêu chí + ghi chú người dùng (tuyệt đối không đọc boilerplate trong .inline-issue-drawer)
                    const titleText = document.getElementById('short_lbl_' + rid)?.textContent
                        || child.querySelector('.v21-title-text, .v21-title, .row-title')?.textContent
                        || '';
                    const specText = document.getElementById('spec_box_' + rid)?.textContent
                        || document.getElementById('desk_detail_' + rid)?.textContent
                        || child.querySelector('.v21-spec, .row-spec')?.textContent
                        || '';
                    const lblText = document.getElementById('lbl_' + rid)?.textContent || '';
                    const pillText = document.getElementById('v21_err_pill_' + rid)?.textContent
                        || document.getElementById('isum_' + rid)?.textContent
                        || '';
                    const noteVal = document.getElementById('inote_' + rid)?.value || '';
                    const rowText = foldVN([rid, rid.replace(/_/g, '.'), titleText, specText, lblText, pillText, noteVal].join(' '));

                    const matchesSearch = !normQuery || rowText.includes(normQuery);
                    const matchesIssueFilter = !isFilterIssuesOnly || isIssue;
                    const matchesUnverifiedFilter = !isFilterUnverifiedOnly || isUnverified;
                    const shouldShow = matchesSearch && matchesIssueFilter && matchesUnverifiedFilter;

                    if (shouldShow) {
                        hasVisibleInSec = true;
                        currentSubHasVisible = true;
                        totalMatched++;
                        if (child.classList.contains('collapsed-by-sub')) {
                            child.setAttribute('data-was-collapsed-sub', '1');
                            child.classList.remove('collapsed-by-sub');
                        }
                        child.classList.add('filter-force-show');
                    } else {
                        child.classList.remove('filter-force-show');
                        if (child.getAttribute('data-was-collapsed-sub') === '1') {
                            child.classList.add('collapsed-by-sub');
                            child.removeAttribute('data-was-collapsed-sub');
                        }
                    }
                    child.classList.toggle('filtered-hidden', !shouldShow);
                }
            });

            if (currentSubHeader && isFiltering) {
                currentSubHeader.classList.toggle('filtered-hidden', !currentSubHasVisible);
            }

            if (grp) {
                if (isFiltering) {
                    grp.classList.toggle('show', isSecActive && hasVisibleInSec);
                } else if (curSubView === 'stage' && typeof stageViewMode !== 'undefined' && stageViewMode === 'list') {
                    const activeStage = (typeof AUDIT_STAGES !== 'undefined') ? AUDIT_STAGES.find(s => s.step === currentActiveTab) : null;
                    grp.classList.toggle('show', !!(activeStage && grp.id === activeStage.grpId));
                } else if (curSubView !== 'zone') {
                    grp.classList.remove('show');
                }
            }
        });

        const emptyCard = ensureFilterEmptyCardElement();

        if (isFiltering) {
            if (filterBanner) {
                filterBanner.classList.add('show');
                filterBanner.style.display = 'flex';
            }
            if (bannerText) {
                const modeLabel = isFilterIssuesOnly
                    ? 'các tiêu chí có lỗi'
                    : (isFilterUnverifiedOnly ? 'các tiêu chí chưa kiểm' : `từ khóa "${rawQuery}"`);
                bannerText.innerText = `Tìm thấy ${totalMatched} mục khớp ${modeLabel}`;
            }
            if (emptyCard) {
                if (totalMatched === 0) {
                    let titleHtml = 'Không tìm thấy tiêu chí phù hợp';
                    let descHtml = rawQuery
                        ? `Không có mục nào khớp với từ khóa <b>"${escapeHtml(rawQuery)}"</b>.`
                        : 'Không có tiêu chí nào khớp điều kiện lọc hiện tại.';
                    let showPreviewBtn = false;
                    if (isFilterUnverifiedOnly && !rawQuery) {
                        titleHtml = 'Đã hoàn thành kiểm tra toàn bộ tiêu chí!';
                        descHtml = 'Không còn tiêu chí nào ở trạng thái Chưa kiểm trong các khu vực đang đánh giá.';
                        showPreviewBtn = true;
                    } else if (isFilterIssuesOnly) {
                        titleHtml = 'Không có tiêu chí nào đang ghi nhận lỗi';
                        descHtml = rawQuery
                            ? `Không tìm thấy tiêu chí lỗi nào khớp với <b>"${escapeHtml(rawQuery)}"</b>.`
                            : 'Tất cả tiêu chí trong phạm vi lọc đang ở trạng thái Đạt hoặc Không áp dụng.';
                        showPreviewBtn = true;
                    }
                    emptyCard.innerHTML = `
                        <div class="ws-filter-empty-title">${titleHtml}</div>
                        <div class="ws-filter-empty-desc">${descHtml}</div>
                        <div class="ws-filter-empty-actions">
                            <button type="button" class="ws-secondary-btn" onclick="clearAllMapFilters()">Xóa bộ lọc</button>
                            ${showPreviewBtn ? `<button type="button" class="btn-primary-exec" onclick="clearAllMapFilters(); openDirectA4Preview();">Xem Biên bản A4</button>` : ''}
                        </div>
                    `;
                    emptyCard.style.display = 'block';
                } else {
                    emptyCard.style.display = 'none';
                }
            }
            if (curSubView === 'zone') {
                if (areaTabsBar) areaTabsBar.style.display = 'none';
                if (zoneProgStrip) zoneProgStrip.style.display = 'none';
                if (smartFooter) smartFooter.style.display = 'none';
            } else if (curSubView === 'map') {
                if (journeySec) journeySec.style.display = 'none';
            } else if (curSubView === 'export') {
                const grp6 = document.getElementById('grp6');
                const grp7 = document.getElementById('grp7');
                if (grp6) grp6.classList.remove('show');
                if (grp7) grp7.classList.remove('show');
            }
        } else {
            if (emptyCard) emptyCard.style.display = 'none';
            if (filterBanner) {
                filterBanner.classList.remove('show');
                filterBanner.style.display = 'none';
            }
            if (curSubView === 'zone') {
                const targetZone = (typeof lastCriteriaZone !== 'undefined' && lastCriteriaZone) ? lastCriteriaZone : 1;
                if (typeof switchAuditZone === 'function') {
                    switchAuditZone(targetZone);
                } else {
                    ['grp1', 'grp2', 'grp3', 'grp4', 'grp5'].forEach((gId, i) => {
                        const g = document.getElementById(gId);
                        if (g) g.classList.toggle('show', (i + 1) === targetZone);
                    });
                    if (areaTabsBar) areaTabsBar.style.display = '';
                    if (zoneProgStrip) zoneProgStrip.style.display = '';
                    if (smartFooter) smartFooter.style.display = '';
                }
            } else if (curSubView === 'export') {
                if (typeof openSummaryExportScreen === 'function') openSummaryExportScreen();
            } else if (curSubView === 'map') {
                if (journeySec) journeySec.style.display = 'block';
            } else if (curSubView === 'stage') {
                if (typeof applyStageSubFiltering === 'function') applyStageSubFiltering(currentActiveTab);
            }
        }

        if (typeof updateWizardAndStageFooter === 'function') updateWizardAndStageFooter();
        if (typeof syncFabVisibility === 'function') syncFabVisibility();
    } finally {
        _isApplyingFilterView = false;
    }
}

function renderStagedErrorImages() {
    const previewDiv = document.getElementById('err_staged_imgs_preview');
    if (!previewDiv) return;
    if (!stagedErrorImages || stagedErrorImages.length === 0) {
        previewDiv.style.display = 'none';
        previewDiv.innerHTML = '';
        return;
    }
    previewDiv.style.display = 'block';
    previewDiv.innerHTML = `
        <div style="font-size:12px; color:#0f766e; font-weight:600; margin-bottom:4px;">📷 Hình ảnh đính kèm (${stagedErrorImages.length} ảnh):</div>
        <div class="inline-thumbs">
            ${stagedErrorImages.map((src, idx) => `
                <div class="inline-thumb-wrap">
                    <img src="${src}" onclick="openReportImageLightbox(this.src, 'Ảnh đính kèm ${idx + 1}')">
                    <button type="button" class="inline-thumb-del" onclick="removeStagedErrorImg(${idx})">×</button>
                </div>
            `).join('')}
        </div>
    `;
}

function removeStagedErrorImg(idx) {
    stagedErrorImages.splice(idx, 1);
    if (stagedErrorImgTags && stagedErrorImgTags.length > idx) stagedErrorImgTags.splice(idx, 1);
    if (stagedErrorOrigImgs && stagedErrorOrigImgs.length > idx) stagedErrorOrigImgs.splice(idx, 1);
    renderStagedErrorImages();
}

// === ĐỒNG BỘ 2 CHIỀU ĐẦY ĐỦ GIỮA TAB 6 VÀ DÒNG TIÊU CHÍ Ở TAB 1-5 ===
function addError() { 
    let desc = document.getElementById('err_desc').value.trim();
    let solution = document.getElementById('err_solution').value.trim();
    let type = document.getElementById('err_type').value;
    let imgInput = document.getElementById('err_img');

    let dateType = document.getElementById('err_date_type').value;
    let rawDateIso = '';
    let dateVal = "";
    if (dateType === 'date') {
        rawDateIso = document.getElementById('err_date').value || '';
        dateVal = rawDateIso ? rawDateIso.split('-').reverse().join('/') : "";
    } else if (dateType === 'Khác') {
        dateVal = document.getElementById('err_date_text').value.trim();
    } else {
        dateVal = dateType;
    }
        
    let detail = "";
    if (type === 'Ghi nhận trừ điểm tuân thủ') {
        detail = document.getElementById('err_point').value || "Trừ 1 điểm";
    } else if (type === 'Nhắc nhở (không trừ điểm)') {
        detail = document.getElementById('err_remind').value || "Lần 1";
    }

    if (!desc) { showToast("⚠ Vui lòng nhập nội dung tồn tại CSVC/5S!"); return; }
    
    let existingImgs = stagedErrorImages ? [...stagedErrorImages] : [];
    let existingTags = stagedErrorImgTags ? [...stagedErrorImgTags] : [];
    let existingOrig = stagedErrorOrigImgs ? [...stagedErrorOrigImgs] : [];
    let linkedId = (editingErrorIndex >= 0 && errorList[editingErrorIndex])
        ? errorList[editingErrorIndex].linkedCriteriaId
        : currentLinkedCriteriaId;

    const prevObj = (editingErrorIndex >= 0 && errorList[editingErrorIndex]) ? errorList[editingErrorIndex] : {};

    const finalizeSaveError = (newImgs) => {
        const combinedImgs = existingImgs.concat(newImgs);
        const combinedOrig = existingOrig.length === existingImgs.length
            ? existingOrig.concat(newImgs)
            : combinedImgs.slice();
        const combinedTags = existingImgs.map((_, idx) => existingTags[idx] || 'Trước KP')
            .concat(newImgs.map(() => 'Trước KP'));

        const areaTitle = prevObj.areaTitle || (linkedId ? getAreaTitleForCriteria(linkedId) : 'Ghi nhận bổ sung tại ĐVKD');
        const itemTitle = prevObj.itemTitle || (linkedId ? extractCriteriaItemName(linkedId, document.getElementById('lbl_' + linkedId), true) : '');
        const fullDesc = (linkedId && itemTitle) ? `[${areaTitle}] ${itemTitle}: ${desc}` : desc;

        let errObj = {
            desc: fullDesc,
            areaTitle: areaTitle,
            itemTitle: itemTitle,
            actualIssue: desc,
            stdSpec: prevObj.stdSpec || (linkedId ? getCriteriaStandardRequirement(linkedId) : ''),
            evalState: prevObj.evalState || 'Không đạt',
            solution: solution,
            type: type,
            detail: detail,
            date: dateVal,
            imgs: combinedImgs,
            imgTags: combinedTags,
            linkedCriteriaId: linkedId || null
        };

        if (linkedId) {
            inlineCriteriaImages[linkedId] = [...combinedImgs];
            inlineCriteriaOrigImages[linkedId] = [...combinedOrig];
            inlineCriteriaImgTags[linkedId] = [...combinedTags];
            renderInlineThumbs(linkedId);
            if (document.getElementById('inote_' + linkedId)) document.getElementById('inote_' + linkedId).value = desc;
            if (document.getElementById('isol_' + linkedId)) document.getElementById('isol_' + linkedId).value = solution;
            if (document.getElementById('itype_' + linkedId)) {
                document.getElementById('itype_' + linkedId).value = type;
                onInlineTypeChange(linkedId, true);
            }
            if (type === 'Ghi nhận trừ điểm tuân thủ' && document.getElementById('ipt_' + linkedId)) {
                document.getElementById('ipt_' + linkedId).value = detail;
            } else if (type === 'Nhắc nhở (không trừ điểm)' && document.getElementById('irmd_' + linkedId)) {
                document.getElementById('irmd_' + linkedId).value = detail;
            }
            const idtypeEl = document.getElementById('idtype_' + linkedId);
            const idateEl = document.getElementById('idate_' + linkedId);
            if (idtypeEl) {
                if (dateType === 'date') {
                    idtypeEl.value = 'date';
                    if (idateEl) idateEl.value = rawDateIso;
                } else if (dateType === 'Khắc phục ngay trong ngày' || dateType === 'Đang trình xin ý kiến Lãnh đạo' || dateType === 'Cần phối hợp Phòng ban liên quan') {
                    idtypeEl.value = dateType;
                }
                onInlineDateTypeChange(linkedId, true);
            }
        }

        if (editingErrorIndex >= 0) {
            errorList[editingErrorIndex] = errObj;
            showToast("✔ Đã cập nhật & đồng bộ 2 chiều mục tồn tại CSVC/5S!");
        } else {
            errorList.push(errObj);
            showToast("✔ Đã thêm vào danh sách tồn tại CSVC/5S!");
        }
        cancelEditError();
        renderErrors();
        countFail();
        saveDraft();
    };

    let files = imgInput && imgInput.files ? imgInput.files : null;
    if (files && files.length > 0) {
        let promises = Array.from(files).map(f => new Promise(res => compressImage(f, 1000, 0.72, res, true)));
        Promise.all(promises).then(res => finalizeSaveError(res.filter(Boolean)));
    } else {
        finalizeSaveError([]);
    }
}

function editError(i) {
    const e = errorList[i];
    if (!e) return;
    document.getElementById('manual_error_form_box').style.display = 'block';
    editingErrorIndex = i;
    currentLinkedCriteriaId = e.linkedCriteriaId || null;

    const banner = document.getElementById('err_linked_banner');
    const descLbl = document.getElementById('err_desc_label');
    if (currentLinkedCriteriaId && e.itemTitle) {
        if (banner) {
            banner.style.display = 'block';
            banner.innerHTML = `🔗 Đang sửa mục liên kết: <b>[${escapeHtml(e.areaTitle || 'Tiêu chí')}] ${escapeHtml(e.itemTitle)}</b> (mọi thay đổi sẽ tự động đồng bộ về Tab tiêu chí)`;
        }
        if (descLbl) descLbl.innerText = 'Thực tế ghi nhận tại ĐVKD (Đồng bộ ngược về tiêu chí):';
        const liveNote = (document.getElementById('inote_' + currentLinkedCriteriaId)?.value || '').trim();
        document.getElementById('err_desc').value = liveNote || e.actualIssue || e.desc || "";
    } else {
        if (banner) banner.style.display = 'none';
        if (descLbl) descLbl.innerText = 'Hạng mục & Thực tế ghi nhận tại ĐVKD:';
        document.getElementById('err_desc').value = e.desc || "";
    }
    document.getElementById('err_solution').value = e.solution || "";
    document.getElementById('err_type').value = e.type || "Ghi nhận trừ điểm tuân thủ";
    toggleErrDetail();

    if (e.type === 'Ghi nhận trừ điểm tuân thủ') {
        document.getElementById('err_point').value = e.detail || "Trừ 1 điểm";
    } else if (e.type === 'Nhắc nhở (không trừ điểm)') {
        document.getElementById('err_remind').value = e.detail || "Lần 1";
    }

    if (!e.date) {
        document.getElementById('err_date_type').value = "date";
        document.getElementById('err_date').value = "";
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(e.date)) {
        document.getElementById('err_date_type').value = "date";
        document.getElementById('err_date').value = e.date.split('/').reverse().join('-');
    } else if (e.date === 'Khắc phục ngay trong ngày' || e.date === 'Đang trình xin ý kiến Lãnh đạo' || e.date === 'Cần phối hợp Phòng ban liên quan') {
        document.getElementById('err_date_type').value = e.date;
    } else {
        document.getElementById('err_date_type').value = "Khác";
        document.getElementById('err_date_text').value = e.date;
    }
    toggleDateInput();

    stagedErrorImages = e.imgs ? [...e.imgs] : [];
    const srcTags = e.imgTags || (currentLinkedCriteriaId && inlineCriteriaImgTags[currentLinkedCriteriaId]) || [];
    stagedErrorImgTags = stagedErrorImages.map((_, idx) => srcTags[idx] || 'Trước KP');
    const srcOrig = (currentLinkedCriteriaId && inlineCriteriaOrigImages[currentLinkedCriteriaId]) || stagedErrorImages;
    stagedErrorOrigImgs = stagedErrorImages.map((img, idx) => srcOrig[idx] || img);
    renderStagedErrorImages();

    document.getElementById('btn_submit_error').innerText = "💾 CẬP NHẬT MỤC TỒN TẠI";
    document.getElementById('btn_cancel_error').style.display = "inline-flex";
    document.getElementById('err_desc').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelEditError() {
    editingErrorIndex = -1;
    currentLinkedCriteriaId = null;
    stagedErrorImages = [];
    stagedErrorImgTags = [];
    stagedErrorOrigImgs = [];
    renderStagedErrorImages();

    const banner = document.getElementById('err_linked_banner');
    const descLbl = document.getElementById('err_desc_label');
    if (banner) banner.style.display = 'none';
    if (descLbl) descLbl.innerText = 'Hạng mục & Thực tế ghi nhận tại ĐVKD:';

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('err_desc', '');
    setVal('err_solution', '');
    setVal('err_type', 'Ghi nhận trừ điểm tuân thủ');
    if (typeof toggleErrDetail === 'function') toggleErrDetail();
    setVal('err_point', 'Trừ 1 điểm');
    setVal('err_remind', 'Lần 1');
    setVal('err_date_type', 'date');
    setVal('err_date', '');
    setVal('err_date_text', '');
    if (typeof toggleDateInput === 'function') toggleDateInput();
    setVal('err_img', '');
    setVal('err_img_cam', '');

    const btnSub = document.getElementById('btn_submit_error');
    if (btnSub) btnSub.innerText = "+ LƯU MỤC TỒN TẠI CSVC/5S";
    const btnCan = document.getElementById('btn_cancel_error');
    if (btnCan) btnCan.style.display = "none";
    const manBox = document.getElementById('manual_error_form_box');
    if (manBox) manBox.style.display = "none";
}

function removeError(i) {
    if (editingErrorIndex === i) cancelEditError();
    else if (editingErrorIndex > i) editingErrorIndex--;
    const removedItem = errorList[i];
    errorList.splice(i, 1);

    if (removedItem && removedItem.linkedCriteriaId) {
        const linkedId = removedItem.linkedCriteriaId;
        delete inlineCriteriaImages[linkedId];
        delete inlineCriteriaOrigImages[linkedId];
        delete inlineCriteriaImgTags[linkedId];
        applyCriteriaUI(linkedId, { val: 'Đạt' });
    }

    renderErrors();
    countFail();
    saveDraft();
}

function renderErrors() {
    let html = "";
    const visibleErrors = errorList
        .map((e, origIndex) => ({ e, origIndex }))
        .filter(item => !item.e.linkedCriteriaId || isCriteriaSectionActive(item.e.linkedCriteriaId));

    if (visibleErrors.length === 0) {
        html = `<div style="text-align:center; padding:14px; color:#64748b; font-style:italic; background:#f8fafc; border-radius:8px;">Tất cả hạng mục CSVC & 5S (thuộc khu vực có đánh giá) đều Đạt quy chuẩn, chưa có tồn tại nào được ghi nhận.</div>`;
    } else {
        visibleErrors.forEach((item, displayIdx) => {
            const { e, origIndex } = item;
            let imgHtml = (e.imgs && e.imgs.length > 0)
                ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">${e.imgs.map((img, idxImg) => `
                    <div class="inline-thumb-wrap" title="Chạm để vẽ khoanh đỏ vị trí lỗi">
                        <img src="${img}" onclick="openAnnotatorModal('errorList', ${origIndex}, ${idxImg})">
                        <button type="button" class="inline-thumb-edit" onclick="openAnnotatorModal('errorList', ${origIndex}, ${idxImg})">🖍️ Vẽ</button>
                    </div>`).join('')}</div>`
                : "";
            
            let formattedType = e.type || '<i>Chưa nhập</i>';
            if (e.type === 'Ghi nhận trừ điểm tuân thủ' && e.detail) {
                let pts = e.detail.replace('Trừ ', '');
                formattedType = `<span style="color:#dc2626;font-weight:700;">Trừ ${pts} tuân thủ</span>`;
            } else if (e.type === 'Nhắc nhở (không trừ điểm)' && e.detail) {
                formattedType = `<span style="color:#d97706;font-weight:700;">Nhắc nhở ${e.detail.toLowerCase()}</span>`;
            } else if (e.type === 'Theo dõi') {
                formattedType = `<span style="color:#0284c7;font-weight:700;">Theo dõi khắc phục</span>`;
            }

            const stdNote = e.stdSpec || (e.linkedCriteriaId ? getCriteriaStandardRequirement(e.linkedCriteriaId) : '');

            html += `<div class="list-item">
                        <div class="item-action-btns">
                            <button type="button" class="btn-edit-item" onclick="editError(${origIndex})">✏️ Sửa</button>
                            <button type="button" class="btn-remove-item" onclick="removeError(${origIndex})" title="Xóa mục lỗi này (đồng thời đặt tiêu chí về Đạt)">×</button>
                        </div>
                        <b>Mục ${displayIdx+1}:</b> ${escapeHtml(e.desc)} <br> 
                        ${stdNote ? `<div style="font-size:12px; color:#475569; background:#f8fafc; padding:4px 8px; border-left:3px solid #94a3b8; margin:4px 0;">📌 <b>Quy chuẩn VAB:</b> ${escapeHtml(stdNote)}</div>` : ''}
                        <span style="font-size: 12.5px;"><b>Hình thức:</b> ${formattedType} | <b>Hạn/Trạng thái:</b> ${e.date ? escapeHtml(e.date) : '<i>Chưa xác định</i>'}</span> <br>
                        <span style="font-size: 12.5px;"><b>Hướng xử lý:</b> ${e.solution ? escapeHtml(e.solution) : '<i>Chưa nhập</i>'}</span>
                        ${imgHtml}
                     </div>`;
        });
    }
    document.getElementById('error_list_display').innerHTML = html;
}

function addStaff() {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền ghi nhận nhân sự vi phạm!");
        return;
    }
    let type = document.getElementById('st_type_val') ? document.getElementById('st_type_val').value : 'individual';
    let name = "", code = "", title = "";

    if (type === 'individual') {
        name = document.getElementById('st_name').value.trim();
        code = document.getElementById('st_code').value.trim() || "N/A";
        title = document.getElementById('st_title').value.trim() || "CBNV";
        if (!name) { showToast("⚠ Vui lòng nhập họ tên nhân sự!"); return; }
    } else {
        let gName = document.getElementById('st_group_name').value.trim();
        let gQty = document.getElementById('st_group_qty').value.trim();
        if (!gName) { showToast("⚠ Vui lòng nhập Tên bộ phận/nhóm!"); return; }
        name = "[TẬP THỂ] " + gName.replace(/^\[TẬP THỂ\]\s*/, '');
        code = "N/A";
        title = gQty ? (gQty + " người") : "Bộ phận";
    }

    let note = document.getElementById('st_note').value.trim();
    let faults = Array.from(document.querySelectorAll('.tag-check:checked')).map(cb => cb.value);
    let faultStr = faults.join(', ') + (note ? (faults.length ? ". " : "") + note : "");
    if (!faultStr) { showToast("⚠ Vui lòng chọn tag lỗi hoặc nhập ghi chú vi phạm!"); return; }

    let levelType = document.getElementById('st_level_type').value;
    let levelDetail = "";
    if (levelType === 'Ghi nhận trừ điểm tuân thủ') {
        levelDetail = document.getElementById('st_level_point').value || "Trừ 1 điểm";
    } else if (levelType === 'Nhắc nhở (không trừ điểm)') {
        levelDetail = document.getElementById('st_level_remind').value || "Lần 1";
    }

    let staffObj = {
        name,
        code,
        title,
        fault: faultStr,
        levelType,
        levelDetail,
        img: stagedStaffImage
    };

    if (editingStaffIndex >= 0) {
        staffList[editingStaffIndex] = staffObj;
        showToast("✔ Đã cập nhật thông tin nhân sự vi phạm!");
    } else {
        staffList.push(staffObj);
        showToast("✔ Đã thêm vào danh sách nhân sự vi phạm!");
    }
    rememberStaffForCurrentUnit(staffObj);
    cancelEditStaff();
    renderStaff();
    countFail();
    saveDraft();
}

function editStaff(i) {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền chỉnh sửa nhân sự vi phạm!");
        return;
    }
    const s = staffList[i];
    if (!s) return;
    editingStaffIndex = i;

    const isGroup = s.name && s.name.startsWith('[TẬP THỂ]');
    setStaffMode(isGroup ? 'group' : 'individual');

    if (isGroup) {
        document.getElementById('st_group_name').value = s.name.replace(/^\[TẬP THỂ\]\s*/, '');
        const qtyMatch = (s.title || '').match(/(\d+)/);
        document.getElementById('st_group_qty').value = qtyMatch ? qtyMatch[1] : '';
    } else {
        document.getElementById('st_name').value = s.name || '';
        document.getElementById('st_code').value = (s.code && s.code !== 'N/A') ? s.code : '';
        document.getElementById('st_title').value = s.title || '';
    }

    document.querySelectorAll('.tag-check').forEach(cb => { cb.checked = false; });
    document.getElementById('st_note').value = s.fault || '';

    document.getElementById('st_level_type').value = s.levelType || 'Nhắc nhở (không trừ điểm)';
    toggleStaffLevelDetail();
    if (s.levelType === 'Ghi nhận trừ điểm tuân thủ') {
        document.getElementById('st_level_point').value = s.levelDetail || 'Trừ 1 điểm';
    } else if (s.levelType === 'Nhắc nhở (không trừ điểm)') {
        document.getElementById('st_level_remind').value = s.levelDetail || 'Lần 1';
    }

    stagedStaffImage = s.img || null;
    const prevDiv = document.getElementById('st_edit_img_preview');
    if (prevDiv) {
        if (stagedStaffImage) {
            prevDiv.style.display = 'inline-block';
            prevDiv.innerHTML = `<div class="inline-thumb-wrap" style="width:42px;height:42px;"><img src="${stagedStaffImage}" onclick="openReportImageLightbox(this.src, 'Ảnh nhân sự')"><button type="button" class="inline-thumb-del" onclick="stagedStaffImage=null; document.getElementById('st_edit_img_preview').style.display='none';">×</button></div>`;
        } else {
            prevDiv.style.display = 'none';
        }
    }

    document.getElementById('btn_submit_staff').innerText = "💾 Cập nhật nhân sự";
    document.getElementById('btn_cancel_staff').style.display = "inline-flex";
    document.getElementById('st_note').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelEditStaff() {
    editingStaffIndex = -1;
    stagedStaffImage = null;
    const prevDiv = document.getElementById('st_edit_img_preview');
    if (prevDiv) { prevDiv.style.display = 'none'; prevDiv.innerHTML = ''; }

    document.getElementById('st_name').value = ""; 
    document.getElementById('st_code').value = ""; 
    document.getElementById('st_title').value = ""; 
    document.getElementById('st_group_name').value = "";
    document.getElementById('st_group_qty').value = "";
    document.getElementById('st_note').value = ""; 
    document.getElementById('st_img').value = ""; 
    if (document.getElementById('st_img_cam')) document.getElementById('st_img_cam').value = "";
    document.getElementById('st_level_type').value = "Nhắc nhở (không trừ điểm)";
    document.getElementById('st_level_point').value = "Trừ 1 điểm";
    document.getElementById('st_level_remind').value = "Lần 1";
    toggleStaffLevelDetail();
    document.querySelectorAll('.tag-check').forEach(cb => cb.checked = false);

    document.getElementById('btn_submit_staff').innerText = "+ Lưu vi phạm nhân sự";
    document.getElementById('btn_cancel_staff').style.display = "none";
}

function removeStaff(i) {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền xóa nhân sự vi phạm!");
        return;
    }
    if (editingStaffIndex === i) cancelEditStaff();
    else if (editingStaffIndex > i) editingStaffIndex--;
    staffList.splice(i, 1);
    renderStaff();
    countFail();
    saveDraft();
}

function formatStaffLevelBadge(e) {
    if (!e.levelType) return `<span style="color:#64748b;">Ghi nhận</span>`;
    if (e.levelType === 'Ghi nhận trừ điểm tuân thủ') {
        let pts = (e.levelDetail || 'Trừ 1 điểm').replace('Trừ ', '');
        return `<span style="color:#dc2626; font-weight:700;">🔴 Trừ ${pts}</span>`;
    }
    if (e.levelType === 'Nhắc nhở (không trừ điểm)') {
        let rmd = (e.levelDetail || 'Lần 1').toLowerCase();
        return `<span style="color:#d97706; font-weight:700;">🟡 Nhắc nhở ${rmd}</span>`;
    }
    return `<span style="color:#0284c7; font-weight:700;">🔵 Theo dõi</span>`;
}

function renderStaff() {
    document.getElementById('staff_list_display').innerHTML = staffList.map((e, i) => {
        const safeCap = escJsInAttr(e.name || 'Nhân sự');
        return `
        <div class="list-item" style="border-left-color: #f59e0b; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div style="flex:1; min-width:180px;">
                <b>${i+1}. ${escapeHtml(e.name)}</b> <span style="color:#475569; font-size:12.5px;">(MSNV: ${escapeHtml(e.code)} | ${escapeHtml(e.title)})</span> — ${formatStaffLevelBadge(e)}<br>
                <span style="color:#0f172a; font-size:13px;">Nội dung: ${escapeHtml(e.fault)}</span>
            </div>
            ${e.img ? `<img src="${e.img}" class="preview-img" style="width:48px;height:48px;" title="Chạm để phóng to ảnh" onclick="openReportImageLightbox(this.src, '${safeCap}')">` : ''}
            <div class="item-action-btns">
                <button type="button" class="btn-edit-item" onclick="editStaff(${i})">✏️ Sửa</button>
                <button type="button" class="btn-remove-item" onclick="removeStaff(${i})">×</button>
            </div>
        </div>`;
    }).join('');
}

const DRAFT_STORAGE_KEY = 'cldv_form_draft_v2026';
const BASKET_STORAGE_KEY = 'cldv_unit_basket_v2026';
let isRestoringDraft = false;
let _draftDebounceTimer = null;

function scheduleSaveDraft(delayMs = 380) {
    if (isRestoringDraft) return;
    clearTimeout(_draftDebounceTimer);
    _draftDebounceTimer = setTimeout(() => {
        _draftDebounceTimer = null;
        saveDraft();
    }, delayMs);
}

function collectCurrentFormState() {
    const criteriaStates = {};
    document.querySelectorAll('.val-storage').forEach(el => {
        const id = el.getAttribute('data-id') || el.id.replace('s_', '');
        criteriaStates[id] = {
            val: el.value,
            note: document.getElementById('inote_' + id)?.value || '',
            sol: document.getElementById('isol_' + id)?.value || '',
            type: document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ',
            pt: document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm',
            rmd: document.getElementById('irmd_' + id)?.value || 'Lần 1',
            dtype: document.getElementById('idtype_' + id)?.value || 'date',
            date: document.getElementById('idate_' + id)?.value || ''
        };
    });

    const secToggles = {};
    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'staff', 'csvc'].forEach(k => {
        const stEl = document.getElementById(`${k}_eval_status`);
        const rsEl = document.getElementById(`${k}_reason`);
        if (stEl) {
            secToggles[k] = {
                status: stEl.value,
                reason: rsEl ? rsEl.value : ''
            };
        }
    });

    const checkedSub316 = Array.from(document.querySelectorAll('.sub-check-3_1_6:checked')).map(cb => cb.value);

    return {
        dvkd: document.getElementById('inp_dvkd').value,
        date: document.getElementById('inp_date').value,
        user: document.getElementById('inp_user').value,
        evaluator: document.getElementById('inp_evaluator').value,
        manager: document.getElementById('inp_manager').value,
        activeZone: (typeof currentV2Zone !== 'undefined' && currentV2Zone)
            ? currentV2Zone
            : ((typeof lastCriteriaZone !== 'undefined' && lastCriteriaZone) ? lastCriteriaZone : 1),
        reportSignMode: 'clean',
        secToggles,
        criteriaStates,
        inlineCriteriaImages,
        inlineCriteriaOrigImages,
        inlineCriteriaImgTags,
        verifiedCriteriaMap,
        checkedSub316,
        staffList,
        errorList,
        signaturesData,
        savedAt: new Date().toLocaleTimeString('vi-VN'),
        savedAtMs: Date.now(),
        savedDateFull: new Date().toLocaleString('vi-VN')
    };
}

function buildLightStateForLocalStorage(stateObj) {
    if (!stateObj || typeof stateObj !== 'object') return stateObj;
    return Object.assign({}, stateObj, {
        _isLightBackup: true,
        inlineCriteriaImages: {},
        inlineCriteriaOrigImages: {},
        signaturesData: { manager: null, evaluator: null },
        staffList: Array.isArray(stateObj.staffList)
            ? stateObj.staffList.map(s => Object.assign({}, s, { img: null }))
            : [],
        errorList: Array.isArray(stateObj.errorList)
            ? stateObj.errorList.map(e => Object.assign({}, e, { imgs: [] }))
            : []
    });
}

function saveDraft() {
    if (isRestoringDraft || !currentUser || !isAuditSessionActive) return;
    const userDraftKey = getUserDraftKey(currentUser.username);
    if (!userDraftKey) return;
    clearTimeout(_draftDebounceTimer);
    _draftDebounceTimer = null;
    try {
        const draftData = collectCurrentFormState();
        draftData.ownerUsername = currentUser.username;
        const savedAtStr = draftData.savedAt;

        // Chỉ lưu bản nhẹ (không chứa blob ảnh base64) vào localStorage để không bao giờ tràn 5MB hay đơ máy
        try {
            const lightDraft = buildLightStateForLocalStorage(draftData);
            localStorage.setItem(userDraftKey, JSON.stringify(lightDraft));
        } catch (quotaErr) {}

        const statusEl = document.getElementById('draft_status_text');
        if (statusEl) {
            statusEl.innerHTML = `💾 Đang lưu ${savedAtStr}...`;
        }

        const handleIdbFail = () => {
            const stEl = document.getElementById('draft_status_text');
            if (stEl) {
                stEl.innerHTML = `⚠ Bộ nhớ trình duyệt sắp đầy`;
            }
            if (!saveDraft._lastQuotaWarnAt || (Date.now() - saveDraft._lastQuotaWarnAt) > 15000) {
                saveDraft._lastQuotaWarnAt = Date.now();
                showToast("⚠ Bộ nhớ trình duyệt sắp đầy — ảnh có thể chưa được lưu an toàn");
            }
        };

        // IndexedDB-first: lưu toàn bộ bản nháp gồm cả ảnh base64 dung lượng lớn vào IndexedDB và theo dõi kết quả thực tế
        Promise.resolve(idbSetItem(userDraftKey, draftData)).then((ok) => {
            if (ok === false) {
                handleIdbFail();
            } else {
                const stEl = document.getElementById('draft_status_text');
                if (stEl) {
                    stEl.innerHTML = `💾 Đã lưu ${savedAtStr}`;
                }
            }
        }).catch(() => {
            handleIdbFail();
        });
    } catch (err) {
        console.warn('Không thể lưu nháp tự động:', err);
    }
}

function applyCriteriaUI(id, stObj) {
    const val = (typeof stObj === 'object' && stObj !== null) ? (stObj.val || 'Đạt') : (stObj || 'Đạt');
    const rowBox = document.getElementById('row_box_' + id);
    if (!rowBox) return;
    const sInput = document.getElementById('s_' + id);
    if (sInput) sInput.value = val;

    if (val !== 'Đạt') {
        verifiedCriteriaMap[id] = true;
    }
    const isVer = !!verifiedCriteriaMap[id];

    const evalBtns = rowBox.querySelectorAll('.btn-eval');
    if (evalBtns.length > 0) {
        evalBtns.forEach(b => b.classList.remove('active'));
        if (val === 'Đạt') {
            const b = rowBox.querySelector('.btn-eval.pass');
            if (b && isVer) b.classList.add('active');
        } else if (val === 'Đang khắc phục') {
            const b = rowBox.querySelector('.btn-eval.pending');
            if (b) b.classList.add('active');
        } else if (val === 'Không đạt') {
            const b = rowBox.querySelector('.btn-eval.fail');
            if (b) b.classList.add('active');
        } else if (isCriterionNAValue(val)) {
            const b = rowBox.querySelector('.btn-eval.na');
            if (b) b.classList.add('active');
        }
    }

    const isIssue = (val === 'Không đạt' || val === 'Đang khắc phục');
    rowBox.classList.toggle('is-issue-row', isIssue);
    rowBox.classList.toggle('is-verified-row', isVer);
    rowBox.classList.toggle('is-unchecked-row', !isVer && val === 'Đạt');

    const failSub = document.getElementById('fail_sub_' + id);
    if (failSub) {
        failSub.style.display = isIssue ? 'flex' : 'none';
        failSub.classList.toggle('pending-mode', val === 'Đang khắc phục');
    }
    const subPicker = document.getElementById('sub_picker_' + id);
    if (subPicker) subPicker.style.display = isIssue ? 'block' : 'none';

    if (typeof stObj === 'object' && stObj !== null) {
        if (stObj.note !== undefined && document.getElementById('inote_' + id)) document.getElementById('inote_' + id).value = stObj.note;
        if (stObj.sol !== undefined && document.getElementById('isol_' + id)) document.getElementById('isol_' + id).value = stObj.sol;
        if (stObj.type && document.getElementById('itype_' + id)) document.getElementById('itype_' + id).value = stObj.type;
        if (stObj.pt && document.getElementById('ipt_' + id)) document.getElementById('ipt_' + id).value = stObj.pt;
        if (stObj.rmd && document.getElementById('irmd_' + id)) document.getElementById('irmd_' + id).value = stObj.rmd;
        if (stObj.dtype && document.getElementById('idtype_' + id)) document.getElementById('idtype_' + id).value = stObj.dtype;
        if (stObj.date !== undefined && document.getElementById('idate_' + id)) document.getElementById('idate_' + id).value = stObj.date;
        onInlineTypeChange(id, true);
        onInlineDateTypeChange(id, true);
    }
    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    renderInlineThumbs(id);
}

function restoreStateObject(data) {
    if (!data) return;
    const src = deepCloneAuditData(data);
    isRestoringDraft = true;
    try {
        cancelEditStaff();
        cancelEditError();

        // Đóng sạch mọi tìm kiếm / bộ lọc đang bật trước khi khôi phục phiếu mới
        if (isFilterIssuesOnly || isFilterUnverifiedOnly || currentSearchQuery) {
            isFilterIssuesOnly = false;
            isFilterUnverifiedOnly = false;
            currentSearchQuery = '';
            const searchInp = document.getElementById('inp_search_criteria');
            if (searchInp) searchInp.value = '';
            const searchWrap = document.getElementById('v2SearchBarWrap');
            if (searchWrap) searchWrap.style.display = 'none';
            const searchBtn = document.getElementById('btn_v2_search_toggle');
            if (searchBtn) searchBtn.classList.remove('active-filter');
            applyFilterIssuesView();
        }

        // Đặt lại toàn bộ tiêu chí và trạng thái khu vực về mặc định sạch trước khi nạp dữ liệu mới
        inlineCriteriaImages = {};
        inlineCriteriaOrigImages = {};
        inlineCriteriaImgTags = {};
        verifiedCriteriaMap = {};
        signaturesData = { manager: null, evaluator: null };

        ['sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'csvc'].forEach(k => {
            toggleSectionState(k, true, true);
            const rsEl = document.getElementById(`${k}_reason`);
            if (rsEl) rsEl.value = '';
        });
        toggleSectionState('staff', false, true);
        const stRsEl = document.getElementById('staff_reason');
        if (stRsEl) stRsEl.value = '';

        document.querySelectorAll('.val-storage').forEach(el => {
            const id = el.getAttribute('data-id') || el.id.replace('s_', '');
            applyCriteriaUI(id, {
                val: 'Đạt',
                note: '',
                sol: DEFAULT_SOL_FAIL,
                type: 'Ghi nhận trừ điểm tuân thủ',
                pt: 'Trừ 1 điểm',
                rmd: 'Lần 1',
                dtype: 'date',
                date: ''
            });
        });

        document.getElementById('inp_dvkd').value = src.dvkd || '';
        document.getElementById('inp_date').value = src.date || getLocalDateISO(0);
        document.getElementById('inp_user').value = src.user || '';
        document.getElementById('inp_evaluator').value = src.evaluator || '';
        document.getElementById('inp_manager').value = src.manager || '';

        updateUnitSummaryBar();

        inlineCriteriaImages = src.inlineCriteriaImages ? deepCloneAuditData(src.inlineCriteriaImages) : {};
        inlineCriteriaOrigImages = src.inlineCriteriaOrigImages
            ? deepCloneAuditData(src.inlineCriteriaOrigImages)
            : deepCloneAuditData(inlineCriteriaImages);
        inlineCriteriaImgTags = src.inlineCriteriaImgTags ? deepCloneAuditData(src.inlineCriteriaImgTags) : {};
        verifiedCriteriaMap = src.verifiedCriteriaMap ? Object.assign({}, src.verifiedCriteriaMap) : {};
        signaturesData = src.signaturesData ? Object.assign({ manager: null, evaluator: null }, src.signaturesData) : { manager: null, evaluator: null };

        if (src.secToggles) {
            Object.keys(src.secToggles).forEach(k => {
                const item = src.secToggles[k];
                toggleSectionState(k, item.status === 'Yes', true);
                const rsEl = document.getElementById(`${k}_reason`);
                if (rsEl && item.reason !== undefined) rsEl.value = item.reason;
            });
        }

        const appliedIds = {};
        if (src.criteriaStates) {
            Object.keys(src.criteriaStates).forEach(id => {
                appliedIds[id] = true;
                applyCriteriaUI(id, src.criteriaStates[id]);
            });
        }
        Object.keys(verifiedCriteriaMap).forEach(id => {
            if (!appliedIds[id] && typeof syncRowUncheckedVisual === 'function') {
                syncRowUncheckedVisual(id);
            }
        });

        document.querySelectorAll('.sub-check-3_1_6').forEach(cb => {
            cb.checked = Array.isArray(src.checkedSub316) && src.checkedSub316.includes(cb.value);
        });
        if (typeof syncRowIssueSummaryPill === 'function') syncRowIssueSummaryPill('3_1_6');

        staffList = Array.isArray(src.staffList) ? deepCloneAuditData(src.staffList) : [];
        renderStaff();

        errorList = Array.isArray(src.errorList) ? deepCloneAuditData(src.errorList) : [];
        renderErrors();

        if (typeof setReportSignMode === 'function') {
            setReportSignMode('clean', true);
        } else if (typeof reportSignMode !== 'undefined') {
            reportSignMode = 'clean';
        }

        const expMgrEl = document.getElementById('exp_mgr_signer_name');
        if (expMgrEl) {
            const curUnit = (src.dvkd || '').trim();
            const dir = typeof getUnitDirectory === 'function' ? getUnitDirectory() : { managers: {} };
            expMgrEl.value = (curUnit && dir.managers && dir.managers[curUnit]) ? dir.managers[curUnit] : '';
            expMgrEl.setAttribute('data-unit', curUnit);
        }

        countFail();
    } finally {
        isRestoringDraft = false;
    }
}

async function loadDraft(username) {
    try {
        const data = await readUserDraftRaw(username || (currentUser && currentUser.username));
        if (!data) return false;
        restoreStateObject(data);
        const statusEl = document.getElementById('draft_status_text');
        if (statusEl && data && data.savedAt) {
            statusEl.innerHTML = `💾 Đã khôi phục ${data.savedAt}`;
        }
        return true;
    } catch (err) {
        console.warn('Lỗi khi khôi phục bản nháp:', err);
        return false;
    }
}

let cachedUnitBasket = {};

async function initUnitBasketFromStorage() {
    let b = await idbGetItem(BASKET_STORAGE_KEY);
    if (!b || typeof b !== 'object' || Object.keys(b).length === 0) {
        try {
            const raw = localStorage.getItem(BASKET_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
                    b = parsed;
                }
            }
        } catch (e) {}
    }
    cachedUnitBasket = (b && typeof b === 'object') ? b : {};
    updateBasketCountBadge();
}

function getUnitBasket() {
    return cachedUnitBasket || {};
}

// Hàm lọc chung theo phân quyền viewAllBasket — áp dụng nhất quán cho Số đếm, Danh sách, Dashboard & Xuất Excel
function getVisibleBasketKeys(basket) {
    const b = basket || getUnitBasket();
    const isAdmin = currentUser && currentUser.role === 'admin';
    const canViewAll = isAdmin || (currentUser && currentUser.perms && currentUser.perms.viewAllBasket);
    return Object.keys(b).filter(k => {
        if (canViewAll) return true;
        const item = b[k];
        if (!item || !item.ownerUsername || !currentUser) return true;
        return item.ownerUsername === currentUser.username || item.user === currentUser.fullName;
    });
}

function persistUnitBasket(basket) {
    cachedUnitBasket = basket;
    // Lưu đầy đủ toàn bộ Giỏ (kèm ảnh base64) vào IndexedDB và trả về Promise để caller có thể await
    const idbPromise = Promise.resolve(idbSetItem(BASKET_STORAGE_KEY, basket));

    // Dự phòng nhẹ vào localStorage: luôn dùng buildLightStateForLocalStorage để không bao giờ JSON.stringify đồng bộ cả giỏ ảnh lớn
    try {
        const lightBasket = {};
        Object.keys(basket || {}).forEach(k => {
            lightBasket[k] = buildLightStateForLocalStorage(basket[k]);
        });
        localStorage.setItem(BASKET_STORAGE_KEY, JSON.stringify(lightBasket));
    } catch (err) {}

    return idbPromise;
}

function updateBasketCountBadge() {
    const keys = getVisibleBasketKeys();
    const badge = document.getElementById('basket_count_badge');
    if (badge) badge.innerText = keys.length;
    const mobBadge = document.getElementById('mob_basket_badge');
    if (mobBadge) mobBadge.innerText = keys.length;
    const mobMenuCnt = document.getElementById('mob_menu_basket_cnt');
    if (mobMenuCnt) mobMenuCnt.innerText = keys.length;
    const hubCnt = document.getElementById('hub_basket_cnt');
    if (hubCnt) hubCnt.innerText = keys.length;
}

function saveCurrentToBasket() {
    const dvkd = document.getElementById('inp_dvkd').value.trim();
    if (!dvkd) {
        showToast("⚠ Vui lòng chọn hoặc nhập Tên ĐVKD trước khi lưu vào Giỏ hồ sơ!");
        const card = document.getElementById('unit_info_card');
        if (card) card.classList.add('expanded');
        document.getElementById('inp_dvkd').focus();
        return;
    }
    const dateVal = document.getElementById('inp_date').value || getLocalDateISO(0);
    const key = `${dvkd}__${dateVal}`;
    const basket = getUnitBasket();

    const performSave = async () => {
        const state = collectCurrentFormState();
        const metrics = calculateScoreMetrics();
        state.summaryMetrics = metrics;
        state.ownerUsername = currentUser ? currentUser.username : 'guest';
        state.ownerFullName = currentUser ? currentUser.fullName : (state.user || '');

        basket[key] = deepCloneAuditData(state);
        const savedOk = await persistUnitBasket(basket);
        updateBasketCountBadge();
        if (savedOk === false) {
            showToast("⚠ Bộ nhớ trình duyệt sắp đầy — ảnh trong Giỏ hồ sơ có thể chưa được lưu đầy đủ!");
            return;
        }
        appendAuditLog(`Lưu phiếu ĐVKD [${dvkd}] vào Giỏ hồ sơ (${metrics.remainingScore}/${metrics.baseScore}đ)`);
        showToast(`📥 Đã lưu an toàn phiếu của [${dvkd}] vào Giỏ hồ sơ!`);
    };

    if (basket[key]) {
        const oldSaved = basket[key].savedDateFull || basket[key].savedAt || '';
        const oldOwner = basket[key].user || basket[key].ownerFullName || '';
        openConfirmActionModal(
            "Phiếu đã tồn tại trong Giỏ hồ sơ",
            `Giỏ hồ sơ đã có phiếu của <b>${escapeHtml(dvkd)}</b> ngày <b>${dateVal.split('-').reverse().join('/')}</b>${oldOwner ? ` (CB: ${escapeHtml(oldOwner)})` : ''}${oldSaved ? ` lưu lúc ${escapeHtml(oldSaved)}` : ''}.<br><br>Bạn có muốn <b>cập nhật ghi đè</b> bằng phiếu hiện tại không?`,
            performSave,
            '#0052cc',
            'Cập nhật ghi đè'
        );
    } else {
        performSave();
    }
}

function openBasketModal() {
    switchBasketModalTab('list');
    document.getElementById('basketModal').style.display = 'flex';
}

function closeBasketModal() {
    document.getElementById('basketModal').style.display = 'none';
}

function switchBasketModalTab(tab) {
    const listDiv = document.getElementById('basketListContainer');
    const dashDiv = document.getElementById('basketDashboardContainer');
    const btnList = document.getElementById('tab_basket_list_btn');
    const btnDash = document.getElementById('tab_basket_dash_btn');
    if (tab === 'dashboard') {
        listDiv.style.display = 'none';
        dashDiv.style.display = 'block';
        btnDash.style.background = '#0f766e'; btnDash.style.color = '#fff';
        btnList.style.background = 'transparent'; btnList.style.color = '#0f172a';
        renderBasketDashboard();
    } else {
        listDiv.style.display = 'block';
        dashDiv.style.display = 'none';
        btnList.style.background = '#0f766e'; btnList.style.color = '#fff';
        btnDash.style.background = 'transparent'; btnDash.style.color = '#0f172a';
        renderBasketList();
    }
}

function renderBasketDashboard() {
    const basket = getUnitBasket();
    const keys = getVisibleBasketKeys(basket);
    const container = document.getElementById('basketDashboardContainer');
    if (!container) return;
    if (keys.length === 0) {
        container.innerHTML = `<p style="color:#64748b; font-style:italic; text-align:center; padding:20px 0;">Chưa có ĐVKD nào thuộc phạm vi tài khoản của bạn trong Giỏ hồ sơ để thống kê.</p>`;
        return;
    }

    const defaultBase = systemSettings.baseScore || 100;
    const unitRows = keys.map(k => {
        const item = basket[k];
        const m = item.summaryMetrics || { baseScore: defaultBase, remainingScore: defaultBase, totalDeductPoints: 0, failDeductCount: 0, failRemindCount: 0, followUpCount: 0, rankLabel: 'Đạt chuẩn' };
        const activeErrs = (item.errorList || []).filter(e => (typeof isBasketErrorActiveForItem === 'function') ? isBasketErrorActiveForItem(item, e) : true);
        const activeStaff = (Array.isArray(item.staffList) && item.staffList.length > 0) ? item.staffList : [];
        return {
            key: k,
            dvkd: item.dvkd || 'Chưa đặt tên',
            date: item.date ? item.date.split('-').reverse().join('/') : '',
            baseScore: m.baseScore || defaultBase,
            score: m.remainingScore,
            deductPts: m.totalDeductPoints,
            deductCnt: m.failDeductCount,
            remindCnt: m.failRemindCount,
            followCnt: m.followUpCount,
            rank: m.rankLabel,
            errCount: activeErrs.length,
            staffCount: activeStaff.length
        };
    }).sort((a, b) => b.score - a.score);

    const issueFreq = {};
    keys.forEach(k => {
        const item = basket[k];
        const errs = (item.errorList || []).filter(e => (typeof isBasketErrorActiveForItem === 'function') ? isBasketErrorActiveForItem(item, e) : true);
        errs.forEach(e => {
            let label = (e.itemTitle || (e.desc || '').split(':')[0] || 'Lỗi khác').trim();
            if (e.linkedCriteriaId === '3_1_6' || /^(6\.\s*)?Sắp xếp mặt bàn quầy giao dịch/i.test(label)) {
                label = 'Sắp xếp mặt bàn quầy giao dịch';
            }
            issueFreq[label] = (issueFreq[label] || 0) + 1;
        });
    });
    const topIssues = Object.entries(issueFreq).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const avgScore = Math.round(unitRows.reduce((s, r) => s + r.score, 0) / unitRows.length);

    container.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:8px; margin-bottom:12px;">
            <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:8px; border-radius:8px; text-align:center;">
                <div style="font-size:11px; color:#1e40af; font-weight:600;">Số ĐVKD đã chấm</div>
                <div style="font-size:18px; font-weight:800; color:#0052cc;">${unitRows.length} ĐVKD</div>
            </div>
            <div style="background:#ecfdf5; border:1px solid #a7f3d0; padding:8px; border-radius:8px; text-align:center;">
                <div style="font-size:11px; color:#047857; font-weight:600;">Điểm Trung bình</div>
                <div style="font-size:18px; font-weight:800; color:#059669;">${avgScore} / ${defaultBase}</div>
            </div>
            <div style="background:#fef2f2; border:1px solid #fecaca; padding:8px; border-radius:8px; text-align:center;">
                <div style="font-size:11px; color:#b91c1c; font-weight:600;">Tổng tồn tại</div>
                <div style="font-size:18px; font-weight:800; color:#dc2626;">${unitRows.reduce((s, r) => s + r.errCount + r.staffCount, 0)} mục</div>
            </div>
        </div>

        <div style="font-weight:700; font-size:12.5px; color:#0f172a; margin-bottom:6px;">🏆 Bảng xếp hạng Điểm tuân thủ CLDV:</div>
        <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; font-size:11.5px; margin-bottom:14px;">
                <thead>
                    <tr style="background:#f1f5f9; border-bottom:2px solid #cbd5e1;">
                        <th style="padding:5px; border:1px solid #cbd5e1;">Hạng</th>
                        <th style="padding:5px; border:1px solid #cbd5e1; text-align:left;">ĐVKD</th>
                        <th style="padding:5px; border:1px solid #cbd5e1;">Ngày</th>
                        <th style="padding:5px; border:1px solid #cbd5e1;">Điểm</th>
                        <th style="padding:5px; border:1px solid #cbd5e1;">Trừ điểm</th>
                        <th style="padding:5px; border:1px solid #cbd5e1;">Nhắc</th>
                    </tr>
                </thead>
                <tbody>
                    ${unitRows.map((r, i) => `
                        <tr>
                            <td style="padding:5px; border:1px solid #e2e8f0; text-align:center; font-weight:700;">#${i+1}</td>
                            <td style="padding:5px; border:1px solid #e2e8f0; font-weight:600;">${escapeHtml(r.dvkd)}</td>
                            <td style="padding:5px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.date)}</td>
                            <td style="padding:5px; border:1px solid #e2e8f0; text-align:center; font-weight:800; color:${r.score >= Math.round(r.baseScore * 0.9) ? '#059669' : '#dc2626'};">${r.score}/${r.baseScore}</td>
                            <td style="padding:5px; border:1px solid #e2e8f0; text-align:center; color:#dc2626;">-${r.deductPts}đ (${r.deductCnt})</td>
                            <td style="padding:5px; border:1px solid #e2e8f0; text-align:center;">${r.remindCnt}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        ${topIssues.length > 0 ? `
            <div style="font-weight:700; font-size:12.5px; color:#b91c1c; margin-bottom:6px;">📌 Top hạng mục hay vi phạm nhất:</div>
            <ul style="margin:0; padding-left:18px; font-size:12px; color:#334155;">
                ${topIssues.map(([name, cnt]) => `<li><b>${escapeHtml(name)}:</b> lặp lại tại <b>${cnt}/${unitRows.length}</b> ĐVKD</li>`).join('')}
            </ul>
        ` : ''}
    `;
}

function renderBasketList() {
    const basket = getUnitBasket();
    const keys = getVisibleBasketKeys(basket);
    const container = document.getElementById('basketListContainer');
    if (!container) return;

    if (keys.length === 0) {
        container.innerHTML = `<p style="color:#64748b; font-style:italic; padding:20px 0;">Chưa có phiếu ĐVKD nào thuộc phạm vi tài khoản của bạn trong Giỏ hồ sơ.</p>`;
        return;
    }

    const defaultBase = systemSettings.baseScore || 100;
    container.innerHTML = keys.map(key => {
        const item = basket[key];
        const m = item.summaryMetrics || { baseScore: defaultBase, remainingScore: defaultBase, totalDeductPoints: 0, totalFail: 0 };
        const baseVal = m.baseScore || defaultBase;
        const dStr = item.date ? item.date.split('-').reverse().join('/') : 'Chưa chọn ngày';
        const activeErrCnt = Array.isArray(item.errorList)
            ? item.errorList.filter(e => (typeof isBasketErrorActiveForItem === 'function') ? isBasketErrorActiveForItem(item, e) : true).length
            : ((m.totalFail || 0) + (m.pendingCount || 0));
        const activeStaffCnt = (Array.isArray(item.staffList) && item.staffList.length > 0) ? item.staffList.length : 0;
        const totalIssues = activeErrCnt + activeStaffCnt;
        const safeKey = escJsInAttr(key);
        const deductNote = (m.totalDeductPoints > 0)
            ? `Điểm trừ: <b style="color:#dc2626;">-${m.totalDeductPoints} điểm</b> | `
            : '';
        return `
            <div class="basket-item">
                <div class="basket-item-info">
                    <b style="color:#0f172a; font-size:14px;">🏢 ${escapeHtml(item.dvkd || 'Chưa đặt tên')}</b>
                    <span style="color:#64748b; font-size:11.5px;">(Ngày: ${escapeHtml(dStr)} • CB: ${escapeHtml(item.user || item.ownerFullName || 'N/A')} • Lưu: ${escapeHtml(item.savedDateFull || item.savedAt)})</span><br>
                    <span style="font-size:12px; color:#1e3a8a;">
                        ${deductNote}Tồn tại: <b style="color:${totalIssues > 0 ? '#dc2626' : '#059669'};">${totalIssues}</b>
                    </span>
                </div>
                <div class="basket-item-btns">
                    <button type="button" class="btn-basket-sm" style="background:#0052cc; color:#fff; border-color:#0052cc;" onclick="loadFromBasket('${safeKey}')">📂 Mở phiếu</button>
                    <button type="button" class="btn-basket-sm" style="color:#dc2626; border-color:#fca5a5;" onclick="deleteFromBasket('${safeKey}')">🗑 Xóa</button>
                </div>
            </div>
        `;
    }).join('');
}

function loadFromBasket(key) {
    const basket = getUnitBasket();
    if (!basket[key]) return;
    const doLoad = () => {
        const clonedItem = deepCloneAuditData(basket[key]);
        restoreStateObject(clonedItem);
        const card = document.getElementById('unit_info_card');
        const btn = document.getElementById('unit_toggle_btn');
        if (card) card.classList.remove('expanded');
        if (btn) btn.innerText = 'Sửa ▼';
        setAppScreen('audit');
        const firstActiveZone = (typeof getActiveZoneNumbers === 'function' && getActiveZoneNumbers()[0]) || 1;
        if (typeof switchAuditZone === 'function') switchAuditZone(firstActiveZone);
        saveDraft();
        closeBasketModal();
        showToast(`✔ Đã mở phiếu đánh giá của [${clonedItem.dvkd}]!`);
    };
    const curDvkd = isAuditSessionActive
        ? (document.getElementById('inp_dvkd')?.value || '').trim()
        : ((_cachedHubDraft && _cachedHubDraft.dvkd) ? String(_cachedHubDraft.dvkd).trim() : '');
    const curHasWork = isAuditSessionActive
        ? !!(curDvkd || errorList.length > 0 || staffList.length > 0 || Object.values(verifiedCriteriaMap).some(Boolean))
        : !!(_cachedHubDraft && hasMeaningfulDraft(_cachedHubDraft));
    const curDate = isAuditSessionActive
        ? (document.getElementById('inp_date')?.value || '')
        : ((_cachedHubDraft && _cachedHubDraft.date) || '');
    const curKey = `${curDvkd}__${curDate}`;
    if (curHasWork) {
        const isSameUnit = (curKey === key);
        const msgHtml = isSameUnit
            ? `Bạn đang có bản nháp dở của <b>${escapeHtml(curDvkd || key)}</b>. Mở lại bản đã lưu trong Giỏ sẽ <b>ghi đè mọi chỉnh sửa chưa lưu</b> trên bản nháp hiện tại.<br><br>Bạn có chắc chắn muốn tiếp tục không?`
            : `Phiếu đang chấm dở hiện tại${curDvkd ? ` (<b>${escapeHtml(curDvkd)}</b>)` : ''} sẽ được thay thế bằng phiếu của <b>${escapeHtml(basket[key].dvkd || key)}</b>.<br><br>Nếu chưa bấm <b>📥 Lưu Giỏ</b> cho phiếu hiện tại, bạn nên Hủy và lưu lại trước.`;
        openConfirmActionModal(
            "Xác nhận mở phiếu từ Giỏ hồ sơ",
            msgHtml,
            doLoad,
            '#0052cc',
            isSameUnit ? 'Nạp lại từ Giỏ' : 'Mở phiếu đã chọn'
        );
    } else {
        doLoad();
    }
}

function deleteFromBasket(key) {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && !currentUser.perms.basketDel) {
        showToast("⛔ Bạn không được cấp quyền xóa phiếu khỏi Giỏ hồ sơ!");
        return;
    }
    const basket = getUnitBasket();
    const target = basket[key];
    if (!target) return;
    openConfirmActionModal(
        "Xác nhận xóa phiếu trong Giỏ",
        `Bạn có chắc chắn muốn xóa vĩnh viễn phiếu của <b>${escapeHtml(target.dvkd || key)}</b> khỏi Giỏ hồ sơ không?`,
        () => {
            delete basket[key];
            persistUnitBasket(basket);
            updateBasketCountBadge();
            renderBasketList();
            renderBasketDashboard();
            appendAuditLog(`Xóa phiếu ĐVKD [${target.dvkd || key}] khỏi Giỏ hồ sơ`);
            showToast("🗑 Đã xóa phiếu khỏi Giỏ hồ sơ!");
        },
        '#dc2626',
        'Xóa phiếu'
    );
}
