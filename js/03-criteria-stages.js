// =========================================================================
// 03-criteria-stages.js: Dựng tiêu chí, Gập nhóm, Tìm kiếm, 9 Chặng, Bản đồ V2 & 1 Thẻ
// =========================================================================

function splitLabelSpec(rawHtml) {
    let spanIdx = rawHtml.indexOf('<span');
    let searchArea = spanIdx > -1 ? rawHtml.substring(0, spanIdx) : rawHtml;
    let colonIdx = searchArea.indexOf(':');
    if (colonIdx > 0) {
        return {
            shortTitle: rawHtml.substring(0, colonIdx).trim(),
            specDetail: rawHtml.substring(colonIdx + 1).trim()
        };
    }
    if (spanIdx > -1) {
        return {
            shortTitle: rawHtml.substring(0, spanIdx).trim(),
            specDetail: rawHtml.substring(spanIdx).trim()
        };
    }
    return { shortTitle: rawHtml, specDetail: '' };
}

function getContextQuickTags(id, label) {
    const lower = (label || '').toLowerCase();
    if (lower.includes('bảo vệ') || id.startsWith('3_2_')) {
        return ["Chưa đúng đồng phục", "Thiếu thẻ tên", "Tác phong chưa chuẩn", "Không mở cửa/hỗ trợ KH", "Nói chuyện riêng"];
    }
    if (lower.includes('lãi suất') || lower.includes('tờ rơi') || lower.includes('poster') || lower.includes('thông báo')) {
        return ["Sai thông tin/mức LS", "Hết tờ rơi trên kệ", "Ấn phẩm hết hiệu lực", "Cong vênh / bạc màu", "Sai vị trí quy chuẩn"];
    }
    if (lower.includes('ánh sáng') || lower.includes('nhiệt độ') || lower.includes('nhà vệ sinh')) {
        return ["Có bóng đèn cháy/hỏng", "Có mùi hôi / ẩm mốc", "Bám bụi bẩn / vết ố", "Để đồ cá nhân lộn xộn", "Hư hỏng thiết bị"];
    }
    if (lower.includes('dây điện') || lower.includes('wifi') || lower.includes('máy chủ')) {
        return ["Dây điện/cáp chưa bó gọn", "Chưa đi vào nẹp", "Wifi yếu / lỗi kết nối", "Bám bụi bẩn", "Để vật dụng ngoài quy định"];
    }
    return ["Bụi bẩn / ố mờ", "Hư hỏng / cháy đèn", "Sai vị trí chuẩn", "Bong tróc / bạc màu", "Chưa gọn gàng (5S)"];
}

function toggleDrawerAdv(id) {
    const box = document.getElementById('d_adv_' + id);
    const drawer = document.getElementById('fail_sub_' + id);
    if (!box) return;
    const isOpen = box.classList.toggle('open');
    if (drawer) drawer.classList.toggle('adv-open', isOpen);
}

function toggleMobilePreviewOptions() {
    const bar = document.getElementById('preview_options_bar');
    const btn = document.getElementById('btn_toggle_preview_opts');
    if (!bar) return;
    const isOpen = bar.classList.toggle('mobile-open');
    if (btn) btn.innerHTML = isOpen ? '⚙️ Thu gọn ▲' : '⚙️ Tùy chọn hiển thị ▾';
    const printSec = document.getElementById('print-section');
    if (printSec && window.innerWidth <= 820) {
        printSec.style.paddingTop = isOpen ? '155px' : '52px';
    }
}

function createInlineIssueDrawer(id, label) {
    const quickTags = getContextQuickTags(id, label);
    const chipsHtml = quickTags.map(t => `<button type="button" class="quick-chip-btn" onclick="appendQuickIssueNote('${id}', '${t.replace(/'/g, "\\'")}')">+ ${escapeHtml(t)}</button>`).join('');

    return `
    <div class="inline-issue-drawer" id="fail_sub_${id}">
        <div class="quick-issue-chips">
            <span style="font-size:11px; font-weight:700; color:#64748b; flex-shrink:0;">⚡ Gợi ý:</span>
            ${chipsHtml}
        </div>
        <div class="voice-input-group">
            <input type="text" id="inote_${id}" class="drawer-input" placeholder="✍️ Nhập thực tế ghi nhận tại ĐV (chạm gợi ý hoặc gõ)..." oninput="onInlineIssueChange('${id}', true)">
        </div>
        <div class="drawer-bottom-bar">
            <div class="drawer-controls-left">
                <select id="itype_${id}" class="drawer-select" onchange="onInlineTypeChange('${id}')">
                    <option value="Ghi nhận trừ điểm tuân thủ">🔴 Trừ điểm</option>
                    <option value="Nhắc nhở (không trừ điểm)">🟡 Nhắc nhở</option>
                    <option value="Theo dõi">🔵 Theo dõi</option>
                </select>
                <select id="ipt_${id}" class="drawer-select deduct" onchange="onInlineIssueChange('${id}')">
                    <option value="Trừ 1 điểm">-1 điểm</option>
                    <option value="Trừ 2 điểm">-2 điểm</option>
                    <option value="Trừ 3 điểm">-3 điểm</option>
                    <option value="Trừ 4 điểm">-4 điểm</option>
                    <option value="Trừ 5 điểm">-5 điểm</option>
                </select>
                <select id="irmd_${id}" class="drawer-select" style="display:none;" onchange="onInlineIssueChange('${id}')">
                    <option value="Lần 1">Nhắc Lần 1</option>
                    <option value="Lần 2">Nhắc Lần 2</option>
                    <option value="Lần 3">Nhắc Lần 3</option>
                </select>
                <span class="drawer-deadline-wrap">
                    <select id="idtype_${id}" class="drawer-select" onchange="onInlineDateTypeChange('${id}')">
                        <option value="date">📅 Hạn xử lý</option>
                        <option value="Khắc phục ngay trong ngày">⚡ Khắc phục ngay</option>
                        <option value="Đang trình xin ý kiến Lãnh đạo">⏳ Trình Lãnh đạo</option>
                        <option value="Cần phối hợp Phòng ban liên quan">🏢 Phối hợp P.Ban</option>
                    </select>
                    <input type="date" id="idate_${id}" class="drawer-select" onchange="onInlineIssueChange('${id}')">
                </span>
            </div>
            <div style="display:flex; gap:6px; align-items:center; justify-content:space-between; flex-wrap:wrap; width:100%;">
                <button type="button" class="drawer-adv-toggle" onclick="toggleDrawerAdv('${id}')">
                    <span class="eval-full">⚙️ Hướng XL &amp; Hạn nhanh</span>
                    <span class="eval-short">⚙️ Hạn &amp; Hướng XL</span>
                </button>
                <div style="display:inline-flex; gap:5px; align-items:center; flex-wrap:wrap; margin-left:auto;">
                    <label class="btn-inline-cam" title="Mở máy ảnh chụp trực tiếp">
                        📸 Chụp
                        <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleInlineImgUpload('${id}', event)">
                    </label>
                    <label class="btn-inline-cam gallery" title="Chọn một hoặc nhiều ảnh từ thư viện">
                        🖼️ Ảnh (<span id="icam_cnt_${id}">0</span>)
                        <input type="file" accept="image/*" multiple style="display:none;" onchange="handleInlineImgUpload('${id}', event)">
                    </label>
                </div>
            </div>
        </div>
        <div class="drawer-adv-box" id="d_adv_${id}">
            <input type="text" id="isol_${id}" class="drawer-input" style="margin-bottom:6px;" placeholder="🛠 Hướng xử lý yêu cầu" value="Đơn vị chủ động khắc phục theo đúng quy chuẩn." oninput="onInlineIssueChange('${id}', true)">
            <div class="deadline-quick-pills" id="dl_pills_${id}">
                <span style="font-size:11px; color:#64748b; font-weight:600;">Chọn nhanh hạn:</span>
                <button type="button" class="btn-dl-chip" onclick="setQuickDeadlineOffset('${id}', 0)">Hôm nay</button>
                <button type="button" class="btn-dl-chip" onclick="setQuickDeadlineOffset('${id}', 3)">+3 ngày</button>
                <button type="button" class="btn-dl-chip" onclick="setQuickDeadlineOffset('${id}', 7)">+7 ngày</button>
                <button type="button" class="btn-dl-chip" onclick="setQuickDeadlineOffset('${id}', 15)">+15 ngày</button>
            </div>
        </div>
        <div class="inline-thumbs" id="ithumbs_${id}"></div>
    </div>`;
}

// Kiểm tra xem tiêu chí có đang bật hiển thị nút "Mẫu" hay không
function isSampleVisibleForCriterion(id) {
    if (!customCriteriaConfig || !Array.isArray(customCriteriaConfig.hiddenSampleIds)) return true;
    return !customCriteriaConfig.hiddenSampleIds.includes(id);
}

function hasCustomOrDefaultSampleImg(id) {
    const savedImg = getSampleImageForId(id);
    return !!(savedImg || (sampleImages[id] && sampleImages[id].trim() !== ''));
}

function createRow(id, label) {
    if (customCriteriaConfig && Array.isArray(customCriteriaConfig.deletedIds) && customCriteriaConfig.deletedIds.includes(id)) {
        return '';
    }
    const ov = (customCriteriaConfig && customCriteriaConfig.overrides && customCriteriaConfig.overrides[id]) ? customCriteriaConfig.overrides[id] : null;
    const finalLabel = ov ? (ov.spec ? `${ov.shortTitle}: ${ov.spec}` : ov.shortTitle) : label;
    const parts = splitLabelSpec(finalLabel);
    const showSample = isSampleVisibleForCriterion(id);
    return `
    <div class="row-item is-unchecked-row" id="row_box_${id}">
        <div class="row-top">
            <div class="row-label ${showSample ? 'has-sample-visible' : ''}" id="row_lbl_wrap_${id}">
                <span id="lbl_${id}" style="display:none;">${finalLabel}</span>
                <span class="item-short-title" id="short_lbl_${id}" onclick="toggleVerifiedCriterion('${id}')" style="cursor:pointer;" title="Chạm để đánh dấu/bỏ đánh dấu Đã kiểm thực tế">${parts.shortTitle}</span>
                <span class="unchecked-badge">○ Chưa kiểm</span>
                <span class="verified-badge" id="ver_badge_${id}" onclick="toggleVerifiedCriterion('${id}')" title="Chạm để bỏ đánh dấu Đã kiểm">✓ Đã kiểm</span>
                <span id="prev_badge_wrap_${id}"></span>
                ${parts.specDetail ? `<button type="button" class="btn-info-spec" onclick="toggleSpecDetail('${id}')" title="Xem yêu cầu quy chuẩn chi tiết">ⓘ Quy chuẩn</button>` : ''}
                <button type="button" class="btn-eye-sample" id="btn_sample_${id}" style="${showSample ? '' : 'display:none;'}" onclick="openSampleModal('${id}')" title="Xem quy chuẩn &amp; hình ảnh mẫu">
                    <svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                    <span class="desk-lbl">Mẫu</span><span class="mob-lbl">ⓘ Mẫu</span>
                </button>
                <span class="admin-inline-ctrl">
                    <button type="button" class="btn-admin-mini ${showSample ? 'sample-on' : 'sample-off'}" id="adm_tgl_smp_${id}" onclick="adminToggleCriterionSampleQuick('${id}')" title="Admin: Bật / Tắt hiển thị nút Ảnh mẫu cho tiêu chí này">${showSample ? '✔ Hiện Mẫu' : '🚫 Ẩn Mẫu'}</button>
                    <button type="button" class="btn-admin-mini" onclick="openAdminEditCriterionQuick('${id}')" title="Admin: Sửa nội dung & ảnh mẫu tiêu chí này">✏️ Sửa</button>
                    <button type="button" class="btn-admin-mini del" onclick="adminDeleteCriterionQuick('${id}')" title="Admin: Ẩn/Xóa tiêu chí này">🗑</button>
                </span>
            </div>
            <div class="btn-group">
                <button type="button" class="btn-eval pass" onclick="setRate('${id}', 'Đạt', this)"><span class="eval-full">✔ Đạt</span><span class="eval-short">✔ Đạt</span></button>
                <button type="button" class="btn-eval pending" onclick="setRate('${id}', 'Đang khắc phục', this)"><span class="eval-full">⏳ Đang xử lý</span><span class="eval-short">⏳ Xử lý</span></button>
                <button type="button" class="btn-eval fail" onclick="setRate('${id}', 'Không đạt', this)"><span class="eval-full">✖ Không Đạt</span><span class="eval-short">✖ Lỗi</span></button>
                <button type="button" class="btn-eval na" onclick="setRate('${id}', 'K.Áp dụng', this)" title="Không áp dụng tại ĐVKD này"><span class="eval-full">— Không có</span><span class="eval-short">— K.có</span></button>
            </div>
        </div>
        ${parts.specDetail ? `<div class="spec-detail-collapse" id="spec_box_${id}">${parts.specDetail}</div>` : ''}
        <div class="row-issue-pill" id="isum_${id}" onclick="openIssueBottomSheet('${id}')"></div>
        ${createInlineIssueDrawer(id, finalLabel)}
        <input type="hidden" id="s_${id}" class="val-storage" data-id="${id}" value="Đạt">
    </div>`;
}

