// Pure parsing, validation, daily-track selection, and UI text safety helpers
// for the World Racer Omarchy bar widget. No I/O or QML dependencies.

var MAX_PAYLOAD_BYTES = 65536
var MAX_CONFIGS = 64
var MAX_NAME_LEN = 80
var MAX_SHORT_LEN = 16
var MAX_COUNTRY_LEN = 40
var DAILY_WINDOW_MS = 14 * 86400000
var MIN_REFRESH_MINUTES = 30
var MAX_REFRESH_MINUTES = 720
var DEFAULT_REFRESH_MINUTES = 60

var KEY_RE = /^[a-z0-9-]{1,40}:[a-z0-9-]{1,40}$/
var DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
var ISO_TIMESTAMP_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|[+-]\d{2}:\d{2})$/

// Clamp and neutralize untrusted text before it enters any tooltip,
// notification, or bar/card surface. Removes ASCII/C1 control characters and
// replaces angle brackets so Qt AutoText or Pango sinks can never interpret
// markup such as `<img src=x>`.
function neutralizeMarkup(value, maxLen) {
  if (value === undefined || value === null) return ""
  var limit = (typeof maxLen === "number" && isFinite(maxLen) && maxLen > 0)
    ? Math.floor(maxLen)
    : MAX_NAME_LEN
  var text = String(value)
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/</g, "\u2039")
    .replace(/>/g, "\u203A")
    .replace(/\s+/g, " ")
    .replace(/^\s+|\s+$/g, "")
  if (text.length > limit) {
    text = text.slice(0, Math.max(1, limit - 1)).replace(/\s+$/, "") + "\u2026"
  }
  return text
}

// Short, compact label for the horizontal bar pill.
function pillLabel(name, shortName) {
  var candidate = (typeof shortName === "string" && shortName.replace(/^\s+|\s+$/g, "") !== "")
    ? shortName
    : name
  return neutralizeMarkup(candidate, MAX_SHORT_LEN)
}

function clampRefreshMinutes(value) {
  var n = parseInt(String(value), 10)
  if (!isFinite(n)) return DEFAULT_REFRESH_MINUTES
  if (n < MIN_REFRESH_MINUTES) return MIN_REFRESH_MINUTES
  if (n > MAX_REFRESH_MINUTES) return MAX_REFRESH_MINUTES
  return n
}

function utf8ByteLength(str) {
  var bytes = 0
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i)
    if (code < 0x80) {
      bytes += 1
    } else if (code < 0x800) {
      bytes += 2
    } else if (code >= 0xD800 && code <= 0xDBFF) {
      bytes += 4
      i++
    } else {
      bytes += 3
    }
  }
  return bytes
}

function isValidCalendarDate(year, month, day) {
  if (year < 2000 || year > 2100) return false
  if (month < 1 || month > 12) return false
  if (day < 1 || day > 31) return false
  var check = new Date(Date.UTC(year, month - 1, day))
  return check.getUTCFullYear() === year
    && check.getUTCMonth() === month - 1
    && check.getUTCDate() === day
}

// Parse strict YYYY-MM-DD or ISO-8601 UTC/offset timestamp into epoch ms.
// Returns NaN for null, empty, malformed, or impossible calendar dates.
function parseAuditDateMs(value) {
  if (typeof value !== "string") return NaN
  var s = value.replace(/^\s+|\s+$/g, "")
  if (!s || s.length > 40) return NaN

  var mDate = DATE_ONLY_RE.exec(s)
  if (mDate) {
    var y = parseInt(mDate[1], 10)
    var mo = parseInt(mDate[2], 10)
    var d = parseInt(mDate[3], 10)
    if (!isValidCalendarDate(y, mo, d)) return NaN
    return Date.UTC(y, mo - 1, d)
  }

  var mIso = ISO_TIMESTAMP_RE.exec(s)
  if (mIso) {
    var iy = parseInt(mIso[1], 10)
    var imo = parseInt(mIso[2], 10)
    var id = parseInt(mIso[3], 10)
    var hh = parseInt(mIso[4], 10)
    var mm = parseInt(mIso[5], 10)
    var ss = mIso[6] !== undefined ? parseInt(mIso[6], 10) : 0
    if (!isValidCalendarDate(iy, imo, id)) return NaN
    if (hh > 23 || mm > 59 || ss > 59) return NaN
    var ms = Date.parse(s)
    return isFinite(ms) ? ms : NaN
  }

  return NaN
}

function fallbackPrettifyId(id) {
  var cleaned = String(id || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^\s+|\s+$/g, "")
  if (!cleaned) return ""
  var parts = cleaned.split(" ")
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].length > 0) parts[i] = parts[i].charAt(0).toUpperCase() + parts[i].slice(1)
  }
  return parts.join(" ")
}

