// =========================================================================
// 04-issue-media-sign.js: Bottom Sheet ghi lỗi, Ảnh mẫu, Nén/Watermark, Khoanh đỏ Canvas, Chữ ký
// =========================================================================

// === BOTTOM SHEET GHI NHẬN LỖI & CHỤP ẢNH (#issueBottomSheet) ===
function openIssueBottomSheet(id, initialStatus = null, advanceFocusOnSave = false) {
    if (!id) return;
    activeSheetCritId = id;
    sheetAdvanceAfterSave = !!advanceFocusOnSave;

    const curStatus = initialStatus || document.getElementById('s_' + id)?.value || 'Không đạt';
    sheetStatusValue = (curStatus === 'Đang khắc phục') ? 'Đang khắc phục' : 'Không đạt';

    const shortTitle = document.getElementById('short_lbl_' + id)?.innerText || extractCriteriaItemName(id, document.getElementById('lbl_' + id), false);
    const fullLabel = document.getElementById('lbl_' + id)?.innerText || shortTitle;

    const titleEl = document.getElementById('sheet_crit_title');
    if (titleEl) titleEl.innerText = `${id.replace(/_/g, '.')} • ${shortTitle}`;

    // Populate quick tags
    const chipsWrap = document.getElementById('sheet_quick_chips');
    if (chipsWrap) {
        const tags = getContextQuickTags(id, fullLabel);
        chipsWrap.innerHTML = tags.map(t => `<button type="button" class="quick-chip-btn" onclick="sheetAddQuickTag('${t.replace(/'/g, "\\'")}')">+ ${escapeHtml(t)}</button>`).join('');
    }

    // Special 13-position picker for 3_1_6
    const sub316Wrap = document.getElementById('sheet_sub316_wrap');
    const sub316Chips = document.getElementById('sheet_sub316_chips');
    if (sub316Wrap && sub316Chips) {
        if (id === '3_1_6') {
            const origBoxes = Array.from(document.querySelectorAll('.sub-check-3_1_6'));
            sub316Chips.innerHTML = origBoxes.map((cb, idx) => `
                <label>
                    <input type="checkbox" class="sub-chip-check sheet-sub-316" data-orig-idx="${idx}" ${cb.checked ? 'checked' : ''} onchange="sheetSyncSub316(${idx}, this.checked)">
                    <span class="sub-chip-label">+ ${escapeHtml(cb.value.split(' (')[0])}</span>
                </label>
            `).join('');
            sub316Wrap.style.display = 'block';
        } else {
            sub316Wrap.style.display = 'none';
            sub316Chips.innerHTML = '';
        }
    }

    // Load values from real underlying criterion inputs
    const noteEl = document.getElementById('sheet_note');
    const typeEl = document.getElementById('sheet_type');
    const ptEl = document.getElementById('sheet_pt');
    const rmdEl = document.getElementById('sheet_rmd');
    const dtypeEl = document.getElementById('sheet_dtype');
    const dateEl = document.getElementById('sheet_date');
    const solEl = document.getElementById('sheet_sol');

    if (noteEl) noteEl.value = document.getElementById('inote_' + id)?.value || '';
    if (typeEl) typeEl.value = document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ';
    if (ptEl) {
        ptEl.value = document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm';
        const canCustomDeduct = !currentUser || currentUser.role === 'admin' || !currentUser.perms || currentUser.perms.customDeduct !== false;
        ptEl.disabled = !canCustomDeduct;
    }
    if (rmdEl) rmdEl.value = document.getElementById('irmd_' + id)?.value || 'Lần 1';
    if (dtypeEl) dtypeEl.value = document.getElementById('idtype_' + id)?.value || 'date';
    if (dateEl) dateEl.value = document.getElementById('idate_' + id)?.value || getOffsetDateISO(systemSettings.defaultDeadlineDays ?? 7);
    if (solEl) solEl.value = document.getElementById('isol_' + id)?.value || DEFAULT_SOL_FAIL;

    // Reset advanced panel to collapsed for clean look
    document.getElementById('sheet_adv_panel')?.classList.remove('open');
    const advBtn = document.getElementById('sheet_adv_btn');
    if (advBtn) advBtn.innerText = '⚙️ Thời hạn khắc phục & Đề xuất xử lý ▾';

    sheetRefreshStatusUI();
    sheetOnTypeChange();
    sheetOnDateTypeChange();
    sheetRenderThumbs();

    const saveBtn = document.getElementById('btn_sheet_save');
    if (saveBtn) {
        saveBtn.innerText = sheetAdvanceAfterSave ? '💾 Lưu & Sang câu tiếp ➔' : '💾 Lưu ghi nhận';
    }

    const overlay = document.getElementById('issueBottomSheet');
    if (overlay) overlay.classList.add('open');
}