function createDeskRow(id) {
    if (customCriteriaConfig && Array.isArray(customCriteriaConfig.deletedIds) && customCriteriaConfig.deletedIds.includes(id)) {
        return '';
    }
    const ov = (customCriteriaConfig && customCriteriaConfig.overrides && customCriteriaConfig.overrides[id]) ? customCriteriaConfig.overrides[id] : null;
    const shortTitle = ov?.shortTitle || "6. Sắp xếp mặt bàn quầy giao dịch";
    const fullTitle = ov ? (ov.spec ? `${ov.shortTitle}: ${ov.spec}` : ov.shortTitle) : "6. Sắp xếp mặt bàn quầy giao dịch: Biển số quầy, thiết bị, vật dụng trên mặt bàn & máy in bố trí đúng sơ đồ vị trí quy chuẩn, sạch sẽ, không dán giấy stick/note.";
    const showSample = isSampleVisibleForCriterion(id);
    const subItems = [
        "Biển số Quầy & Decal BHTG (mép biển số phía kệ LS)",
        "Máy tính (đồng nhất 1 hướng)",
        "Máy đếm tiền (đối diện máy tính)",
        "Khay tờ rơi (bên phải KH)",
        "Bình hoa ≤25cm/A5 (bên phải KH)",
        "Bút KH (bên phải KH, không xoắn dây/bẩn)",
        "Điện thoại bàn (bên trái GDV)",
        "Hộp VPP / Rổ dấu (xanh đậm/đỏ đồng bộ, không để dấu ngoài)",
        "Đồng hồ đếm tiền (bên trái KH, trên gờ)",
        "Kệ lãi suất (bên trái KH)",
        "Bảng nhắc kiểm đếm tiền (bên trái KH)",
        "Máy sinh trắc học & Lọ kẹo (bên trái KH)",
        "Máy in (đầu tủ/bàn chung, không dán stick/note)"
    ];

    const chipsHtml = subItems.map(item => `
        <label>
            <input type="checkbox" class="sub-chip-check sub-check-${id}" value="${item}" onchange="onInlineIssueChange('${id}')">
            <span class="sub-chip-label">+ ${item.split(' (')[0]}</span>
        </label>
    `).join('');

    return `
    <div class="row-item is-unchecked-row" id="row_box_${id}">
        <div class="row-top">
            <div class="row-label ${showSample ? 'has-sample-visible' : ''}" id="row_lbl_wrap_${id}">
                <span id="lbl_${id}" style="display:none;">${fullTitle}</span>
                <span class="item-short-title" id="short_lbl_${id}" onclick="toggleVerifiedCriterion('${id}')" style="cursor:pointer;">${shortTitle}</span>
                <span class="unchecked-badge">○ Chưa kiểm</span>
                <span class="verified-badge" id="ver_badge_${id}" onclick="toggleVerifiedCriterion('${id}')">✓ Đã kiểm</span>
                <span id="prev_badge_wrap_${id}"></span>
                <button type="button" class="btn-toggle-detail" id="btn_desk_toggle_${id}" onclick="toggleDeskDetail('${id}')">
                    📋 13 vị trí chuẩn ▼
                </button>
                <button type="button" class="btn-eye-sample" id="btn_sample_${id}" style="${showSample ? '' : 'display:none;'}" onclick="openSampleModal('${id}')" title="Xem sơ đồ hình ảnh mẫu">
                    <svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                    <span class="desk-lbl">Mẫu</span><span class="mob-lbl">ⓘ Mẫu</span>
                </button>
                <span class="admin-inline-ctrl">
                    <button type="button" class="btn-admin-mini ${showSample ? 'sample-on' : 'sample-off'}" id="adm_tgl_smp_${id}" onclick="adminToggleCriterionSampleQuick('${id}')" title="Admin: Bật / Tắt hiển thị nút Ảnh mẫu cho tiêu chí này">${showSample ? '✔ Hiện Mẫu' : '🚫 Ẩn Mẫu'}</button>
                    <button type="button" class="btn-admin-mini" onclick="openAdminEditCriterionQuick('${id}')" title="Admin: Sửa nội dung & ảnh mẫu tiêu chí này">✏️ Sửa</button>
                </span>
            </div>
            <div class="btn-group">
                <button type="button" class="btn-eval pass" onclick="setRate('${id}', 'Đạt', this)"><span class="eval-full">✔ Đạt</span><span class="eval-short">✔ Đạt</span></button>
                <button type="button" class="btn-eval pending" onclick="setRate('${id}', 'Đang khắc phục', this)"><span class="eval-full">⏳ Đang xử lý</span><span class="eval-short">⏳ Xử lý</span></button>
                <button type="button" class="btn-eval fail" onclick="setRate('${id}', 'Không đạt', this)"><span class="eval-full">✖ Không Đạt</span><span class="eval-short">✖ Lỗi</span></button>
                <button type="button" class="btn-eval na" onclick="setRate('${id}', 'K.Áp dụng', this)" title="Không áp dụng tại ĐVKD này"><span class="eval-full">— Không có</span><span class="eval-short">— K.có</span></button>
            </div>
        </div>

        <div class="detail-checklist-box" id="desk_detail_${id}">
            <div class="detail-grid">
                <div class="detail-group-card">
                    <div class="detail-group-title" style="color:#166534;">👉 Phía bên PHẢI Khách hàng</div>
                    <ul>
                        <li><b>Khay để tờ rơi:</b> Bên phải KH ngồi.</li>
                        <li><b>Bình hoa:</b> Bên phải KH (cao ≤ 25cm, diện tích ≤ 1 tờ A5).</li>
                        <li><b>Bút Khách hàng:</b> Bên phải KH, không xoắn dây và bẩn.</li>
                    </ul>
                </div>
                <div class="detail-group-card">
                    <div class="detail-group-title" style="color:#1e40af;">👈 Phía bên TRÁI Khách hàng</div>
                    <ul>
                        <li><b>Đồng hồ máy đếm tiền:</b> Trên gờ ngăn cách bàn KH & GDV.</li>
                        <li><b>Kệ lãi suất & Bảng nhắc đếm tiền:</b> Bên trái KH, đúng chuẩn.</li>
                        <li><b>Máy sinh trắc học & Lọ kẹo (nếu có):</b> Bên trái KH.</li>
                        <li><b>Decal BHTG:</b> Dán tại biển số quầy, phía kệ LS (ngay mép biển số & mặt bàn).</li>
                    </ul>
                </div>
                <div class="detail-group-card" style="grid-column: 1 / -1;">
                    <div class="detail-group-title" style="color:#92400e;">💻 Phía Giao dịch viên (GDV) & Máy in</div>
                    <ul>
                        <li><b>Máy tính & Máy đếm tiền:</b> Máy tính đồng nhất 1 hướng tại cùng ĐV; Máy đếm tiền đặt đối diện máy tính.</li>
                        <li><b>Điện thoại bàn:</b> Đặt bên trái GDV.</li>
                        <li><b>Hộp VPP / Rổ dấu:</b> Phải có rổ, không để dấu bên ngoài. Rổ dấu màu <b>xanh dương đậm</b> hoặc <b>đỏ</b>, cùng ĐV phải đồng bộ.</li>
                        <li><b>Máy in:</b> Trên đầu tủ hoặc bàn dùng chung giữa 2 GDV. Tất cả sạch sẽ, <b>không dán giấy stick/note</b>, mặt quầy có khoảng trống giữa để giao tiếp KH.</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="sub-items-picker" id="sub_picker_${id}">
            <span class="sub-items-picker-title">📌 Chạm chọn nhanh vật dụng sai quy chuẩn trên mặt quầy:</span>
            <div class="sub-item-chips">
                ${chipsHtml}
            </div>
        </div>

        <div class="row-issue-pill" id="isum_${id}" onclick="openIssueBottomSheet('${id}')"></div>
        ${createInlineIssueDrawer(id, fullTitle)}
        <input type="hidden" id="s_${id}" class="val-storage" data-id="${id}" value="Đạt">
    </div>`;
}

function createSectionTopBar(key, title) {
    const isSecCriteria = key.startsWith('sec');
    return `
    <div class="sec-top-bar">
        <div class="sec-top-title">${title}</div>
        <div class="sec-top-right">
            ${isSecCriteria ? `
            <button type="button" class="btn-collapse-all" id="btn_collapse_all_${key}" onclick="toggleAllSubHeadersInSection('${key}')" title="Thu gọn hoặc mở rộng toàn bộ các nhóm tiêu chí trong khu vực này">⊟ Thu gọn nhóm</button>
            <button type="button" class="btn-batch-pass" onclick="markAllSectionPass('${key}')" title="Đặt nhanh tất cả tiêu chí thuộc khu vực này về trạng thái Đạt"><span class="eval-full">✔ Đặt lại Đạt cả KV</span><span class="eval-short">✔ Đạt hết</span></button>` : ''}
            <div class="sec-eval-switch">
                <button type="button" class="btn-sec-toggle active-yes" id="btn_${key}_yes" onclick="toggleSectionState('${key}', true)"><span class="eval-full">✔ Có đánh giá</span><span class="eval-short">✔ Chấm</span></button>
                <button type="button" class="btn-sec-toggle" id="btn_${key}_no" onclick="toggleSectionState('${key}', false)">✖ Bỏ qua</button>
            </div>
        </div>
    </div>
    <input type="hidden" id="${key}_eval_status" value="Yes">
    <textarea id="${key}_reason" class="form-control reason-box" rows="2" placeholder="Nhập lý do không đánh giá khu vực này..."></textarea>`;
}

