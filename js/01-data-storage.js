// =========================================================================
// 01-data-storage.js: Dữ liệu gốc, State toàn cục, IndexedDB, SHA-256, Ảnh mẫu, Danh bạ ĐVKD
// =========================================================================

// === DỮ LIỆU ĐƠN VỊ & CẤU TRÚC TIÊU CHÍ CHUẨN (ĐỒNG BỘ THEO BẢNG THÔNG TIN ĐVKD) ===
const defaultUnitList = ["CN Hà Đông", "PGD Văn Quán", "PGD Tây Hà Nội", "CN Hải Phòng", "PGD Lê Chân", "PGD Thủy Nguyên", "CN Bắc Ninh", "PGD Từ Sơn", "PGD Lương Tài", "CN Quảng Ninh", "CN Quảng Ngãi", "PGD Bình Sơn", "PGD Đức Phổ", "PGD Thạch Trụ", "PGD Lê Trung Đình", "PGD Sơn Tịnh", "CN Hà Nội", "PGD Đông Đô", "PGD Tràng An", "PGD Long Biên", "PGD Tây Hồ", "PGD Trung Tâm", "CN Hoàng Mai", "PGD Vạn Xuân", "CN Cần Thơ", "PGD An Nghiệp", "PGD Bình Thủy", "PGD Ninh Kiều", "PGD Thốt Nốt", "PGD Ô Môn", "CN TP. HCM", "PGD Thủ Thiêm", "PGD Khánh Hội", "PGD Quận 7", "PGD Quận 9", "PGD Nam Sài Gòn", "CN Sài Gòn", "PGD Bình Thạnh", "PGD Bà Chiểu", "PGD Hoàng Việt", "PGD Lê Thị Riêng", "CN Phan Thiết", "PGD Bắc Phan Thiết", "CN Đồng Nai", "PGD Hố Nai", "PGD Biên Hòa", "PGD Trảng Dài", "CN Chợ Lớn", "PGD Hòa Bình", "PGD Phùng Hưng", "PGD Hồng Bàng", "PGD Phú Lâm", "PGD Quận 8", "CN Bắc Sài Gòn", "PGD Hóc Môn", "PGD Tân Quy", "PGD Tây Bắc Củ Chi", "CN Bình Dương", "PGD Lái Thiêu", "CN An Giang", "PGD Châu Phú", "PGD Châu Đốc", "PGD Tân Châu", "PGD Long Xuyên", "PGD Cầu Giấy", "CN Thăng Long", "PGD Phan Đình Phùng", "CN Hội An", "PGD Điện Bàn", "PGD Thăng Bình", "PGD Tam Kỳ", "PGD Núi Thành", "PGD Duy Xuyên", "CN Đà Nẵng", "PGD TT Thương Nghiệp", "PGD Sơn Trà", "PGD An Hải", "PGD Trưng Nữ Vương", "PGD Trần Cao Vân", "PGD Thanh Khê", "PGD Hải Châu", "CN Quy Nhơn", "PGD An Nhơn", "CN Buôn Ma Thuột", "CN Tân Bình", "PGD Tân Phú", "PGD Trường Chinh", "PGD Tân Sơn Nhất", "PGD Gò Vấp", "CN Lạc Long Quân", "PGD Chợ Thiếc", "PGD Bình Tân", "PGD Lý Thường Kiệt", "PGD Quận 10", "CN Bạc Liêu", "PGD Hoàng Văn Thụ", "PGD Hộ Phòng", "Trụ Sở chính"];