function sheetRefreshStatusUI() {
    const isPending = (sheetStatusValue === 'Đang khắc phục');
    document.getElementById('sheet_st_fail')?.classList.toggle('active', !isPending);
    document.getElementById('sheet_st_pending')?.classList.toggle('active', isPending);
    const kicker = document.getElementById('sheet_kicker');
    if (kicker) {
        kicker.innerText = isPending ? '⏳ Đang theo dõi / Khắc phục' : '🔴 Ghi nhận lỗi không đạt';
        kicker.style.color = isPending ? '#d97706' : '#dc2626';
    }
    document.getElementById('btn_sheet_save')?.classList.toggle('pending-mode', isPending);
}

function sheetSetStatus(val) {
    sheetStatusValue = (val === 'Đang khắc phục') ? 'Đang khắc phục' : 'Không đạt';
    const typeEl = document.getElementById('sheet_type');
    const solEl = document.getElementById('sheet_sol');
    if (sheetStatusValue === 'Đang khắc phục') {
        if (typeEl) typeEl.value = 'Theo dõi';
        if (solEl && (!solEl.value.trim() || solEl.value.trim() === DEFAULT_SOL_FAIL)) solEl.value = DEFAULT_SOL_PENDING;
    } else {
        if (typeEl && typeEl.value === 'Theo dõi') typeEl.value = 'Ghi nhận trừ điểm tuân thủ';
        if (solEl && (!solEl.value.trim() || solEl.value.trim() === DEFAULT_SOL_PENDING)) solEl.value = DEFAULT_SOL_FAIL;
    }
    sheetRefreshStatusUI();
    sheetOnTypeChange();
}

function sheetSyncSub316(origIdx, checked) {
    const origBoxes = document.querySelectorAll('.sub-check-3_1_6');
    if (origBoxes[origIdx]) {
        origBoxes[origIdx].checked = !!checked;
    }
}

function sheetAddQuickTag(text) {
    const noteEl = document.getElementById('sheet_note');
    if (!noteEl) return;
    const cur = noteEl.value.trim();
    if (!cur) {
        noteEl.value = text;
    } else if (!cur.toLowerCase().includes(text.toLowerCase())) {
        noteEl.value = cur + ', ' + text.toLowerCase();
    }
    noteEl.focus();
}

function sheetOnTypeChange() {
    const typeVal = document.getElementById('sheet_type')?.value || '';
    const ptWrap = document.getElementById('sheet_pt_wrap');
    const rmdWrap = document.getElementById('sheet_rmd_wrap');
    if (ptWrap) ptWrap.style.display = (typeVal === 'Ghi nhận trừ điểm tuân thủ') ? 'block' : 'none';
    if (rmdWrap) rmdWrap.style.display = (typeVal === 'Nhắc nhở (không trừ điểm)') ? 'block' : 'none';
}

function sheetOnDateTypeChange() {
    const dtVal = document.getElementById('sheet_dtype')?.value || 'date';
    const isDate = (dtVal === 'date');
    const dWrap = document.getElementById('sheet_date_wrap');
    const pills = document.getElementById('sheet_dl_pills');
    if (dWrap) dWrap.style.display = isDate ? 'block' : 'none';
    if (pills) pills.style.display = isDate ? 'flex' : 'none';
}

function sheetToggleAdv() {
    const panel = document.getElementById('sheet_adv_panel');
    const btn = document.getElementById('sheet_adv_btn');
    if (!panel) return;
    const isOpen = panel.classList.toggle('open');
    if (btn) btn.innerText = isOpen ? '⚙️ Thu gọn Thời hạn & Hướng xử lý ▲' : '⚙️ Thời hạn khắc phục & Đề xuất xử lý ▾';
}

function sheetSetQuickDeadline(days) {
    const dtypeEl = document.getElementById('sheet_dtype');
    const dateEl = document.getElementById('sheet_date');
    if (dtypeEl) dtypeEl.value = 'date';
    if (dateEl) dateEl.value = getOffsetDateISO(days);
    sheetOnDateTypeChange();
    showToast(`📅 Hạn khắc phục: ${days === 0 ? 'Hôm nay' : '+' + days + ' ngày'}`);
}

