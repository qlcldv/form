// =========================================================================
// 04-issue-media-sign.js: Bottom Sheet ghi lỗi, Ảnh mẫu, Nén/Watermark, Khoanh đỏ Canvas, Chữ ký
// =========================================================================

let _sheetInitialNote = '';
let _sheetIsQuickCapture = false;
let _sheetVoiceRec = null;

function stopSheetVoiceInput() {
    if (_sheetVoiceRec) {
        try { _sheetVoiceRec.abort(); } catch (e) {}
        _sheetVoiceRec = null;
    }
    const btn = document.getElementById('btn_sheet_voice');
    if (btn) {
        btn.classList.remove('listening');
    }
}

function startSheetVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
        showToast("Trình duyệt này chưa hỗ trợ ghi âm giọng nói. Bạn hãy dùng nút micro trên bàn phím điện thoại.");
        return;
    }
    if (_sheetVoiceRec) {
        stopSheetVoiceInput();
        showToast("Đã dừng nhận diện giọng nói.");
        return;
    }
    const btn = document.getElementById('btn_sheet_voice');
    try {
        const rec = new SpeechRec();
        rec.lang = 'vi-VN';
        rec.continuous = false;
        rec.interimResults = false;
        _sheetVoiceRec = rec;

        if (btn) {
            btn.classList.add('listening');
        }
        showToast("Mời bạn nói mô tả lỗi bằng tiếng Việt...");

        rec.onresult = function(ev) {
            const transcript = Array.from(ev.results || [])
                .map(r => r[0] && r[0].transcript ? r[0].transcript.trim() : '')
                .filter(Boolean)
                .join(' ')
                .trim();
            if (transcript) {
                const noteEl = document.getElementById('sheet_note');
                if (noteEl) {
                    const cur = noteEl.value.trim();
                    noteEl.value = cur ? `${cur}, ${transcript}` : transcript;
                    noteEl.focus();
                }
                showToast("Đã chuyển giọng nói thành ghi chú lỗi.");
            }
        };
        rec.onerror = function(ev) {
            const code = ev && ev.error ? ev.error : '';
            if (code === 'not-allowed' || code === 'service-not-allowed') {
                showToast("Trình duyệt chưa cấp quyền Micro. Vui lòng cho phép Micro trong cài đặt.");
            } else if (code === 'no-speech') {
                showToast("Chưa nghe thấy giọng nói. Hãy bấm micro và thử lại.");
            } else if (code !== 'aborted') {
                showToast("Không thể nhận diện giọng nói lúc này. Bạn hãy thử lại hoặc gõ tay.");
            }
        };
        rec.onend = function() {
            _sheetVoiceRec = null;
            if (btn) {
                btn.classList.remove('listening');
            }
        };
        rec.start();
    } catch (err) {
        stopSheetVoiceInput();
        showToast("Trình duyệt không thể khởi động Micro lúc này.");
    }
}

