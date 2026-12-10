/**
 * ============================================================================
 * GOOGLE SHEETS & APPS SCRIPT SUBMISSION SERVICE (PRODUCTION GRADE)
 * ============================================================================
 * 
 * Authoritative client-side service for Google Apps Script Web App submissions.
 * Connects directly to Google Sheets for real-time college delegation
 * accreditation with strict validation, zero dual-dispatch, atomic idempotency,
 * and authoritative server-issued credential reference IDs.
 * 
 * CORE ARCHITECTURAL INVARIANTS:
 * 1. Backend-Authoritative IDs: The frontend NEVER generates or substitutes IDs.
 *    The Google Apps Script backend is the sole authority for allocating unique
 *    VIP Reference IDs in the range [199, 299].
 * 2. Exactly ONE logical POST request per submission attempt (no dual-transmission,
 *    no hidden no-cors fallbacks, no duplicate rows).
 * 3. Client-generated idempotency key (METGALA-IDEM-*) persisted across retries so
 *    network timeouts recover the committed record rather than creating a duplicate.
 * 4. Strict 5 MB client-side file size limit per image with pre-flight validation.
 * 5. 45s AbortController timeout for Google Apps Script cold boots.
 * 6. True server-verified status: never fabricates success or local fallbacks.
 * ============================================================================
 */

/**
 * Strict 5 MB maximum image size limit (matching backend CONFIG.MAX_PHOTO_BYTES)
 */
export const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024; // 5,242,880 bytes

/**
 * Allowed image MIME types and file extensions
 */
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * Validates an image file before processing:
 * Checks size (strict 5MB), MIME type, and file extension.
 * 
 * @param {File} file 
 * @throws {Error} if validation fails
 */
export function validateImageFile(file) {
  if (!file || !(file instanceof File)) {
    throw new Error('Invalid file object provided.');
  }

  // 1. Strict 5 MB size limit
  if (file.size > MAX_IMAGE_FILE_SIZE) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    throw new Error(`File "${file.name}" is ${sizeMb} MB, which exceeds the strict 5 MB limit.`);
  }

  // 2. MIME type validation
  const mimeType = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    throw new Error(`Unsupported format "${file.type || 'unknown'}". Only JPEG, PNG, and WebP images are accepted.`);
  }

  // 3. File extension validation
  const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
    throw new Error(`File "${file.name}" has an invalid extension. Only .jpg, .png, and .webp are accepted.`);
  }

  return true;
}

/**
 * Reads an image File object into an optimized base64 representation.
 * Downscales images exceeding 1200px to maintain lightweight payloads (<250KB).
 * Verifies that the decoded image does not exceed the strict 5MB limit.
 * Rejects invalid, truncated, or corrupted image files.
 * 
 * @param {File} file 
 * @returns {Promise<{ base64: string, filename: string, mimeType: string } | null>}
 */
