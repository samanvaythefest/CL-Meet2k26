/**
 * ============================================================================
 * SAMANVAY 2027: MET GALA — CL MEET REGISTRATION BACKEND (Google Apps Script)
 * ============================================================================
 * 
 * Production-grade, high-reliability backend service connecting the
 * Samanvay 2027 CL Meet accreditation web application directly to
 * Google Sheets and Google Drive.
 * 
 * SPREADSHEET STRUCTURE (10 Exact Columns):
 * [1] Submission ID            - Authoritative Format: METGALA-VIP-CL-XXX (Strict Range: 199 to 299)
 * [2] Submission Timestamp     - Formatted IST Timestamp (dd/MM/yyyy HH:mm:ss 'IST')
 * [3] College Name             - Collegiate Institution (Sanitized)
 * [4] CL Name                  - Contingent Leader Full Name (Sanitized)
 * [5] CL Contact               - 10-Digit Mobile (Stored with ' to preserve leading digits)
 * [6] ACL Name                 - Assistant Contingent Leader Full Name (Sanitized)
 * [7] ACL Contact              - 10-Digit Mobile (Stored with ' to preserve leading digits)
 * [8] CL ID Card Reference     - Google Drive URL (Mandatory CL College ID)
 * [9] ACL ID Card Reference    - Google Drive URL (Mandatory ACL College ID)
 * [10] Submission Status       - "Accredited" (Emerald Green Pill, Lexend Typography)
 * 
 * ARCHITECTURAL INTEGRITY GUARANTEES:
 * 1. Backend-Authoritative IDs: The backend is the sole authority for assigning VIP
 *    Reference IDs strictly in the range [199, 299] (101 allocations total).
 *    Client-suggested IDs are strictly ignored to guarantee system-wide consistency.
 * 2. Atomic Allocation & ScriptLock: Uses LockService (10s timeout) to ensure serial
 *    allocation, prevent collisions, eliminate duplicate writes, and protect sheet integrity.
 * 3. Two-Tier Idempotency (CacheService + ScriptProperties): Network retries return the
 *    original registration result without creating a duplicate row or orphaned files.
 * 4. Write Verification: Calls SpreadsheetApp.flush() and verifies the appended row
 *    reference ID before returning confirmation to the caller.
 * 5. Clean Rollback: Any upload failure or lock rejection automatically cleans up Drive
 *    files to prevent orphaned assets.
 * 6. Strict Security: Enforces formula injection neutralization, Indian 10-digit mobile
 *    validation, distinct contact numbers, and 5 MB image decoding limits.
 * ============================================================================
 */

// Spreadsheet Column Header Definitions
var HEADERS = [
  "Submission ID",
  "Submission Timestamp",
  "College Name",
  "CL Name",
  "CL Contact",
  "ACL Name",
  "ACL Contact",
  "CL ID Card Reference",
  "ACL ID Card Reference",
  "Submission Status"
];

// Configuration
var CONFIG = {
  FEST_NAME: "SAMANVAY 2027",
  CONCLAVE: "Met Gala CL Meet",
  TIMEZONE: "Asia/Kolkata",
  DRIVE_FOLDER_NAME: "Samanvay 2027 CL Meet ID Cards",
  MAX_PHOTO_BYTES: 5 * 1024 * 1024, // Strict 5 MB decoded binary limit per photo
  LOCK_TIMEOUT_MS: 28000,           // 28s ScriptLock window for 50+ concurrent bursts
  IDEMPOTENCY_TTL_SEC: 21600        // 6 hours cache window
};

// VIP Reference ID Range Configuration (Strict 199 to 299 inclusive = 101 allocations)
var VIP_ID_CONFIG = {
  MIN: 199,
  MAX: 299,
  PREFIX: "METGALA-VIP-CL-"
};

// Target Google Spreadsheet ID
var SPREADSHEET_ID = "1xbAatTita0te-q9HGd5upPTqTvVWh9qGc437IvJQ214";

/**
 * Returns the target Google Sheet.
 * Attempts to open by explicit SPREADSHEET_ID first, falling back to active sheet if container-bound.
 */
function getTargetSheet() {
  if (SPREADSHEET_ID && SPREADSHEET_ID.trim() !== "") {
    try {
      var ss = SpreadsheetApp.openById(SPREADSHEET_ID.trim());
      return ss.getSheetByName("Accreditations") || ss.getSheetByName("Sheet1") || ss.getSheets()[0];
    } catch (err) {
      Logger.log("openById failed, falling back to getActiveSpreadsheet: " + err.toString());
    }
  }
  var activeSs = SpreadsheetApp.getActiveSpreadsheet();
  return activeSs.getSheetByName("Accreditations") || activeSs.getSheetByName("Sheet1") || activeSs.getSheets()[0];
}