function openQuickCaptureBottomSheet() {
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền ghi nhận lỗi!");
        return;
    }
    const sel = document.getElementById('sheet_quick_crit_select');
    if (!sel) return;

    const zones = (typeof AUDIT_ZONES !== 'undefined' && Array.isArray(AUDIT_ZONES)) ? AUDIT_ZONES : [
        { zone: 1, secKey: 'sec1', permSec: 1, full: '1. Tiền sảnh & Bảo vệ' },
        { zone: 2, secKey: 'sec2', permSec: 2, full: '2. Không gian & Tiện ích KH' },
        { zone: 3, secKey: 'sec3', permSec: 3, full: '3. Quầy giao dịch & Tác phong' },
        { zone: 4, secKey: 'sec4', permSec: 4, full: '4. Nhà vệ sinh, Phòng họp, Kho' },
        { zone: 5, secKey: 'sec5', permSec: 5, full: '5. Chuyên đề kiểm tra trong kỳ' }
    ];

    const curZoneNum = (typeof lastCriteriaZone !== 'undefined' && lastCriteriaZone) ? lastCriteriaZone : 1;
    let firstInCurZone = null;
    let firstOverall = null;
    const groupsHtml = [];

    zones.forEach(z => {
        if (typeof isStageAllowedForCurrentUser === 'function' && !isStageAllowedForCurrentUser(z.permSec)) return;
        const stEl = document.getElementById(`${z.secKey}_eval_status`);
        if (stEl && stEl.value !== 'Yes') return;
        const container = document.getElementById(`${z.secKey}_container`);
        if (!container) return;
        const opts = [];
        container.querySelectorAll('.val-storage').forEach(el => {
            const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
            if (!rid) return;
            const shortTitle = document.getElementById('short_lbl_' + rid)?.innerText
                || (typeof extractCriteriaItemName === 'function' ? extractCriteriaItemName(rid, document.getElementById('lbl_' + rid), false) : rid);
            if (!firstOverall) firstOverall = rid;
            if (z.zone === curZoneNum && !firstInCurZone) firstInCurZone = rid;
            opts.push(`<option value="${escapeHtml(rid)}">${escapeHtml(rid.replace(/_/g, '.'))} • ${escapeHtml(shortTitle)}</option>`);
        });
        if (opts.length > 0) {
            groupsHtml.push(`<optgroup label="${escapeHtml(z.full)}">${opts.join('')}</optgroup>`);
        }
    });

    if (!firstOverall) {
        showToast("⚠️ Hiện không có khu vực tiêu chí nào đang bật đánh giá!");
        return;
    }

    sel.innerHTML = groupsHtml.join('');
    const targetId = firstInCurZone || firstOverall;
    sel.value = targetId;
    openIssueBottomSheet(targetId, 'Không đạt', false, true);
}

function onQuickSheetCritChange(newId) {
    if (!newId || newId === activeSheetCritId) return;
    const oldId = activeSheetCritId;
    const typedNote = (document.getElementById('sheet_note')?.value || '').trim();
    const hadTypedNewNote = !!(typedNote && typedNote !== _sheetInitialNote);

    // Giữ lại ảnh vừa chụp trong phiên Chụp lỗi nhanh nếu tiêu chí cũ chưa bị chấm lỗi và tiêu chí mới chưa có ảnh
    if (oldId) {
        const oldVal = document.getElementById('s_' + oldId)?.value || 'Đạt';
        const oldImgs = inlineCriteriaImages[oldId] || [];
        const newImgs = inlineCriteriaImages[newId] || [];
        if (oldVal === 'Đạt' && oldImgs.length > 0 && newImgs.length === 0) {
            inlineCriteriaImages[newId] = [...oldImgs];
            inlineCriteriaOrigImages[newId] = [...(inlineCriteriaOrigImages[oldId] || oldImgs)];
            inlineCriteriaImgTags[newId] = [...(inlineCriteriaImgTags[oldId] || oldImgs.map(() => 'Trước KP'))];
            inlineCriteriaImages[oldId] = [];
            inlineCriteriaOrigImages[oldId] = [];
            inlineCriteriaImgTags[oldId] = [];
            if (typeof renderInlineThumbs === 'function') {
                renderInlineThumbs(oldId);
                renderInlineThumbs(newId);
            }
        }
    }

    openIssueBottomSheet(newId, null, false, true);

    if (hadTypedNewNote) {
        const noteEl = document.getElementById('sheet_note');
        if (noteEl && !noteEl.value.trim()) {
            noteEl.value = typedNote;
        }
    }
}