export async function fileToBase64(file) {
  if (!file || !(file instanceof File)) return null;

  // Validate before attempting any decoding or memory allocation
  validateImageFile(file);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const dataUrl = e.target?.result;
      if (!dataUrl || typeof dataUrl !== 'string') {
        return reject(new Error(`Failed to read "${file.name}": Empty file contents.`));
      }

      const img = new Image();

      img.onload = () => {
        try {
          const maxDim = 1200;
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (!width || !height) {
            return reject(new Error(`File "${file.name}" contains corrupted or zero-dimension image data.`));
          }

          // Compute aspect-ratio preserved dimensions
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.82);

            // Verify compressed base64 does not exceed decoded 5MB limit
            const approxBytes = Math.ceil((compressedBase64.length - 23) * 0.75);
            if (approxBytes > MAX_IMAGE_FILE_SIZE) {
              return reject(new Error(`Compressed image "${file.name}" still exceeds the 5 MB limit.`));
            }

            resolve({
              base64: compressedBase64,
              filename: file.name.replace(/\.[^/.]+$/, '') + '.jpg',
              mimeType: 'image/jpeg'
            });
            return;
          }

          // Fallback only if canvas context is unavailable AND original file <= 5MB
          if (file.size <= MAX_IMAGE_FILE_SIZE) {
            resolve({
              base64: dataUrl,
              filename: file.name,
              mimeType: file.type
            });
          } else {
            reject(new Error(`File "${file.name}" exceeds 5 MB limit and cannot be downscaled.`));
          }
        } catch (canvasErr) {
          if (file.size <= MAX_IMAGE_FILE_SIZE) {
            resolve({
              base64: dataUrl,
              filename: file.name,
              mimeType: file.type
            });
          } else {
            reject(new Error(`Failed to process "${file.name}": ${canvasErr.message}`));
          }
        }
      };

      // Explicit rejection of corrupted images (do NOT silently ignore)
      img.onerror = () => {
        reject(new Error(`File "${file.name}" appears corrupted or is not a valid image.`));
      };

      img.src = dataUrl;
    };

    reader.onerror = () => {
      reject(new Error(`Unable to read file "${file.name}". Please check file permissions and retry.`));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Offline simulation helper: Generates a reference ID within the required [199, 299] range.
 * 
 * IMPORTANT: This helper is provided strictly for unit tests and local mocks.
 * In production registration flow, the backend server is the ONLY authoritative source
 * for unique ID allocation; the client MUST NOT generate or substitute IDs.
 * 
 * @returns {string} e.g. METGALA-VIP-CL-199 up to METGALA-VIP-CL-299
 */
export function generateMetGalaRefId() {
  const min = 199;
  const max = 299;
  const delegationNum = Math.floor(min + Math.random() * (max - min + 1));
  return `METGALA-VIP-CL-${delegationNum}`;
}

/**
 * Generates a cryptographically strong unique idempotency key for this submission.
 * Ensures that if a client retries due to a network timeout, the backend can
 * recognize the retry and return the original committed record without creating a duplicate row.
 * 
 * @returns {string} e.g. METGALA-IDEM-1731000000000-xxxx-xxxx
 */
export function generateIdempotencyKey() {
  const timestamp = Date.now();
  let randomPart = '';
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    randomPart = crypto.randomUUID();
  } else {
    randomPart = Math.random().toString(36).substring(2, 10) + '-' + Math.random().toString(36).substring(2, 10);
  }
  return `METGALA-IDEM-${timestamp}-${randomPart}`;
}

/**
 * Submits delegation accreditation data to Google Sheets via Google Apps Script.
 * 
 * MANDATORY ARCHITECTURAL GUARANTEES:
 * - Exactly ONE logical POST request (no parallel no-cors request, no dual-dispatch).
 * - Idempotency key included on retries to recover committed registration safely.
 * - Server confirmation required: never simulates success or local fallbacks.
 * - Authoritative backend-issued reference ID: frontend NEVER invents or suggests IDs.
 * - Handles 'success', 'duplicate', 'exhausted', 'busy', and 'error' server responses.
 * 
 * @param {Object} params
 * @param {string} params.college - College / Institution name
 * @param {string} params.clName - Contingent Leader full name
 * @param {string} params.clPhone - CL 10-digit mobile number
 * @param {string} params.aclName - Assistant Contingent Leader full name
 * @param {string} params.aclPhone - ACL 10-digit mobile number
 * @param {File} params.clPhotoFile - Required CL ID photo file (or provide pre-encoded params.clPhoto in non-browser tests)
 * @param {File} params.aclPhotoFile - Required ACL ID photo file (or provide pre-encoded params.aclPhoto in non-browser tests)
 * @param {Object|null} [params.clPhoto] - Optional pre-encoded CL ID photo payload ({ base64, mimeType, fileName })
 * @param {Object|null} [params.aclPhoto] - Optional pre-encoded ACL ID photo payload ({ base64, mimeType, fileName })
 * @param {string} [params.idempotencyKey] - Unique idempotency key (persisted across retries)
 * @param {string} [params.institutionSecret] - Honeypot anti-spam value
 * @returns {Promise<{ status: 'success' | 'duplicate' | 'exhausted' | 'busy' | 'error', refId: string, message: string, timestamp?: string, college?: string, clName?: string, clPhone?: string, aclName?: string, aclPhone?: string }>}
 */