// Khởi tạo giao diện 1 lần duy nhất
function renderAllSectionsOnce() {
    const datalist = document.getElementById('dvkd_list');
    if (datalist) {
        datalist.innerHTML = unitList.map(u => `<option value="${u}"></option>`).join('');
    }

    // Mount Topbars
    document.getElementById('sec1_topbar_mount').innerHTML = createSectionTopBar('sec1', 'TIÊU CHUẨN 1: KHU VỰC TIỀN SẢNH & BẢO VỆ');
    document.getElementById('sec2_topbar_mount').innerHTML = createSectionTopBar('sec2', 'TIÊU CHUẨN 2: KHÔNG GIAN CHUNG & TIẾP ĐÓN KH');
    document.getElementById('sec3_topbar_mount').innerHTML = createSectionTopBar('sec3', 'TIÊU CHUẨN 3: KHU VỰC GIAO DỊCH & DIỆN MẠO TÁC PHONG');
    document.getElementById('sec4_topbar_mount').innerHTML = createSectionTopBar('sec4', 'TIÊU CHUẨN 4: CÁC KHU VỰC KHÁC (NVS, PHÒNG HỌP, MÁY CHỦ, KHO...)');
    document.getElementById('sec5_topbar_mount').innerHTML = createSectionTopBar('sec5', 'TIÊU CHUẨN 5: KIỂM TRA THEO CHUYÊN ĐỀ TỪNG THỜI KỲ');
    document.getElementById('staff_topbar_mount').innerHTML = createSectionTopBar('staff', 'PHẦN A: GHI NHẬN CBNV / TẬP THỂ VI PHẠM DIỆN MẠO TÁC PHONG');
    document.getElementById('csvc_topbar_mount').innerHTML = createSectionTopBar('csvc', 'PHẦN B: TỔNG HỢP CÁC TỒN TẠI VỀ CSVC, NHẬN DIỆN & 5S');

    // Mount Section 1
    document.getElementById('sec1_container').innerHTML = [
        `<div class="sub-header">1.1 Khu vực tiền sảnh &amp; Bảo vệ (Không hư hỏng, sạch sẽ, gọn gàng, đúng thông tin)</div>`,
        createRow('1_1', '1. Bảo vệ - trang phục: Đồng phục đúng quy định, có trang bị công cụ bảo vệ.'),
        createRow('1_2', '2. Bảo vệ - Ghế BV, tác phong: Ghế bảo vệ đúng chuẩn, vị trí phù hợp, KV bảo vệ gọn gàng. Hỗ trợ KH dắt xe đến và ra về, mở cửa cho KH, không tụ tập nói chuyện, tác phong đứng ngồi đúng chuẩn.'),
        createRow('1_3', '3. Vệ sinh chung (tường/sàn...): Không có rác, sạch, không ố, không hư hỏng, không treo vật dụng khác...'),
        createRow('1_4', '4. Sắp xếp: Gọn gàng, không để các vật dụng không phục vụ công việc. Sắp xếp xe, trang thiết bị theo đúng vị trí (có quy định), không cản trở lối đi.'),
        createRow('1_5', '5. Bảng lãi suất đặt trước cửa (theo mẫu): Sạch sẽ, không bong tróc, nứt, gỉ sét... Vị trí đúng quy định, dễ nhận diện, không cản trở lối đi. Thông tin chính xác: Lãi suất cao nhất (trong tất cả các kỳ hạn).'),
        createRow('1_6', '6. Bảng hiệu / bảng vẫy / mặt dựng / Bandroll / lightbox, logo chữ: Sạch sẽ, ngay ngắn; không bong tróc, nứt, vỡ, gỉ sét, bạc màu, không bị che. Phải sáng đèn - bật mở đèn tại thời điểm KTTT (nếu có) dựa trên hình ảnh ĐV kỳ trước.'),
        createRow('1_7', '7. Bảng tên Đơn vị - biển đồng: Sạch sẽ, ngay ngắn, không bong tróc, nứt, vỡ, gỉ sét, bạc màu. Hình ảnh đúng quy chuẩn, thông tin đúng đủ: Địa chỉ, đúng tên ĐV trực thuộc.'),
        createRow('1_8', '8. Thông báo giờ giao dịch: Decal mờ, dán bên phải cửa kính (ĐV có 2 cửa kính), dán phía trên tay nắm cửa, cách line decal cửa kính 5 cm.'),
        createRow('1_9', '9. Cửa kính có dán line: Sạch sẽ, không có vết ố, tình trạng sử dụng tốt. Không bong tróc, bạc màu, hình ảnh đúng quy chuẩn thiết kế (65 cm VIETABANK).'),
        createRow('1_10', '10. Thông báo KH bỏ khẩu trang, mũ nón (gồm cả mũ xe máy): In màu, dán vị trí ngang tầm nhìn tại vách tường bên trái/phải, ngoài cửa ra vào sảnh giao dịch (hoặc trên cửa kính ra vào). Không bạc màu hoặc rách quăn góc.'),
        createRow('1_11', '11. Thông báo dán ở cửa (nếu có): Đúng mẫu, đúng vị trí.'),
        createRow('1_12', '12. Ô dù (nếu có): Sạch sẽ, còn sử dụng tốt, theo quy chuẩn thiết kế. Gọn gàng, không cản trở lối đi.'),
        createRow('1_13', '13. Khác (Chậu hoa cây cảnh...): Gọn gàng, không cản trở lối đi, không làm che khuất nhận diện VAB. Sạch sẽ.'),
        createRow('1_14', `14. Khu vực ATM/STM (nếu có) - CBCQ thực hiện test 1 giao dịch tại máy:
            <span class="sub-list-items">
                1. Có đầy đủ thông tin hướng dẫn tại buồng máy ATM/STM<br>
                2. Thùng rác (có nắp đậy), còn sử dụng tốt<br>
                3. Tình trạng sử dụng tốt (test giao dịch trên máy)<br>
                4. Sạch sẽ, gọn gàng, không để vật dụng khác<br>
                5. Đèn bảng hiệu, lightbox... sáng đèn, còn sử dụng tốt
            </span>`)
    ].join('');

    // Mount Section 2
    document.getElementById('sec2_container').innerHTML = [
        `<div class="sub-header">2.1 Không gian chung</div>`,
        createRow('2_1_1', '1. Ánh sáng, Nhiệt độ, Mùi: Đủ ánh sáng, không có bóng đèn hỏng; Nhiệt độ phù hợp; Không có mùi thức ăn, mùi hôi, ẩm mốc hoặc mùi cống thoát nước.'),
        createRow('2_1_2', '2. Trần, tường, sàn: Tình trạng sử dụng tốt, không hư hỏng, nứt vỡ, bong tróc, ẩm mốc; Sạch sẽ, không vết ố/bẩn, không mạng nhện; Vật dụng sắp xếp gọn gàng.'),
        `<div class="sub-header">2.2 Trang thiết bị</div>`,
        createRow('2_2_1', '1. Máy lấy số tự động (nếu có): Luôn trong tình trạng hoạt động tốt. Không bám bụi bẩn.'),
        createRow('2_2_2', '2. Quầy kệ trưng bày vàng (nếu có): Sạch sẽ, không bụi bẩn, kính không bị ố mờ (Quan sát từ chân kệ đến mặt kệ).'),
        createRow('2_2_3', '3. Vật phẩm quảng cáo (Tờ rơi, ấn phẩm) & Thông tin niêm yết (Biển Lãi suất, Thông báo thu đổi tiền): Còn hiệu lực, không cong vênh/hư, đúng vị trí, thông tin chính xác. Bảng mica tại quầy, kệ tờ rơi để bàn/đứng phải có tờ rơi (chưa phát thì in trắng đen tạm). Đúng danh mục hiện hành.'),
        createRow('2_2_4', '4. Poster mica trên tường (kích cỡ 60cm x 80cm): Sạch sẽ, không hư hỏng, không bong tróc, không bạc màu. Sản phẩm đúng danh mục hiện hành.'),
        createRow('2_2_5', '5. Đồng hồ treo tường: Không chuông, có logo VAB hoặc để trống (không có logo tổ chức tài chính/DN khác ngoài NSX đồng hồ). Thời gian chính xác.'),
        createRow('2_2_6', '6. Hòm thư góp ý (nếu có): Treo vị trí phù hợp hoặc đặt chỗ quầy cong/quầy góc hoặc khu vực đầu quầy sát tường.'),
        createRow('2_2_7', '7. Chứng nhận bảo hiểm tiền gửi - khổ A4: Treo tại KV Khách hàng có đóng khung, đúng kích thước. Treo thẳng - không lệch, sạch sẽ.'),
        createRow('2_2_8', '8. Nội quy Kho quỹ: Giấy decal dán tại cửa két sắt (đối với ĐV không có kho) hoặc dán tại cửa gian đệm (đối với ĐV có kho).'),
        createRow('2_2_9', '9. Nội quy điểm giao dịch: Dán tại cửa ra vào quầy giao dịch, không bong tróc, cong vênh.'),
        createRow('2_2_10', `10. Bảng mẫu tiền đủ tiêu chuẩn lưu thông:
            <span class="sub-list-items">
                1. Nhận biết tiền giả (85x66cm)<br>
                2. Nhận biết tiền không đủ TCLT mệnh giá 100.000đ (65x47cm)<br>
                3. Nhận biết tiền không đủ TCLT mệnh giá 5.000đ (65x47cm)
            </span>
            <span class="sub-list-req">➔ Yêu cầu: Treo tại KV giao dịch/kho quỹ, có đóng khung, kích thước theo quy định NHNN cấp phát. Treo thẳng - không lệch, sạch sẽ, không bụi bám.</span>`),
        createRow('2_2_11', '11. Wifi cho KH (CBCQ đăng nhập để kiểm tra): Dây điện, cáp tín hiệu bó gọn hoặc nằm trong nẹp. Không để wifi quá yếu không đăng nhập/sử dụng internet được.'),
        `<div class="sub-header">2.3 Bàn ghế, Tiện ích &amp; Thiết bị Khu vực Khách hàng</div>`,
        createRow('2_2_12', '12. Bộ bàn tròn tiếp Khách (nếu có): Bàn tròn, ghế chân quỳ bọc giả da theo quy chuẩn VAB. Bố trí sát tường vị trí thích hợp, có lọ hoa, khay cốc uống nước, hộp mica đựng tờ rơi sản phẩm trên mặt bàn.'),
        createRow('2_2_13', '13. Ghế chờ dành cho KH - KV giao dịch: Sạch sẽ, không hư hỏng, có kệ tờ rơi theo đúng quy chuẩn. Đặt đối diện quầy giao dịch để GDV dễ quan sát, xếp ngay ngắn.'),
        createRow('2_2_14', '14. Kệ báo: Bố trí tại KV Khách hàng, báo mới, không để quá 3 kỳ báo cũ trên kệ.'),
        createRow('2_2_15', '15. Cây nước nóng/lạnh: Có ly nước dùng 1 lần, có thùng rác có nắp đậy cạnh cây nước. Nếu ĐV có 1 cây nước dùng chung, ưu tiên bố trí tại KV khách hàng.'),
        createRow('2_2_16', '16. Thùng rác: Còn sử dụng tốt, có nắp đậy.'),
        createRow('2_2_17', '17. Chậu hoa cây cảnh (nếu có): Để gọn gàng, không cản trở lối đi.'),
        createRow('2_2_18', '18. Tivi (nếu có): Còn sử dụng được, luôn được mở trong giờ giao dịch, có ổ cắm USB trình chiếu clip VAB (không trình chiếu thông tin khác).'),
        createRow('2_2_19', '19. Dây điện, dây mạng: Bó gọn gàng, có nẹp, không bụi bẩn.'),
        createRow('2_2_20', '20. Máy photo tại KV chung (nếu có): Sắp xếp tại KV gần quầy giao dịch, máy sạch sẽ, giấy xếp gọn gàng.'),
        createRow('2_2_21', '21. Trang thiết bị phụ trợ (Thiết bị PCCC, Biển tiêu lệnh PCCC): Để gọn gàng, sạch sẽ, không bụi bẩn.'),
        createRow('2_2_22', '22. Trang thiết bị ấn phẩm khác tại khu vực (công tắc điện, quà tặng, lịch treo tường...): Sạch sẽ, không vết ố bẩn, đúng quy chuẩn VAB (nếu VAB có cấp phát).')
    ].join('');

    // Mount Section 3
    document.getElementById('sec3_container').innerHTML = [
        `<div class="sub-header">3.1 Quy chuẩn không gian chung Khu vực giao dịch</div>`,
        createRow('3_1_1', '1. Tường backdrop: Bật đèn chiếu sáng vào bộ Logo, Slogan của VAB; vệ sinh sạch bụi bẩn chữ logo. Không treo tranh ảnh, bằng khen/điều hòa/thiết bị xung quanh. Không bố trí tủ tài liệu cao hoặc trung bên dưới bộ Logo, Slogan.'),
        createRow('3_1_2', '2. Tủ dưới backdrop: Có thể bày 01 lọ hoa hoặc quà tặng KH (cao/rộng ≤ 20-30cm, bọc giấy gắn nơ, không che chân bộ Logo). Không để vật dụng, tài liệu, bằng khen trên nóc tủ. Cánh tủ đóng khóa khi không sử dụng.'),
        createRow('3_1_3', '3. Quầy giao dịch: Tình trạng sử dụng tốt; không nứt vỡ bể kính; sạch sẽ, không bám bụi bẩn. Khu vực cửa ra vào quầy luôn đóng và có chốt khóa.'),
        createRow('3_1_4', '4. Khối nối quầy giao dịch: Có thể đặt 1 vật dụng trang trí phong thủy/bình hoa/chậu cây (cao ≤ 50cm)/quà tặng KH gọn gàng. Có thể đặt Hộp thư góp ý nếu không có vị trí treo thích hợp.'),
        createRow('3_1_5', '5. Hệ thống bàn quầy GDV/RM & Gầm bàn quầy GD: Sử dụng đúng Quy chuẩn nhận diện mới. Bàn quầy, máy tính, trang thiết bị không dán giấy note, sạch sẽ, sử dụng tốt. Dây mạng, dây điện dưới gầm bó gọn gàng.'),
        createDeskRow('3_1_6'),
        createRow('3_1_7', '7. Ghế giao dịch dành cho GDV: Sạch sẽ, không hư hỏng, đúng quy chuẩn thiết kế. Xếp ngay ngắn (nếu không sử dụng).'),
        createRow('3_1_8', '8. Tủ phụ để máy in: Tủ phụ để máy in khu vực quầy giao dịch. Tình trạng sử dụng tốt.'),
        createRow('3_1_9', '9. Bàn đếm tiền: Bố trí tại khu vực ngân quỹ, sát khu vực két sắt hoặc kiểm đếm tiền. Không để những vật dụng không phục vụ công việc trên bàn.'),
        createRow('3_1_10', '10. Két sắt Thủ quỹ: Bố trí mặt két quay vào trong để không bị lộ mã két; cạnh Thủ quỹ/GDV kiêm quỹ. Trên nóc két sắt không để hồ sơ, tài liệu, kỷ niệm chương, dụng cụ kho quỹ... Bố trí lọ hoa không cao quá 30cm.'),
        createRow('3_1_11', '11. Máy fax/Scan & Máy in (để trên bàn/nóc tủ): Sạch, còn sử dụng tốt, để gọn gàng. Giấy xếp gọn gàng, không dán stick/note.'),
        createRow('3_1_12', '12. Máy In/photo: Sạch, còn sử dụng tốt, để gọn gàng phía trong DVKH hoặc phía trong (không để gần khu vực KH ngồi). Dây điện gọn gàng.'),
        createRow('3_1_13', '13. Tủ cá nhân / tủ hồ sơ chung: Sạch sẽ, còn sử dụng tốt, đúng quy chuẩn thiết kế.'),
        createRow('3_1_14', '14. Hồ sơ chứng từ: Gọn gàng (khi có KH, GDV tiếp KH không được bày chứng từ để chấm).'),
        createRow('3_1_15', '15. Vị trí ngồi KSV: Ngồi sau GDV hoặc ngồi vị trí cuối/đầu hệ thống quầy (ưu tiên ngồi cuối hệ thống quầy GD).'),
        createRow('3_1_16', '16. Vị trí ngồi GDV/GDV kiêm quỹ: GDV ưu tiên ngồi đầu quầy giao dịch, gần cửa ra vào để nhận diện KH. GDV kiêm quỹ ngồi gần vị trí két sắt phía trong hệ thống quầy.'),
        `<div class="sub-header">
            <span>3.2 Diện mạo, tác phong</span>
            <button type="button" onclick="quickJumpToStaff()" style="background:#f59e0b; color:#fff; border:none; padding:4px 10px; border-radius:14px; font-size:11px; font-weight:700; cursor:pointer;">
                👤 + Ghi nhận CBNV vi phạm
            </button>
        </div>`,
        createRow('3_2_1', '1. Trang phục đồng phục, Kẹp tóc, bảng tên/thẻ tên: Quan sát đánh giá theo đúng quy định.'),
        createRow('3_2_2', '2. Giày: Giày đúng quy định. Không mang dép tại KV quầy và KV khách hàng.'),
        createRow('3_2_3', '3. Hình thức (Tóc/râu, móng tay, trang điểm, trang sức): Quan sát/đánh giá theo đúng quy định.'),
        createRow('3_2_4', '4. Tư thế đi, đứng, ngồi: Quan sát đánh giá theo đúng quy định.'),
        createRow('3_2_5', `5. Tác phong giao dịch:
            <span class="sub-list-items">
                1. Chào đón Khách hàng<br>
                2. Quá trình giao dịch: Giọng nói, âm lượng; Xin phép KH khi rời quầy; Sử dụng từ "vui lòng", "cảm ơn"<br>
                3. Trao nhận chứng từ hướng dẫn KH<br>
                4. Xác nhận lại giao dịch với KH khi kết thúc
            </span>`),
        createRow('3_2_6', '6. Văn hóa công sở: Không trao đổi lớn tiếng nội bộ khi có KH.')
    ].join('');

    // Mount Section 4
    document.getElementById('sec4_container').innerHTML = [
        `<div class="sub-header">Nhà vệ sinh, phòng họp, hành lang, phòng máy chủ, kho, sân thượng...</div>`,
        createRow('4_1', '1. Khu vực Nhà vệ sinh: Sạch, không mùi hôi, không hư hỏng, đồ vật để gọn gàng (không treo móc đồ vật cá nhân), không có mạng nhện. Trang thiết bị, bóng đèn sử dụng tốt.'),
        createRow('4_2', '2. Phòng họp (nếu có): Sạch, không mùi hôi, không để vật dụng/đồ dùng cá nhân không phục vụ công việc. Trang thiết bị, bóng đèn sử dụng tốt.'),
        createRow('4_3', '3. Khu vực hành lang cầu thang (nếu có): Sạch, không rác bẩn, không hư hỏng, không để vật dụng cản trở lối đi. Thiết bị, bóng đèn tốt. Gầm cầu thang thông thoáng, vật dụng (nếu có) sắp xếp gọn gàng, sạch sẽ.'),
        createRow('4_4', '4. Hệ thống tủ hồ sơ, tủ đồ dùng cá nhân: Sạch, không ố bẩn, không để đồ vật trên đầu tủ. Tình trạng sử dụng tốt, có khóa (nếu không khóa phải sắp xếp gọn gàng hồ sơ/đồ dùng bên trong).'),
        createRow('4_5', '5. Phòng máy chủ: Sạch sẽ, gọn gàng. Phòng trang bị quạt (máy chủ nhỏ) hoặc máy lạnh (máy chủ to). Không để các vật dụng khác.'),
        createRow('4_6', '6. Các khu vực khác (KV kho, Phòng cấp quản lý, phòng trống...): Phòng không khóa phải sắp xếp gọn gàng (tránh xa ổ điện), vệ sinh sạch sẽ. KV không ra vào phải khóa cửa/niêm phong (không khóa vẫn kiểm tra 5S). Phải có bảng tên phòng (chưa có thì in & dán tạm).'),
        createRow('4_7', '7. Tầng áp mái, tầng trống: Sạch sẽ, đồ đạc sắp xếp gọn gàng (tránh xa ổ điện), không mạng nhện.'),
        createRow('4_8', '8. Sân thượng, tầng áp mái: Không có rác bẩn, không đọng nước, kiểm tra ống thoát nước. Các vật dụng sắp xếp gọn gàng (Lưu ý ĐV khóa cửa sau khi kiểm tra).')
    ].join('');

    // Mount Section 5
    document.getElementById('sec5_container').innerHTML = [
        `<div class="sub-header">Chuyên đề kiểm tra trong kỳ</div>`,
        createRow('5_1', '1. Poster / Bảng hiệu quảng cáo (Từ T7/2026): Theo bộ danh mục chuẩn 2026.'),
        createRow('5_2', '2. Kiểm tra kiến thức sản phẩm / nghiệp vụ: Thực hiện theo chuyên đề.')
    ].join('');

    // Mount thêm các Tiêu chí do Admin bổ sung vào từng Khu vực
    if (customCriteriaConfig && Array.isArray(customCriteriaConfig.added)) {
        customCriteriaConfig.added.forEach(item => {
            if (customCriteriaConfig.deletedIds && customCriteriaConfig.deletedIds.includes(item.id)) return;
            const targetContainer = document.getElementById(`${item.secKey}_container`);
            if (targetContainer) {
                const combinedLabel = item.spec ? `${item.shortTitle}: ${item.spec}` : item.shortTitle;
                targetContainer.insertAdjacentHTML('beforeend', createRow(item.id, combinedLabel));
            }
        });
    }

    initCollapsibleSubHeaders();
}