// === BOTTOM SHEET GHI NHẬN LỖI & CHỤP ẢNH (#issueBottomSheet) ===
function openIssueBottomSheet(id, initialStatus = null, advanceFocusOnSave = false, isQuickCapture = false) {
    if (!id) return;
    if (currentUser && currentUser.role !== 'admin' && currentUser.perms && currentUser.perms.eval === false) {
        showToast("⛔ Tài khoản của bạn chỉ có quyền Xem, không có quyền chấm điểm!");
        return;
    }
    stopSheetVoiceInput();
    activeSheetCritId = id;
    sheetAdvanceAfterSave = !!advanceFocusOnSave;
    _sheetIsQuickCapture = !!isQuickCapture;

    const quickWrap = document.getElementById('sheet_quick_crit_wrap');
    if (quickWrap) {
        quickWrap.style.display = _sheetIsQuickCapture ? 'block' : 'none';
        if (_sheetIsQuickCapture) {
            const quickSel = document.getElementById('sheet_quick_crit_select');
            if (quickSel) quickSel.value = id;
        }
    }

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
        chipsWrap.innerHTML = tags.map(t => {
            const jsSafe = String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
            return `<button type="button" class="quick-chip-btn" onclick="sheetAddQuickTag('${jsSafe}')">+ ${escapeHtml(t)}</button>`;
        }).join('');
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

    const loadedNote = document.getElementById('inote_' + id)?.value || '';
    if (noteEl) noteEl.value = loadedNote;
    _sheetInitialNote = loadedNote.trim();

    if (typeEl) {
        const storedType = document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ';
        typeEl.value = (sheetStatusValue === 'Đang khắc phục') ? 'Theo dõi' : storedType;
    }
    if (ptEl) {
        ptEl.value = document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm';
        const isAdm = (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) || (currentUser && currentUser.role === 'admin');
        const canCustomDeduct = !currentUser || isAdm || !currentUser.perms || currentUser.perms.customDeduct !== false;
        ptEl.disabled = !canCustomDeduct;
    }
    if (rmdEl) rmdEl.value = document.getElementById('irmd_' + id)?.value || 'Lần 1';
    if (dtypeEl) dtypeEl.value = document.getElementById('idtype_' + id)?.value || 'date';
    if (dateEl) dateEl.value = document.getElementById('idate_' + id)?.value || getOffsetDateISO(systemSettings.defaultDeadlineDays ?? 7);
    if (solEl) solEl.value = document.getElementById('isol_' + id)?.value || DEFAULT_SOL_FAIL;

    // Reset advanced panel to collapsed for clean look
    document.getElementById('sheet_adv_panel')?.classList.remove('open');

    // Chỉ hiện nút "Xóa lỗi này (đưa về Đạt)" khi đang sửa 1 lỗi đã có
    const existingVal = document.getElementById('s_' + id)?.value || 'Đạt';
    const revertWrap = document.getElementById('sheet_revert_wrap');
    if (revertWrap) {
        revertWrap.style.display = (existingVal === 'Không đạt' || existingVal === 'Đang khắc phục') ? 'block' : 'none';
    }

    sheetRefreshStatusUI();
    sheetOnTypeChange();
    sheetOnDateTypeChange();
    sheetRenderThumbs();
    updateSheetAdvSummaryLabel();

    const saveBtn = document.getElementById('btn_sheet_save');
    if (saveBtn) {
        saveBtn.innerText = sheetAdvanceAfterSave ? '✓ Lưu & Sang câu tiếp ➔' : (sheetStatusValue === 'Đang khắc phục' ? '✓ Lưu Đang xử lý' : '✓ Lưu lỗi');
    }

    const overlay = document.getElementById('issueBottomSheet');
    if (overlay) overlay.classList.add('open');
}

function updateSheetAdvSummaryLabel() {
    const panel = document.getElementById('sheet_adv_panel');
    const btn = document.getElementById('sheet_adv_btn');
    if (!btn) return;
    const isOpen = panel && panel.classList.contains('open');
    if (isOpen) {
        btn.innerText = '▾ Thu gọn tùy chọn khác';
        return;
    }
    const isPending = (sheetStatusValue === 'Đang khắc phục');
    const typeVal = document.getElementById('sheet_type')?.value || 'Ghi nhận trừ điểm tuân thủ';
    const ptVal = document.getElementById('sheet_pt')?.value || 'Trừ 1 điểm';
    const shortPt = ptVal.replace(' điểm', 'đ');
    const statusText = isPending ? 'Đang xử lý (0đ)' : (typeVal === 'Ghi nhận trừ điểm tuân thủ' ? shortPt : (typeVal.includes('Nhắc') ? 'Nhắc nhở' : 'Theo dõi'));
    const dlDays = systemSettings.defaultDeadlineDays ?? 7;
    btn.innerText = `▸ Khác: ${statusText} • Hạn +${dlDays} ngày • Đổi trạng thái / Xóa`;
}