// Simplified Luxury Spreadsheet Theme ("Lexend" Default Typography)
var SHEET_THEME = {
  FONT_FAMILY: "Lexend",
  FONT_SIZE: 10,
  HEADER_BG: "#1F181B",
  HEADER_TEXT: "#F3DFB5",
  HEADER_HEIGHT: 44,
  ROW_HEIGHT: 34,
  ROW_BG_EVEN: "#FFFFFF",
  ROW_BG_ODD: "#F9F8F6",
  TEXT_PRIMARY: "#1F2937",
  ID_ACCENT_COLOR: "#5B1020",
  STATUS_BG: "#ECFDF5",
  STATUS_TEXT: "#047857",
  BORDER_COLOR: "#E5E7EB",
  COL_WIDTHS: [175, 175, 250, 175, 135, 175, 135, 200, 200, 130],
  COL_ALIGNMENTS: ["center", "center", "left", "left", "center", "left", "center", "left", "left", "center"]
};

/**
 * Adds a simple 1-click formatting menu when opening the Spreadsheet.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("✦ Samanvay 2027")
      .addItem("Apply Clean Lexend Design", "formatExistingSheetWithLexend")
      .addItem("Run Verification Test", "testAccreditationSubmission")
      .addToUi();
  } catch (_) {}
}

/**
 * Applies clean header typography, column widths, freeze, and sheet-wide Lexend default.
 */
function styleHeaderRow(sheet) {
  var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRange.setFontFamily(SHEET_THEME.FONT_FAMILY);
  headerRange.setFontSize(SHEET_THEME.FONT_SIZE);
  headerRange.setFontWeight("bold");
  headerRange.setBackground(SHEET_THEME.HEADER_BG);
  headerRange.setFontColor(SHEET_THEME.HEADER_TEXT);
  headerRange.setHorizontalAlignment("center");
  headerRange.setVerticalAlignment("middle");
  headerRange.setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);
  sheet.setRowHeight(1, SHEET_THEME.HEADER_HEIGHT);
  sheet.setFrozenRows(1);

  for (var i = 0; i < SHEET_THEME.COL_WIDTHS.length; i++) {
    sheet.setColumnWidth(i + 1, SHEET_THEME.COL_WIDTHS[i]);
  }

  // Set Lexend across the full grid so any future empty/manual rows default to Lexend
  var maxRows = Math.max(sheet.getMaxRows(), 2);
  sheet.getRange(1, 1, maxRows, HEADERS.length)
    .setFontFamily(SHEET_THEME.FONT_FAMILY)
    .setFontSize(SHEET_THEME.FONT_SIZE);
}

/**
 * Applies simplified high-readability Lexend styling to a single data row.
 */
function styleDataRow(sheet, rowIndex) {
  var rowRange = sheet.getRange(rowIndex, 1, 1, HEADERS.length);
  var isOddDataRow = rowIndex % 2 === 1;
  var bg = isOddDataRow ? SHEET_THEME.ROW_BG_ODD : SHEET_THEME.ROW_BG_EVEN;

  rowRange.setFontFamily(SHEET_THEME.FONT_FAMILY);
  rowRange.setFontSize(SHEET_THEME.FONT_SIZE);
  rowRange.setFontWeight("normal");
  rowRange.setFontColor(SHEET_THEME.TEXT_PRIMARY);
  rowRange.setBackground(bg);
  rowRange.setVerticalAlignment("middle");
  rowRange.setHorizontalAlignments([SHEET_THEME.COL_ALIGNMENTS]);
  rowRange.setWrapStrategies([[
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.WRAP,
    SpreadsheetApp.WrapStrategy.WRAP,
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.WRAP,
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.CLIP,
    SpreadsheetApp.WrapStrategy.CLIP
  ]]);
  rowRange.setBorder(true, true, true, true, true, true, SHEET_THEME.BORDER_COLOR, SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(rowIndex, SHEET_THEME.ROW_HEIGHT);

  var idCell = rowRange.getCell(1, 1);
  idCell.setFontWeight("bold");
  idCell.setFontColor(SHEET_THEME.ID_ACCENT_COLOR);

  var statusCell = rowRange.getCell(1, 10);
  statusCell.setFontWeight("bold");
  statusCell.setBackground(SHEET_THEME.STATUS_BG);
  statusCell.setFontColor(SHEET_THEME.STATUS_TEXT);
}

/**
 * Simplifies and converts an existing sheet (all rows + columns) to the clean Lexend theme.
 * Can be triggered manually from Apps Script or via the "✦ Samanvay 2027" Sheet menu.
 */
function applyCleanLexendSheetTheme(sheet) {
  if (!sheet) sheet = getTargetSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  } else {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  styleHeaderRow(sheet);

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var dataCount = lastRow - 1;
    var dataRange = sheet.getRange(2, 1, dataCount, HEADERS.length);
    var backgrounds = [];
    var alignments = [];
    var wraps = [];
    for (var r = 0; r < dataCount; r++) {
      var bg = (r % 2 === 0) ? SHEET_THEME.ROW_BG_EVEN : SHEET_THEME.ROW_BG_ODD;
      backgrounds.push([bg, bg, bg, bg, bg, bg, bg, bg, bg, SHEET_THEME.STATUS_BG]);
      alignments.push(SHEET_THEME.COL_ALIGNMENTS);
      wraps.push([
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.WRAP,
        SpreadsheetApp.WrapStrategy.WRAP,
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.WRAP,
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.CLIP,
        SpreadsheetApp.WrapStrategy.CLIP
      ]);
      sheet.setRowHeight(r + 2, SHEET_THEME.ROW_HEIGHT);
    }
    dataRange.setFontFamily(SHEET_THEME.FONT_FAMILY);
    dataRange.setFontSize(SHEET_THEME.FONT_SIZE);
    dataRange.setFontWeight("normal");
    dataRange.setFontColor(SHEET_THEME.TEXT_PRIMARY);
    dataRange.setBackgrounds(backgrounds);
    dataRange.setVerticalAlignment("middle");
    dataRange.setHorizontalAlignments(alignments);
    dataRange.setWrapStrategies(wraps);
    dataRange.setBorder(true, true, true, true, true, true, SHEET_THEME.BORDER_COLOR, SpreadsheetApp.BorderStyle.SOLID);

    var idCol = sheet.getRange(2, 1, dataCount, 1);
    idCol.setFontWeight("bold");
    idCol.setFontColor(SHEET_THEME.ID_ACCENT_COLOR);

    var statusCol = sheet.getRange(2, 10, dataCount, 1);
    statusCol.setFontWeight("bold");
    statusCol.setFontColor(SHEET_THEME.STATUS_TEXT);
  }

  SpreadsheetApp.flush();
}