function sheetHandleImgUpload(event) {
    if (!activeSheetCritId) return;
    handleInlineImgUpload(activeSheetCritId, event);
}

function sheetRenderThumbs() {
    const thumbsEl = document.getElementById('sheet_thumbs');
    const cntEl = document.getElementById('sheet_img_cnt');
    if (!thumbsEl || !activeSheetCritId) return;
    const id = activeSheetCritId;
    const imgs = inlineCriteriaImages[id] || [];
    const tags = inlineCriteriaImgTags[id] || [];
    if (cntEl) cntEl.innerText = imgs.length;
    thumbsEl.innerHTML = imgs.map((src, i) => {
        const tag = tags[i] || 'Trước KP';
        const isAfter = tag === 'Sau KP';
        return `
            <div class="inline-thumb-wrap" title="Chạm vào ảnh để vẽ khoanh đỏ vị trí lỗi">
                <img src="${src}" onclick="openAnnotatorModal('inline', '${id}', ${i})">
                <button type="button" class="inline-thumb-tag ${isAfter ? 'after' : ''}" onclick="toggleInlineImgTag('${id}', ${i})">${tag}</button>
                <button type="button" class="inline-thumb-edit" onclick="openAnnotatorModal('inline', '${id}', ${i})">🖍️ Vẽ</button>
                <button type="button" class="inline-thumb-del" onclick="removeInlineThumb('${id}', ${i})">×</button>
            </div>
        `;
    }).join('');
}

function closeIssueBottomSheet() {
    const overlay = document.getElementById('issueBottomSheet');
    if (overlay) overlay.classList.remove('open');
    activeSheetCritId = null;
    sheetAdvanceAfterSave = false;
}

function sheetRevertToPass() {
    const id = activeSheetCritId;
    if (!id) { closeIssueBottomSheet(); return; }
    const rowBox = document.getElementById('row_box_' + id);
    const passBtn = rowBox ? rowBox.querySelector('.btn-eval.pass') : null;
    if (passBtn) setRate(id, 'Đạt', passBtn, true);
    closeIssueBottomSheet();
    if (auditSubView === 'stage' && stageViewMode === 'focus') renderFocusCard();
    showToast("✔ Đã đổi tiêu chí về trạng thái Đạt!");
}

function saveIssueBottomSheet() {
    const id = activeSheetCritId;
    const shouldAdvance = sheetAdvanceAfterSave;
    if (!id) { closeIssueBottomSheet(); return; }

    // Đồng bộ trạng thái nếu người dùng đổi giữa Không đạt / Đang khắc phục trong sheet
    const curVal = document.getElementById('s_' + id)?.value || '';
    if (curVal !== sheetStatusValue) {
        const rowBox = document.getElementById('row_box_' + id);
        const targetBtn = rowBox ? rowBox.querySelector(sheetStatusValue === 'Đang khắc phục' ? '.btn-eval.pending' : '.btn-eval.fail') : null;
        if (targetBtn) setRate(id, sheetStatusValue, targetBtn, true);
    }

    // Ghi ngược toàn bộ dữ liệu từ Bottom Sheet vào DOM chuẩn của tiêu chí
    const setVal = (domId, val) => { const el = document.getElementById(domId); if (el) el.value = val; };
    setVal('inote_' + id, (document.getElementById('sheet_note')?.value || '').trim());
    setVal('itype_' + id, document.getElementById('sheet_type')?.value || 'Ghi nhận trừ điểm tuân thủ');
    setVal('ipt_' + id, document.getElementById('sheet_pt')?.value || 'Trừ 1 điểm');
    setVal('irmd_' + id, document.getElementById('sheet_rmd')?.value || 'Lần 1');
    setVal('idtype_' + id, document.getElementById('sheet_dtype')?.value || 'date');
    setVal('idate_' + id, document.getElementById('sheet_date')?.value || '');
    setVal('isol_' + id, (document.getElementById('sheet_sol')?.value || '').trim() || DEFAULT_SOL_FAIL);

    onInlineTypeChange(id, true);
    onInlineDateTypeChange(id, true);
    onInlineIssueChange(id, false);
    syncRowIssueSummaryPill(id);

    closeIssueBottomSheet();
    showToast("💾 Đã lưu ghi nhận tồn tại!");

    if (shouldAdvance && auditSubView === 'stage' && stageViewMode === 'focus') {
        const rows = getStageRows(currentActiveTab);
        if (focusCardIndex < rows.length - 1) {
            focusCardIndex++;
            focusShowSpec = false;
            focusShowDesk13 = false;
        }
        renderFocusCard();
    }
}