function sheetRefreshStatusUI() {
    const isPending = (sheetStatusValue === 'Đang khắc phục');
    document.getElementById('sheet_st_fail')?.classList.toggle('active', !isPending);
    document.getElementById('sheet_st_pending')?.classList.toggle('active', isPending);
    const kicker = document.getElementById('sheet_kicker');
    if (kicker) {
        kicker.innerText = isPending ? '⏳ Đang theo dõi / Khắc phục' : '🔴 Ghi nhận lỗi';
        kicker.style.color = isPending ? '#d97706' : '#dc2626';
    }
    const saveBtn = document.getElementById('btn_sheet_save');
    if (saveBtn) {
        saveBtn.classList.toggle('pending-mode', isPending);
        if (!sheetAdvanceAfterSave) {
            saveBtn.innerText = isPending ? '✓ Lưu Đang xử lý' : '✓ Lưu lỗi';
        }
    }
    updateSheetAdvSummaryLabel();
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
    updateSheetAdvSummaryLabel();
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
    if (!panel) return;
    panel.classList.toggle('open');
    updateSheetAdvSummaryLabel();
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
    const safeId = String(id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const imgs = inlineCriteriaImages[id] || [];
    const tags = inlineCriteriaImgTags[id] || [];
    if (cntEl) cntEl.innerText = imgs.length;
    thumbsEl.innerHTML = imgs.map((src, i) => {
        const tag = tags[i] || 'Trước KP';
        const isAfter = tag === 'Sau KP';
        return `
            <div class="inline-thumb-wrap" title="Chạm vào ảnh để vẽ khoanh đỏ vị trí lỗi">
                <img src="${src}" onclick="openAnnotatorModal('inline', '${safeId}', ${i})">
                <button type="button" class="inline-thumb-tag ${isAfter ? 'after' : ''}" onclick="toggleInlineImgTag('${safeId}', ${i})">${escapeHtml(tag)}</button>
                <button type="button" class="inline-thumb-edit" onclick="openAnnotatorModal('inline', '${safeId}', ${i})">🖍️ Vẽ</button>
                <button type="button" class="inline-thumb-del" onclick="removeInlineThumb('${safeId}', ${i})">×</button>
            </div>
        `;
    }).join('');
}

function closeIssueBottomSheet(askIfDirty = false) {
    stopSheetVoiceInput();
    if (askIfDirty && activeSheetCritId) {
        const curNote = (document.getElementById('sheet_note')?.value || '').trim();
        if (curNote !== _sheetInitialNote) {
            openConfirmActionModal(
                "Chưa lưu ghi chú lỗi",
                "Bạn đã nhập hoặc chỉnh sửa ghi chú nhưng chưa bấm <b>💾 Lưu ghi nhận</b>.<br><br>Bạn có chắc muốn <b>đóng và bỏ thay đổi</b> này không?",
                () => closeIssueBottomSheet(false),
                '#d97706',
                'Đóng & bỏ thay đổi'
            );
            return;
        }
    }
    const overlay = document.getElementById('issueBottomSheet');
    if (overlay) overlay.classList.remove('open');
    const quickWrap = document.getElementById('sheet_quick_crit_wrap');
    if (quickWrap) quickWrap.style.display = 'none';
    activeSheetCritId = null;
    sheetAdvanceAfterSave = false;
    _sheetIsQuickCapture = false;
    _sheetInitialNote = '';
}

function sheetRevertToPass() {
    const id = activeSheetCritId;
    if (!id) { closeIssueBottomSheet(false); return; }
    const rowBox = document.getElementById('row_box_' + id);
    const passBtn = rowBox ? rowBox.querySelector('.btn-eval.pass') : null;
    setRate(id, 'Đạt', passBtn, true);
    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    closeIssueBottomSheet(false);
    if (auditSubView === 'stage' && stageViewMode === 'focus') renderFocusCard();
    showToast("✔ Đã đổi tiêu chí về trạng thái Đạt!");
}

function saveIssueBottomSheet() {
    const id = activeSheetCritId;
    const shouldAdvance = sheetAdvanceAfterSave;
    const wasQuick = _sheetIsQuickCapture;
    if (!id) { closeIssueBottomSheet(false); return; }

    // Đồng bộ trạng thái (Không đạt / Đang khắc phục) trước, sau đó ghi đè bằng giá trị người dùng đã chọn trên Bottom Sheet
    const curVal = document.getElementById('s_' + id)?.value || '';
    if (curVal !== sheetStatusValue) {
        const rowBox = document.getElementById('row_box_' + id);
        const targetBtn = rowBox ? rowBox.querySelector(sheetStatusValue === 'Đang khắc phục' ? '.btn-eval.pending' : '.btn-eval.fail') : null;
        setRate(id, sheetStatusValue, targetBtn, true);
    } else {
        verifiedCriteriaMap[id] = true;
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
    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    syncRowIssueSummaryPill(id);

    closeIssueBottomSheet(false);
    showToast(wasQuick ? `💾 Đã lưu lỗi nhanh cho mục ${id.replace(/_/g, '.')}!` : "💾 Đã lưu ghi nhận tồn tại!");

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
    if (btn) btn.innerText = willOpen ? '• 📋 13 vị trí chuẩn ▲' : '• 📋 13 vị trí chuẩn ▼';
}

function quickJumpToStaff() {
    if (typeof openSummaryExportScreen === 'function') {
        openSummaryExportScreen({ silentScroll: true });
    } else {
        switchStepTab(8);
    }
    toggleSectionState('staff', true);
    setTimeout(() => {
        const stContainer = document.getElementById('staff_container');
        if (stContainer) stContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const stName = document.getElementById('st_name');
        if (stName) stName.focus();
    }, 220);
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
    const descText = lblEl ? lblEl.innerHTML : 'Tiêu chí ' + escapeHtml(id);
    document.getElementById('sampleModalTitle').innerText = 'Quy chuẩn mẫu - Mục ' + String(id).replace(/_/g, '.');
    document.getElementById('sampleModalDesc').style.display = 'block';
    document.getElementById('sampleModalDesc').innerHTML = descText;
    const isAdmin = (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) || (currentUser && currentUser.role === 'admin');
    const canEditSample = isAdmin || (currentUser && currentUser.perms && currentUser.perms.editSample);
    document.getElementById('sampleModalUploadWrap').style.display = canEditSample ? 'block' : 'none';
    const btnHideSmp = document.getElementById('btnHideSampleInModal');
    if (btnHideSmp) btnHideSmp.style.display = isAdmin ? 'inline-block' : 'none';

    const savedImg = getSampleImageForId(id);
    const fallbackSvg = getOfflineSamplePlaceholderSvg(id);
    const rawSrc = savedImg || sampleImages[id] || '';
    const resolvedSrc = rawSrc
        ? (rawSrc.startsWith('data:') || rawSrc.startsWith('blob:') ? rawSrc : encodeURI(rawSrc).replace(/'/g, '%27'))
        : fallbackSvg;

    const imgBox = document.getElementById('sampleModalImgBox');
    if (imgBox) {
        imgBox.innerHTML = '';
        const imgEl = document.createElement('img');
        imgEl.src = resolvedSrc;
        imgEl.alt = 'Ảnh mẫu tiêu chí ' + String(id).replace(/_/g, '.');
        imgEl.onerror = function() {
            this.onerror = null;
            this.src = fallbackSvg;
        };
        imgBox.appendChild(imgEl);
    }
    document.getElementById('sampleModal').style.display = 'flex';
}

function openReportImageLightbox(imgSrc, caption) {
    currentSampleId = null;
    document.getElementById('sampleModalTitle').innerText = caption || 'Xem chi tiết Hình ảnh minh chứng';
    document.getElementById('sampleModalDesc').style.display = 'none';
    document.getElementById('sampleModalUploadWrap').style.display = 'none';
    const imgBox = document.getElementById('sampleModalImgBox');
    if (imgBox) {
        imgBox.innerHTML = '';
        const imgEl = document.createElement('img');
        imgEl.src = imgSrc || '';
        imgEl.style.maxHeight = '70vh';
        imgEl.alt = 'Ảnh minh chứng';
        imgBox.appendChild(imgEl);
    }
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
        if (!base64) return;
        const ok = await saveSampleImageForId(targetSampleId, base64);
        const imgBox = document.getElementById('sampleModalImgBox');
        if (imgBox) {
            imgBox.innerHTML = '';
            const imgEl = document.createElement('img');
            imgEl.src = base64;
            imgEl.alt = 'Ảnh mẫu';
            imgBox.appendChild(imgEl);
        }
        if (ok) {
            showToast("✔ Đã lưu an toàn ảnh mẫu vào bộ nhớ trình duyệt (IndexedDB)!");
        } else {
            showToast("⚠ Không thể lưu ảnh mẫu (bộ nhớ trình duyệt đầy). Vui lòng thử ảnh nhỏ hơn!");
        }
    }, false);
    event.target.value = "";
}

// Nén ảnh & Tự động đóng dấu Watermark (Tên ĐVKD + Ngày giờ chụp) — chống treo khi ảnh lỗi
function compressImage(file, maxWidth, quality, callback, applyWatermark = true) {
    if (!file) {
        if (typeof callback === 'function') callback(null);
        return;
    }
    const reader = new FileReader();
    reader.onerror = function() {
        showToast("⚠ Không thể đọc tệp ảnh này (tệp lỗi hoặc không hỗ trợ)!");
        if (typeof callback === 'function') callback(null);
    };
    reader.onload = function(e) {
        const img = new Image();
        img.onerror = function() {
            showToast("⚠ Ảnh bị hỏng hoặc định dạng không hỗ trợ (hãy chụp JPG/PNG)!");
            if (typeof callback === 'function') callback(null);
        };
        img.onload = function() {
            try {
                let w = img.width, h = img.height;
                if (!w || !h) {
                    showToast("⚠ Ảnh không hợp lệ (kích thước 0px)!");
                    if (typeof callback === 'function') callback(null);
                    return;
                }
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
                if (typeof callback === 'function') callback(canvas.toDataURL('image/jpeg', quality));
            } catch (err) {
                showToast("⚠ Không thể nén xử lý ảnh này!");
                if (typeof callback === 'function') callback(null);
            }
        };
        img.src = e.target.result;
    };
    try {
        reader.readAsDataURL(file);
    } catch (err) {
        showToast("⚠ Không thể đọc tệp hình ảnh!");
        if (typeof callback === 'function') callback(null);
    }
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
        if (currentActiveTab === 9 || auditSubView === 'export') refreshExportHubPanel();
        if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200); else saveDraft();
        closeSignatureModal();
        showToast("🗑 Đã xóa chữ ký điện tử!");
        return;
    }
    const dataUrl = c.toDataURL('image/png');
    signaturesData[currentSigRole] = dataUrl;
    renderSignatureBoxesOnPreview();
    if (currentActiveTab === 9 || auditSubView === 'export') refreshExportHubPanel();
    if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200); else saveDraft();
    closeSignatureModal();
    showToast("✍️ Đã chèn chữ ký điện tử vào Biên bản!");
}

