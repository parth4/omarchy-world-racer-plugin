import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const Model = require("../Model.js")
const TrackNames = require("../TrackNames.js")
const BAR_WIDGET_QML = readFileSync(new URL("../BarWidget.qml", import.meta.url), "utf8")

const NOW_DEC_6_2026 = Date.UTC(2026, 11, 6, 18, 0, 0)

const LIVE_SAMPLE = JSON.stringify({
  ok: true,
  configs: {
    "india:buddh": {
      id: "buddh",
      countryId: "india",
      version: 1,
      densityEnabled: true,
      densityApproved: true,
      auditedAt: "2026-12-02",
      layersUnlocked: 0,
      needsAuthor: false
    },
    "india:indianhwy": {
      id: "indianhwy",
      countryId: "india",
      version: 1,
      densityEnabled: false,
      densityApproved: false,
      auditedAt: null,
      layersUnlocked: 0,
      needsAuthor: false
    },
    "india:marinedrive": {
      id: "marinedrive",
      countryId: "india",
      version: 2,
      flagship: true,
      densityEnabled: true,
      densityApproved: true,
      auditedAt: "2026-12-02",
      layersUnlocked: 0,
      needsAuthor: false
    }
  }
})

test("live-shape /api/daily-bake sample picks daily track matching officialRoadQuality", () => {
  const res = Model.parseDailyBake(LIVE_SAMPLE, {
    nowMs: NOW_DEC_6_2026,
    trackNames: TrackNames
  })
  assert.equal(res.ok, true)
  assert.ok(res.daily)
  // Both india:buddh and india:marinedrive share auditedAt 2026-12-02;
  // buddh precedes marinedrive in WORLD_ATLAS order.
  assert.equal(res.daily.key, "india:buddh")
  assert.equal(res.daily.countryId, "india")
  assert.equal(res.daily.trackId, "buddh")
  assert.equal(res.daily.name, "Buddh International Circuit")
  assert.equal(res.daily.country, "India")
  assert.equal(res.daily.auditedAt, "2026-12-02")
})

test("lastAuditedAt overrides auditedAt and most recent within 14 days wins", () => {
  const feed = JSON.stringify({
    ok: true,
    configs: {
      "india:buddh": { auditedAt: "2026-12-02" },
      "india:marinedrive": { auditedAt: "2026-12-01", lastAuditedAt: "2026-12-05T12:00:00Z" }
    }
  })
  const res = Model.parseDailyBake(feed, {
    nowMs: NOW_DEC_6_2026,
    trackNames: TrackNames
  })
  assert.equal(res.ok, true)
  assert.equal(res.daily.key, "india:marinedrive")
  assert.equal(res.daily.name, "Mumbai Marine Drive")
  assert.equal(res.daily.country, "India")
})