function toggleSpecDetail(id) {
    const box = document.getElementById('spec_box_' + id);
    if (box) box.classList.toggle('open');
}

function toggleDeskDetail(id) {
    const box = document.getElementById('desk_detail_' + id);
    const btn = document.getElementById('btn_desk_toggle_' + id);
    if (!box) return;
    const willOpen = (box.style.display !== 'block');
    box.style.display = willOpen ? 'block' : 'none';
    if (btn) btn.innerText = willOpen ? '📋 13 vị trí chuẩn ▲' : '📋 13 vị trí chuẩn ▼';
}

function quickJumpToStaff() {
    switchStepTab(8);
    toggleSectionState('staff', true);
    setTimeout(() => {
        const stName = document.getElementById('st_name');
        if (stName) stName.focus();
    }, 250);
    showToast("👤 Mời bạn nhập thông tin CBNV / Tập thể vi phạm!");
}

function toggleManualErrorBox() {
    const box = document.getElementById('manual_error_form_box');
    if (!box) return;
    const banner = document.getElementById('err_linked_banner');
    const descLbl = document.getElementById('err_desc_label');
    if (box.style.display === 'none') {
        if (editingErrorIndex < 0 && banner) banner.style.display = 'none';
        if (editingErrorIndex < 0 && descLbl) descLbl.innerText = 'Hạng mục & Thực tế ghi nhận tại ĐVKD:';
        box.style.display = 'block';
    } else {
        box.style.display = 'none';
    }
}

function openSampleModal(id) {
    currentSampleId = id;
    const lblEl = document.getElementById('lbl_' + id);
    const descText = lblEl ? lblEl.innerHTML : 'Tiêu chí ' + id;
    document.getElementById('sampleModalTitle').innerText = 'Quy chuẩn mẫu - Mục ' + id.replace(/_/g, '.');
    document.getElementById('sampleModalDesc').style.display = 'block';
    document.getElementById('sampleModalDesc').innerHTML = descText;
    const isAdmin = currentUser && currentUser.role === 'admin';
    const canEditSample = isAdmin || (currentUser && currentUser.perms && currentUser.perms.editSample);
    document.getElementById('sampleModalUploadWrap').style.display = canEditSample ? 'block' : 'none';
    const btnHideSmp = document.getElementById('btnHideSampleInModal');
    if (btnHideSmp) btnHideSmp.style.display = isAdmin ? 'inline-block' : 'none';

    const savedImg = getSampleImageForId(id);
    const fallbackSvg = getOfflineSamplePlaceholderSvg(id);
    const imgSrc = savedImg || sampleImages[id] || fallbackSvg;
    document.getElementById('sampleModalImgBox').innerHTML = `<img src="${imgSrc}" alt="Ảnh mẫu tiêu chí ${id}" onerror="this.onerror=null; this.src='${fallbackSvg}';">`;
    document.getElementById('sampleModal').style.display = 'flex';
}

function openReportImageLightbox(imgSrc, caption) {
    currentSampleId = null;
    document.getElementById('sampleModalTitle').innerText = caption || 'Xem chi tiết Hình ảnh minh chứng';
    document.getElementById('sampleModalDesc').style.display = 'none';
    document.getElementById('sampleModalUploadWrap').style.display = 'none';
    document.getElementById('sampleModalImgBox').innerHTML = `<img src="${imgSrc}" style="max-height:70vh;" alt="Ảnh minh chứng">`;
    document.getElementById('sampleModal').style.display = 'flex';
}

function closeSampleModal() {
    document.getElementById('sampleModal').style.display = 'none';
}

function handleUploadSampleImg(event) {
    const file = event.target.files && event.target.files[0];
    if (!file || !currentSampleId) return;
    const targetSampleId = currentSampleId;
    compressImage(file, 900, 0.75, async function(base64) {
        const ok = await saveSampleImageForId(targetSampleId, base64);
        document.getElementById('sampleModalImgBox').innerHTML = `<img src="${base64}" alt="Ảnh mẫu">`;
        if (ok) {
            showToast("✔ Đã lưu an toàn ảnh mẫu vào bộ nhớ trình duyệt (IndexedDB)!");
        } else {
            showToast("⚠ Không thể lưu ảnh mẫu (bộ nhớ trình duyệt đầy). Vui lòng thử ảnh nhỏ hơn!");
        }
    }, false);
    event.target.value = "";
}