function setReportSignMode(mode, skipSave = false) {
    const normalized = (mode === 'hand') ? 'hand' : 'ibpm';
    if (typeof reportSignMode !== 'undefined') {
        reportSignMode = normalized;
    } else {
        window.reportSignMode = normalized;
    }
    const isIbpm = (normalized === 'ibpm');

    const btnIbpm = document.getElementById('btn_sig_mode_ibpm');
    const btnHand = document.getElementById('btn_sig_mode_hand');
    if (btnIbpm) btnIbpm.classList.toggle('active', isIbpm);
    if (btnHand) btnHand.classList.toggle('active', !isIbpm);

    const handWrap = document.getElementById('exp_hand_sign_wrap');
    if (handWrap) handWrap.style.display = isIbpm ? 'none' : 'block';

    const chkIbpm = document.getElementById('chk_ibpm_sign_mode');
    if (chkIbpm && chkIbpm.checked !== isIbpm) chkIbpm.checked = isIbpm;

    const a4Paper = document.getElementById('a4_paper');
    if (a4Paper) a4Paper.classList.toggle('ibpm-sign-mode', isIbpm);

    const subMgr = document.getElementById('sig_sub_manager');
    const subEval = document.getElementById('sig_sub_evaluator');
    if (subMgr) subMgr.innerText = isIbpm ? '(Ký số xác nhận trên iBPM)' : '(Ký, ghi rõ họ tên)';
    if (subEval) subEval.innerText = isIbpm ? '(Ký số trình ký trên iBPM)' : '(Ký, ghi rõ họ tên)';

    const modeTag = document.getElementById('preview_sign_mode_tag');
    if (modeTag) modeTag.innerText = isIbpm ? 'Ký số iBPM' : 'Ký tay';

    renderSignatureBoxesOnPreview();
    if (!skipSave && typeof scheduleSaveDraft === 'function') {
        scheduleSaveDraft(350);
    }
}