// === GẬP / MỞ NHÓM TIÊU CHÍ CON (COLLAPSIBLE SUB-HEADERS) KÈM HUY HIỆU ĐẾM ===
function initCollapsibleSubHeaders() {
    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach(secKey => {
        const container = document.getElementById(`${secKey}_container`);
        if (!container) return;
        let subIdx = 0;
        Array.from(container.children).forEach(el => {
            if (el.classList.contains('sub-header')) {
                subIdx++;
                const subId = `${secKey}_sub_${subIdx}`;
                el.setAttribute('data-sub-id', subId);
                if (!el.querySelector('.sub-header-right')) {
                    const rightSpan = document.createElement('span');
                    rightSpan.className = 'sub-header-right';
                    rightSpan.innerHTML = `<span class="sub-collapse-badge" id="badge_${subId}">Đạt</span> <span id="arrow_${subId}">▼</span>`;
                    el.appendChild(rightSpan);
                }
                el.addEventListener('click', function(ev) {
                    if (ev.target.tagName === 'BUTTON') return;
                    toggleSubHeaderGroup(subId);
                });
            } else if (el.classList.contains('row-item')) {
                el.setAttribute('data-parent-sub', `${secKey}_sub_${subIdx}`);
            }
        });
    });
}

function updateSectionCollapseAllBtn(secKey) {
    const container = document.getElementById(`${secKey}_container`);
    const btn = document.getElementById(`btn_collapse_all_${secKey}`);
    if (!container || !btn) return;
    const rows = Array.from(container.querySelectorAll('.row-item[data-parent-sub]'));
    if (rows.length === 0) return;
    const allCollapsed = rows.every(r => r.classList.contains('collapsed-by-sub'));
    btn.innerText = allCollapsed ? '⊞ Mở hết nhóm' : '⊟ Thu gọn nhóm';
}

function toggleSubHeaderGroup(subId) {
    const rows = document.querySelectorAll(`.row-item[data-parent-sub="${subId}"]`);
    if (rows.length === 0) return;
    const isCurrentlyCollapsed = rows[0].classList.contains('collapsed-by-sub');
    rows.forEach(r => r.classList.toggle('collapsed-by-sub', !isCurrentlyCollapsed));
    const arrow = document.getElementById('arrow_' + subId);
    if (arrow) arrow.innerText = isCurrentlyCollapsed ? '▼' : '▶';
    const secKey = subId.split('_sub_')[0];
    if (secKey) updateSectionCollapseAllBtn(secKey);
}

function toggleAllSubHeadersInSection(secKey) {
    const container = document.getElementById(`${secKey}_container`);
    if (!container) return;
    const rows = Array.from(container.querySelectorAll('.row-item[data-parent-sub]'));
    if (rows.length === 0) return;
    const shouldCollapse = rows.some(r => !r.classList.contains('collapsed-by-sub'));
    rows.forEach(r => r.classList.toggle('collapsed-by-sub', shouldCollapse));
    container.querySelectorAll('.sub-header[data-sub-id]').forEach(h => {
        const subId = h.getAttribute('data-sub-id');
        const arrow = document.getElementById('arrow_' + subId);
        if (arrow) arrow.innerText = shouldCollapse ? '▶' : '▼';
    });
    updateSectionCollapseAllBtn(secKey);
}

function updateSubHeaderBadges() {
    document.querySelectorAll('.sub-header[data-sub-id]').forEach(header => {
        const subId = header.getAttribute('data-sub-id');
        const rows = document.querySelectorAll(`.row-item[data-parent-sub="${subId}"]`);
        let total = 0, issues = 0, verified = 0;
        rows.forEach(r => {
            const st = r.querySelector('.val-storage');
            if (!st) return;
            const rowId = st.getAttribute('data-id');
            if (verifiedCriteriaMap[rowId]) verified++;
            if (st.value !== 'K.Áp dụng') total++;
            if (st.value === 'Không đạt' || st.value === 'Đang khắc phục') issues++;
        });
        const badge = document.getElementById('badge_' + subId);
        if (badge) {
            if (issues > 0) {
                badge.innerText = `${issues} lỗi • Đã kiểm ${verified}/${ rows.length }`;
                badge.classList.add('has-err');
            } else {
                badge.innerText = `Đạt (${verified}/${rows.length})`;
                badge.classList.remove('has-err');
            }
        }
    });
}

function showToast(msg) {
    const t = document.getElementById('toast_msg');
    if (!t) return;
    t.innerText = msg;
    t.style.display = 'block';
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => { t.style.display = 'none'; }, 2600);
}