// Nén ảnh & Tự động đóng dấu Watermark (Tên ĐVKD + Ngày giờ chụp)
function compressImage(file, maxWidth, quality, callback, applyWatermark = true) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = function(e) {
        const img = new Image();
        img.src = e.target.result;
        img.onload = function() {
            let w = img.width, h = img.height;
            if (w > maxWidth) { h = Math.round((h * maxWidth) / w); w = maxWidth; }
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            const shouldWatermark = applyWatermark && document.getElementById('chk_watermark_img')?.checked;
            if (shouldWatermark) {
                const dvkd = document.getElementById('inp_dvkd')?.value.trim() || 'VAB-CLDV';
                const nowStr = new Date().toLocaleString('vi-VN', { hour12: false });
                const wmText = `${dvkd} • ${nowStr}`;
                const fontSize = Math.max(12, Math.round(w * 0.022));
                ctx.font = `bold ${fontSize}px Inter, sans-serif`;
                const textWidth = ctx.measureText(wmText).width;
                const padX = 8, padY = 5;
                const boxH = fontSize + padY * 2;
                ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
                ctx.fillRect(w - textWidth - padX * 2 - 8, h - boxH - 8, textWidth + padX * 2, boxH);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(wmText, w - textWidth - padX - 8, h - padY - 10);
            }
            callback(canvas.toDataURL('image/jpeg', quality));
        };
    };
}

// === CÔNG CỤ VẼ KHOANH ĐỎ / KHUNG VUÔNG / HÌNH TRÒN / MŨI TÊN + UNDO TỪNG BƯỚC ===
let annotatorTarget = null;
let annotatorColor = '#ef4444';
let annotatorTool = 'pen';
let annotatorHistory = [];
let annotStartPos = null;
let annotSnapshotBeforeDrag = null;
let isDrawingAnnot = false;

function setAnnotatorTool(tool) {
    annotatorTool = tool;
    ['pen', 'rect', 'circle', 'arrow'].forEach(t => {
        const btn = document.getElementById('ann_tool_' + t);
        if (btn) {
            btn.style.background = (t === tool) ? '#fee2e2' : '#fff';
            btn.style.borderColor = (t === tool) ? '#ef4444' : '#cbd5e1';
            btn.style.color = (t === tool) ? '#b91c1c' : '#0f172a';
        }
    });
}

function openAnnotatorModal(mode, id, idx) {
    let src = '';
    let origSrc = '';
    if (mode === 'inline') {
        src = (inlineCriteriaImages[id] && inlineCriteriaImages[id][idx]) || '';
        origSrc = (inlineCriteriaOrigImages[id] && inlineCriteriaOrigImages[id][idx]) || src;
    } else if (mode === 'errorList') {
        src = (errorList[id] && errorList[id].imgs && errorList[id].imgs[idx]) || '';
        const linkedId = errorList[id]?.linkedCriteriaId;
        origSrc = (linkedId && inlineCriteriaOrigImages[linkedId] && inlineCriteriaOrigImages[linkedId][idx]) || src;
    }
    if (!src) return;
    annotatorTarget = { mode, id, idx, originalSrc: origSrc };
    annotatorHistory = [];
    setAnnotatorTool('pen');
    setAnnotatorColor(annotatorColor || '#ef4444');
    loadImgToAnnotatorCanvas(src, true);
    document.getElementById('annotatorModal').style.display = 'flex';
}

function loadImgToAnnotatorCanvas(src, pushHistory = false) {
    const canvas = document.getElementById('annotatorCanvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = function() {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        if (pushHistory) {
            annotatorHistory = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
        }
    };
    img.src = src;
}

function setAnnotatorColor(c) {
    annotatorColor = c;
    const btnRed = document.getElementById('ann_color_red');
    const btnYel = document.getElementById('ann_color_yellow');
    if (btnRed) {
        const isRed = (c === '#ef4444');
        btnRed.style.background = isRed ? '#fee2e2' : '#fff';
        btnRed.style.border = isRed ? '2px solid #ef4444' : '1px solid #ef4444';
    }
    if (btnYel) {
        const isYel = (c === '#facc15');
        btnYel.style.background = isYel ? '#fef9c3' : '#fff';
        btnYel.style.border = isYel ? '2px solid #eab308' : '1px solid #eab308';
    }
}