function handlePreviewSigBoxClick(role) {
    const mode = (typeof reportSignMode !== 'undefined' && reportSignMode) ? reportSignMode : 'ibpm';
    if (mode === 'ibpm') {
        showToast("Đang ở chế độ Trình ký số iBPM (mở Tùy chọn ở góc phải trên để chuyển sang Ký tay nếu cần).");
        return;
    }
    openSignatureModal(role);
}

function renderSignatureBoxesOnPreview() {
    const mBox = document.getElementById('sig_box_manager');
    const eBox = document.getElementById('sig_box_evaluator');
    const mode = (typeof reportSignMode !== 'undefined' && reportSignMode) ? reportSignMode : 'ibpm';
    const isIbpm = (mode === 'ibpm');

    if (isIbpm) {
        if (mBox) mBox.innerHTML = `<span class="sig-placeholder-hint">Vùng chừa sẵn cho chữ ký số iBPM</span>`;
        if (eBox) eBox.innerHTML = `<span class="sig-placeholder-hint">Vùng chừa sẵn cho chữ ký số iBPM</span>`;
        return;
    }

    if (mBox) {
        mBox.innerHTML = signaturesData.manager
            ? `<img src="${signaturesData.manager}" alt="Chữ ký Trưởng ĐV">`
            : `<span class="sig-placeholder-hint">Chạm để ký trực tiếp</span>`;
    }
    if (eBox) {
        eBox.innerHTML = signaturesData.evaluator
            ? `<img src="${signaturesData.evaluator}" alt="Chữ ký CB Đánh giá">`
            : `<span class="sig-placeholder-hint">Chạm để ký trực tiếp</span>`;
    }
}