function toggleUnitInfoCard() {
    const card = document.getElementById('unit_info_card');
    const btn = document.getElementById('unit_toggle_btn');
    if (!card) return;
    const isExpanded = card.classList.toggle('expanded');
    if (btn) btn.innerText = isExpanded ? 'Thu gọn ▲' : 'Sửa ▼';
    if (isExpanded && window.innerWidth <= 640) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function updateUnitSummaryBar() {
    const rawDvkd = document.getElementById('inp_dvkd')?.value.trim() || '';
    const dvkd = rawDvkd || 'Chưa chọn ĐVKD';
    const rawDate = document.getElementById('inp_date')?.value || '';
    const dateStr = rawDate ? rawDate.split('-').reverse().join('/') : '--/--/----';
    const user = document.getElementById('inp_user')?.value || 'Chưa chọn CB';
    const label = document.getElementById('unit_summary_label');
    if (label) {
        label.innerHTML = `<span>🏢 <b>${escapeHtml(dvkd)}</b></span> <span style="color:#94a3b8;">•</span> <span>📅 ${escapeHtml(dateStr)}</span> <span style="color:#94a3b8;">•</span> <span>👤 ${escapeHtml(user)}</span>`;
    }
    const mobName = document.getElementById('mob_unit_name');
    const mobSub = document.getElementById('mob_unit_sub');
    if (mobName) mobName.innerText = `🏢 ${rawDvkd || 'Chọn ĐVKD...'} ▾`;
    if (mobSub) mobSub.innerText = `📅 ${dateStr} • 👤 ${user}`;

    const mapUnit = document.getElementById('map_hero_unit');
    const mapMeta = document.getElementById('map_hero_meta_text');
    if (mapUnit) mapUnit.innerText = `🏢 ${dvkd}`;
    if (mapMeta) mapMeta.innerText = `📅 ${dateStr} • 👤 ${user}`;
    if (typeof updateTopbarV2 === 'function') updateTopbarV2();
    refreshStaffDatalistForUnit();
}

// === CHỌN NHANH THỜI HẠN KHẮC PHỤC (+3, +7, +15 NGÀY) & ĐỒNG BỘ HÀNG LOẠT ===
function getOffsetDateISO(daysOffset) {
    const baseDateStr = document.getElementById('inp_date')?.value || '';
    return getLocalDateISO(daysOffset, baseDateStr);
}

function setQuickDeadlineOffset(id, days) {
    const dtSelect = document.getElementById('idtype_' + id);
    const dInput = document.getElementById('idate_' + id);
    if (dtSelect) dtSelect.value = 'date';
    if (dInput) {
        dInput.style.display = 'inline-block';
        dInput.value = getOffsetDateISO(days);
    }
    onInlineIssueChange(id);
    showToast(`📅 Đã đặt hạn khắc phục: ${days === 0 ? 'Hôm nay' : '+' + days + ' ngày'}!`);
}

function applyBatchDeadlineToAllErrors() {
    const batchDate = document.getElementById('batch_error_date_inp')?.value;
    if (!batchDate) {
        showToast("⚠ Vui lòng chọn ngày muốn đồng bộ trước khi bấm Áp dụng!");
        return;
    }
    const formatted = batchDate.split('-').reverse().join('/');
    errorList.forEach(err => {
        err.date = formatted;
        if (err.linkedCriteriaId) {
            const lid = err.linkedCriteriaId;
            if (document.getElementById('idtype_' + lid)) document.getElementById('idtype_' + lid).value = 'date';
            if (document.getElementById('idate_' + lid)) {
                document.getElementById('idate_' + lid).style.display = 'inline-block';
                document.getElementById('idate_' + lid).value = batchDate;
            }
        }
    });
    renderErrors();
    saveDraft();
    showToast(`📅 Đã đồng bộ hạn xử lý (${formatted}) cho toàn bộ ${errorList.length} mục lỗi!`);
}

// === ĐÁNH DẤU TIẾN ĐỘ ĐÃ KIỂM TRA THỰC TẾ (VERIFIED CHECK) ===
function syncRowUncheckedVisual(id) {
    const rowBox = document.getElementById('row_box_' + id);
    const sInput = document.getElementById('s_' + id);
    if (!rowBox || !sInput) return;
    const val = sInput.value || 'Đạt';
    const isVer = !!verifiedCriteriaMap[id];
    const isUnchecked = (!isVer && val === 'Đạt');
    rowBox.classList.toggle('is-verified-row', isVer);
    rowBox.classList.toggle('is-unchecked-row', isUnchecked);
    const passBtn = rowBox.querySelector('.btn-eval.pass');
    if (passBtn && val === 'Đạt') {
        passBtn.classList.toggle('active', isVer);
    }
}

function toggleVerifiedCriterion(id, forceState) {
    const newState = (forceState !== undefined) ? forceState : !verifiedCriteriaMap[id];
    verifiedCriteriaMap[id] = newState;
    syncRowUncheckedVisual(id);
    countFail();
    saveDraft();
    if (isFilterUnverifiedOnly) applyFilterIssuesView();
}

function toggleFilterUnverified() {
    isFilterUnverifiedOnly = !isFilterUnverifiedOnly;
    if (isFilterUnverifiedOnly && isFilterIssuesOnly) {
        isFilterIssuesOnly = false;
        document.getElementById('btn_filter_issues')?.classList.remove('active-filter');
    }
    const btn = document.getElementById('btn_filter_unverified');
    if (btn) btn.classList.toggle('active-unverified', isFilterUnverifiedOnly);
    updateMobileSearchToggleUI();
    applyFilterIssuesView();
}

function jumpToNextIssueRow() {
    const visibleIssues = Array.from(document.querySelectorAll('.row-item.is-issue-row')).filter(r => r.offsetParent !== null);
    if (visibleIssues.length > 0) {
        const nextRow = visibleIssues.find(r => r.getBoundingClientRect().top > 120) || visibleIssues[0];
        nextRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }
    const anyIssue = document.querySelector('.row-item.is-issue-row .val-storage');
    if (anyIssue) {
        const rid = anyIssue.getAttribute('data-id');
        if (rid) {
            focusMissingCriterion(rid);
            return;
        }
    }
    showToast("✔ Hiện chưa có mục lỗi nào được ghi nhận!");
}

function handleSearchCriteria(val) {
    currentSearchQuery = (val || '').trim().toLowerCase();
    const clearBtn = document.getElementById('btn_clear_search');
    if (clearBtn) clearBtn.style.display = currentSearchQuery ? 'block' : 'none';
    updateMobileSearchToggleUI();
    applyFilterIssuesView();
}

function clearSearchCriteria() {
    const inp = document.getElementById('inp_search_criteria');
    if (inp) inp.value = '';
    handleSearchCriteria('');
}

function markAllSectionPass(secKey) {
    const container = document.getElementById(`${secKey}_container`);
    if (!container) return;
    const stage = AUDIT_STAGES.find(s => s.step === currentActiveTab && s.secKey === secKey);
    const targetRows = stage ? getStageRows(stage.step) : Array.from(container.querySelectorAll('.row-item'));
    const issueCount = targetRows.filter(r => {
        const el = r.querySelector('.val-storage');
        return el && (el.value === 'Không đạt' || el.value === 'Đang khắc phục');
    }).length;
    const doMarkAll = () => {
        targetRows.forEach(r => {
            const el = r.querySelector('.val-storage');
            if (!el) return;
            const id = el.getAttribute('data-id') || el.id.replace('s_', '');
            if (el.value !== 'K.Áp dụng') {
                const passBtn = document.querySelector(`#row_box_${id} .btn-eval.pass`);
                if (passBtn) setRate(id, 'Đạt', passBtn);
            }
        });
        showToast("✔ Đã xác nhận Đạt toàn bộ tiêu chí trong chặng này!");
    };
    if (issueCount > 0) {
        openConfirmActionModal(
            "Xác nhận đặt lại Đạt toàn bộ chặng",
            `Chặng này đang có <b>${issueCount} mục Không đạt / Đang xử lý</b>. Đặt lại toàn bộ về <b>Đạt</b> sẽ gỡ các lỗi này khỏi danh sách tồn tại. Bạn có chắc chắn muốn tiếp tục?`,
            doMarkAll,
            '#d97706',
            'Đặt tất cả về Đạt'
        );
    } else {
        doMarkAll();
    }
}

function appendQuickIssueNote(id, text) {
    const inp = document.getElementById('inote_' + id);
    if (!inp) return;
    let cur = inp.value.trim();
    if (!cur) {
        inp.value = text;
    } else if (!cur.toLowerCase().includes(text.toLowerCase())) {
        inp.value = cur + ', ' + text.toLowerCase();
    }
    onInlineIssueChange(id);
}

// === HỆ THỐNG CHẤM THEO 9 CHẶNG HƯỚNG DẪN (7 CHẶNG TIÊU CHÍ + BƯỚC 3 NHÂN SỰ/YK + BƯỚC 4 XUẤT FILE) ===
const AUDIT_STAGES = [
    { step: 1, grpId: 'grp1', secKey: 'sec1', permSec: 1, shortName: '1. Tiền sảnh', fullName: 'Chặng 1/7: Tiền sảnh & Bảo vệ', filterFn: () => true },
    { step: 2, grpId: 'grp2', secKey: 'sec2', permSec: 2, shortName: '2. Sảnh & Niêm yết', fullName: 'Chặng 2/7: Không gian chung & Ấn phẩm', filterFn: (id) => id.startsWith('2_1_') || (id.startsWith('2_2_') && (parseInt(id.split('_')[2], 10) || 99) <= 11) },
    { step: 3, grpId: 'grp2', secKey: 'sec2', permSec: 2, shortName: '3. Tiện ích KH', fullName: 'Chặng 3/7: Bàn ghế, Tiện ích & Thiết bị KH', filterFn: (id) => !(id.startsWith('2_1_') || (id.startsWith('2_2_') && (parseInt(id.split('_')[2], 10) || 99) <= 11)) },
    { step: 4, grpId: 'grp3', secKey: 'sec3', permSec: 3, shortName: '4. Quầy GD', fullName: 'Chặng 4/7: Khu vực Quầy giao dịch', filterFn: (id) => !id.startsWith('3_2_') },
    { step: 5, grpId: 'grp3', secKey: 'sec3', permSec: 3, shortName: '5. Tác phong', fullName: 'Chặng 5/7: Diện mạo & Tác phong CBNV', filterFn: (id) => id.startsWith('3_2_') },
    { step: 6, grpId: 'grp4', secKey: 'sec4', permSec: 4, shortName: '6. KV phụ trợ', fullName: 'Chặng 6/7: Khu vực phụ trợ (NVS, họp, kho...)', filterFn: () => true },
    { step: 7, grpId: 'grp5', secKey: 'sec5', permSec: 5, shortName: '7. Chuyên đề', fullName: 'Chặng 7/7: Chuyên đề kiểm tra trong kỳ', filterFn: () => true },
    { step: 8, grpId: 'grp6', secKey: 'sec6', permSec: 6, shortName: '8. Nhân sự & YK', fullName: 'Bước 3: Nhân sự & Ý kiến hai bên', filterFn: null },
    { step: 9, grpId: 'grp7', secKey: 'export', permSec: 6, shortName: '9. Chốt & Xuất', fullName: 'Bước 4: Rà soát chống sót & Xuất hồ sơ', filterFn: null }
];
let lastCriteriaStage = 1;

function getStageForCriterionId(id) {
    const secKey = getSecKeyForCriterionId(id);
    const found = AUDIT_STAGES.find(s => s.secKey === secKey && s.filterFn && s.filterFn(id));
    return found ? found.step : 1;
}

function getStageRows(stepNum) {
    const st = AUDIT_STAGES.find(s => s.step === stepNum);
    if (!st || !st.filterFn) return [];
    const container = document.getElementById(`${st.secKey}_container`);
    if (!container) return [];
    return Array.from(container.querySelectorAll('.row-item')).filter(row => {
        const el = row.querySelector('.val-storage');
        if (!el) return false;
        const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
        return st.filterFn(rid);
    });
}

function applyStageSubFiltering(stepNum) {
    // Hiện toàn bộ khi đang bật lọc/tìm kiếm, ngược lại chỉ hiện các mục thuộc chặng đang chọn
    ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach(secKey => {
        const c = document.getElementById(`${secKey}_container`);
        if (!c) return;
        c.querySelectorAll('.stage-hidden').forEach(el => el.classList.remove('stage-hidden'));
    });

    const st = AUDIT_STAGES.find(s => s.step === stepNum);
    if (!st || !st.filterFn) return;
    if (st.secKey !== 'sec2' && st.secKey !== 'sec3') return;

    const container = document.getElementById(`${st.secKey}_container`);
    if (!container) return;

    let currentSubHeader = null;
    let currentSubHasVisible = false;
    Array.from(container.children).forEach(child => {
        if (child.classList.contains('sub-header')) {
            if (currentSubHeader) {
                currentSubHeader.classList.toggle('stage-hidden', !currentSubHasVisible);
            }
            currentSubHeader = child;
            currentSubHasVisible = false;
        } else if (child.classList.contains('row-item')) {
            const el = child.querySelector('.val-storage');
            const rid = el ? (el.getAttribute('data-id') || el.id.replace('s_', '')) : '';
            const inStage = st.filterFn(rid);
            child.classList.toggle('stage-hidden', !inStage);
            if (inStage) currentSubHasVisible = true;
        }
    });
    if (currentSubHeader) {
        currentSubHeader.classList.toggle('stage-hidden', !currentSubHasVisible);
    }
}

function updateWizardAndStageFooter() {
    const isFiltering = isFilterIssuesOnly || isFilterUnverifiedOnly || (currentSearchQuery && currentSearchQuery.length > 0);
    const st = AUDIT_STAGES.find(s => s.step === currentActiveTab) || AUDIT_STAGES[0];

    // 1. Cập nhật thanh tiến độ 4 giai đoạn
    const p2 = document.getElementById('wiz_phase_2');
    const p3 = document.getElementById('wiz_phase_3');
    const p4 = document.getElementById('wiz_phase_4');
    const stLbl = document.getElementById('wiz_stage_lbl');
    if (stLbl) stLbl.innerText = `${Math.min(7, lastCriteriaStage || 1)}/7`;
    if (p2) {
        p2.classList.toggle('active', currentActiveTab >= 1 && currentActiveTab <= 7);
        p2.classList.toggle('done', currentActiveTab >= 8);
    }
    if (p3) {
        p3.classList.toggle('active', currentActiveTab === 8);
        p3.classList.toggle('done', currentActiveTab === 9);
    }
    if (p4) {
        p4.classList.toggle('active', currentActiveTab === 9);
    }

    // 2. Cập nhật thanh chân chặng thông minh (chỉ hiện ở Chặng 1-7 chế độ Danh sách khi không lọc)
    const footer = document.getElementById('stage_smart_footer');
    if (!footer) return;
    if (auditSubView !== 'stage' || stageViewMode !== 'list' || currentActiveTab < 1 || currentActiveTab > 7 || isFiltering) {
        footer.style.display = 'none';
        return;
    }
    footer.style.display = 'flex';

    const isSecEval = document.getElementById(`${st.secKey}_eval_status`)?.value === 'Yes';
    const stageRows = getStageRows(st.step);
    const total = stageRows.length;
    let checked = 0;
    let issues = 0;
    stageRows.forEach(r => {
        const el = r.querySelector('.val-storage');
        if (!el) return;
        const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
        if (verifiedCriteriaMap[rid]) checked++;
        if (el.value === 'Không đạt' || el.value === 'Đang khắc phục') issues++;
    });
    const remaining = isSecEval ? Math.max(0, total - checked) : 0;
    const nextStage = AUDIT_STAGES.find(s => s.step === st.step + 1);
    const prevStage = AUDIT_STAGES.find(s => s.step === st.step - 1);

    const statusEl = document.getElementById('stage_smart_status');
    if (statusEl) {
        const rightBadge = !isSecEval
            ? `<span style="color:#64748b;">Khu vực đang Bỏ qua</span>`
            : (remaining === 0
                ? `<span style="color:#059669;">✅ Đã kiểm đủ ${total}/${total}${issues > 0 ? ` (${issues} lỗi)` : ''}</span>`
                : `<span style="color:#d97706;">⏳ Đã kiểm ${checked}/${total} (còn ${remaining} mục)</span>`);
        statusEl.innerHTML = `<span>📍 ${escapeHtml(st.fullName)}</span>${rightBadge}`;
    }

    const primaryBtn = document.getElementById('btn_stage_complete_next');
    if (primaryBtn && nextStage) {
        if (!isSecEval || remaining === 0) {
            primaryBtn.classList.add('blue-cta');
            primaryBtn.innerText = `✔ Sang ${nextStage.shortName} ➔`;
        } else {
            primaryBtn.classList.remove('blue-cta');
            primaryBtn.innerText = `✔ Xác nhận ${remaining} mục còn lại Đạt & Sang ${nextStage.shortName} ➔`;
        }
    }

    const prevBtn = document.getElementById('btn_stage_prev');
    if (prevBtn) {
        prevBtn.style.display = prevStage ? 'inline-flex' : 'none';
        if (prevStage) prevBtn.innerText = `⬅ ${prevStage.shortName}`;
    }

    const skipBtn = document.getElementById('btn_stage_skip_next');
    if (skipBtn && nextStage) {
        skipBtn.style.display = (isSecEval && remaining > 0) ? 'inline-flex' : 'none';
        skipBtn.innerText = `Đi tiếp (để lại ${remaining} mục) ➔`;
    }
}

function completeCurrentStageAndNext() {
    const st = AUDIT_STAGES.find(s => s.step === currentActiveTab);
    if (!st || !st.filterFn) {
        goNextAuditStage();
        return;
    }
    const isSecEval = document.getElementById(`${st.secKey}_eval_status`)?.value === 'Yes';
    if (isSecEval) {
        let markedCnt = 0;
        const stageRows = getStageRows(st.step);
        stageRows.forEach(r => {
            const el = r.querySelector('.val-storage');
            if (!el) return;
            const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
            if (!verifiedCriteriaMap[rid] && el.value === 'Đạt') {
                verifiedCriteriaMap[rid] = true;
                syncRowUncheckedVisual(rid);
                markedCnt++;
            }
        });
        if (markedCnt > 0) {
            countFail();
            saveDraft();
            showToast(`✔ Đã chốt Đạt ${markedCnt} mục còn lại của ${st.shortName}!`);
        }
    }
    goNextAuditStage();
}

function goNextAuditStage() {
    if (currentActiveTab < 9) {
        switchStepTab(currentActiveTab + 1);
    }
}

function goPrevAuditStage() {
    if (currentActiveTab > 1) {
        switchStepTab(currentActiveTab - 1);
    }
}

function jumpToFirstUncheckedCriterion() {
    for (const st of AUDIT_STAGES) {
        if (!st.filterFn) continue;
        if (document.getElementById(`${st.secKey}_eval_status`)?.value !== 'Yes') continue;
        const rows = getStageRows(st.step);
        const firstUnchecked = rows.find(r => {
            const el = r.querySelector('.val-storage');
            const rid = el ? (el.getAttribute('data-id') || el.id.replace('s_', '')) : '';
            return rid && !verifiedCriteriaMap[rid];
        });
        if (firstUnchecked) {
            const rid = firstUnchecked.querySelector('.val-storage').getAttribute('data-id');
            focusMissingCriterion(rid);
            showToast(`🔎 Đã dẫn tới mục đầu tiên chưa kiểm (${st.shortName})!`);
            return;
        }
    }
    showToast("✅ Tuyệt vời! Bạn đã kiểm tra đủ 100% các tiêu chí!");
}

function markAllRemainingPassGlobal() {
    openConfirmActionModal(
        "Xác nhận Đạt toàn bộ mục chưa kiểm",
        "Tất cả các tiêu chí đang ở trạng thái <b>○ Chưa kiểm</b> (chưa ghi lỗi) sẽ được xác nhận là <b>✔ Đạt</b>. Các mục bạn đã đánh dấu Lỗi / Đang xử lý / Không có sẽ được giữ nguyên.",
        () => {
            let cnt = 0;
            ['sec1', 'sec2', 'sec3', 'sec4', 'sec5'].forEach(secKey => {
                if (document.getElementById(`${secKey}_eval_status`)?.value !== 'Yes') return;
                const c = document.getElementById(`${secKey}_container`);
                if (!c) return;
                c.querySelectorAll('.val-storage').forEach(el => {
                    const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
                    if (!verifiedCriteriaMap[rid] && el.value === 'Đạt') {
                        verifiedCriteriaMap[rid] = true;
                        syncRowUncheckedVisual(rid);
                        cnt++;
                    }
                });
            });
            countFail();
            saveDraft();
            refreshExportHubPanel();
            showToast(`✔ Đã xác nhận Đạt ${cnt} tiêu chí còn lại!`);
        },
        '#059669',
        'Xác nhận Đạt hết mục còn lại'
    );
}

// =========================================================================
// ENGINE GIAO DIỆN MỚI V2: BẢN ĐỒ 7 CHẶNG + CHẾ ĐỘ 1 THẺ + BOTTOM SHEET
// =========================================================================
const STAGE_ICONS_V2 = {
    1: '🚪',
    2: '🏛️',
    3: '🛋️',
    4: '💼',
    5: '👔',
    6: '🏢',
    7: '🎯'
};

let auditSubView = 'map';        // 'map' | 'stage' | 'summary' | 'export'
let stageViewMode = 'list';      // 'list' | 'focus'
let focusCardIndex = 0;
let focusShowSpec = false;
let focusShowDesk13 = false;
let activeSheetCritId = null;
let sheetStatusValue = 'Không đạt';
let sheetAdvanceAfterSave = false;

function isStageAllowedForCurrentUser(permSec) {
    if (!currentUser || currentUser.role === 'admin') return true;
    const allowed = currentUser.perms && currentUser.perms.allowedSecs;
    if (!Array.isArray(allowed)) return true;
    return allowed.includes(permSec);
}

function syncFabVisibility() {
    const fabEl = document.querySelector('.fab-bar');
    if (!fabEl) return;
    if (!isAuditSessionActive) {
        fabEl.style.display = 'none';
        return;
    }
    const isFiltering = isFilterIssuesOnly || isFilterUnverifiedOnly || (currentSearchQuery && currentSearchQuery.length > 0);
    const shouldShow = (auditSubView === 'summary')
        || (auditSubView === 'stage' && stageViewMode === 'list')
        || (auditSubView === 'map' && isFiltering);
    fabEl.style.display = shouldShow ? 'flex' : 'none';
}

function updateTopbarV2() {
    const leftBtn = document.getElementById('topbar_left_btn');
    const titleEl = document.getElementById('topbar_v2_title');
    const subEl = document.getElementById('topbar_v2_sub');
    const focusBtn = document.getElementById('btn_topbar_focus_toggle');
    const basketBtn = document.getElementById('btn_topbar_basket');
    if (!leftBtn || !titleEl || !subEl) return;

    const rawDvkd = document.getElementById('inp_dvkd')?.value.trim() || 'Chọn ĐVKD...';
    const rawDate = document.getElementById('inp_date')?.value || '';
    const dateStr = rawDate ? rawDate.split('-').reverse().join('/') : '--/--/----';
    const user = document.getElementById('inp_user')?.value || 'Chưa chọn CB';

    if (auditSubView === 'map') {
        leftBtn.innerText = '🏠 Sảnh';
        titleEl.innerText = `🏢 ${rawDvkd} ▾`;
        subEl.innerText = `📅 ${dateStr} • 👤 ${user}`;
        if (focusBtn) focusBtn.style.display = 'none';
        if (basketBtn) basketBtn.style.display = 'inline-flex';
    } else if (auditSubView === 'stage') {
        const st = AUDIT_STAGES.find(s => s.step === currentActiveTab) || AUDIT_STAGES[0];
        const rows = getStageRows(st.step);
        let checked = 0, issues = 0;
        rows.forEach(r => {
            const el = r.querySelector('.val-storage');
            if (!el) return;
            const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
            if (verifiedCriteriaMap[rid]) checked++;
            if (el.value === 'Không đạt' || el.value === 'Đang khắc phục') issues++;
        });
        leftBtn.innerText = '⬅ Bản đồ';
        titleEl.innerText = `${STAGE_ICONS_V2[st.step] || '📍'} ${st.shortName}`;
        subEl.innerText = `Chặng ${st.step}/7 • Đã kiểm ${checked}/${rows.length}${issues > 0 ? ` • ${issues} lỗi` : ''}`;
        if (focusBtn) {
            focusBtn.style.display = 'inline-flex';
            focusBtn.classList.toggle('is-focus', stageViewMode === 'focus');
            focusBtn.innerText = stageViewMode === 'focus' ? '📋 DS' : '🃏 1 thẻ';
        }
        if (basketBtn) basketBtn.style.display = 'none';
    } else if (auditSubView === 'summary') {
        leftBtn.innerText = '⬅ Bản đồ';
        titleEl.innerText = '👥 Bước 3: Nhân sự & Ý kiến';
        subEl.innerText = `🏢 ${rawDvkd} • Tổng hợp lỗi & nhận xét`;
        if (focusBtn) focusBtn.style.display = 'none';
        if (basketBtn) basketBtn.style.display = 'none';
    } else if (auditSubView === 'export') {
        leftBtn.innerText = '⬅ Bản đồ';
        titleEl.innerText = '📤 Bước 4: Chốt & Xuất File';
        subEl.innerText = `🏢 ${rawDvkd} • Rà soát chống sót & xuất hồ sơ`;
        if (focusBtn) focusBtn.style.display = 'none';
        if (basketBtn) basketBtn.style.display = 'none';
    }
}

function handleTopbarLeftAction() {
    if (auditSubView === 'map') {
        backToStartHubScreen();
    } else {
        openAuditMap();
    }
}

function handleTopbarCenterAction() {
    if (auditSubView === 'map') {
        toggleUnitInfoCard();
    } else {
        openAuditMap();
    }
}

function clearAllMapFilters() {
    if (isFilterIssuesOnly) {
        isFilterIssuesOnly = false;
        document.getElementById('btn_filter_issues')?.classList.remove('active-filter');
    }
    if (isFilterUnverifiedOnly) {
        isFilterUnverifiedOnly = false;
        document.getElementById('btn_filter_unverified')?.classList.remove('active-unverified');
    }
    currentSearchQuery = '';
    const inp = document.getElementById('inp_search_criteria');
    if (inp) inp.value = '';
    const clr = document.getElementById('btn_clear_search');
    if (clr) clr.style.display = 'none';
    applyFilterIssuesView();
}

function openAuditMap(silentScroll = false) {
    auditSubView = 'map';
    if (typeof closeIssueBottomSheet === 'function') closeIssueBottomSheet();

    const mapEl = document.getElementById('auditMapView');
    const modeBar = document.getElementById('stageModeToolbar');
    const focusEl = document.getElementById('focusCardStageView');
    const footerEl = document.getElementById('stage_smart_footer');
    const isFiltering = isFilterIssuesOnly || isFilterUnverifiedOnly || (currentSearchQuery && currentSearchQuery.length > 0);

    if (mapEl) mapEl.classList.add('active');
    if (modeBar) modeBar.classList.remove('show');
    if (focusEl) focusEl.classList.remove('show');
    if (footerEl) footerEl.style.display = 'none';

    if (!isFiltering) {
        ['grp1', 'grp2', 'grp3', 'grp4', 'grp5', 'grp6', 'grp7'].forEach(gId => {
            document.getElementById(gId)?.classList.remove('show');
        });
        const journeySec = document.getElementById('map_journey_sections');
        const filterBanner = document.getElementById('map_filter_active_banner');
        if (journeySec) journeySec.style.display = 'block';
        if (filterBanner) filterBanner.classList.remove('show');
    } else {
        applyFilterIssuesView();
    }

    renderAuditMapCards();
    updateTopbarV2();
    syncFabVisibility();
    if (!silentScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAuditMapCards() {
    const gridEl = document.getElementById('map_stages_grid');
    if (!gridEl) return;

    const m = calculateScoreMetrics();
    let totalActive = 0;
    let totalChecked = 0;
    let firstIncompleteStage = null;

    const cardsHtml = AUDIT_STAGES.filter(st => st.step >= 1 && st.step <= 7).map(st => {
        const isAllowed = isStageAllowedForCurrentUser(st.permSec);
        const isSecEval = document.getElementById(`${st.secKey}_eval_status`)?.value === 'Yes';
        const rows = getStageRows(st.step);
        const total = rows.length;
        let checked = 0;
        let issues = 0;

        if (isSecEval) {
            rows.forEach(r => {
                const el = r.querySelector('.val-storage');
                if (!el) return;
                totalActive++;
                const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
                if (verifiedCriteriaMap[rid]) {
                    checked++;
                    totalChecked++;
                }
                if (el.value === 'Không đạt' || el.value === 'Đang khắc phục') issues++;
            });
            if (isAllowed && checked < total && !firstIncompleteStage) {
                firstIncompleteStage = st;
            }
        }

        const pct = (isSecEval && total > 0) ? Math.round((checked / total) * 100) : (isSecEval ? 100 : 0);
        const isDone = isSecEval && total > 0 && checked === total;

        let cardCls = 'map-stage-card';
        if (!isAllowed) cardCls += ' is-locked';
        else if (!isSecEval) cardCls += ' is-skipped';
        else if (issues > 0) cardCls += ' has-issue';
        else if (isDone) cardCls += ' is-done';

        let pillCls = 'map-stage-pill';
        let pillText = `${checked}/${total}`;
        let subText = checked === 0 ? `Chưa kiểm • ${total} tiêu chí` : `Đang kiểm • còn ${total - checked} mục`;

        if (!isAllowed) {
            pillText = '🔒 Khóa';
            subText = 'Tài khoản chưa được phân quyền';
        } else if (!isSecEval) {
            pillText = 'Bỏ qua';
            subText = 'Khu vực đang đặt chế độ Bỏ qua';
        } else if (issues > 0) {
            pillCls += ' issue';
            pillText = `🔴 ${issues} lỗi`;
            subText = isDone ? `Đã kiểm đủ ${checked}/${total} • Có ${issues} tồn tại` : `Đã kiểm ${checked}/${total} • ${issues} tồn tại`;
        } else if (isDone) {
            pillCls += ' done';
            pillText = `✔ ${checked}/${total}`;
            subText = 'Hoàn tất • Tất cả đều đạt chuẩn';
        } else if (checked > 0) {
            pillCls += ' prog';
        }

        const cleanName = st.shortName.replace(/^\d+\.\s*/, '');
        return `
            <button type="button" class="${cardCls}" onclick="openAuditStage(${st.step})">
                <div class="map-stage-icon">${STAGE_ICONS_V2[st.step] || '📍'}</div>
                <div class="map-stage-body">
                    <div class="map-stage-name">${st.step}. ${escapeHtml(cleanName)}</div>
                    <div class="map-stage-sub">${subText}</div>
                    <div class="map-mini-bar"><div class="map-mini-bar-fill" style="width:${pct}%;"></div></div>
                </div>
                <div class="map-stage-right">
                    <span class="${pillCls}">${pillText}</span>
                    <span class="map-stage-chevron">›</span>
                </div>
            </button>
        `;
    }).join('');

    gridEl.innerHTML = cardsHtml;

    // Cập nhật Hero Card trên Bản đồ
    const totalIssues = m.totalFail + m.pendingCount + (document.getElementById('staff_eval_status')?.value === 'Yes' ? staffList.length : 0);
    const pctAll = totalActive > 0 ? Math.round((totalChecked / totalActive) * 100) : 100;

    const scoreEl = document.getElementById('map_hero_score');
    const deductEl = document.getElementById('map_hero_deduct');
    const progTextEl = document.getElementById('map_progress_text');
    const issTextEl = document.getElementById('map_issues_text');
    const progFillEl = document.getElementById('map_progress_fill');
    const ctaBtn = document.getElementById('btn_map_continue');

    if (scoreEl) scoreEl.innerText = `${m.remainingScore}/${m.baseScore}`;
    if (deductEl) deductEl.innerText = m.totalDeducted > 0 ? `Trừ -${m.totalDeducted}đ` : m.rankLabel;
    if (progTextEl) progTextEl.innerText = `Tiến độ: ${totalChecked}/${totalActive} tiêu chí (${pctAll}%)`;
    if (issTextEl) issTextEl.innerText = totalIssues > 0 ? `⚠️ ${totalIssues} tồn tại` : '✔ 0 tồn tại';
    if (progFillEl) progFillEl.style.width = `${pctAll}%`;

    if (ctaBtn) {
        if (firstIncompleteStage) {
            ctaBtn.innerText = totalChecked === 0
                ? `▶ Bắt đầu ${firstIncompleteStage.shortName} ➔`
                : `▶ Tiếp tục ${firstIncompleteStage.shortName} ➔`;
        } else {
            ctaBtn.innerText = '📤 Đã kiểm đủ 7 chặng • Sang Xuất hồ sơ ➔';
        }
    }

    // Cập nhật thẻ Bước 3 & Bước 4
    const stfActive = document.getElementById('staff_eval_status')?.value === 'Yes';
    const stfCnt = stfActive ? staffList.length : 0;
    const step3Sub = document.getElementById('map_step3_sub');
    const step3Pill = document.getElementById('map_step3_pill');
    if (step3Sub) step3Sub.innerText = `${stfCnt} nhân sự • ${errorList.length} tồn tại CSVC/5S`;
    if (step3Pill) {
        step3Pill.innerText = `${stfCnt + errorList.length} mục`;
        step3Pill.className = 'map-stage-pill' + ((stfCnt + errorList.length) > 0 ? ' issue' : '');
    }

    const unverified = Math.max(0, totalActive - totalChecked);
    const step4Sub = document.getElementById('map_step4_sub');
    const step4Pill = document.getElementById('map_step4_pill');
    if (step4Sub) {
        step4Sub.innerText = unverified === 0
            ? 'Đã kiểm đủ 100% — sẵn sàng ký & xuất PDF'
            : `Còn ${unverified} mục chưa kiểm • Kiểm tra chống sót`;
    }
    if (step4Pill) {
        step4Pill.innerText = unverified === 0 ? '✅ Sẵn sàng' : 'Xuất ➔';
    }
}

function continueNextIncompleteStage() {
    for (const st of AUDIT_STAGES) {
        if (st.step < 1 || st.step > 7) continue;
        if (!isStageAllowedForCurrentUser(st.permSec)) continue;
        if (document.getElementById(`${st.secKey}_eval_status`)?.value !== 'Yes') continue;
        const rows = getStageRows(st.step);
        const hasUnchecked = rows.some(r => {
            const el = r.querySelector('.val-storage');
            const rid = el ? (el.getAttribute('data-id') || el.id.replace('s_', '')) : '';
            return rid && !verifiedCriteriaMap[rid];
        });
        if (hasUnchecked) {
            openAuditStage(st.step);
            return;
        }
    }
    openAuditStage(9);
}

function openAuditStage(stepNum) {
    switchStepTab(stepNum);
}

function switchStepTab(stepNum) {
    const targetStep = Math.max(0, Math.min(9, parseInt(stepNum, 10) || 0));
    if (targetStep === 0) {
        openAuditMap();
        return;
    }
    const st = AUDIT_STAGES.find(s => s.step === targetStep) || AUDIT_STAGES[0];
    if (!isStageAllowedForCurrentUser(st.permSec)) {
        showToast("⛔ Tài khoản của bạn chưa được phân quyền chấm khu vực này!");
        return;
    }

    // Tự động tắt lọc toàn cục khi người dùng chủ động mở 1 chặng cụ thể
    if (isFilterIssuesOnly || isFilterUnverifiedOnly || currentSearchQuery) {
        isFilterIssuesOnly = false;
        isFilterUnverifiedOnly = false;
        currentSearchQuery = '';
        document.getElementById('btn_filter_issues')?.classList.remove('active-filter');
        document.getElementById('btn_filter_unverified')?.classList.remove('active-unverified');
        const sInp = document.getElementById('inp_search_criteria');
        if (sInp) sInp.value = '';
        const clr = document.getElementById('btn_clear_search');
        if (clr) clr.style.display = 'none';
        document.body.classList.remove('is-filtering-active');
        document.querySelectorAll('.filtered-hidden').forEach(el => el.classList.remove('filtered-hidden'));
    }

    currentActiveTab = targetStep;
    const isCriteriaStep = (targetStep >= 1 && targetStep <= 7);
    if (isCriteriaStep) {
        lastCriteriaStage = targetStep;
        auditSubView = 'stage';
        focusCardIndex = 0;
        focusShowSpec = false;
        focusShowDesk13 = false;
    } else if (targetStep === 8) {
        auditSubView = 'summary';
    } else {
        auditSubView = 'export';
    }

    const mapEl = document.getElementById('auditMapView');
    const modeBar = document.getElementById('stageModeToolbar');
    const focusEl = document.getElementById('focusCardStageView');

    if (mapEl) mapEl.classList.remove('active');
    if (modeBar) modeBar.classList.toggle('show', isCriteriaStep);

    // Kiểm tra quyền dùng nút Đạt hết nhanh
    const quickPassBtn = document.getElementById('btn_stage_quick_pass');
    if (quickPassBtn) {
        const allowBatch = !currentUser || currentUser.role === 'admin' || !currentUser.perms || currentUser.perms.batchPass !== false;
        quickPassBtn.style.display = (isCriteriaStep && allowBatch) ? 'inline-flex' : 'none';
    }

    applyStageSubFiltering(targetStep);

    if (isCriteriaStep) {
        // Đặt vị trí thẻ đầu tiên chưa kiểm nếu đang ở chế độ 1 thẻ
        const rows = getStageRows(targetStep);
        const firstUncheckedIdx = rows.findIndex(r => {
            const el = r.querySelector('.val-storage');
            const rid = el ? (el.getAttribute('data-id') || el.id.replace('s_', '')) : '';
            return rid && !verifiedCriteriaMap[rid];
        });
        focusCardIndex = firstUncheckedIdx >= 0 ? firstUncheckedIdx : 0;
        applyStageViewModeUI();
    } else {
        if (focusEl) focusEl.classList.remove('show');
        ['grp1', 'grp2', 'grp3', 'grp4', 'grp5', 'grp6', 'grp7'].forEach(gId => {
            document.getElementById(gId)?.classList.toggle('show', gId === st.grpId);
        });
    }

    updateWizardAndStageFooter();
    if (targetStep === 9) {
        refreshExportHubPanel();
    }
    updateTopbarV2();
    syncFabVisibility();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function applyStageViewModeUI() {
    const st = AUDIT_STAGES.find(s => s.step === currentActiveTab) || AUDIT_STAGES[0];
    const focusEl = document.getElementById('focusCardStageView');
    const footerEl = document.getElementById('stage_smart_footer');
    const btnList = document.getElementById('btn_seg_list');
    const btnFocus = document.getElementById('btn_seg_focus');

    if (btnList) btnList.classList.toggle('active', stageViewMode === 'list');
    if (btnFocus) btnFocus.classList.toggle('active', stageViewMode === 'focus');

    if (stageViewMode === 'focus') {
        ['grp1', 'grp2', 'grp3', 'grp4', 'grp5', 'grp6', 'grp7'].forEach(gId => {
            document.getElementById(gId)?.classList.remove('show');
        });
        if (footerEl) footerEl.style.display = 'none';
        if (focusEl) {
            focusEl.classList.add('show');
            renderFocusCard();
        }
    } else {
        if (focusEl) focusEl.classList.remove('show');
        ['grp1', 'grp2', 'grp3', 'grp4', 'grp5', 'grp6', 'grp7'].forEach(gId => {
            document.getElementById(gId)?.classList.toggle('show', gId === st.grpId);
        });
        updateWizardAndStageFooter();
    }
    updateTopbarV2();
    syncFabVisibility();
}

function setStageViewMode(mode) {
    stageViewMode = (mode === 'focus') ? 'focus' : 'list';
    if (stageViewMode === 'focus') {
        const rows = getStageRows(currentActiveTab);
        if (focusCardIndex >= rows.length) focusCardIndex = 0;
    }
    applyStageViewModeUI();
}

function toggleStageViewMode() {
    setStageViewMode(stageViewMode === 'focus' ? 'list' : 'focus');
}

// === CHẾ ĐỘ 1 THẺ TẬP TRUNG (MẪU 1) ===
function renderFocusCard() {
    const wrap = document.getElementById('focusCardStageView');
    if (!wrap || auditSubView !== 'stage' || stageViewMode !== 'focus') return;

    const st = AUDIT_STAGES.find(s => s.step === currentActiveTab);
    if (!st || !st.filterFn) return;

    const isSecEval = document.getElementById(`${st.secKey}_eval_status`)?.value === 'Yes';
    if (!isSecEval) {
        wrap.innerHTML = `
            <div class="focus-card" style="text-align:center; padding:28px 18px;">
                <div style="font-size:36px; margin-bottom:8px;">⏭️</div>
                <div style="font-size:16px; font-weight:800; color:#0f172a; margin-bottom:6px;">${escapeHtml(st.fullName)} đang Bỏ qua</div>
                <div style="font-size:13px; color:#64748b; margin-bottom:16px;">Bạn có thể bật lại khu vực này nếu muốn chấm điểm thực tế.</div>
                <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                    <button type="button" class="btn-step-nav" onclick="toggleSectionState('${st.secKey}', true); renderFocusCard();">✔ Bật lại khu vực</button>
                    <button type="button" class="btn-stage-complete-next blue-cta" style="width:auto; padding:10px 18px;" onclick="openAuditMap()">🗺️ Về Bản đồ</button>
                </div>
            </div>
        `;
        return;
    }

    const rows = getStageRows(st.step);
    if (!rows.length) {
        wrap.innerHTML = `<div class="focus-card" style="text-align:center;">Không có tiêu chí nào trong chặng này.</div>`;
        return;
    }
    if (focusCardIndex < 0) focusCardIndex = 0;
    if (focusCardIndex >= rows.length) focusCardIndex = rows.length - 1;

    const row = rows[focusCardIndex];
    const storage = row.querySelector('.val-storage');
    const id = storage ? (storage.getAttribute('data-id') || storage.id.replace('s_', '')) : '';
    const val = storage ? storage.value : 'Đạt';
    const isVer = !!verifiedCriteriaMap[id];

    let checkedCnt = 0, issueCnt = 0;
    rows.forEach(r => {
        const el = r.querySelector('.val-storage');
        if (!el) return;
        const rid = el.getAttribute('data-id') || el.id.replace('s_', '');
        if (verifiedCriteriaMap[rid]) checkedCnt++;
        if (el.value === 'Không đạt' || el.value === 'Đang khắc phục') issueCnt++;
    });
    const remaining = Math.max(0, rows.length - checkedCnt);
    const pct = Math.round(((focusCardIndex + 1) / rows.length) * 100);

    const shortTitle = document.getElementById('short_lbl_' + id)?.innerText || extractCriteriaItemName(id, document.getElementById('lbl_' + id), false);
    const specText = getCriteriaStandardRequirement(id);
    const showSample = isSampleVisibleForCriterion(id);

    let statusChipCls = 'focus-status-chip';
    let statusChipTxt = '○ Chưa kiểm';
    let cardStatusCls = '';
    if (val === 'Không đạt') {
        statusChipCls += ' fail'; statusChipTxt = '🔴 Không đạt'; cardStatusCls = 'status-fail';
    } else if (val === 'Đang khắc phục') {
        statusChipCls += ' pending'; statusChipTxt = '⏳ Đang xử lý'; cardStatusCls = 'status-pending';
    } else if (val === 'K.Áp dụng') {
        statusChipCls += ' na'; statusChipTxt = '— Không có';
    } else if (isVer) {
        statusChipCls += ' pass'; statusChipTxt = '✔ Đạt chuẩn'; cardStatusCls = 'status-pass';
    }

    // Khối tóm tắt lỗi đã ghi (nếu câu này đang là Không đạt / Đang khắc phục)
    let issueSummaryHtml = '';
    if (val === 'Không đạt' || val === 'Đang khắc phục') {
        const note = (document.getElementById('inote_' + id)?.value || '').trim();
        const imgs = inlineCriteriaImages[id] || [];
        const typeVal = document.getElementById('itype_' + id)?.value || '';
        const detailTag = typeVal === 'Ghi nhận trừ điểm tuân thủ'
            ? (document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm')
            : (typeVal === 'Nhắc nhở (không trừ điểm)' ? `Nhắc ${document.getElementById('irmd_' + id)?.value || 'Lần 1'}` : 'Theo dõi');
        issueSummaryHtml = `
            <div class="row-issue-pill show ${val === 'Đang khắc phục' ? 'pending' : ''}" onclick="openIssueBottomSheet('${id}', '${val}', true)" style="margin-top:0; margin-bottom:12px;">
                <div class="row-issue-pill-left">
                    <div><b>${note ? escapeHtml(note) : 'Chưa nhập mô tả thực tế'}</b></div>
                    <div class="row-issue-pill-meta">
                        <span class="row-issue-tag">${escapeHtml(detailTag)}</span>
                        ${imgs.length > 0 ? `<span class="row-issue-tag">📷 ${imgs.length} ảnh</span>` : ''}
                    </div>
                </div>
                <button type="button" class="row-issue-edit-btn">✏️ Sửa lỗi</button>
            </div>
        `;
    }

    // Bảng 13 vị trí nếu là mục 3_1_6
    let desk13Html = '';
    if (id === '3_1_6' && focusShowDesk13) {
        const deskDetailEl = document.getElementById('desk_detail_3_1_6');
        if (deskDetailEl) {
            desk13Html = `<div class="focus-spec-box" style="border-left-color:#d97706;">${deskDetailEl.innerHTML}</div>`;
        }
    }

    const nextStage = AUDIT_STAGES.find(s => s.step === st.step + 1);
    const finishBtnText = remaining > 0
        ? `✔ Đạt hết ${remaining} câu còn lại & Sang ${nextStage ? nextStage.shortName : 'Bước tiếp'} ➔`
        : `✅ Chặng hoàn tất! Sang ${nextStage ? nextStage.shortName : 'Bước tiếp'} ➔`;

    wrap.innerHTML = `
        <div class="focus-progress-head">
            <span>Câu <b>${focusCardIndex + 1} / ${rows.length}</b> • Đã kiểm ${checkedCnt}/${rows.length}</span>
            <span>${issueCnt > 0 ? `<b style="color:#dc2626;">🔴 ${issueCnt} lỗi</b>` : '<b style="color:#059669;">✔ Chưa có lỗi</b>'}</span>
        </div>
        <div class="focus-progress-track">
            <div class="focus-progress-fill" style="width:${pct}%;"></div>
        </div>

        <div class="focus-card ${cardStatusCls}">
            <div class="focus-card-meta">
                <span class="focus-id-chip">Mục ${escapeHtml(id.replace(/_/g, '.'))}</span>
                <span class="${statusChipCls}">${statusChipTxt}</span>
            </div>

            <div class="focus-card-title">${escapeHtml(shortTitle)}</div>

            <div class="focus-helper-row">
                ${specText ? `<button type="button" class="btn-focus-helper" onclick="focusToggleSpec()">ⓘ ${focusShowSpec ? 'Ẩn quy chuẩn' : 'Xem quy chuẩn'}</button>` : ''}
                ${showSample ? `<button type="button" class="btn-focus-helper" onclick="openSampleModal('${id}')">👁️ Ảnh mẫu</button>` : ''}
                ${id === '3_1_6' ? `<button type="button" class="btn-focus-helper" onclick="focusToggleDesk13()">📋 ${focusShowDesk13 ? 'Ẩn 13 vị trí' : '13 vị trí chuẩn'}</button>` : ''}
            </div>

            ${(focusShowSpec && specText) ? `<div class="focus-spec-box"><b>Quy chuẩn VAB:</b> ${escapeHtml(specText)}</div>` : ''}
            ${desk13Html}
            ${issueSummaryHtml}

            <div class="focus-primary-grid">
                <button type="button" class="btn-focus-big pass ${val === 'Đạt' && isVer ? 'active' : ''}" onclick="focusRate('${id}', 'Đạt')">
                    ✔ ĐẠT
                </button>
                <button type="button" class="btn-focus-big fail ${val === 'Không đạt' ? 'active' : ''}" onclick="focusRate('${id}', 'Không đạt')">
                    ✖ CÓ LỖI
                </button>
            </div>

            <div class="focus-secondary-grid">
                <button type="button" class="btn-focus-sec pending ${val === 'Đang khắc phục' ? 'active' : ''}" onclick="focusRate('${id}', 'Đang khắc phục')">
                    ⏳ Đang xử lý
                </button>
                <button type="button" class="btn-focus-sec na ${val === 'K.Áp dụng' ? 'active' : ''}" onclick="focusRate('${id}', 'K.Áp dụng')">
                    — Không có
                </button>
            </div>
        </div>

        <div class="focus-nav-bar">
            <button type="button" class="btn-focus-nav" onclick="focusPrev()" ${focusCardIndex === 0 ? 'disabled' : ''}>← Câu trước</button>
            <button type="button" class="btn-focus-nav" onclick="openAuditMap()">🗺️ Bản đồ</button>
            <button type="button" class="btn-focus-nav" onclick="focusNext()" ${focusCardIndex >= rows.length - 1 ? 'disabled' : ''}>Câu sau →</button>
        </div>

        <button type="button" class="btn-stage-complete-next ${remaining === 0 ? 'blue-cta' : ''}" onclick="completeCurrentStageAndNext()">
            ${finishBtnText}
        </button>
    `;
}

function focusToggleSpec() {
    focusShowSpec = !focusShowSpec;
    renderFocusCard();
}

function focusToggleDesk13() {
    focusShowDesk13 = !focusShowDesk13;
    renderFocusCard();
}

function focusPrev() {
    if (focusCardIndex > 0) {
        focusCardIndex--;
        focusShowSpec = false;
        focusShowDesk13 = false;
        renderFocusCard();
    }
}

function focusNext() {
    const rows = getStageRows(currentActiveTab);
    if (focusCardIndex < rows.length - 1) {
        focusCardIndex++;
        focusShowSpec = false;
        focusShowDesk13 = false;
        renderFocusCard();
    }
}

function focusRate(id, value) {
    const rowBox = document.getElementById('row_box_' + id);
    if (!rowBox) return;
    let btnSel = '.btn-eval.pass';
    if (value === 'Không đạt') btnSel = '.btn-eval.fail';
    else if (value === 'Đang khắc phục') btnSel = '.btn-eval.pending';
    else if (value === 'K.Áp dụng') btnSel = '.btn-eval.na';
    const btn = rowBox.querySelector(btnSel);
    if (!btn) return;

    const isIssue = (value === 'Không đạt' || value === 'Đang khắc phục');
    setRate(id, value, btn, true); // silentSheet = true để ta chủ động mở sheet kèm cờ auto-advance

    if (isIssue) {
        renderFocusCard();
        openIssueBottomSheet(id, value, true);
    } else {
        const rows = getStageRows(currentActiveTab);
        if (focusCardIndex < rows.length - 1) {
            focusCardIndex++;
            focusShowSpec = false;
            focusShowDesk13 = false;
            renderFocusCard();
        } else {
            renderFocusCard();
            showToast("✅ Bạn đã tới câu cuối của chặng này!");
        }
    }
}

// === VIÊN TÓM TẮT LỖI GỌN 1 DÒNG TRONG DANH SÁCH (#isum_${id}) ===
function syncRowIssueSummaryPill(id) {
    const pill = document.getElementById('isum_' + id);
    const sInput = document.getElementById('s_' + id);
    if (!pill || !sInput) return;

    const val = sInput.value || 'Đạt';
    if (val !== 'Không đạt' && val !== 'Đang khắc phục') {
        pill.classList.remove('show', 'pending');
        pill.innerHTML = '';
        return;
    }

    const isPending = (val === 'Đang khắc phục');
    const note = (document.getElementById('inote_' + id)?.value || '').trim();
    const typeVal = document.getElementById('itype_' + id)?.value || 'Ghi nhận trừ điểm tuân thủ';
    let scoreTag = 'Theo dõi';
    if (typeVal === 'Ghi nhận trừ điểm tuân thủ') {
        scoreTag = document.getElementById('ipt_' + id)?.value || 'Trừ 1 điểm';
    } else if (typeVal === 'Nhắc nhở (không trừ điểm)') {
        scoreTag = `Nhắc ${document.getElementById('irmd_' + id)?.value || 'Lần 1'}`;
    }
    const imgs = inlineCriteriaImages[id] || [];
    let sub316Count = 0;
    if (id === '3_1_6') {
        sub316Count = document.querySelectorAll('.sub-check-3_1_6:checked').length;
    }

    pill.classList.add('show');
    pill.classList.toggle('pending', isPending);
    pill.innerHTML = `
        <div class="row-issue-pill-left">
            <div><b>${isPending ? '⏳' : '🔴'} ${note ? escapeHtml(note) : 'Chạm để nhập mô tả lỗi &amp; chụp ảnh...'}</b></div>
            <div class="row-issue-pill-meta">
                <span class="row-issue-tag">${escapeHtml(scoreTag)}</span>
                ${imgs.length > 0 ? `<span class="row-issue-tag">📷 ${imgs.length} ảnh</span>` : ''}
                ${sub316Count > 0 ? `<span class="row-issue-tag">📌 ${sub316Count} vị trí</span>` : ''}
            </div>
        </div>
        <button type="button" class="row-issue-edit-btn">✏️ Sửa lỗi</button>
    `;
}