const defaultUnitMetaMap = {
    "CN Hà Đông": { code: "520", parentCode: "520", parentName: "CN Hà Đông" },
    "PGD Văn Quán": { code: "506", parentCode: "520", parentName: "CN Hà Đông" },
    "PGD Tây Hà Nội": { code: "507", parentCode: "520", parentName: "CN Hà Đông" },
    "CN Hải Phòng": { code: "720", parentCode: "720", parentName: "CN Hải Phòng" },
    "PGD Lê Chân": { code: "721", parentCode: "720", parentName: "CN Hải Phòng" },
    "PGD Thủy Nguyên": { code: "722", parentCode: "720", parentName: "CN Hải Phòng" },
    "CN Bắc Ninh": { code: "710", parentCode: "710", parentName: "CN Bắc Ninh" },
    "PGD Từ Sơn": { code: "711", parentCode: "710", parentName: "CN Bắc Ninh" },
    "PGD Lương Tài": { code: "712", parentCode: "710", parentName: "CN Bắc Ninh" },
    "CN Quảng Ninh": { code: "700", parentCode: "700", parentName: "CN Quảng Ninh" },
    "CN Quảng Ngãi": { code: "180", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "PGD Bình Sơn": { code: "181", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "PGD Đức Phổ": { code: "182", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "PGD Thạch Trụ": { code: "183", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "PGD Lê Trung Đình": { code: "184", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "PGD Sơn Tịnh": { code: "185", parentCode: "180", parentName: "CN Quảng Ngãi" },
    "CN Hà Nội": { code: "500", parentCode: "500", parentName: "CN Hà Nội" },
    "PGD Đông Đô": { code: "501", parentCode: "500", parentName: "CN Hà Nội" },
    "PGD Tràng An": { code: "502", parentCode: "500", parentName: "CN Hà Nội" },
    "PGD Long Biên": { code: "505", parentCode: "500", parentName: "CN Hà Nội" },
    "PGD Tây Hồ": { code: "508", parentCode: "500", parentName: "CN Hà Nội" },
    "PGD Trung Tâm": { code: "509", parentCode: "500", parentName: "CN Hà Nội" },
    "CN Hoàng Mai": { code: "540", parentCode: "540", parentName: "CN Hoàng Mai" },
    "PGD Vạn Xuân": { code: "504", parentCode: "540", parentName: "CN Hoàng Mai" },
    "CN Cần Thơ": { code: "400", parentCode: "400", parentName: "CN Cần Thơ" },
    "PGD An Nghiệp": { code: "401", parentCode: "400", parentName: "CN Cần Thơ" },
    "PGD Bình Thủy": { code: "402", parentCode: "400", parentName: "CN Cần Thơ" },
    "PGD Ninh Kiều": { code: "404", parentCode: "400", parentName: "CN Cần Thơ" },
    "PGD Thốt Nốt": { code: "405", parentCode: "400", parentName: "CN Cần Thơ" },
    "PGD Ô Môn": { code: "407", parentCode: "400", parentName: "CN Cần Thơ" },
    "CN TP. HCM": { code: "20", parentCode: "20", parentName: "CN TP. HCM" },
    "PGD Thủ Thiêm": { code: "337", parentCode: "20", parentName: "CN TP. HCM" },
    "PGD Khánh Hội": { code: "312", parentCode: "20", parentName: "CN TP. HCM" },
    "PGD Quận 7": { code: "303", parentCode: "20", parentName: "CN TP. HCM" },
    "PGD Quận 9": { code: "304", parentCode: "20", parentName: "CN TP. HCM" },
    "PGD Nam Sài Gòn": { code: "335", parentCode: "20", parentName: "CN TP. HCM" },
    "CN Sài Gòn": { code: "330", parentCode: "330", parentName: "CN Sài Gòn" },
    "PGD Bình Thạnh": { code: "333", parentCode: "330", parentName: "CN Sài Gòn" },
    "PGD Bà Chiểu": { code: "331", parentCode: "330", parentName: "CN Sài Gòn" },
    "PGD Hoàng Việt": { code: "332", parentCode: "330", parentName: "CN Sài Gòn" },
    "PGD Lê Thị Riêng": { code: "336", parentCode: "330", parentName: "CN Sài Gòn" },
    "CN Phan Thiết": { code: "220", parentCode: "220", parentName: "CN Phan Thiết" },
    "PGD Bắc Phan Thiết": { code: "221", parentCode: "220", parentName: "CN Phan Thiết" },
    "CN Đồng Nai": { code: "200", parentCode: "200", parentName: "CN Đồng Nai" },
    "PGD Hố Nai": { code: "202", parentCode: "200", parentName: "CN Đồng Nai" },
    "PGD Biên Hòa": { code: "203", parentCode: "200", parentName: "CN Đồng Nai" },
    "PGD Trảng Dài": { code: "204", parentCode: "200", parentName: "CN Đồng Nai" },
    "CN Chợ Lớn": { code: "300", parentCode: "300", parentName: "CN Chợ Lớn" },
    "PGD Hòa Bình": { code: "307", parentCode: "300", parentName: "CN Chợ Lớn" },
    "PGD Phùng Hưng": { code: "301", parentCode: "300", parentName: "CN Chợ Lớn" },
    "PGD Hồng Bàng": { code: "302", parentCode: "300", parentName: "CN Chợ Lớn" },
    "PGD Phú Lâm": { code: "305", parentCode: "300", parentName: "CN Chợ Lớn" },
    "PGD Quận 8": { code: "306", parentCode: "300", parentName: "CN Chợ Lớn" },
    "CN Bắc Sài Gòn": { code: "340", parentCode: "340", parentName: "CN Bắc Sài Gòn" },
    "PGD Hóc Môn": { code: "341", parentCode: "340", parentName: "CN Bắc Sài Gòn" },
    "PGD Tân Quy": { code: "342", parentCode: "340", parentName: "CN Bắc Sài Gòn" },
    "PGD Tây Bắc Củ Chi": { code: "343", parentCode: "340", parentName: "CN Bắc Sài Gòn" },
    "CN Bình Dương": { code: "210", parentCode: "210", parentName: "CN Bình Dương" },
    "PGD Lái Thiêu": { code: "211", parentCode: "210", parentName: "CN Bình Dương" },
    "CN An Giang": { code: "410", parentCode: "410", parentName: "CN An Giang" },
    "PGD Châu Phú": { code: "412", parentCode: "410", parentName: "CN An Giang" },
    "PGD Châu Đốc": { code: "413", parentCode: "410", parentName: "CN An Giang" },
    "PGD Tân Châu": { code: "414", parentCode: "410", parentName: "CN An Giang" },
    "PGD Long Xuyên": { code: "415", parentCode: "410", parentName: "CN An Giang" },
    "PGD Cầu Giấy": { code: "510", parentCode: "500", parentName: "CN Thăng Long" },
    "CN Thăng Long": { code: "530", parentCode: "530", parentName: "CN Thăng Long" },
    "PGD Phan Đình Phùng": { code: "503", parentCode: "530", parentName: "CN Thăng Long" },
    "CN Hội An": { code: "160", parentCode: "160", parentName: "CN Hội An" },
    "PGD Điện Bàn": { code: "161", parentCode: "160", parentName: "CN Hội An" },
    "PGD Thăng Bình": { code: "162", parentCode: "160", parentName: "CN Hội An" },
    "PGD Tam Kỳ": { code: "163", parentCode: "160", parentName: "CN Hội An" },
    "PGD Núi Thành": { code: "166", parentCode: "160", parentName: "CN Hội An" },
    "PGD Duy Xuyên": { code: "165", parentCode: "160", parentName: "CN Hội An" },
    "CN Đà Nẵng": { code: "150", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD TT Thương Nghiệp": { code: "151", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD Sơn Trà": { code: "152", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD An Hải": { code: "153", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD Trưng Nữ Vương": { code: "154", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD Trần Cao Vân": { code: "155", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD Thanh Khê": { code: "156", parentCode: "150", parentName: "CN Đà Nẵng" },
    "PGD Hải Châu": { code: "157", parentCode: "150", parentName: "CN Đà Nẵng" },
    "CN Quy Nhơn": { code: "190", parentCode: "190", parentName: "CN Quy Nhơn" },
    "PGD An Nhơn": { code: "191", parentCode: "190", parentName: "CN Quy Nhơn" },
    "CN Buôn Ma Thuột": { code: "600", parentCode: "600", parentName: "CN Buôn Ma Thuột" },
    "CN Tân Bình": { code: "320", parentCode: "320", parentName: "CN Tân Bình" },
    "PGD Tân Phú": { code: "321", parentCode: "320", parentName: "CN Tân Bình" },
    "PGD Trường Chinh": { code: "322", parentCode: "320", parentName: "CN Tân Bình" },
    "PGD Tân Sơn Nhất": { code: "323", parentCode: "320", parentName: "CN Tân Bình" },
    "PGD Gò Vấp": { code: "325", parentCode: "320", parentName: "CN Tân Bình" },
    "CN Lạc Long Quân": { code: "310", parentCode: "310", parentName: "CN Lạc Long Quân" },
    "PGD Chợ Thiếc": { code: "311", parentCode: "310", parentName: "CN Lạc Long Quân" },
    "PGD Bình Tân": { code: "313", parentCode: "310", parentName: "CN Lạc Long Quân" },
    "PGD Lý Thường Kiệt": { code: "324", parentCode: "310", parentName: "CN Lạc Long Quân" },
    "PGD Quận 10": { code: "334", parentCode: "310", parentName: "CN Lạc Long Quân" },
    "CN Bạc Liêu": { code: "420", parentCode: "420", parentName: "CN Bạc Liêu" },
    "PGD Hoàng Văn Thụ": { code: "421", parentCode: "420", parentName: "CN Bạc Liêu" },
    "PGD Hộ Phòng": { code: "422", parentCode: "420", parentName: "CN Bạc Liêu" }
};

// Ánh xạ tên ĐVKD kiểu cũ để các phiếu đã lưu trong Giỏ hồ sơ / Bản nháp cũ vẫn tự tra đúng Mã Đơn vị
const legacyUnitCodeAliases = {
    "cn tp ho chi minh": "20",
    "pgd dt long bien": "505",
    "pgd dt nam sai gon": "335",
    "pgd dt phan dinh phung": "503",
    "pgd dt tay ha noi": "507",
    "pgd trung tam thuong mai": "151",
    "pgd hoa binh-cho lon": "307",
    "pgd o mon": "407"
};

let _normalizedUnitMetaLookup = null;
function _ensureUnitMetaLookup() {
    if (_normalizedUnitMetaLookup) return _normalizedUnitMetaLookup;
    _normalizedUnitMetaLookup = {};
    const normKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
    Object.keys(defaultUnitMetaMap).forEach(name => {
        _normalizedUnitMetaLookup[normKey(name)] = defaultUnitMetaMap[name];
    });
    return _normalizedUnitMetaLookup;
}

function getUnitCodeByName(unitName) {
    const clean = String(unitName || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    // 1. Ưu tiên mã do Admin khai báo bổ sung (lưu trong systemSettings.unitCodeOverrides)
    if (typeof systemSettings !== 'undefined' && systemSettings && systemSettings.unitCodeOverrides && typeof systemSettings.unitCodeOverrides === 'object') {
        if (systemSettings.unitCodeOverrides[clean]) return String(systemSettings.unitCodeOverrides[clean]).trim();
        const low = clean.toLowerCase();
        const foundCustomKey = Object.keys(systemSettings.unitCodeOverrides).find(k => k.toLowerCase() === low);
        if (foundCustomKey && systemSettings.unitCodeOverrides[foundCustomKey]) {
            return String(systemSettings.unitCodeOverrides[foundCustomKey]).trim();
        }
    }
    // 2. Tra bảng chuẩn theo đúng tên hoặc tên chuẩn hóa không dấu
    if (defaultUnitMetaMap[clean]) return defaultUnitMetaMap[clean].code;
    const norm = clean.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
    const lookup = _ensureUnitMetaLookup();
    if (lookup[norm]) return lookup[norm].code;
    // 3. Tra bảng ánh xạ tên ĐVKD kiểu cũ (tương thích ngược phiếu cũ)
    if (legacyUnitCodeAliases[norm]) return legacyUnitCodeAliases[norm];
    // 4. Trích xuất nếu người dùng tự nhập dạng [500] hoặc 500 - ...
    const mBracket = clean.match(/\[([A-Za-z0-9._-]{2,15})\]/);
    if (mBracket) return mBracket[1];
    const mPrefix = clean.match(/^([0-9]{2,6})\s*[-–]/);
    if (mPrefix) return mPrefix[1];
    return '';
}

function getUnitMetaByName(unitName) {
    const clean = String(unitName || '').replace(/\s+/g, ' ').trim();
    if (!clean) return null;
    if (defaultUnitMetaMap[clean]) return defaultUnitMetaMap[clean];
    const norm = clean.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
    const lookup = _ensureUnitMetaLookup();
    if (lookup[norm]) return lookup[norm];
    const code = getUnitCodeByName(clean);
    return code ? { code, parentCode: '', parentName: '' } : null;
}

function buildUnitDatalistOptionsHtml(list) {
    return (Array.isArray(list) ? list : []).map(u => {
        const code = getUnitCodeByName(u);
        const safeU = (typeof escapeAttr === 'function') ? escapeAttr(u) : String(u).replace(/"/g, '&quot;');
        const label = code ? `Mã ${code} — ${safeU}` : safeU;
        return `<option value="${safeU}" label="${label}"></option>`;
    }).join('');
}

let unitList = [...defaultUnitList];

// === HỆ THỐNG DỮ LIỆU USER, PHÂN QUYỀN (RBAC) & TIÊU CHUẨN ĐỘNG ===
const USERS_STORAGE_KEY = 'cldv_users_db_v2026_2';
const SESSION_STORAGE_KEY = 'cldv_active_session_v2026';
const CUSTOM_CRITERIA_KEY = 'cldv_custom_criteria_v2026';
const SYS_SETTINGS_KEY = 'cldv_sys_settings_v2026';
const CUSTOM_UNITS_KEY = 'cldv_custom_units_v2026';
const AUDIT_LOGS_KEY = 'cldv_audit_logs_v2026';
const GH_SETTINGS_KEY = 'cldv_github_sync_settings_v2026';

// Mật khẩu mặc định đã được mã hóa một chiều SHA-256 (không lưu mật khẩu chữ thuần trong mã nguồn)
const defaultUsersDB = [
    {
        username: 'admin',
        password: 'sha256:cb9a7f035d23c91b81d8f9981405d2e566267e4e10ef8ff0722d3d5a61611b52',
        fullName: 'Quản trị viên Hệ thống',
        role: 'admin',
        title: 'Admin ',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: true, printPdf: true, viewAllBasket: true, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'hiendtt1',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Dương Thị Thu Hiền',
        role: 'user',
        title: 'CVCC Đánh giá CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'lamtq',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Trương Quang Lâm',
        role: 'user',
        title: 'CVC Đánh giá CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'longnv',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Nguyễn Văn Long',
        role: 'user',
        title: 'CVCC Đánh giá CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'hienntt',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Nguyễn Thị Thu Hiền',
        role: 'user',
        title: 'CVCC Đánh giá CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'minhtv',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Trần Viết Minh',
        role: 'user',
        title: 'Trưởng Bộ phận CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    },
    {
        username: 'anhnt14',
        password: 'sha256:a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        fullName: 'Nguyễn Tuấn Anh',
        role: 'user',
        title: 'CVC Đánh giá CLDV',
        active: true,
        perms: { eval: true, skipSec: true, batchPass: true, basketDel: true, editSample: false, printPdf: true, viewAllBasket: false, editPrintReport: true, customDeduct: true, addManualErr: true, allowedSecs: [1,2,3,4,5,6] }
    }
];

let usersDB = [];
let currentUser = null;
let systemSettings = {
    baseScore: 100,
    defaultDeadlineDays: 7,
    headerSubtitle: 'Tiêu chuẩn 2026',
    autoWatermark: true,
    lockEvaluatorName: true,
    requireNoteOnFail: false,
    requirePhotoOnFail: false,
    requireSignatureOnPrint: false,
    showQuickEditOnRow: true,
    enabledZones: [1, 2, 3, 4, 5]
};

// Kiểm tra 1 khu vực (1..5) có đang bật & được phép hiển thị cho phiên hiện tại hay không
function isZoneActiveForCurrentUser(zoneNum) {
    const z = parseInt(zoneNum, 10);
    if (!z || z < 1 || z > 5) return true;

    // 1. Công tắc chung toàn hệ thống trong Cài đặt Admin (áp dụng cho cả Admin)
    if (systemSettings && Array.isArray(systemSettings.enabledZones) && !systemSettings.enabledZones.includes(z)) {
        return false;
    }

    // 2. Phân quyền khu vực của tài khoản hiện tại (tôn trọng kể cả khi Admin tự tắt khu vực của tài khoản)
    if (currentUser && currentUser.perms && Array.isArray(currentUser.perms.allowedSecs)) {
        if (!currentUser.perms.allowedSecs.includes(z)) {
            return false;
        }
    }

    // 3. Nếu Admin đã xóa/ẩn toàn bộ tiêu chí của khu vực này thì tự động ẩn luôn khu vực trống
    if (typeof document !== 'undefined') {
        const container = document.getElementById(`sec${z}_container`);
        if (container && document.querySelectorAll('.val-storage').length > 0) {
            if (container.querySelectorAll('.row-item').length === 0) {
                return false;
            }
        }
    }
    return true;
}

function getActiveZoneNumbers() {
    const list = [];
    for (let z = 1; z <= 5; z++) {
        if (isZoneActiveForCurrentUser(z)) list.push(z);
    }
    return list;
}
// Lưu danh sách tiêu chí tùy chỉnh: added[], overrides{}, deletedIds[], hiddenSampleIds[]
let customCriteriaConfig = { added: [], overrides: {}, deletedIds: [], hiddenSampleIds: [] };
let stagedAdminCritSampleBase64 = null;

const sampleImages = {
    '1_1': "1. Bảo vệ chuẩn'.png",
    '1_5': '',
    '1_7': '',
    '1_8': '',
};
const SAMPLE_IDB_KEY = 'cldv_sample_map_v2026';
let sampleImagesCache = {};

let currentSampleId = null;
let inlineCriteriaImages = {};
let inlineCriteriaOrigImages = {};
let inlineCriteriaImgTags = {};
let verifiedCriteriaMap = {};
let stagedErrorImages = [];
let stagedErrorImgTags = [];
let stagedErrorOrigImgs = [];
let stagedStaffImage = null;
let editingStaffIndex = -1;
let editingErrorIndex = -1;
let currentLinkedCriteriaId = null;
let isFilterIssuesOnly = false;
let isFilterUnverifiedOnly = false;
let currentSearchQuery = '';
let currentActiveTab = 1;
let lastCriteriaZone = 1;
let reportSignMode = 'clean';
let isAdminUnlocked = false;
let signaturesData = { manager: null, evaluator: null };
let hasSignatureStroke = false;

let errorList = [];
let staffList = [];

// === HỆ THỐNG LƯU TRỮ INDEXEDDB DUNG LƯỢNG LỚN ===
const IDB_NAME = 'VAB_CLDV_AuditDB_2026';
const IDB_STORE = 'kv_store';
let _auditIDBPromise = null;

function openAuditIDB() {
    if (_auditIDBPromise) return _auditIDBPromise;
    _auditIDBPromise = new Promise((resolve, reject) => {
        if (typeof window === 'undefined' || !window.indexedDB) {
            _auditIDBPromise = null;
            return reject(new Error('No IndexedDB'));
        }
        try {
            const req = indexedDB.open(IDB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(IDB_STORE)) {
                    db.createObjectStore(IDB_STORE);
                }
            };
            req.onsuccess = (e) => {
                const db = e.target.result;
                db.onclose = () => { _auditIDBPromise = null; };
                db.onversionchange = () => {
                    try { db.close(); } catch (err) {}
                    _auditIDBPromise = null;
                };
                resolve(db);
            };
            req.onerror = (e) => {
                _auditIDBPromise = null;
                reject((e && e.target && e.target.error) || new Error('IndexedDB open error'));
            };
            req.onblocked = () => {
                _auditIDBPromise = null;
                reject(new Error('IndexedDB blocked'));
            };
        } catch (err) {
            _auditIDBPromise = null;
            reject(err);
        }
    });
    return _auditIDBPromise;
}

async function idbSetItem(key, val) {
    try {
        const db = await openAuditIDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(val, key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = (e) => reject((e && e.target && e.target.error) || new Error('IDB set error'));
            tx.onabort = (e) => reject((e && e.target && e.target.error) || new Error('IDB set aborted'));
        });
    } catch (err) {
        if (err && err.name === 'InvalidStateError') _auditIDBPromise = null;
        return false;
    }
}

async function idbGetItem(key) {
    try {
        const db = await openAuditIDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = (e) => reject((e && e.target && e.target.error) || new Error('IDB get error'));
            tx.onabort = (e) => reject((e && e.target && e.target.error) || new Error('IDB get aborted'));
        });
    } catch (err) {
        if (err && err.name === 'InvalidStateError') _auditIDBPromise = null;
        return null;
    }
}

async function idbRemoveItem(key) {
    try {
        const db = await openAuditIDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete(key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = (e) => reject((e && e.target && e.target.error) || new Error('IDB delete error'));
            tx.onabort = (e) => reject((e && e.target && e.target.error) || new Error('IDB delete aborted'));
        });
    } catch (err) {
        if (err && err.name === 'InvalidStateError') _auditIDBPromise = null;
        return false;
    }
}

// === TIỆN ÍCH BẢO MẬT SHA-256 (CHẠY MỌI MÔI TRƯỜNG HTTP/HTTPS/FILE), NGÀY GIỜ ĐỊA PHƯƠNG & AN TOÀN DỮ LIỆU ===
function sha256Hex(ascii) {
    const str = unescape(encodeURIComponent(String(ascii ?? '')));
    const rightRotate = (v, amt) => (v >>> amt) | (v << (32 - amt));
    const maxWord = Math.pow(2, 32);
    let result = '';
    const words = [];
    const bitLen = str.length * 8;
    const hash = sha256Hex._h ? sha256Hex._h.slice() : [];
    const k = sha256Hex._k ? sha256Hex._k.slice() : [];
    if (!hash.length) {
        let primeCounter = 0;
        const isComposite = {};
        for (let candidate = 2; primeCounter < 64; candidate++) {
            if (!isComposite[candidate]) {
                for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
                hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
                k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
            }
        }
        sha256Hex._h = hash.slice();
        sha256Hex._k = k.slice();
    }
    let s = str + '\x80';
    while ((s.length % 64) - 56) s += '\x00';
    for (let i = 0; i < s.length; i++) {
        const j = s.charCodeAt(i);
        words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (bitLen / maxWord) | 0;
    words[words.length] = bitLen;
    for (let j = 0; j < words.length;) {
        const w = words.slice(j, j += 16);
        const oldHash = hash.slice(0);
        for (let i = 0; i < 64; i++) {
            const w15 = w[i - 15], w2 = w[i - 2];
            const a = hash[0], e = hash[4];
            const temp1 = hash[7]
                + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
                + ((e & hash[5]) ^ ((~e) & hash[6]))
                + k[i]
                + (w[i] = (i < 16) ? w[i] : (
                    w[i - 16]
                    + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
                    + w[i - 7]
                    + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                ) | 0);
            const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
                + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
            hash.unshift((temp1 + temp2) | 0);
            hash[4] = (hash[4] + temp1) | 0;
            hash.pop();
        }
        for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
        for (let j = 3; j + 1; j--) {
            const b = (hash[i] >> (j * 8)) & 255;
            result += (b < 16 ? '0' : '') + b.toString(16);
        }
    }
    return result;
}

function hashPassword(plain) {
    const p = String(plain || '');
    if (p.startsWith('sha256:') && p.length === 71) return p;
    return 'sha256:' + sha256Hex(p);
}

function verifyPassword(inputPlain, storedPass) {
    const stored = String(storedPass || '');
    const plain = String(inputPlain || '');
    if (stored.startsWith('sha256:')) {
        return ('sha256:' + sha256Hex(plain)) === stored;
    }
    return plain === stored;
}

function ensureUsersPasswordsHashed(list) {
    if (!Array.isArray(list)) return [];
    return list.map(u => {
        if (!u || typeof u !== 'object') return u;
        const copy = Object.assign({}, u);
        if (copy.password && !String(copy.password).startsWith('sha256:')) {
            copy.password = hashPassword(copy.password);
        }
        return copy;
    });
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeJsInAttr(str) {
    return escapeAttr(
        String(str ?? '')
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\r?\n/g, ' ')
    );
}

function stripVNAccentsKeepCase(str) {
    return String(str ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

function normalizeVN(str) {
    return stripVNAccentsKeepCase(str)
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function buildStandardPdfFilename(dvkd, dateIso) {
    const rawUnit = String(dvkd || '').trim() || 'Chua_co_don_vi';
    const safeUnit = stripVNAccentsKeepCase(rawUnit)
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Chua_co_don_vi';
    let formattedDate = '';
    const rawDate = String(dateIso || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
        formattedDate = rawDate.split('-').reverse().join('-');
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)) {
        formattedDate = rawDate.replace(/\//g, '-');
    } else if (/^\d{2}-\d{2}-\d{4}$/.test(rawDate)) {
        formattedDate = rawDate;
    } else {
        formattedDate = getLocalDateISO(0).split('-').reverse().join('-');
    }
    return `BB_CLDV_${safeUnit}_${formattedDate}`;
}

function togglePwdVisibility(inputId, btnEl) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const isPwd = inp.type === 'password';
    inp.type = isPwd ? 'text' : 'password';
    if (btnEl) {
        btnEl.innerText = isPwd ? '🙈' : '👁️';
        btnEl.setAttribute('aria-pressed', isPwd ? 'true' : 'false');
    }
}

// Luôn tính ngày theo múi giờ địa phương Việt Nam (tránh lỗi nhảy về hôm qua lúc 00:00 - 06:59)
function getLocalDateISO(daysOffset = 0, baseDateStr = '') {
    let d;
    if (baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
        const parts = baseDateStr.split('-').map(Number);
        d = new Date(parts[0], parts[1] - 1, parts[2]);
    } else {
        d = new Date();
    }
    if (daysOffset) d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

// Lưu & đọc Ảnh mẫu kết hợp IndexedDB (dung lượng lớn) + tương thích ngược localStorage cũ
async function initSampleImagesFromStorage() {
    const map = {};
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('cldv_sample_')) {
                const val = localStorage.getItem(k);
                if (val) map[k] = val;
            }
        }
    } catch (e) {}
    try {
        const idbMap = await idbGetItem(SAMPLE_IDB_KEY);
        if (idbMap && typeof idbMap === 'object') {
            Object.assign(map, idbMap);
        }
    } catch (e) {}
    sampleImagesCache = map;
}

function getSampleImageForId(id) {
    const key = 'cldv_sample_' + id;
    if (sampleImagesCache && sampleImagesCache[key]) return sampleImagesCache[key];
    try {
        const ls = localStorage.getItem(key);
        if (ls) {
            sampleImagesCache[key] = ls;
            return ls;
        }
    } catch (e) {}
    return null;
}

async function saveSampleImageForId(id, dataUrl) {
    const key = 'cldv_sample_' + id;
    sampleImagesCache[key] = dataUrl;
    const okIdb = await idbSetItem(SAMPLE_IDB_KEY, sampleImagesCache);
    let okLs = false;
    if (typeof dataUrl === 'string' && dataUrl.length < 180000) {
        try {
            localStorage.setItem(key, dataUrl);
            okLs = true;
        } catch (e) {
            // Bỏ qua QuotaExceededError an toàn để không ảnh hưởng các khóa khác
        }
    } else if (okIdb) {
        try {
            localStorage.removeItem(key);
        } catch (e) {}
    }
    return okIdb || okLs;
}

function getOfflineSamplePlaceholderSvg(id) {
    const label = 'Mau Quy Chuan Muc ' + String(id || '').replace(/_/g, '.');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="240" viewBox="0 0 520 240"><rect width="520" height="240" rx="10" fill="#eff6ff" stroke="#bfdbfe" stroke-width="2"/><text x="260" y="108" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#1e40af">${label}</text><text x="260" y="140" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#64748b">Chưa tải ảnh mẫu thực tế (Hỗ trợ xem Offline)</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Hộp thoại xác nhận dùng chung chống bấm nhầm gây mất dữ liệu
let pendingConfirmCallback = null;
function openConfirmActionModal(title, messageHtml, onConfirm, headerColor = '#d97706', okText = 'Đồng ý') {
    pendingConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    const modal = document.getElementById('confirmActionModal');
    const tEl = document.getElementById('confirmActionTitle');
    const mEl = document.getElementById('confirmActionMessage');
    const okBtn = document.getElementById('confirmActionOkBtn');
    if (tEl) tEl.innerText = title;
    if (mEl) mEl.innerHTML = messageHtml;
    if (okBtn) {
        okBtn.innerText = okText;
        okBtn.style.background = headerColor;
        okBtn.style.borderColor = headerColor;
        okBtn.style.color = '#fff';
    }
    if (modal) modal.style.display = 'flex';
}
function closeConfirmActionModal() {
    const modal = document.getElementById('confirmActionModal');
    if (modal) modal.style.display = 'none';
    pendingConfirmCallback = null;
}
function runConfirmedAction() {
    const fn = pendingConfirmCallback;
    closeConfirmActionModal();
    if (fn) fn();
}

function syncPrintFieldBack(field, rawText) {
    const clean = (rawText || '').trim();
    if (field === 'dvkd') {
        const el = document.getElementById('inp_dvkd');
        if (el) {
            el.value = clean;
            if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
        }
        const curDate = document.getElementById('inp_date')?.value || '';
        const nextFn = buildStandardPdfFilename(clean, curDate);
        document.title = nextFn;
        const fnPreview = document.getElementById('exp_pdf_filename_preview');
        if (fnPreview) fnPreview.innerText = nextFn + '.pdf';
        const barFn = document.getElementById('preview_filename_label');
        if (barFn) barFn.innerText = nextFn + '.pdf';
    } else if (field === 'date') {
        const el = document.getElementById('inp_date');
        let isoDate = '';
        const m = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (m) {
            const dd = m[1].padStart(2, '0');
            const mm = m[2].padStart(2, '0');
            const yyyy = m[3];
            isoDate = `${yyyy}-${mm}-${dd}`;
            if (el) {
                el.value = isoDate;
                if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
            }
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
            isoDate = clean;
            if (el) {
                el.value = isoDate;
                if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
            }
        }
        const curDvkd = document.getElementById('inp_dvkd')?.value.trim() || document.getElementById('p_dvkd')?.innerText.trim() || '';
        const nextFn = buildStandardPdfFilename(curDvkd, isoDate || clean);
        document.title = nextFn;
        const fnPreview = document.getElementById('exp_pdf_filename_preview');
        if (fnPreview) fnPreview.innerText = nextFn + '.pdf';
        const barFn = document.getElementById('preview_filename_label');
        if (barFn) barFn.innerText = nextFn + '.pdf';
    } else if (field === 'user') {
        const el = document.getElementById('inp_user');
        if (el) {
            if (clean) {
                let optMatch = Array.from(el.options || []).find(o => o.value.toLowerCase() === clean.toLowerCase());
                if (!optMatch) {
                    optMatch = document.createElement('option');
                    optMatch.value = clean;
                    optMatch.textContent = clean;
                    el.appendChild(optMatch);
                }
                el.value = optMatch.value;
            } else {
                el.value = '';
            }
            if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
        }
        const signerEl = document.getElementById('signer_name');
        if (signerEl && document.activeElement !== signerEl) {
            signerEl.innerText = clean;
        }
    } else if (field === 'signer') {
        const el = document.getElementById('inp_user');
        if (el) {
            if (clean) {
                let optMatch = Array.from(el.options || []).find(o => o.value.toLowerCase() === clean.toLowerCase());
                if (!optMatch) {
                    optMatch = document.createElement('option');
                    optMatch.value = clean;
                    optMatch.textContent = clean;
                    el.appendChild(optMatch);
                }
                el.value = optMatch.value;
            } else {
                el.value = '';
            }
            if (typeof updateUnitSummaryBar === 'function') updateUnitSummaryBar();
        }
        const pUserEl = document.getElementById('p_user');
        if (pUserEl && document.activeElement !== pUserEl && clean) {
            pUserEl.innerText = clean;
        }
    } else if (field === 'rank') {
        const rankEl = document.getElementById('exp_kpi_rank');
        if (rankEl && clean) rankEl.innerText = `🏆 Xếp loại: ${clean}`;
    } else if (field === 'evaluator') {
        const el = document.getElementById('inp_evaluator');
        if (el) el.value = clean;
    } else if (field === 'manager') {
        const el = document.getElementById('inp_manager');
        if (el) el.value = clean;
    }
    if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(300);
}

// === DANH BẠ TRƯỞNG ĐVKD & LỊCH SỬ NHÂN SỰ THEO TỪNG ĐƠN VỊ ===
const DIRECTORY_STORAGE_KEY = 'cldv_unit_directory_v2026';
function getUnitDirectory() {
    try {
        const raw = localStorage.getItem(DIRECTORY_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
            if (!parsed.managers || typeof parsed.managers !== 'object') parsed.managers = {};
            if (!parsed.staffByUnit || typeof parsed.staffByUnit !== 'object') parsed.staffByUnit = {};
            return parsed;
        }
        return { managers: {}, staffByUnit: {} };
    } catch (e) {
        return { managers: {}, staffByUnit: {} };
    }
}
function saveUnitDirectory(dir) {
    try { localStorage.setItem(DIRECTORY_STORAGE_KEY, JSON.stringify(dir)); } catch (e) {}
}
function saveManagerNameForCurrentUnit(rawName) {
    const cleanName = (rawName || '').trim();
    const expEl = document.getElementById('exp_mgr_signer_name');
    if (expEl && document.activeElement !== expEl && expEl.value !== cleanName) {
        expEl.value = cleanName;
    }
    const mgrEl = document.getElementById('manager_signer_name');
    if (mgrEl && document.activeElement !== mgrEl && mgrEl.innerText.trim() !== cleanName) {
        mgrEl.innerText = cleanName;
    }
    const dvkd = document.getElementById('inp_dvkd')?.value.trim();
    if (dvkd) {
        const dir = getUnitDirectory();
        if (!dir.managers || typeof dir.managers !== 'object') dir.managers = {};
        if (cleanName === '') {
            delete dir.managers[dvkd];
        } else {
            dir.managers[dvkd] = cleanName;
        }
        saveUnitDirectory(dir);
    }
    if (typeof scheduleSaveDraft === 'function') scheduleSaveDraft(300);
}
function rememberStaffForCurrentUnit(staffObj) {
    const dvkd = document.getElementById('inp_dvkd')?.value.trim();
    if (!dvkd || !staffObj || !staffObj.name || staffObj.name.startsWith('[TẬP THỂ]')) return;
    const dir = getUnitDirectory();
    if (!dir.staffByUnit) dir.staffByUnit = {};
    if (!dir.staffByUnit[dvkd]) dir.staffByUnit[dvkd] = [];
    const existingIdx = dir.staffByUnit[dvkd].findIndex(s => s.name.toLowerCase() === staffObj.name.toLowerCase());
    const record = { name: staffObj.name, code: staffObj.code, title: staffObj.title };
    if (existingIdx >= 0) dir.staffByUnit[dvkd][existingIdx] = record;
    else dir.staffByUnit[dvkd].push(record);
    saveUnitDirectory(dir);
    refreshStaffDatalistForUnit();
}
function refreshStaffDatalistForUnit() {
    const dvkd = document.getElementById('inp_dvkd')?.value.trim();
    const dl = document.getElementById('staff_history_datalist');
    if (!dl) return;
    const dir = getUnitDirectory();
    if (!dir.staffByUnit) dir.staffByUnit = {};
    const list = (dvkd && dir.staffByUnit[dvkd]) ? dir.staffByUnit[dvkd] : [];
    dl.innerHTML = list.map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.code || '')} - ${escapeHtml(s.title || '')}</option>`).join('');
}
function onStaffNameInput(val) {
    const dvkd = document.getElementById('inp_dvkd')?.value.trim();
    if (!dvkd || !val) return;
    const dir = getUnitDirectory();
    if (!dir.staffByUnit) dir.staffByUnit = {};
    const list = dir.staffByUnit[dvkd] || [];
    const match = list.find(s => s.name.toLowerCase() === val.trim().toLowerCase());
    if (match) {
        if (match.code && match.code !== 'N/A') document.getElementById('st_code').value = match.code;
        if (match.title) document.getElementById('st_title').value = match.title;
    }
}