function sheetMarkNA() {
    if (!activeSheetCritId) return;
    const id = activeSheetCritId;
    if (typeof toggleCriterionNA === 'function') {
        const curVal = document.getElementById('s_' + id)?.value || 'Đạt';
        if (curVal !== 'K.Áp dụng' && curVal !== 'Không có') {
            toggleCriterionNA(id);
        }
    } else if (typeof setRate === 'function') {
        setRate(id, 'K.Áp dụng', null, true);
    }
    verifiedCriteriaMap[id] = true;
    closeIssueBottomSheet(false);
    showToast("Đã đánh dấu tiêu chí là Không áp dụng (K/A).");
}

function openStaffSheetModal() {
    const modal = document.getElementById('staffSheetModal');
    if (!modal) return;
    const stEl = document.getElementById('staff_eval_status');
    if (stEl && stEl.value !== 'Yes') {
        stEl.value = 'Yes';
    }
    const sc = document.getElementById('staff_container');
    if (sc) sc.style.display = 'block';
    if (typeof refreshStaffDatalistForUnit === 'function') refreshStaffDatalistForUnit();
    if (typeof renderStaff === 'function') renderStaff();
    modal.style.display = 'flex';
}

function closeStaffSheetModal() {
    const modal = document.getElementById('staffSheetModal');
    if (modal) modal.style.display = 'none';
    const badge = document.getElementById('ws_staff_count_badge');
    if (badge) {
        const cnt = Array.isArray(staffList) ? staffList.length : 0;
        badge.innerText = cnt;
        badge.style.display = cnt > 0 ? 'inline-flex' : 'none';
    }
}