function undoAnnotatorStep() {
    if (annotatorHistory.length <= 1) {
        showToast("ℹ Đã ở bước đầu tiên!");
        return;
    }
    annotatorHistory.pop();
    const canvas = document.getElementById('annotatorCanvas');
    const ctx = canvas.getContext('2d');
    ctx.putImageData(annotatorHistory[annotatorHistory.length - 1], 0, 0);
}

function resetAnnotatorCanvas() {
    if (annotatorTarget && annotatorTarget.originalSrc) {
        loadImgToAnnotatorCanvas(annotatorTarget.originalSrc, true);
        showToast("🔄 Đã khôi phục lại ảnh chụp gốc 100%!");
    }
}

function closeAnnotatorModal() {
    document.getElementById('annotatorModal').style.display = 'none';
    annotatorTarget = null;
}

function saveAnnotatedImage() {
    if (!annotatorTarget) return;
    const canvas = document.getElementById('annotatorCanvas');
    const newDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const { mode, id, idx } = annotatorTarget;

    if (mode === 'inline' && inlineCriteriaImages[id]) {
        inlineCriteriaImages[id][idx] = newDataUrl;
        renderInlineThumbs(id);
        onInlineIssueChange(id);
    } else if (mode === 'errorList' && errorList[id] && errorList[id].imgs) {
        errorList[id].imgs[idx] = newDataUrl;
        const linkedId = errorList[id].linkedCriteriaId;
        if (linkedId && inlineCriteriaImages[linkedId]) {
            inlineCriteriaImages[linkedId][idx] = newDataUrl;
            renderInlineThumbs(linkedId);
        }
        renderErrors();
        saveDraft();
    }
    closeAnnotatorModal();
    showToast("🖍️ Đã lưu hình ảnh kèm nét khoanh đánh dấu lỗi!");
}

// === CHỮ KÝ ĐIỆN TỬ TRÊN BIÊN BẢN ===
let currentSigRole = 'manager';
function openSignatureModal(role) {
    currentSigRole = role;
    document.getElementById('sigModalTitle').innerText = role === 'manager'
        ? '✍️ Chữ ký Trưởng Đơn vị / Phụ trách ĐVKD'
        : '✍️ Chữ ký Cán bộ Đánh giá';
    document.getElementById('signatureModal').style.display = 'flex';
    const c = document.getElementById('signaturePadCanvas');
    if (c) {
        const rect = c.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (rect.width > 50 && rect.height > 50) {
            c.width = Math.round(rect.width * dpr);
            c.height = Math.round(rect.height * dpr);
        }
    }
    clearSignaturePad();
}

function clearSignaturePad() {
    const c = document.getElementById('signaturePadCanvas');
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
    hasSignatureStroke = false;
}

function closeSignatureModal() {
    document.getElementById('signatureModal').style.display = 'none';
}

function saveSignaturePad() {
    const c = document.getElementById('signaturePadCanvas');
    if (!c) return;
    if (!hasSignatureStroke) {
        signaturesData[currentSigRole] = null;
        renderSignatureBoxesOnPreview();
        if (currentActiveTab === 9) refreshExportHubPanel();
        saveDraft();
        closeSignatureModal();
        showToast("🗑 Đã xóa chữ ký điện tử!");
        return;
    }
    const dataUrl = c.toDataURL('image/png');
    signaturesData[currentSigRole] = dataUrl;
    renderSignatureBoxesOnPreview();
    if (currentActiveTab === 9) refreshExportHubPanel();
    saveDraft();
    closeSignatureModal();
    showToast("✍️ Đã chèn chữ ký điện tử vào Biên bản!");
}

function renderSignatureBoxesOnPreview() {
    const mBox = document.getElementById('sig_box_manager');
    const eBox = document.getElementById('sig_box_evaluator');
    if (mBox) {
        mBox.innerHTML = signaturesData.manager
            ? `<img src="${signaturesData.manager}" alt="Chữ ký Trưởng ĐV">`
            : `<span class="sig-placeholder-hint">✍️ Chạm để ký trực tiếp</span>`;
    }
    if (eBox) {
        eBox.innerHTML = signaturesData.evaluator
            ? `<img src="${signaturesData.evaluator}" alt="Chữ ký CB Đánh giá">`
            : `<span class="sig-placeholder-hint">✍️ Chạm để ký trực tiếp</span>`;
    }
}