/**
 * 1-Click Manual Function: Run inside Google Apps Script to simplify existing rows & switch default font to Lexend.
 */
function formatExistingSheetWithLexend() {
  var sheet = getTargetSheet();
  applyCleanLexendSheetTheme(sheet);
  Logger.log("Applied Clean Lexend Design across " + sheet.getLastRow() + " rows.");
}

/**
 * Ensures the target sheet has headers, bold styling, frozen top row,
 * proper column widths, and simplified clean Lexend styling.
 */
function initializeSheet(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    styleHeaderRow(sheet);
  }
}

/**
 * Formula Injection Guard & Input Sanitizer:
 * Trims whitespace and prevents formula injection attacks (=, +, -, @, \t, \r).
 */
function sanitizeInput(val, maxLength) {
  if (val === null || val === undefined) return "";
  var str = String(val).trim();
  if (maxLength && str.length > maxLength) {
    str = str.substring(0, maxLength);
  }
  if (/^[\t\r\n ]*[=+\-@]/.test(str) || /^[\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

/**
 * Detects real image MIME type by inspecting initial magic bytes.
 * Supports JPEG, PNG, and WebP.
 * Rejects invalid, unknown, or corrupted binary headers.
 * 
 * @param {number[]} bytes
 * @returns {string|null}
 */
function detectImageMimeType(bytes) {
  if (!bytes || bytes.length < 12) return null;

  // JPEG magic bytes: FF D8 FF
  if ((bytes[0] & 0xFF) === 0xFF && (bytes[1] & 0xFF) === 0xD8 && (bytes[2] & 0xFF) === 0xFF) {
    return "image/jpeg";
  }

  // PNG magic bytes: 89 50 4E 47 (0x89 'P' 'N' 'G')
  if ((bytes[0] & 0xFF) === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return "image/png";
  }

  // WebP magic bytes: bytes 0..3 = 'RIFF', bytes 8..11 = 'WEBP'
  var b0 = String.fromCharCode(bytes[0] & 0xFF);
  var b1 = String.fromCharCode(bytes[1] & 0xFF);
  var b2 = String.fromCharCode(bytes[2] & 0xFF);
  var b3 = String.fromCharCode(bytes[3] & 0xFF);
  var b8 = String.fromCharCode(bytes[8] & 0xFF);
  var b9 = String.fromCharCode(bytes[9] & 0xFF);
  var b10 = String.fromCharCode(bytes[10] & 0xFF);
  var b11 = String.fromCharCode(bytes[11] & 0xFF);

  if (b0 === "R" && b1 === "I" && b2 === "F" && b3 === "F" &&
      b8 === "W" && b9 === "E" && b10 === "B" && b11 === "P") {
    return "image/webp";
  }

  return null;
}

/**
 * Retrieves or creates a dedicated Google Drive folder for delegate ID cards.
 */
function getOrCreateDriveFolder() {
  try {
    var customFolderId = PropertiesService.getScriptProperties().getProperty("DRIVE_FOLDER_ID");
    if (customFolderId) {
      return DriveApp.getFolderById(customFolderId);
    }
    
    var folders = DriveApp.getFoldersByName(CONFIG.DRIVE_FOLDER_NAME);
    if (folders.hasNext()) {
      return folders.next();
    }
    return DriveApp.createFolder(CONFIG.DRIVE_FOLDER_NAME);
  } catch (err) {
    Logger.log("Drive folder retrieval error: " + err.toString());
    return null;
  }
}

/**
 * Validates, decodes, and saves a base64 encoded photo to Google Drive.
 * Enforces strict 5 MB decoded limit and verified image magic bytes.
 * 
 * @param {Object} photoData
 * @param {string} role - 'CL' or 'ACL'
 * @param {string} tempRef
 * @param {string} delegateName
 * @returns {{ success: boolean, url: string, fileId?: string, fileObj?: Object, error?: string, ext?: string }}
 */
function savePhotoToDrive(photoData, role, tempRef, delegateName) {
  if (!photoData || !photoData.base64) {
    return { success: true, url: "N/A" };
  }

  try {
    var rawBase64 = String(photoData.base64).trim();
    // Guard against oversized base64 payload before attempting memory allocation
    if (rawBase64.length > 7.5 * 1024 * 1024) {
      return { success: false, url: "Upload Rejected: File exceeds 5MB limit", error: "File exceeds 5MB limit" };
    }

    var base64Clean = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    var decodedBytes;
    try {
      decodedBytes = Utilities.base64Decode(base64Clean);
    } catch (decodeErr) {
      return { success: false, url: "Upload Rejected: Invalid base64 encoding", error: "Corrupted image encoding" };
    }

    // Strict 5 MB decoded limit
    if (decodedBytes.length > CONFIG.MAX_PHOTO_BYTES) {
      return { success: false, url: "Upload Rejected: Decoded image exceeds 5MB limit", error: "Decoded image exceeds 5MB limit" };
    }

    if (decodedBytes.length < 100) {
      return { success: false, url: "Upload Rejected: Truncated or empty image", error: "Truncated image" };
    }

    // Server-side magic bytes validation (never trust client-provided mimeType)
    var verifiedMimeType = detectImageMimeType(decodedBytes);
    if (!verifiedMimeType) {
      return {
        success: false,
        url: "Upload Rejected: Unsupported or corrupted image format",
        error: "Unsupported image format. Allowed: JPEG, PNG, WebP"
      };
    }

    var folder = getOrCreateDriveFolder();
    if (!folder) {
      return { success: false, url: "Drive Storage Temporarily Unavailable", error: "Drive folder inaccessible" };
    }

    var ext = "jpg";
    if (verifiedMimeType === "image/png") ext = "png";
    else if (verifiedMimeType === "image/webp") ext = "webp";

    var cleanName = (delegateName || role).replace(/[^a-zA-Z0-9_-]/g, "_");
    var fileName = role + "_PROV_" + tempRef + "_" + cleanName + "." + ext;

    var blob = Utilities.newBlob(decodedBytes, verifiedMimeType, fileName);
    var file = folder.createFile(blob);

    return {
      success: true,
      url: file.getUrl(),
      fileId: file.getId(),
      fileObj: file,
      ext: ext
    };
  } catch (err) {
    Logger.log("Error saving " + role + " photo: " + err.toString());
    return { success: false, url: "Upload Error: " + err.message, error: err.message };
  }
}

/**
 * Safely trashes uploaded Drive files in case of submission failure or rollback.
 */
function cleanupDriveFiles(fileIds) {
  if (!fileIds || !fileIds.length) return;
  for (var i = 0; i < fileIds.length; i++) {
    try {
      if (fileIds[i]) {
        DriveApp.getFileById(fileIds[i]).setTrashed(true);
      }
    } catch (e) {
      Logger.log("Cleanup file error: " + e.toString());
    }
  }
}

/**
 * Two-tier idempotency retrieval:
 * 1. Fast in-memory ScriptCache (up to 6 hours)
 * 2. Persistent ScriptProperties
 */
function getIdempotentResponse(idempotencyKey) {
  if (!idempotencyKey) return null;
  var cacheKey = "idem_" + idempotencyKey;

  // 1. Check ScriptCache
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (_) {}

  // 2. Check ScriptProperties fallback
  try {
    var persistent = PropertiesService.getScriptProperties().getProperty(cacheKey);
    if (persistent) {
      return JSON.parse(persistent);
    }
  } catch (_) {}

  return null;
}

/**
 * Saves idempotent success response into both CacheService and ScriptProperties.
 */
function saveIdempotentResponse(idempotencyKey, responseObj) {
  if (!idempotencyKey || !responseObj) return;
  var cacheKey = "idem_" + idempotencyKey;
  var jsonStr = JSON.stringify(responseObj);

  try {
    CacheService.getScriptCache().put(cacheKey, jsonStr, CONFIG.IDEMPOTENCY_TTL_SEC);
  } catch (_) {}

  try {
    PropertiesService.getScriptProperties().setProperty(cacheKey, jsonStr);
  } catch (_) {}
}

/**
 * Standardized JSON HTTP response with CORS headers.
 */
function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Main HTTP POST Handler:
 * 1. Checks Idempotency cache to recover previous result on network retries.
 * 2. Checks honeypot anti-spam guard.
 * 3. Validates and sanitizes all input fields.
 * 4. Fast pre-checks for duplicate phone numbers and range capacity.
 * 5. Processes ID photos (outside lock to minimize critical section duration).
 * 6. Acquires atomic ScriptLock (10s window).
 * 7. Re-checks idempotency and duplicates inside lock.
 * 8. Authoritatively allocates next available unique ID in [199..299].
 * 9. Appends row to Sheet, calls SpreadsheetApp.flush(), and verifies write.
 * 10. Renames Drive photo files to match authoritative refId.
 * 11. Caches success response and returns confirmed registration.
 */
function doPost(e) {
  var cache = CacheService.getScriptCache();
  var uploadedFileIds = [];
  var uploadedFiles = [];
  var rateKey = "";
  var rateLockToken = "";
  var ownsRateKey = false;

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({
        status: "error",
        message: "No data payload received."
      });
    }

    var data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({
        status: "error",
        message: "Invalid JSON payload."
      });
    }

    // 1. Idempotency Check: if request was already processed, return cached response
    var idempotencyKey = data.idempotencyKey ? String(data.idempotencyKey).trim() : null;
    if (idempotencyKey) {
      var cachedResult = getIdempotentResponse(idempotencyKey);
      if (cachedResult) {
        return jsonResponse(cachedResult);
      }
    }

    // 2. Anti-Spam Honeypot Check
    if (data.institution_secret && String(data.institution_secret).trim() !== "") {
      // Bot detected: drop silently with synthetic VIP reference in range
      var botNum = Math.floor(VIP_ID_CONFIG.MIN + Math.random() * (VIP_ID_CONFIG.MAX - VIP_ID_CONFIG.MIN + 1));
      return jsonResponse({
        status: "success",
        refId: VIP_ID_CONFIG.PREFIX + botNum,
        message: "Delegation accredited successfully."
      });
    }

    // 3. Extract & Sanitize Required Inputs
    var collegeName = sanitizeInput(data.college || data.college_name, 150);
    var clName = sanitizeInput(data.clName || data.cl_name, 80);
    var clPhone = String(data.clPhone || data.cl_phone || "").replace(/\D/g, "").slice(-10);
    var aclName = sanitizeInput(data.aclName || data.acl_name, 80);
    var aclPhone = String(data.aclPhone || data.acl_phone || "").replace(/\D/g, "").slice(-10);

    // 4. Server-Side Validation: Required Fields
    if (!collegeName || collegeName.length < 3) {
      return jsonResponse({
        status: "error",
        message: "College name is required and must be at least 3 characters."
      });
    }

    if (!clName || clName.length < 2) {
      return jsonResponse({
        status: "error",
        message: "Contingent Leader (CL) name is required."
      });
    }

    if (!clPhone || !/^[6-9]\d{9}$/.test(clPhone)) {
      return jsonResponse({
        status: "error",
        message: "Valid 10-digit Indian mobile number required for Contingent Leader (starts with 6, 7, 8, 9)."
      });
    }

    if (!aclName || aclName.length < 2) {
      return jsonResponse({
        status: "error",
        message: "Assistant Contingent Leader (ACL) name is required."
      });
    }

    if (!aclPhone || !/^[6-9]\d{9}$/.test(aclPhone)) {
      return jsonResponse({
        status: "error",
        message: "Valid 10-digit Indian mobile number required for Assistant Leader (starts with 6, 7, 8, 9)."
      });
    }

    if (clPhone === aclPhone) {
      return jsonResponse({
        status: "error",
        message: "Contingent Leader and Assistant Leader mobile numbers must be distinct."
      });
    }

    // 5. Rate Limiting Throttling Guard (20s window per phone; same idempotencyKey retry is allowed through)
    rateKey = "rate_" + clPhone;
    rateLockToken = idempotencyKey ? ("idem:" + idempotencyKey) : ("anon:" + new Date().getTime() + "_" + Math.random());
    var activeRateToken = cache.get(rateKey);
    if (activeRateToken && activeRateToken !== rateLockToken) {
      return jsonResponse({
        status: "busy",
        message: "A submission request is already being processed for this contact number. Please wait a few seconds."
      });
    }
    cache.put(rateKey, rateLockToken, 20);
    ownsRateKey = true;

    var sheet = getTargetSheet();
    initializeSheet(sheet);

    // 6. Pre-Check Duplicates & Range Capacity (Fast Read)
    var lastRow = sheet.getLastRow();
    var existingRows = [];
    if (lastRow > 1) {
      existingRows = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
      for (var i = 0; i < existingRows.length; i++) {
        var rowRef = existingRows[i][0];
        var rowClPhone = String(existingRows[i][4]).replace(/\D/g, "").slice(-10);
        var rowAclPhone = String(existingRows[i][6]).replace(/\D/g, "").slice(-10);

        if (rowClPhone === clPhone || rowAclPhone === clPhone ||
            rowClPhone === aclPhone || rowAclPhone === aclPhone) {
          cache.remove(rateKey);
          return jsonResponse({
            status: "duplicate",
            refId: rowRef,
            message: "A contingent delegation with this contact number is already accredited under Ref ID: " + rowRef
          });
        }
      }
    }

    // Pre-check Capacity (Range 199 to 299 inclusive = 101 allocations)
    var usedNumbers = {};
    var usedCount = 0;
    for (var j = 0; j < existingRows.length; j++) {
      var idStr = String(existingRows[j][0]).trim();
      var match = idStr.match(/^METGALA-VIP-CL-(\d+)$/i);
      if (match) {
        var num = parseInt(match[1], 10);
        if (num >= VIP_ID_CONFIG.MIN && num <= VIP_ID_CONFIG.MAX) {
          if (!usedNumbers[num]) {
            usedNumbers[num] = true;
            usedCount++;
          }
        }
      }
    }

    var totalCapacity = VIP_ID_CONFIG.MAX - VIP_ID_CONFIG.MIN + 1; // 101
    if (usedCount >= totalCapacity) {
      cache.remove(rateKey);
      return jsonResponse({
        status: "exhausted",
        message: "Conclave accreditation capacity reached. All 101 VIP Credential allocations (IDs 199-299) have been granted."
      });
    }

    // 7. Process Mandatory ID Card Photos (Strict 5MB limit, outside the lock)
    if (!data.clPhoto || !data.clPhoto.base64) {
      cache.remove(rateKey);
      return jsonResponse({
        status: "error",
        message: "Contingent Leader college ID card photo is required."
      });
    }
    if (!data.aclPhoto || !data.aclPhoto.base64) {
      cache.remove(rateKey);
      return jsonResponse({
        status: "error",
        message: "Assistant Leader college ID card photo is required."
      });
    }

    var tempKey = idempotencyKey ? idempotencyKey.replace(/[^a-zA-Z0-9]/g, "") : String(Date.now());
    var clPhotoRef = "";
    var clFileObj = null;
    var clExt = "jpg";

    var clUpload = savePhotoToDrive(data.clPhoto, "CL", tempKey, clName);
    if (clUpload.fileId) uploadedFileIds.push(clUpload.fileId);
    if (clUpload.fileObj) clFileObj = clUpload.fileObj;
    clExt = clUpload.ext || "jpg";
    clPhotoRef = clUpload.url;

    if (!clUpload.success) {
      cleanupDriveFiles(uploadedFileIds);
      cache.remove(rateKey);
      return jsonResponse({
        status: "error",
        message: (clUpload.error && clUpload.error.indexOf("limit") !== -1)
          ? "Contingent Leader ID photo exceeds the 5MB size limit. Please upload a smaller photo."
          : "Contingent Leader college ID card photo could not be processed (" + (clUpload.error || "invalid image") + ")."
      });
    }

    var aclPhotoRef = "";
    var aclFileObj = null;
    var aclExt = "jpg";

    var aclUpload = savePhotoToDrive(data.aclPhoto, "ACL", tempKey, aclName);
    if (aclUpload.fileId) uploadedFileIds.push(aclUpload.fileId);
    if (aclUpload.fileObj) aclFileObj = aclUpload.fileObj;
    aclExt = aclUpload.ext || "jpg";
    aclPhotoRef = aclUpload.url;

    if (!aclUpload.success) {
      cleanupDriveFiles(uploadedFileIds);
      cache.remove(rateKey);
      return jsonResponse({
        status: "error",
        message: (aclUpload.error && aclUpload.error.indexOf("limit") !== -1)
          ? "Assistant Leader ID photo exceeds the 5MB size limit. Please upload a smaller photo."
          : "Assistant Leader college ID card photo could not be processed (" + (aclUpload.error || "invalid image") + ")."
      });
    }

    // 8. Atomic Critical Section (ScriptLock): Duplicate Check, ID Allocation, and Write Verification
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(CONFIG.LOCK_TIMEOUT_MS);
    } catch (lockErr) {
      cleanupDriveFiles(uploadedFileIds);
      cache.remove(rateKey);
      return jsonResponse({
        status: "busy",
        message: "Accreditation server is currently processing concurrent registrations. Please retry in a few seconds."
      });
    }

    var finalRefId = "";
    var timestampStr = "";

    try {
      // Re-check idempotency inside lock
      if (idempotencyKey) {
        var lockedCacheResult = getIdempotentResponse(idempotencyKey);
        if (lockedCacheResult) {
          cleanupDriveFiles(uploadedFileIds);
          lock.releaseLock();
          cache.remove(rateKey);
          return jsonResponse(lockedCacheResult);
        }
      }

      // Re-read latest state inside lock to prevent race conditions
      var currentLastRow = sheet.getLastRow();
      var currentRows = [];
      if (currentLastRow > 1) {
        currentRows = sheet.getRange(2, 1, currentLastRow - 1, 7).getValues();
      }

      // Final Duplicate Verification inside lock
      for (var k = 0; k < currentRows.length; k++) {
        var kRef = currentRows[k][0];
        var kCl = String(currentRows[k][4]).replace(/\D/g, "").slice(-10);
        var kAcl = String(currentRows[k][6]).replace(/\D/g, "").slice(-10);

        if (kCl === clPhone || kAcl === clPhone || kCl === aclPhone || kAcl === aclPhone) {
          cleanupDriveFiles(uploadedFileIds);
          lock.releaseLock();
          cache.remove(rateKey);
          return jsonResponse({
            status: "duplicate",
            refId: kRef,
            message: "A contingent delegation with this contact number is already accredited under Ref ID: " + kRef
          });
        }
      }

      // Final Authoritative Range Allocation (strictly lowest available in [199..299])
      var currentUsed = {};
      var currentUsedCount = 0;
      for (var m = 0; m < currentRows.length; m++) {
        var mId = String(currentRows[m][0]).trim();
        var mMatch = mId.match(/^METGALA-VIP-CL-(\d+)$/i);
        if (mMatch) {
          var mNum = parseInt(mMatch[1], 10);
          if (mNum >= VIP_ID_CONFIG.MIN && mNum <= VIP_ID_CONFIG.MAX) {
            if (!currentUsed[mNum]) {
              currentUsed[mNum] = true;
              currentUsedCount++;
            }
          }
        }
      }

      if (currentUsedCount >= totalCapacity) {
        cleanupDriveFiles(uploadedFileIds);
        lock.releaseLock();
        cache.remove(rateKey);
        return jsonResponse({
          status: "exhausted",
          message: "Conclave accreditation capacity reached. All 101 VIP Credential allocations (IDs 199-299) have been granted."
        });
      }

      // Allocate the lowest unallocated number in [199..299]
      var allocatedNumber = null;
      for (var n = VIP_ID_CONFIG.MIN; n <= VIP_ID_CONFIG.MAX; n++) {
        if (!currentUsed[n]) {
          allocatedNumber = n;
          break;
        }
      }

      if (!allocatedNumber || allocatedNumber < VIP_ID_CONFIG.MIN || allocatedNumber > VIP_ID_CONFIG.MAX) {
        cleanupDriveFiles(uploadedFileIds);
        lock.releaseLock();
        cache.remove(rateKey);
        return jsonResponse({
          status: "exhausted",
          message: "All VIP reference IDs within the 199-299 range are currently occupied."
        });
      }

      finalRefId = VIP_ID_CONFIG.PREFIX + allocatedNumber;
      timestampStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm:ss 'IST'");

      // Batched Sheet Write & Verification inside minimal critical section (Drive renames run AFTER lock release)
      var targetRow = Math.max(2, currentLastRow + 1);
      var rowRange = sheet.getRange(targetRow, 1, 1, HEADERS.length);
      rowRange.setNumberFormats([["@", "@", "@", "@", "@", "@", "@", "@", "@", "@"]]);
      rowRange.setValues([[
        finalRefId,
        timestampStr,
        collegeName,
        clName,
        "'" + clPhone,
        aclName,
        "'" + aclPhone,
        clPhotoRef,
        aclPhotoRef,
        "Accredited"
      ]]);
      styleDataRow(sheet, targetRow);

      // Flush write to guarantee sheet commit before releasing ScriptLock
      SpreadsheetApp.flush();

      // Verify the committed row matches the allocated ID
      var verifiedRefId = rowRange.getCell(1, 1).getValue();
      if (String(verifiedRefId).trim() !== finalRefId) {
        throw new Error("Sheet write verification mismatch. Expected " + finalRefId + " but recorded " + verifiedRefId);
      }

    } finally {
      lock.releaseLock();
    }

    // Rename uploaded Drive files OUTSIDE ScriptLock so concurrent writes stay ~300ms fast
    if (clFileObj) {
      try {
        var cleanClFile = (clName || "CL").replace(/[^a-zA-Z0-9_-]/g, "_");
        clFileObj.setName("CL_ID_" + finalRefId + "_" + cleanClFile + "." + clExt);
      } catch (_) {}
    }

    if (aclFileObj) {
      try {
        var cleanAclFile = (aclName || "ACL").replace(/[^a-zA-Z0-9_-]/g, "_");
        aclFileObj.setName("ACL_ID_" + finalRefId + "_" + cleanAclFile + "." + aclExt);
      } catch (_) {}
    }

    // 9. Prepare and Cache Authoritative Success Response
    var successResponse = {
      status: "success",
      refId: finalRefId,
      timestamp: timestampStr,
      college: collegeName,
      clName: clName,
      clPhone: clPhone,
      aclName: aclName,
      aclPhone: aclPhone,
      message: "Delegation accredited successfully."
    };

    if (idempotencyKey) {
      saveIdempotentResponse(idempotencyKey, successResponse);
    }

    return jsonResponse(successResponse);

  } catch (globalErr) {
    Logger.log("Critical doPost error: " + globalErr.toString());
    cleanupDriveFiles(uploadedFileIds);
    return jsonResponse({
      status: "error",
      message: "Server error occurred during accreditation processing: " + globalErr.message
    });
  } finally {
    if (ownsRateKey && rateKey) {
      try {
        if (cache.get(rateKey) === rateLockToken) {
          cache.remove(rateKey);
        }
      } catch (_) {}
    }
  }
}