export async function submitDelegation(params) {
  const {
    college,
    clName,
    clPhone,
    aclName,
    aclPhone,
    clPhotoFile = null,
    aclPhotoFile = null,
    clPhoto: preEncodedClPhoto = null,
    aclPhoto: preEncodedAclPhoto = null,
    idempotencyKey = generateIdempotencyKey(),
    institutionSecret = '',
    onStatusUpdate = null,
    maxRetries = 6,
    baseRetryDelayMs = 700,
    maxJitterMs = 1100
  } = params;

  // 1. Client-Side Input Sanitization & Strict Validation
  const cleanCollege = String(college || '').trim();
  const cleanClName = String(clName || '').trim();
  const cleanClPhone = String(clPhone || '').replace(/\D/g, '').slice(-10);
  const cleanAclName = String(aclName || '').trim();
  const cleanAclPhone = String(aclPhone || '').replace(/\D/g, '').slice(-10);

  if (!cleanCollege || cleanCollege.length < 3) {
    throw new Error('Please enter a valid institution / college name (minimum 3 characters).');
  }
  if (!cleanClName || cleanClName.length < 2) {
    throw new Error('Please enter Contingent Leader’s full name.');
  }
  if (!cleanClPhone || !/^[6-9]\d{9}$/.test(cleanClPhone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number for Contingent Leader (starts with 6, 7, 8, or 9).');
  }
  if (!cleanAclName || cleanAclName.length < 2) {
    throw new Error('Please enter Assistant Contingent Leader’s full name.');
  }
  if (!cleanAclPhone || !/^[6-9]\d{9}$/.test(cleanAclPhone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number for Assistant Leader (starts with 6, 7, 8, or 9).');
  }
  if (cleanClPhone === cleanAclPhone) {
    throw new Error('Contingent Leader and Assistant Leader contact numbers must be distinct.');
  }

  // 2. Process Mandatory ID Card Photos (Strict 5MB enforcement)
  let clPhoto = null;
  let aclPhoto = null;

  if (clPhotoFile) {
    try {
      clPhoto = await fileToBase64(clPhotoFile);
    } catch (photoErr) {
      throw new Error(`Contingent Leader ID photo error: ${photoErr.message}`);
    }
  } else if (preEncodedClPhoto && preEncodedClPhoto.base64) {
    clPhoto = preEncodedClPhoto;
  } else {
    throw new Error('Contingent Leader college ID card photo is required.');
  }

  if (aclPhotoFile) {
    try {
      aclPhoto = await fileToBase64(aclPhotoFile);
    } catch (photoErr) {
      throw new Error(`Assistant Leader ID photo error: ${photoErr.message}`);
    }
  } else if (preEncodedAclPhoto && preEncodedAclPhoto.base64) {
    aclPhoto = preEncodedAclPhoto;
  } else {
    throw new Error('Assistant Leader college ID card photo is required.');
  }

  // 3. Prepare Payload (Strictly authoritative: NO client-generated refId)
  const payload = {
    idempotencyKey,
    college: cleanCollege,
    clName: cleanClName,
    clPhone: cleanClPhone,
    aclName: cleanAclName,
    aclPhone: cleanAclPhone,
    clPhoto,
    aclPhoto,
    institution_secret: institutionSecret,
    submittedAtClient: new Date().toISOString()
  };

  // 4. Resolve Production Web App URL
  const PRODUCTION_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbz7qnDip9ciwVAVvdUs64NQ4eJ2CfKSpT-4a7BkS7zzbtspUzCRsl1vBpZBaBcQwJAO2A/exec';
  const scriptUrl = (import.meta.env?.VITE_GOOGLE_SCRIPT_URL || PRODUCTION_WEB_APP_URL).trim();

  if (!scriptUrl || scriptUrl.includes('YOUR_DEPLOYMENT_ID')) {
    throw new Error('Registration backend is not configured. Please contact the Samanvay secretariat.');
  }

  // 5. Idempotent Single-Attempt Helper + Jittered Exponential Backoff for 50+ Simultaneous Users
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const computeBackoffMs = (attemptIdx) => {
    const exp = Math.min(8500, baseRetryDelayMs * Math.pow(1.85, attemptIdx));
    const jitter = maxJitterMs > 0 ? Math.floor(Math.random() * maxJitterMs) : 0;
    return Math.round(exp + jitter);
  };

  const dispatchOnce = async () => {
    const controller = new AbortController();
    const timeoutMs = 45000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
      response = await fetch(scriptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal
      });
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      if (fetchErr.name === 'AbortError') {
        const timeoutErr = new Error('Submission timed out while waiting for secretariat confirmation. Your entered information is preserved. Please click "Retry Accreditation Submission" to safely check or complete your registration.');
        timeoutErr.isRetryable = true;
        timeoutErr.idempotencyKey = idempotencyKey;
        throw timeoutErr;
      }
      const networkErr = new Error(`Network connection error: ${fetchErr.message || 'Unable to reach accreditation server.'}. Please verify your connection and click retry.`);
      networkErr.isRetryable = true;
      networkErr.idempotencyKey = idempotencyKey;
      throw networkErr;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response || !response.ok) {
      const status = response ? response.status : 0;
      const statusText = response ? ` (HTTP ${status})` : '';
      const httpErr = new Error(`Accreditation server returned an unexpected error${statusText}. Please click retry.`);
      httpErr.isRetryable = !response || status === 429 || status >= 500 || status === 408;
      httpErr.idempotencyKey = idempotencyKey;
      throw httpErr;
    }

    let result;
    try {
      result = await response.json();
    } catch (_) {
      const parseErr = new Error('Received an unparseable response from the accreditation server. Please retry.');
      parseErr.isRetryable = true;
      parseErr.idempotencyKey = idempotencyKey;
      throw parseErr;
    }

    return result;
  };

  let result = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      result = await dispatchOnce();

      if (result && result.status === 'busy') {
        if (attempt < maxRetries) {
          if (typeof onStatusUpdate === 'function') {
            onStatusUpdate(`High traffic — confirming slot (${attempt + 2}/${maxRetries + 1})...`);
          }
          await sleep(computeBackoffMs(attempt));
          continue;
        }
        const busyErr = new Error(result.message || 'Server is processing concurrent registrations. Please wait a few seconds and retry.');
        busyErr.isRetryable = true;
        busyErr.idempotencyKey = idempotencyKey;
        throw busyErr;
      }

      break;
    } catch (attemptErr) {
      if (attemptErr && attemptErr.isRetryable && attempt < maxRetries) {
        if (typeof onStatusUpdate === 'function') {
          onStatusUpdate(`Reconnecting cleanly (${attempt + 2}/${maxRetries + 1})...`);
        }
        await sleep(computeBackoffMs(attempt));
        continue;
      }
      throw attemptErr;
    }
  }

  // 6. Handle Backend Statuses Accurately
  if (result.status === 'duplicate') {
    return {
      status: 'duplicate',
      refId: result.refId || '',
      message: result.message || 'A delegation with this contact number is already accredited.'
    };
  }

  if (result.status === 'exhausted') {
    return {
      status: 'exhausted',
      refId: '',
      message: result.message || 'All 101 VIP Credential allocations (199-299) have been granted. Conclave capacity reached.'
    };
  }

  if (result.status === 'error') {
    throw new Error(result.message || 'Accreditation processing failed on the server.');
  }

  if (result.status !== 'success' || !result.refId) {
    throw new Error(`Unexpected server status: "${result.status}". Submission could not be confirmed.`);
  }

  // Verify format of backend-issued ID
  if (!/^METGALA-VIP-CL-(199|2\d\d)$/.test(result.refId)) {
    console.warn('[Google Sheets Service] Received refId outside expected [199, 299] range:', result.refId);
  }

  // 7. Authoritative confirmed success returned to caller
  return {
    status: 'success',
    refId: result.refId,
    timestamp: result.timestamp || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    college: cleanCollege,
    clName: cleanClName,
    clPhone: cleanClPhone,
    aclName: cleanAclName,
    aclPhone: cleanAclPhone,
    message: result.message || 'Delegation accredited successfully.'
  };
}