test("rejects empty, malformed, non-object, ok:false, missing configs, oversized, and >64 configs", () => {
  assert.equal(Model.parseDailyBake("", { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake("not json", { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake("[]", { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake("null", { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake(JSON.stringify({ ok: false, configs: {} }), { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake(JSON.stringify({ ok: true }), { nowMs: NOW_DEC_6_2026 }).ok, false)
  assert.equal(Model.parseDailyBake(JSON.stringify({ ok: true, configs: [] }), { nowMs: NOW_DEC_6_2026 }).ok, false)

  // Oversized payload (> 65536 bytes)
  const hugePad = "a".repeat(70000)
  const oversized = JSON.stringify({ ok: true, configs: {}, pad: hugePad })
  const oversizedRes = Model.parseDailyBake(oversized, { nowMs: NOW_DEC_6_2026 })
  assert.equal(oversizedRes.ok, false)
  assert.equal(oversizedRes.error, "oversized")

  // > 64 configs
  const manyConfigs = {}
  for (let i = 0; i < 65; i++) {
    manyConfigs[`india:track-${i}`] = { auditedAt: "2026-12-05" }
  }
  const manyRes = Model.parseDailyBake(JSON.stringify({ ok: true, configs: manyConfigs }), { nowMs: NOW_DEC_6_2026 })
  assert.equal(manyRes.ok, false)
  assert.equal(manyRes.error, "too-many-configs")
})

test("excludes audits older than 14 days and includes audits at exact 14-day boundary", () => {
  const now = Date.UTC(2026, 11, 16, 0, 0, 0)
  const staleFeed = JSON.stringify({
    ok: true,
    configs: {
      "japan:suzuka": { auditedAt: "2026-12-01" } // 15 days old
    }
  })
  const staleRes = Model.parseDailyBake(staleFeed, { nowMs: now, trackNames: TrackNames })
  assert.equal(staleRes.ok, true)
  assert.equal(staleRes.daily, null)

  const boundaryFeed = JSON.stringify({
    ok: true,
    configs: {
      "japan:suzuka": { auditedAt: "2026-12-02" } // exactly 14 days old
    }
  })
  const boundaryRes = Model.parseDailyBake(boundaryFeed, { nowMs: now, trackNames: TrackNames })
  assert.equal(boundaryRes.ok, true)
  assert.equal(boundaryRes.daily.key, "japan:suzuka")
  assert.equal(boundaryRes.daily.name, "Suzuka Circuit")
})

test("excludes future audit dates and invalid calendar dates", () => {
  const feed = JSON.stringify({
    ok: true,
    configs: {
      "italy:monza": { auditedAt: "2026-12-07" }, // future relative to Dec 6
      "germany:nordschleife": { auditedAt: "2026-02-30" }, // impossible calendar date
      "usa:daytona": { auditedAt: "not-a-date" }
    }
  })
  const res = Model.parseDailyBake(feed, { nowMs: NOW_DEC_6_2026, trackNames: TrackNames })
  assert.equal(res.ok, true)
  assert.equal(res.daily, null)
})

test("falls back to prettified display name and country for unknown ids", () => {
  const feed = JSON.stringify({
    ok: true,
    configs: {
      "new-zealand:milford-sound-pass": { auditedAt: "2026-12-05" }
    }
  })
  const res = Model.parseDailyBake(feed, { nowMs: NOW_DEC_6_2026, trackNames: TrackNames })
  assert.equal(res.ok, true)
  assert.ok(res.daily)
  assert.equal(res.daily.name, "Milford Sound Pass")
  assert.equal(res.daily.country, "New Zealand")

  // Also works when trackNames helper is omitted
  const resNoMap = Model.parseDailyBake(feed, { nowMs: NOW_DEC_6_2026 })
  assert.equal(resNoMap.daily.name, "Milford Sound Pass")
  assert.equal(resNoMap.daily.country, "New Zealand")
})

test("ignores malformed or markup-shaped config keys", () => {
  const feed = JSON.stringify({
    ok: true,
    configs: {
      "<img src=x>:buddh": { auditedAt: "2026-12-06" },
      "india:../etc/passwd": { auditedAt: "2026-12-06" },
      "INDIA:BUDDH": { auditedAt: "2026-12-06" },
      "india:valid-track": { auditedAt: "2026-12-05" }
    }
  })
  const res = Model.parseDailyBake(feed, { nowMs: NOW_DEC_6_2026, trackNames: TrackNames })
  assert.equal(res.ok, true)
  assert.equal(res.daily.key, "india:valid-track")
})

test("neutralizeMarkup strips control chars, replaces angle brackets, and enforces bounds", () => {
  const attacks = [
    "<img src=x>",
    '<img src="https://example.invalid/tracker" onerror=alert(1)>',
    "<b>Bold</b>\n\t<a href='http://evil'>click</a>",
    "Track\u0000Name\u001FTest"
  ]
  for (const input of attacks) {
    const out = Model.neutralizeMarkup(input)
    assert.equal(out.includes("<"), false, `must not contain '<': ${out}`)
    assert.equal(out.includes(">"), false, `must not contain '>': ${out}`)
    assert.equal(/[\u0000-\u001F\u007F]/.test(out), false, `must not contain control chars: ${out}`)
    assert.ok(out.length <= Model.MAX_NAME_LEN)
  }

  // Long track name clamping
  const longName = "Very Long International Grand Prix Endurance Mountain Circuit Speedway Extravaganza 2026"
  const clampedCard = Model.neutralizeMarkup(longName, Model.MAX_NAME_LEN)
  assert.equal(clampedCard.length <= Model.MAX_NAME_LEN, true)
  assert.equal(clampedCard.endsWith("\u2026"), true)
})

test("clampRefreshMinutes enforces 30..720 range with 60 default", () => {
  assert.equal(Model.clampRefreshMinutes(undefined), 60)
  assert.equal(Model.clampRefreshMinutes("abc"), 60)
  assert.equal(Model.clampRefreshMinutes(5), 30)
  assert.equal(Model.clampRefreshMinutes(60), 60)
  assert.equal(Model.clampRefreshMinutes(1440), 720)
})

test("TrackNames maps bundled official tracks and countries accurately", () => {
  assert.equal(TrackNames.trackName("india", "buddh"), "Buddh International Circuit")
  assert.equal(TrackNames.trackName("india", "marinedrive"), "Mumbai Marine Drive")
  assert.equal(TrackNames.trackName("india", "indianhwy"), "Indian Highway")
  assert.equal(TrackNames.trackName("germany", "nordschleife"), "Nürburgring Nordschleife")
  assert.equal(TrackNames.trackName("usa", "c2c_s1"), "Coast to Coast 1/7 · SF Bay · California")
  assert.equal(TrackNames.countryName("uk"), "UK")
  assert.equal(TrackNames.countryName("unknown-land"), "Unknown Land")
})

test("BarWidget.qml exposes shell summon/toggle/hide shape contract", () => {
  assert.match(BAR_WIDGET_QML, /\bmoduleName:\s*"io\.github\.parth4\.world-racer"/)
  assert.match(BAR_WIDGET_QML, /\breadonly property bool opened:\s*root\.popupOpen\b/)
  assert.match(BAR_WIDGET_QML, /\bfunction open\(\)\s*\{\s*root\.popupOpen\s*=\s*true\s*\}/)
  assert.match(BAR_WIDGET_QML, /\bfunction close\(\)\s*\{\s*root\.popupOpen\s*=\s*false\s*\}/)
})

test("BarWidget.qml keeps the bar pill icon-only and sanitizes tooltip/card text", () => {
  const pillBlock = BAR_WIDGET_QML.match(/WidgetButton\s*\{[\s\S]*?id:\s*pillButton[\s\S]*?\n\s*\}/)
  assert.ok(pillBlock, "WidgetButton pillButton block should exist")
  assert.match(pillBlock[0], /\btext:\s*root\.barIcon\b/)
  assert.match(pillBlock[0], /\btooltipText:\s*root\.safeTooltip\b/)
  assert.doesNotMatch(BAR_WIDGET_QML, /\bpillText\b|\bsafePillLabel\b|\bpillLabel\b/)
  assert.match(BAR_WIDGET_QML, /safeTooltip:[\s\S]*?Model\.neutralizeMarkup\(/)
})