// Parse and validate the raw JSON body of GET /api/daily-bake, then pick the
// daily track mirroring officialRoadQuality in World Racer's track-detail.js:
// most recent `lastAuditedAt || auditedAt` with ms <= nowMs and
// (nowMs - ms) <= 14 days; ties break by official atlas order, then key.
function parseDailyBake(raw, opts) {
  opts = opts || {}
  var nowMs = (typeof opts.nowMs === "number" && isFinite(opts.nowMs)) ? opts.nowMs : Date.now()
  var names = opts.trackNames || null

  if (typeof raw !== "string") {
    return { ok: false, error: "invalid-input", daily: null }
  }
  if (raw.length === 0) {
    return { ok: false, error: "empty", daily: null }
  }
  if (utf8ByteLength(raw) > MAX_PAYLOAD_BYTES) {
    return { ok: false, error: "oversized", daily: null }
  }

  var parsed
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    return { ok: false, error: "malformed-json", daily: null }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "not-object", daily: null }
  }
  if (parsed.ok !== true) {
    return { ok: false, error: "not-ok", daily: null }
  }
  if (!parsed.configs || typeof parsed.configs !== "object" || Array.isArray(parsed.configs)) {
    return { ok: false, error: "missing-configs", daily: null }
  }

  var keys = Object.keys(parsed.configs)
  if (keys.length > MAX_CONFIGS) {
    return { ok: false, error: "too-many-configs", daily: null }
  }

  var best = null

  for (var i = 0; i < keys.length; i++) {
    var key = keys[i]
    if (!KEY_RE.test(key)) continue

    var cfg = parsed.configs[key]
    if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) continue

    var colon = key.indexOf(":")
    var countryId = key.slice(0, colon)
    var trackId = key.slice(colon + 1)

    // Match officialRoadQuality: Date.parse(config.lastAuditedAt || config.auditedAt)
    var rawDate = (typeof cfg.lastAuditedAt === "string" && cfg.lastAuditedAt.replace(/^\s+|\s+$/g, "") !== "")
      ? cfg.lastAuditedAt.replace(/^\s+|\s+$/g, "")
      : (typeof cfg.auditedAt === "string" ? cfg.auditedAt.replace(/^\s+|\s+$/g, "") : "")
    if (!rawDate) continue

    var auditedMs = parseAuditDateMs(rawDate)
    if (!isFinite(auditedMs)) continue
    if (auditedMs > nowMs) continue
    if (nowMs - auditedMs > DAILY_WINDOW_MS) continue

    var rank = (names && typeof names.atlasRank === "function") ? names.atlasRank(key) : 1000000
    var isBetter = false
    if (!best) {
      isBetter = true
    } else if (auditedMs > best.auditedMs) {
      isBetter = true
    } else if (auditedMs === best.auditedMs) {
      if (rank < best.rank) isBetter = true
      else if (rank === best.rank && key < best.key) isBetter = true
    }

    if (isBetter) {
      best = {
        key: key,
        countryId: countryId,
        trackId: trackId,
        auditedAt: rawDate,
        auditedMs: auditedMs,
        rank: rank
      }
    }
  }

  if (!best) {
    return { ok: true, error: "", daily: null }
  }

  var fullName = (names && typeof names.trackName === "function")
    ? names.trackName(best.countryId, best.trackId)
    : fallbackPrettifyId(best.trackId)
  var shortName = (names && typeof names.trackShortName === "function")
    ? names.trackShortName(best.countryId, best.trackId)
    : fullName
  var country = (names && typeof names.countryName === "function")
    ? names.countryName(best.countryId)
    : fallbackPrettifyId(best.countryId)

  return {
    ok: true,
    error: "",
    daily: {
      key: best.key,
      countryId: best.countryId,
      trackId: best.trackId,
      name: neutralizeMarkup(fullName, MAX_NAME_LEN),
      shortName: pillLabel(fullName, shortName),
      country: neutralizeMarkup(country, MAX_COUNTRY_LEN),
      auditedAt: best.auditedAt,
      auditedMs: best.auditedMs
    }
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    MAX_PAYLOAD_BYTES: MAX_PAYLOAD_BYTES,
    MAX_CONFIGS: MAX_CONFIGS,
    MAX_NAME_LEN: MAX_NAME_LEN,
    MAX_SHORT_LEN: MAX_SHORT_LEN,
    MAX_COUNTRY_LEN: MAX_COUNTRY_LEN,
    DAILY_WINDOW_MS: DAILY_WINDOW_MS,
    MIN_REFRESH_MINUTES: MIN_REFRESH_MINUTES,
    MAX_REFRESH_MINUTES: MAX_REFRESH_MINUTES,
    DEFAULT_REFRESH_MINUTES: DEFAULT_REFRESH_MINUTES,
    neutralizeMarkup: neutralizeMarkup,
    pillLabel: pillLabel,
    clampRefreshMinutes: clampRefreshMinutes,
    parseAuditDateMs: parseAuditDateMs,
    parseDailyBake: parseDailyBake
  }
}