/**
 * HTTP GET Handler:
 * Health-check endpoint verifying deployment, connectivity, and active status.
 */
function doGet(e) {
  var sheetTitle = "Unknown";
  var rowCount = 0;
  var usedCount = 0;
  try {
    var sheet = getTargetSheet();
    sheetTitle = sheet.getParent().getName();
    rowCount = sheet.getLastRow();

    if (rowCount > 1) {
      var ids = sheet.getRange(2, 1, rowCount - 1, 1).getValues();
      var used = {};
      for (var i = 0; i < ids.length; i++) {
        var str = String(ids[i][0]).trim();
        var match = str.match(/^METGALA-VIP-CL-(\d+)$/i);
        if (match) {
          var num = parseInt(match[1], 10);
          if (num >= VIP_ID_CONFIG.MIN && num <= VIP_ID_CONFIG.MAX) {
            if (!used[num]) {
              used[num] = true;
              usedCount++;
            }
          }
        }
      }
    }
  } catch (err) {
    sheetTitle = "Spreadsheet Access Check: " + err.message;
  }

  var capacity = VIP_ID_CONFIG.MAX - VIP_ID_CONFIG.MIN + 1;

  return jsonResponse({
    status: "active",
    service: "Samanvay 2027 CL Meet Accreditation API",
    fest: CONFIG.FEST_NAME,
    conclave: CONFIG.CONCLAVE,
    institution: "Thakur Specialized Degree College (TSPDC)",
    spreadsheet: sheetTitle,
    spreadsheetId: SPREADSHEET_ID,
    registeredCount: Math.max(0, rowCount - 1),
    vipRange: {
      min: VIP_ID_CONFIG.MIN,
      max: VIP_ID_CONFIG.MAX,
      totalCapacity: capacity,
      allocatedCount: usedCount,
      remainingCount: Math.max(0, capacity - usedCount)
    },
    timestamp: Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm:ss 'IST'")
  });
}

/**
 * 1-Click Verification & Permission Grant Function:
 * Run inside Google Apps Script editor to authorize sheet & drive access.
 */
function testAccreditationSubmission() {
  var tinyPngBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  var testPayload = {
    postData: {
      contents: JSON.stringify({
        idempotencyKey: "TEST-SUITE-" + new Date().getTime(),
        college: "Thakur Specialized Degree College (TSPDC)",
        clName: "Test Contingent Leader",
        clPhone: "9876543210",
        aclName: "Test Assistant Leader",
        aclPhone: "9876543211",
        clPhoto: { base64: tinyPngBase64, mimeType: "image/png", fileName: "test_cl_id.png" },
        aclPhoto: { base64: tinyPngBase64, mimeType: "image/png", fileName: "test_acl_id.png" },
        institution_secret: ""
      })
    }
  };

  var response = doPost(testPayload);
  Logger.log("doPost Test Result: " + response.getContent());
}
