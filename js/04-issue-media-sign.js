// =========================================================================
// 04-issue-media-sign.js: Bottom Sheet ghi lỗi, Ảnh mẫu, Nén/Watermark, Khoanh đỏ Canvas, Chữ ký
// =========================================================================

let _sheetInitialNote = '';
let _sheetInitialSnapshot = null;
let _sheetIsQuickCapture = false;
let _sheetVoiceRec = null;

function isNAStatusValue(val) {
    return val === 'K.Áp dụng' || val === 'Không có' || val === 'Không áp dụng';
}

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
                    if (isNAStatusValue(sheetStatusValue)) {
                        sheetSetStatus('Không đạt');
                    }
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
    let transferredImgs = null;
    if (oldId) {
        const oldVal = document.getElementById('s_' + oldId)?.value || 'Đạt';
        const oldImgs = inlineCriteriaImages[oldId] || [];
        const newImgs = inlineCriteriaImages[newId] || [];
        if (oldVal === 'Đạt' && oldImgs.length > 0 && newImgs.length === 0) {
            transferredImgs = {
                imgs: [...oldImgs],
                origImgs: [...(inlineCriteriaOrigImages[oldId] || oldImgs)],
                tags: [...(inlineCriteriaImgTags[oldId] || oldImgs.map(() => 'Trước KP'))]
            };
            inlineCriteriaImages[oldId] = [];
            inlineCriteriaOrigImages[oldId] = [];
            inlineCriteriaImgTags[oldId] = [];
            if (typeof renderInlineThumbs === 'function') {
                renderInlineThumbs(oldId);
            }
        }
    }

    openIssueBottomSheet(newId, null, false, true);

    if (transferredImgs) {
        inlineCriteriaImages[newId] = transferredImgs.imgs;
        inlineCriteriaOrigImages[newId] = transferredImgs.origImgs;
        inlineCriteriaImgTags[newId] = transferredImgs.tags;
        if (typeof renderInlineThumbs === 'function') {
            renderInlineThumbs(newId);
        } else {
            sheetRenderThumbs();
        }
    }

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

    const existingVal = document.getElementById('s_' + id)?.value || 'Đạt';
    const curStatus = initialStatus || existingVal;
    if (isNAStatusValue(curStatus)) {
        sheetStatusValue = 'K.Áp dụng';
    } else if (curStatus === 'Đang khắc phục') {
        sheetStatusValue = 'Đang khắc phục';
    } else {
        sheetStatusValue = 'Không đạt';
    }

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

    // Special 13-position picker for 3_1_6 (staged trong sheet, chỉ áp dụng khi Lưu)
    const sub316Wrap = document.getElementById('sheet_sub316_wrap');
    const sub316Chips = document.getElementById('sheet_sub316_chips');
    let initialSub316 = [];
    if (sub316Wrap && sub316Chips) {
        if (id === '3_1_6') {
            const origBoxes = Array.from(document.querySelectorAll('.sub-check-3_1_6'));
            initialSub316 = origBoxes.map(cb => !!cb.checked);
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
    if (noteEl) {
        noteEl.value = loadedNote;
        if (!noteEl._sheetAutoFailBound) {
            noteEl.addEventListener('input', function() {
                if (isNAStatusValue(sheetStatusValue) && this.value.trim().length > 0) {
                    sheetSetStatus('Không đạt');
                }
            });
            noteEl._sheetAutoFailBound = true;
        }
    }
    _sheetInitialNote = loadedNote.trim();

    if (typeEl) {
        const storedType = document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ';
        if (existingVal === 'Đang khắc phục' && sheetStatusValue === 'Đang khắc phục') {
            typeEl.value = storedType;
        } else if (sheetStatusValue === 'Đang khắc phục') {
            typeEl.value = 'Theo dõi';
        } else {
            typeEl.value = storedType;
        }
    }
    if (ptEl) {
        ptEl.value = document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm';
        const isAdm = (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) || (currentUser && currentUser.role === 'admin');
        const canCustomDeduct = !currentUser || isAdm || !currentUser.perms || currentUser.perms.customDeduct !== false;
        ptEl.disabled = !canCustomDeduct;
    }
    if (rmdEl) rmdEl.value = document.getElementById('irmd_' + id)?.value || 'Lần 1';
    if (dtypeEl) dtypeEl.value = document.getElementById('idtype_' + id)?.value || 'date';
    if (dateEl) {
        dateEl.value = document.getElementById('idate_' + id)?.value || getOffsetDateISO(systemSettings.defaultDeadlineDays ?? 7);
        if (!dateEl._sheetSummaryBound) {
            dateEl.addEventListener('change', updateSheetAdvSummaryLabel);
            dateEl._sheetSummaryBound = true;
        }
    }
    if (solEl) {
        const defaultSolForStatus = (sheetStatusValue === 'Đang khắc phục') ? DEFAULT_SOL_PENDING : DEFAULT_SOL_FAIL;
        solEl.value = document.getElementById('isol_' + id)?.value || defaultSolForStatus;
    }

    // Snapshot toàn bộ trạng thái ban đầu để phát hiện dirty chính xác & rollback sạch khi Hủy
    const snapImgs = Array.isArray(inlineCriteriaImages[id]) ? [...inlineCriteriaImages[id]] : [];
    const snapOrigImgs = Array.isArray(inlineCriteriaOrigImages[id]) ? [...inlineCriteriaOrigImages[id]] : [...snapImgs];
    const snapImgTags = Array.isArray(inlineCriteriaImgTags[id]) ? [...inlineCriteriaImgTags[id]] : snapImgs.map(() => 'Trước KP');
    _sheetInitialSnapshot = {
        id,
        note: _sheetInitialNote,
        imgs: snapImgs,
        origImgs: snapOrigImgs,
        imgTags: snapImgTags,
        status: sheetStatusValue,
        type: typeEl ? typeEl.value : 'Ghi nhận trừ điểm tuân thủ',
        pt: ptEl ? ptEl.value : 'Trừ 1 điểm',
        rmd: rmdEl ? rmdEl.value : 'Lần 1',
        dtype: dtypeEl ? dtypeEl.value : 'date',
        date: dateEl ? dateEl.value : '',
        sol: solEl ? solEl.value.trim() : '',
        sub316: initialSub316
    };

    // Reset advanced panel to collapsed for clean look
    document.getElementById('sheet_adv_panel')?.classList.remove('open');

    // Hiện nút đưa về Đạt khi đang mở 1 mục Lỗi / Đang xử lý / K.Áp dụng
    const revertWrap = document.getElementById('sheet_revert_wrap');
    if (revertWrap) {
        const showRevert = (existingVal === 'Không đạt' || existingVal === 'Đang khắc phục' || isNAStatusValue(existingVal));
        revertWrap.style.display = showRevert ? 'block' : 'none';
        const revertBtn = revertWrap.querySelector('button');
        if (revertBtn) {
            revertBtn.innerText = isNAStatusValue(existingVal) ? 'Bỏ K/A (đưa về Đạt)' : 'Xóa lỗi này (đưa về Đạt)';
        }
    }

    sheetRefreshStatusUI();
    sheetOnTypeChange();
    sheetOnDateTypeChange();
    sheetRenderThumbs();
    updateSheetAdvSummaryLabel();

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
    const isNA = isNAStatusValue(sheetStatusValue);
    const isPending = (sheetStatusValue === 'Đang khắc phục');
    const typeVal = document.getElementById('sheet_type')?.value || 'Ghi nhận trừ điểm tuân thủ';
    const ptVal = document.getElementById('sheet_pt')?.value || 'Trừ 1 điểm';
    const shortPt = ptVal.replace(' điểm', 'đ');
    const statusText = isNA
        ? 'Không áp dụng'
        : (isPending ? 'Đang xử lý (0đ)' : (typeVal === 'Ghi nhận trừ điểm tuân thủ' ? shortPt : (typeVal.includes('Nhắc') ? 'Nhắc nhở' : 'Theo dõi')));

    const dtVal = document.getElementById('sheet_dtype')?.value || 'date';
    const dateVal = document.getElementById('sheet_date')?.value || '';
    let dlLabel = `Hạn +${systemSettings.defaultDeadlineDays ?? 7} ngày`;
    if (dtVal === 'Khắc phục ngay trong ngày') {
        dlLabel = 'Khắc phục ngay';
    } else if (dtVal === 'Đang trình xin ý kiến Lãnh đạo') {
        dlLabel = 'Trình Lãnh đạo';
    } else if (dtVal === 'Cần phối hợp Phòng ban liên quan') {
        dlLabel = 'Phối hợp PB';
    } else if (dateVal) {
        const dp = dateVal.split('-');
        dlLabel = (dp.length === 3) ? `Hạn ${dp[2]}/${dp[1]}/${dp[0]}` : `Hạn ${dateVal}`;
    }

    btn.innerText = isNA
        ? `▸ Khác: ${statusText} · Đổi trạng thái / Đưa về Đạt`
        : `▸ Khác: ${statusText} · ${dlLabel} · Đổi trạng thái / Xóa`;
}

function sheetRefreshStatusUI() {
    const isPending = (sheetStatusValue === 'Đang khắc phục');
    const isNA = isNAStatusValue(sheetStatusValue);
    const isFail = !isPending && !isNA;
    document.getElementById('sheet_st_fail')?.classList.toggle('active', isFail);
    document.getElementById('sheet_st_pending')?.classList.toggle('active', isPending);
    document.getElementById('sheet_st_na')?.classList.toggle('active', isNA);

    const quickNaBtn = document.getElementById('btn_sheet_quick_na');
    if (quickNaBtn) {
        quickNaBtn.style.display = 'inline-flex';
        quickNaBtn.classList.toggle('active', isNA);
        quickNaBtn.classList.toggle('is-na', isNA);
        quickNaBtn.innerText = isNA ? '✓ K.Áp dụng' : 'K.Áp dụng';
    }

    const kicker = document.getElementById('sheet_kicker');
    if (kicker) {
        if (isNA) {
            kicker.innerText = '— Không áp dụng (K/A)';
            kicker.style.color = '#64748b';
        } else if (isPending) {
            kicker.innerText = '⏳ Đang theo dõi / Khắc phục';
            kicker.style.color = '#d97706';
        } else {
            kicker.innerText = '🔴 Ghi nhận lỗi';
            kicker.style.color = '#dc2626';
        }
    }
    const saveBtn = document.getElementById('btn_sheet_save');
    if (saveBtn) {
        saveBtn.classList.toggle('pending-mode', isPending);
        if (sheetAdvanceAfterSave) {
            saveBtn.innerText = '✓ Lưu & Sang câu tiếp\u00A0➔';
        } else if (isNA) {
            saveBtn.innerText = '✓ Giữ K.Áp dụng';
        } else {
            saveBtn.innerText = isPending ? '✓ Lưu Đang xử lý' : '✓ Lưu lỗi';
        }
    }
    updateSheetAdvSummaryLabel();
}

function sheetSetStatus(val) {
    if (isNAStatusValue(val)) {
        sheetStatusValue = 'K.Áp dụng';
    } else {
        sheetStatusValue = (val === 'Đang khắc phục') ? 'Đang khắc phục' : 'Không đạt';
    }
    const typeEl = document.getElementById('sheet_type');
    const solEl = document.getElementById('sheet_sol');
    if (sheetStatusValue === 'Đang khắc phục') {
        if (typeEl) typeEl.value = 'Theo dõi';
        if (solEl && (!solEl.value.trim() || solEl.value.trim() === DEFAULT_SOL_FAIL)) solEl.value = DEFAULT_SOL_PENDING;
    } else if (sheetStatusValue === 'Không đạt') {
        if (typeEl && typeEl.value === 'Theo dõi') typeEl.value = 'Ghi nhận trừ điểm tuân thủ';
        if (solEl && (!solEl.value.trim() || solEl.value.trim() === DEFAULT_SOL_PENDING)) solEl.value = DEFAULT_SOL_FAIL;
    }
    sheetRefreshStatusUI();
    sheetOnTypeChange();
}

function sheetSyncSub316(origIdx, checked) {
    // Chỉ giữ trạng thái staged trong .sheet-sub-316 để tránh làm bẩn DOM/errorList nếu người dùng bấm Hủy
    if (checked && isNAStatusValue(sheetStatusValue)) {
        sheetSetStatus('Không đạt');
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
    if (isNAStatusValue(sheetStatusValue)) {
        sheetSetStatus('Không đạt');
    }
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
    updateSheetAdvSummaryLabel();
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

async function sheetHandleImgUpload(event) {
    if (!activeSheetCritId) return;
    const id = activeSheetCritId;
    const inputEl = event && event.target ? event.target : null;
    const files = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
    if (files.length === 0) return;

    if (isNAStatusValue(sheetStatusValue)) {
        sheetSetStatus('Không đạt');
    }

    // Đồng bộ #sheet_dtype sang idtype_${id} TRƯỚC khi nén/tải ảnh để ảnh thứ 2 tự gắn nhãn 'Sau KP'
    const sheetDtype = document.getElementById('sheet_dtype')?.value || '';
    const hiddenDtype = document.getElementById('idtype_' + id);
    if (hiddenDtype && sheetDtype) {
        hiddenDtype.value = sheetDtype;
    }

    if (!inlineCriteriaImages[id]) inlineCriteriaImages[id] = [];
    if (!inlineCriteriaOrigImages[id]) inlineCriteriaOrigImages[id] = [];
    if (!inlineCriteriaImgTags[id]) inlineCriteriaImgTags[id] = [];

    showToast(files.length > 1 ? `⏳ Đang nén ${files.length} ảnh...` : "⏳ Đang nén ảnh...");

    let addedCount = 0;
    for (const f of files) {
        const compressed = await new Promise(res => compressImage(f, 1000, 0.72, res, true));
        if (!compressed) continue;
        // Nếu người dùng đã đóng sheet giữa chừng khi đang nén, không nhồi thêm ảnh mồ côi
        if (activeSheetCritId !== id) break;
        const dtTypeNow = document.getElementById('idtype_' + id)?.value || sheetDtype || '';
        const tag = (dtTypeNow === 'Khắc phục ngay trong ngày' && inlineCriteriaImages[id].length > 0) ? 'Sau KP' : 'Trước KP';
        inlineCriteriaImages[id].push(compressed);
        inlineCriteriaOrigImages[id].push(compressed);
        inlineCriteriaImgTags[id].push(tag);
        addedCount++;
        sheetRenderThumbs();
    }

    if (inputEl) inputEl.value = "";
    if (addedCount > 0 && activeSheetCritId === id) {
        sheetRenderThumbs();
        showToast(`📷 Đã đính kèm ${addedCount} ảnh (chạm nhãn để đổi Trước/Sau KP, chạm ảnh để vẽ)`);
    }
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

function isIssueSheetDirty() {
    if (!activeSheetCritId || !_sheetInitialSnapshot || _sheetInitialSnapshot.id !== activeSheetCritId) return false;
    const snap = _sheetInitialSnapshot;
    const id = activeSheetCritId;

    const curNote = (document.getElementById('sheet_note')?.value || '').trim();
    if (curNote !== snap.note) return true;
    if (sheetStatusValue !== snap.status) return true;

    const curType = document.getElementById('sheet_type')?.value || 'Ghi nhận trừ điểm tuân thủ';
    if (curType !== snap.type) return true;
    const curPt = document.getElementById('sheet_pt')?.value || 'Trừ 1 điểm';
    if (curPt !== snap.pt) return true;
    const curRmd = document.getElementById('sheet_rmd')?.value || 'Lần 1';
    if (curRmd !== snap.rmd) return true;
    const curDtype = document.getElementById('sheet_dtype')?.value || 'date';
    if (curDtype !== snap.dtype) return true;
    const curDate = document.getElementById('sheet_date')?.value || '';
    if (curDate !== snap.date) return true;
    const curSol = (document.getElementById('sheet_sol')?.value || '').trim();
    if (curSol !== snap.sol) return true;

    const curImgs = inlineCriteriaImages[id] || [];
    const curTags = inlineCriteriaImgTags[id] || [];
    if (curImgs.length !== snap.imgs.length) return true;
    for (let i = 0; i < curImgs.length; i++) {
        if (curImgs[i] !== snap.imgs[i] || (curTags[i] || 'Trước KP') !== (snap.imgTags[i] || 'Trước KP')) {
            return true;
        }
    }

    if (id === '3_1_6') {
        const sheetBoxes = Array.from(document.querySelectorAll('.sheet-sub-316'));
        if (sheetBoxes.length === snap.sub316.length) {
            for (let i = 0; i < sheetBoxes.length; i++) {
                if (!!sheetBoxes[i].checked !== !!snap.sub316[i]) return true;
            }
        }
    }
    return false;
}

function closeIssueBottomSheet(askIfDirty = false, skipRollback = false) {
    stopSheetVoiceInput();
    if (askIfDirty && activeSheetCritId && isIssueSheetDirty()) {
        openConfirmActionModal(
            "Chưa lưu ghi nhận lỗi",
            "Bạn đã chỉnh sửa nội dung hoặc đính kèm ảnh nhưng chưa bấm <b>Lưu</b>.<br><br>Bạn có chắc muốn <b>đóng và bỏ thay đổi</b> này không?",
            () => closeIssueBottomSheet(false, false),
            '#d97706',
            'Đóng & bỏ thay đổi'
        );
        return;
    }

    // Rollback sạch ảnh mới thêm / thay đổi 3_1_6 nếu người dùng Hủy không Lưu
    if (!skipRollback && activeSheetCritId && _sheetInitialSnapshot && _sheetInitialSnapshot.id === activeSheetCritId) {
        const id = activeSheetCritId;
        const snap = _sheetInitialSnapshot;
        inlineCriteriaImages[id] = [...snap.imgs];
        inlineCriteriaOrigImages[id] = [...snap.origImgs];
        inlineCriteriaImgTags[id] = [...snap.imgTags];
        if (id === '3_1_6') {
            const origBoxes = document.querySelectorAll('.sub-check-3_1_6');
            origBoxes.forEach((cb, i) => { cb.checked = !!snap.sub316[i]; });
        }
        if (typeof renderInlineThumbs === 'function') renderInlineThumbs(id);
        const curSavedVal = document.getElementById('s_' + id)?.value || 'Đạt';
        if (curSavedVal === 'Không đạt' || curSavedVal === 'Đang khắc phục') {
            if (typeof syncInlineRowToErrorList === 'function') syncInlineRowToErrorList(id);
            if (typeof syncRowIssueSummaryPill === 'function') syncRowIssueSummaryPill(id);
            if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200);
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
    _sheetInitialSnapshot = null;
}

function sheetRevertToPass() {
    const id = activeSheetCritId;
    if (!id) { closeIssueBottomSheet(false, true); return; }
    const rowBox = document.getElementById('row_box_' + id);
    const passBtn = rowBox ? rowBox.querySelector('.btn-eval.pass') : null;
    setRate(id, 'Đạt', passBtn, true);
    if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    closeIssueBottomSheet(false, true);
    if (auditSubView === 'stage' && stageViewMode === 'focus') renderFocusCard();
    showToast("✔ Đã đổi tiêu chí về trạng thái Đạt!");
}

function saveIssueBottomSheet() {
    const id = activeSheetCritId;
    const shouldAdvance = sheetAdvanceAfterSave;
    const wasQuick = _sheetIsQuickCapture;
    if (!id) { closeIssueBottomSheet(false, true); return; }

    // Nếu người dùng giữ trạng thái Không áp dụng
    if (isNAStatusValue(sheetStatusValue)) {
        sheetMarkNA();
        return;
    }

    // Đồng bộ 13 vị trí mặt quầy (3_1_6) từ trạng thái staged trong sheet sang DOM thật
    if (id === '3_1_6') {
        const sheetBoxes = Array.from(document.querySelectorAll('.sheet-sub-316'));
        const origBoxes = document.querySelectorAll('.sub-check-3_1_6');
        sheetBoxes.forEach(sb => {
            const idx = parseInt(sb.getAttribute('data-orig-idx'), 10);
            if (!isNaN(idx) && origBoxes[idx]) {
                origBoxes[idx].checked = !!sb.checked;
            }
        });
    }

    // Ghi ngược toàn bộ dữ liệu từ Bottom Sheet vào DOM chuẩn của tiêu chí TRƯỚC khi đồng bộ 1 lần duy nhất
    const setVal = (domId, val) => { const el = document.getElementById(domId); if (el) el.value = val; };
    const defaultSol = (sheetStatusValue === 'Đang khắc phục') ? DEFAULT_SOL_PENDING : DEFAULT_SOL_FAIL;
    setVal('inote_' + id, (document.getElementById('sheet_note')?.value || '').trim());
    setVal('itype_' + id, document.getElementById('sheet_type')?.value || 'Ghi nhận trừ điểm tuân thủ');
    setVal('ipt_' + id, document.getElementById('sheet_pt')?.value || 'Trừ 1 điểm');
    setVal('irmd_' + id, document.getElementById('sheet_rmd')?.value || 'Lần 1');
    setVal('idtype_' + id, document.getElementById('sheet_dtype')?.value || 'date');
    setVal('idate_' + id, document.getElementById('sheet_date')?.value || '');
    setVal('isol_' + id, (document.getElementById('sheet_sol')?.value || '').trim() || defaultSol);

    // Cập nhật trạng thái tiêu chí & DOM trực tiếp để tránh gọi trùng lặp renderErrors + countFail 2 lần
    const sEl = document.getElementById('s_' + id);
    if (sEl) sEl.value = sheetStatusValue;
    verifiedCriteriaMap[id] = true;

    const rowBox = document.getElementById('row_box_' + id);
    if (rowBox) {
        rowBox.classList.add('is-verified-row', 'is-issue-row');
        rowBox.classList.remove('is-unchecked-row');
        rowBox.querySelectorAll('.btn-eval').forEach(b => b.classList.remove('active'));
        const targetBtn = rowBox.querySelector(sheetStatusValue === 'Đang khắc phục' ? '.btn-eval.pending' : '.btn-eval.fail');
        if (targetBtn) targetBtn.classList.add('active');
    }
    const failSub = document.getElementById('fail_sub_' + id);
    if (failSub) {
        failSub.style.display = 'flex';
        failSub.classList.toggle('pending-mode', sheetStatusValue === 'Đang khắc phục');
    }
    const subPicker = document.getElementById('sub_picker_' + id);
    if (subPicker) subPicker.style.display = 'block';

    onInlineTypeChange(id, true);
    onInlineDateTypeChange(id, true);
    if (typeof renderInlineThumbs === 'function') renderInlineThumbs(id);
    onInlineIssueChange(id, false);
    if ((isFilterIssuesOnly || isFilterUnverifiedOnly || currentSearchQuery) && typeof applyFilterIssuesView === 'function') {
        applyFilterIssuesView();
    }

    closeIssueBottomSheet(false, true);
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
                const maxDim = Math.max(w, h);
                if (maxDim > maxWidth) {
                    const scale = maxWidth / maxDim;
                    w = Math.max(1, Math.round(w * scale));
                    h = Math.max(1, Math.round(h * scale));
                }
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);

                const shouldWatermark = applyWatermark && document.getElementById('chk_watermark_img')?.checked;
                if (shouldWatermark) {
                    const dvkd = document.getElementById('inp_dvkd')?.value.trim() || 'VAB-CLDV';
                    const nowStr = new Date().toLocaleString('vi-VN', { hour12: false });
                    const wmText = `${dvkd} • ${nowStr}`;
                    const padX = 8, padY = 5;
                    const maxBoxW = Math.max(40, w - 16);
                    let fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.024));
                    ctx.font = `bold ${fontSize}px Inter, sans-serif`;
                    let textWidth = ctx.measureText(wmText).width;
                    while (textWidth + padX * 2 > maxBoxW && fontSize > 9) {
                        fontSize--;
                        ctx.font = `bold ${fontSize}px Inter, sans-serif`;
                        textWidth = ctx.measureText(wmText).width;
                    }
                    const boxW = Math.min(maxBoxW, Math.ceil(textWidth + padX * 2));
                    const boxH = fontSize + padY * 2;
                    const x = Math.max(8, w - boxW - 8);
                    const y = Math.max(8, h - boxH - 8);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
                    ctx.fillRect(x, y, boxW, boxH);
                    ctx.fillStyle = '#ffffff';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(wmText, x + padX, y + boxH / 2, Math.max(20, boxW - padX * 2));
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
let annotatorDirty = false;
let _annotImgReady = false;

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
    annotSnapshotBeforeDrag = null;
    annotatorDirty = false;
    _annotImgReady = false;
    setAnnotatorTool('pen');
    setAnnotatorColor(annotatorColor || '#ef4444');
    loadImgToAnnotatorCanvas(src, true);
    document.getElementById('annotatorModal').style.display = 'flex';
}

function loadImgToAnnotatorCanvas(src, pushHistory = false) {
    const canvas = document.getElementById('annotatorCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    _annotImgReady = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const img = new Image();
    img.onload = function() {
        if (!annotatorTarget) return;
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        _annotImgReady = true;
        if (pushHistory) {
            annotatorHistory = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
        }
    };
    img.onerror = function() {
        _annotImgReady = false;
        showToast("⚠ Không thể tải ảnh lên khung đánh dấu!");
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
    if (annotatorHistory.length <= 1) {
        annotatorDirty = false;
    }
}

function resetAnnotatorCanvas() {
    if (annotatorTarget && annotatorTarget.originalSrc) {
        loadImgToAnnotatorCanvas(annotatorTarget.originalSrc, true);
        annotatorDirty = true;
        showToast("🔄 Đã khôi phục lại ảnh chụp gốc 100%!");
    }
}

function closeAnnotatorModal(confirmIfDirty = false) {
    const isDirty = !!(annotatorDirty || annotatorHistory.length > 1);
    if (confirmIfDirty && annotatorTarget && isDirty) {
        openConfirmActionModal(
            "Chưa lưu nét khoanh đỏ",
            "Bạn có nét khoanh đỏ chưa lưu. Bỏ các thay đổi này?",
            () => closeAnnotatorModal(false),
            '#d97706',
            'Bỏ thay đổi'
        );
        return;
    }
    const modal = document.getElementById('annotatorModal');
    if (modal) modal.style.display = 'none';
    annotatorTarget = null;
    annotatorHistory = [];
    annotSnapshotBeforeDrag = null;
    annotStartPos = null;
    isDrawingAnnot = false;
    annotatorDirty = false;
    _annotImgReady = false;
    const canvas = document.getElementById('annotatorCanvas');
    if (canvas) {
        canvas.width = 1;
        canvas.height = 1;
    }
}

function saveAnnotatedImage() {
    if (!annotatorTarget) return;
    if (!_annotImgReady) {
        showToast("⏳ Ảnh đang tải, vui lòng đợi trong giây lát...");
        return;
    }
    const canvas = document.getElementById('annotatorCanvas');
    const newDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const { mode, id, idx } = annotatorTarget;

    if (mode === 'inline' && inlineCriteriaImages[id]) {
        inlineCriteriaImages[id][idx] = newDataUrl;
        renderInlineThumbs(id);
        const curSavedVal = document.getElementById('s_' + id)?.value || 'Đạt';
        if (curSavedVal === 'Không đạt' || curSavedVal === 'Đang khắc phục') {
            onInlineIssueChange(id);
        }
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
    closeAnnotatorModal(false);
    showToast("🖍️ Đã lưu hình ảnh kèm nét khoanh đánh dấu lỗi!");
}

// === CHỮ KÝ ĐIỆN TỬ TRÊN BIÊN BẢN ===
let currentSigRole = 'manager';
let _sigExplicitlyCleared = false;

function openSignatureModal(role) {
    currentSigRole = role;
    _sigExplicitlyCleared = false;
    const titleEl = document.getElementById('sigModalTitle');
    if (titleEl) {
        titleEl.innerText = role === 'manager'
            ? '✍️ Chữ ký Trưởng Đơn vị / Phụ trách ĐVKD'
            : '✍️ Chữ ký Cán bộ Đánh giá';
    }
    const modal = document.getElementById('signatureModal');
    if (modal) {
        const hintP = modal.querySelector('.sample-modal-body > p');
        if (hintP) {
            hintP.innerText = signaturesData[role]
                ? 'Đã có chữ ký. Ký mới để thay thế, hoặc bấm "Ký lại" rồi "Chèn chữ ký" để xóa chữ ký cũ:'
                : 'Ký trực tiếp vào khung bên dưới:';
        }
        modal.style.display = 'flex';
    }
    const c = document.getElementById('signaturePadCanvas');
    if (c) {
        const rect = c.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (rect.width > 50 && rect.height > 50) {
            c.width = Math.round(rect.width * dpr);
            c.height = Math.round(rect.height * dpr);
        }
        c.getContext('2d').clearRect(0, 0, c.width, c.height);
    }
    hasSignatureStroke = false;
}

function clearSignaturePad() {
    const c = document.getElementById('signaturePadCanvas');
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
    hasSignatureStroke = false;
    if (signaturesData[currentSigRole]) {
        _sigExplicitlyCleared = true;
        showToast("Đã xóa khung ký — ký mới hoặc bấm 'Chèn chữ ký' để xóa chữ ký cũ.");
    }
}

function closeSignatureModal() {
    const modal = document.getElementById('signatureModal');
    if (modal) modal.style.display = 'none';
    _sigExplicitlyCleared = false;
}

function saveSignaturePad() {
    const c = document.getElementById('signaturePadCanvas');
    if (!c) return;
    if (!hasSignatureStroke) {
        if (_sigExplicitlyCleared && signaturesData[currentSigRole]) {
            signaturesData[currentSigRole] = null;
            renderSignatureBoxesOnPreview();
            if (currentActiveTab === 9 || auditSubView === 'export') refreshExportHubPanel();
            if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(200); else saveDraft();
            closeSignatureModal();
            showToast("🗑 Đã xóa chữ ký điện tử!");
            return;
        }
        showToast("✍️ Vui lòng ký vào khung trước khi chèn!");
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
    if (typeof reportSignMode !== 'undefined') {
        reportSignMode = 'clean';
    } else {
        window.reportSignMode = 'clean';
    }

    const subMgr = document.getElementById('sig_sub_manager');
    const subEval = document.getElementById('sig_sub_evaluator');
    if (subMgr) subMgr.innerText = '(Ký, ghi rõ họ tên)';
    if (subEval) subEval.innerText = '(Ký, ghi rõ họ tên)';

    renderSignatureBoxesOnPreview();
    if (!skipSave && typeof scheduleSaveDraft === 'function') {
        scheduleSaveDraft(350);
    }
}

function handlePreviewSigBoxClick(role) {
    openSignatureModal(role);
}

function renderSignatureBoxesOnPreview() {
    const mBox = document.getElementById('sig_box_manager');
    const eBox = document.getElementById('sig_box_evaluator');

    if (mBox) {
        mBox.innerHTML = signaturesData.manager
            ? `<img src="${signaturesData.manager}" alt="Chữ ký Trưởng ĐV">`
            : `<span class="sig-placeholder-hint">Chạm để ký (hoặc để trống)</span>`;
    }
    if (eBox) {
        eBox.innerHTML = signaturesData.evaluator
            ? `<img src="${signaturesData.evaluator}" alt="Chữ ký CB Đánh giá">`
            : `<span class="sig-placeholder-hint">Chạm để ký (hoặc để trống)</span>`;
    }
}

function sheetMarkNA() {
    if (!activeSheetCritId) return;
    const id = activeSheetCritId;
    const curVal = document.getElementById('s_' + id)?.value || 'Đạt';
    // Dọn ảnh tạm chưa lưu nếu chuyển sang K/A
    inlineCriteriaImages[id] = [];
    inlineCriteriaOrigImages[id] = [];
    inlineCriteriaImgTags[id] = [];
    if (typeof renderInlineThumbs === 'function') renderInlineThumbs(id);

    if (!isNAStatusValue(curVal)) {
        if (typeof toggleCriterionNA === 'function') {
            toggleCriterionNA(id);
        } else if (typeof setRate === 'function') {
            setRate(id, 'K.Áp dụng', null, true);
        }
    } else {
        verifiedCriteriaMap[id] = true;
        if (typeof syncRowUncheckedVisual === 'function') syncRowUncheckedVisual(id);
    }
    verifiedCriteriaMap[id] = true;
    closeIssueBottomSheet(false, true);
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

function closeStaffSheetModal(confirmIfDirty = false) {
    if (confirmIfDirty) {
        const stName = (document.getElementById('st_name')?.value || '').trim();
        const stGroup = (document.getElementById('st_group_name')?.value || '').trim();
        const stNote = (document.getElementById('st_note')?.value || '').trim();
        const hasStagedPhoto = !!(typeof stagedStaffImage !== 'undefined' && stagedStaffImage);
        if (stName || stGroup || stNote || hasStagedPhoto) {
            openConfirmActionModal(
                "Chưa lưu vi phạm nhân sự",
                "Bạn đã nhập thông tin hoặc đính kèm ảnh nhân sự nhưng chưa bấm <b>Lưu vi phạm nhân sự</b>.<br><br>Bạn có chắc muốn <b>đóng khung này</b> không?",
                () => closeStaffSheetModal(false),
                '#d97706',
                'Đóng khung'
            );
            return;
        }
    }
    const modal = document.getElementById('staffSheetModal');
    if (modal) modal.style.display = 'none';
    const badge = document.getElementById('ws_staff_count_badge');
    if (badge) {
        const cnt = Array.isArray(staffList) ? staffList.length : 0;
        badge.innerText = cnt;
        badge.style.display = cnt > 0 ? 'inline-flex' : 'none';
    }
}

