import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model
import "TrackNames.js" as TrackNames

BarWidget {
  id: root
  moduleName: "io.github.parth4.world-racer"

  implicitWidth: pillButton.implicitWidth
  implicitHeight: pillButton.implicitHeight

  // Constant commands — no fetched or untrusted value is ever interpolated.
  readonly property string barIcon: "\u{F023C}"      // md-flag-checkered
  readonly property string playIcon: "\u{F040A}"     // md-play
  readonly property string installIcon: "\u{F01DA}"  // md-download
  readonly property string refreshIcon: "\u{F0450}"  // md-refresh
  readonly property string externalIcon: "\u{F03CC}" // md-open-in-new

  readonly property string launchCommand: "omarchy-games-vibes-launch world-racer"
  readonly property string websiteCommand: "xdg-open https://world-racer.vercel.app"
  readonly property var installArgv: [
    "omarchy-games-vibes-install",
    "https://github.com/parth4/omarchy-world-racer-game.git"
  ]
  readonly property var dailyFeedArgv: [
    "curl", "-fsS",
    "--max-time", "5",
    "--max-filesize", "65536",
    "-A", "omarchy-world-racer-plugin/1.0",
    "https://world-racer.vercel.app/api/daily-bake"
  ]

  // Public state properties (also inspectable via `omarchy agent look plugin --set`).
  property bool popupOpen: false
  property bool installed: true
  property string dailyName: ""
  property string dailyShortName: ""
  property string dailyCountry: ""
  property string dailyAuditedAt: ""
  property bool offline: false
  property bool fetchFailed: false
  property bool noDailyToday: false
  property bool loading: false
  property bool installing: false
  property real lastUpdatedMs: 0

  // Internal guards so explicit `--set` overrides in preview are not clobbered by async startup checks.
  property bool _updatingDaily: false
  property bool _dailyPinned: false
  property bool _updatingInstalled: false
  property bool _installedPinned: false
  property bool _retryAttempted: false

  readonly property bool backgroundRefresh: root.setting("backgroundRefresh", true) !== false
  readonly property int refreshMinutes: Model.clampRefreshMinutes(root.setting("refreshMinutes", 60))

  readonly property color cardText: Commons.Color.popups.text
  readonly property color cardMuted: Commons.Color.muted
  readonly property color cardAccent: Commons.Color.accent
  readonly property string uiFont: (root.bar && root.bar.fontFamily) ? root.bar.fontFamily : Style.font.family

  readonly property string safeDailyName: root.offline ? "" : Model.neutralizeMarkup(root.dailyName, Model.MAX_NAME_LEN)
  readonly property string safeDailyCountry: root.offline ? "" : Model.neutralizeMarkup(root.dailyCountry, Model.MAX_COUNTRY_LEN)
  readonly property string safePillLabel: root.offline ? "" : Model.pillLabel(root.dailyName, root.dailyShortName)

  readonly property string pillText: (!root.vertical && root.safePillLabel !== "")
    ? (root.barIcon + " " + root.safePillLabel)
    : root.barIcon

  readonly property string safeTooltip: root.safeDailyName !== ""
    ? Model.neutralizeMarkup(strings.t("tooltip.daily").arg(root.safeDailyName), 120)
    : strings.t("tooltip.default")

  readonly property string formattedLastUpdated: {
    if (root.lastUpdatedMs <= 0) return ""
    var loc = Qt.locale(Commons.I18n.formatLocale)
    return new Date(root.lastUpdatedMs).toLocaleTimeString(loc, Locale.ShortFormat)
  }

  function close() {
    root.popupOpen = false
  }

  onInstalledChanged: {
    if (!root._updatingInstalled) root._installedPinned = true
  }

  onDailyNameChanged: {
    if (!root._updatingDaily) {
      root._dailyPinned = true
      root.dailyShortName = ""
      root.offline = false
      root.fetchFailed = false
      root.noDailyToday = false
    }
  }

  onOfflineChanged: {
    if (root.offline) {
      root._dailyPinned = true
      root._updatingDaily = true
      root.dailyName = ""
      root.dailyShortName = ""
      root.dailyCountry = ""
      root.dailyAuditedAt = ""
      root.fetchFailed = true
      root.noDailyToday = false
      root._updatingDaily = false
    }
  }

  onPopupOpenChanged: {
    if (!root.popupOpen) return
    if (!root._installedPinned) root.checkInstalled()
    if (!root._dailyPinned) {
      var ageMs = root.lastUpdatedMs > 0 ? (Date.now() - root.lastUpdatedMs) : -1
      if (ageMs < 0 || ageMs > 10 * 60 * 1000) root.refreshDaily(false)
    }
  }

  function checkInstalled() {
    if (installCheckProc.running) return
    var home = Quickshell.env("HOME")
    if (!home) {
      root._updatingInstalled = true
      root.installed = false
      root._updatingInstalled = false
      return
    }
    installCheckProc.command = ["test", "-f", home + "/Games/vibes/world-racer/index.html"]
    installCheckProc.running = true
  }

  function refreshDaily(forceManual) {
    if (forceManual) {
      root._dailyPinned = false
      root.offline = false
    }
    if (root._dailyPinned || fetchProc.running) return
    root._retryAttempted = false
    retryTimer.stop()
    root.loading = true
    fetchProc.running = true
  }

  function _handleFetchFailure() {
    root.loading = false
    root.fetchFailed = true
    if (!root._retryAttempted && root.bar !== null) {
      root._retryAttempted = true
      retryTimer.restart()
    }
  }

  function launchGame() {
    root.popupOpen = false
    if (root.bar) root.bar.run(root.launchCommand)
  }

  function installGame() {
    if (root.installing || installProc.running) return
    root.installing = true
    installProc.running = true
  }

  function openWebsite() {
    root.popupOpen = false
    if (root.bar) root.bar.run(root.websiteCommand)
  }

  Component.onCompleted: {
    Qt.callLater(function() {
      if (!root._installedPinned) root.checkInstalled()
      if (!root._dailyPinned) root.refreshDaily(false)
    })
  }

  Commons.Translations {
    id: strings
    directory: Qt.resolvedUrl("i18n")
  }

  Process {
    id: installCheckProc
    onExited: function(exitCode) {
      if (root._installedPinned) return
      root._updatingInstalled = true
      root.installed = (exitCode === 0)
      root._updatingInstalled = false
    }
  }

  Process {
    id: fetchProc
    command: root.dailyFeedArgv
    property bool streamDone: false
    property bool exitDone: false
    property int exitCodeValue: -1
    property string collectedText: ""

    function maybeFinish() {
      if (!streamDone || !exitDone) return
      if (root._dailyPinned) {
        root.loading = false
        return
      }
      if (exitCodeValue !== 0) {
        root._handleFetchFailure()
        return
      }
      var result = Model.parseDailyBake(collectedText, {
        nowMs: Date.now(),
        trackNames: TrackNames
      })
      if (!result.ok) {
        root._handleFetchFailure()
        return
      }
      root.loading = false
      root.fetchFailed = false
      root._retryAttempted = false
      root.lastUpdatedMs = Date.now()
      root._updatingDaily = true
      if (result.daily) {
        root.dailyName = result.daily.name
        root.dailyShortName = result.daily.shortName
        root.dailyCountry = result.daily.country
        root.dailyAuditedAt = result.daily.auditedAt
        root.noDailyToday = false
      } else {
        root.dailyName = ""
        root.dailyShortName = ""
        root.dailyCountry = ""
        root.dailyAuditedAt = ""
        root.noDailyToday = true
      }
      root._updatingDaily = false
    }

    onRunningChanged: {
      if (running) {
        streamDone = false
        exitDone = false
        exitCodeValue = -1
        collectedText = ""
      }
    }

    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        fetchProc.collectedText = String(text || "")
        fetchProc.streamDone = true
        fetchProc.maybeFinish()
      }
    }

    onExited: function(exitCode) {
      fetchProc.exitCodeValue = exitCode
      fetchProc.exitDone = true
      fetchProc.maybeFinish()
    }
  }

  Process {
    id: installProc
    command: root.installArgv
    onExited: function(exitCode) {
      root.installing = false
      root._installedPinned = false
      root.checkInstalled()
      installRecheckTimer.restart()
      if (exitCode === 0) {
        root.popupOpen = false
      } else {
        notifyProc.command = [
          "omarchy-notification-send",
          strings.t("notify.installFailedTitle"),
          strings.t("notify.installFailedBody")
        ]
        notifyProc.running = true
      }
    }
  }

  Process {
    id: notifyProc
  }

  // Optional periodic background refresh; completely stopped when disabled.
  Timer {
    id: refreshTimer
    interval: root.refreshMinutes * 60 * 1000
    running: root.backgroundRefresh && root.bar !== null
    repeat: true
    onTriggered: root.refreshDaily(false)
  }

  // Single 30s retry after a failed fetch before waiting for the next cycle.
  Timer {
    id: retryTimer
    interval: 30000
    repeat: false
    onTriggered: {
      if (root._dailyPinned || fetchProc.running) return
      root.loading = true
      fetchProc.running = true
    }
  }

  // Re-check installed state ~5s after an install invocation finishes.
  Timer {
    id: installRecheckTimer
    interval: 5000
    repeat: false
    onTriggered: {
      if (!root._installedPinned) root.checkInstalled()
    }
  }

  WidgetButton {
    id: pillButton
    anchors.fill: parent
    bar: root.bar
    text: root.pillText
    tooltipText: root.safeTooltip
    useActiveColor: false

    onPressed: function(mouseButton) {
      if (mouseButton === Qt.MiddleButton) {
        root.refreshDaily(true)
      } else if (mouseButton === Qt.RightButton) {
        if (root.installed) root.launchGame()
        else root.popupOpen = true
      } else {
        root.popupOpen = !root.popupOpen
      }
    }
  }

  PopupCard {
    id: popup
    anchorItem: root
    bar: root.bar
    owner: root
    open: root.popupOpen
    contentWidth: popup.fittedContentWidth(Style.space(296))
    contentHeight: popup.fittedContentHeight(cardColumn.implicitHeight)

    Column {
      id: cardColumn
      width: parent.width
      spacing: Style.space(10)

      // Header: icon + title + subtle refresh action
      Item {
        width: parent.width
        height: Math.max(titleRow.implicitHeight, refreshBtn.implicitHeight)

        Row {
          id: titleRow
          anchors.left: parent.left
          anchors.verticalCenter: parent.verticalCenter
          spacing: Style.space(8)

          Text {
            textFormat: Text.PlainText
            text: root.barIcon
            color: root.cardAccent
            font.family: root.uiFont
            font.pixelSize: Style.font.icon
            anchors.verticalCenter: parent.verticalCenter
          }

          Text {
            textFormat: Text.PlainText
            text: strings.t("app.title")
            color: root.cardText
            font.family: root.uiFont
            font.pixelSize: Style.font.subtitle
            font.bold: true
            anchors.verticalCenter: parent.verticalCenter
          }
        }

        PanelActionButton {
          id: refreshBtn
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          iconText: root.refreshIcon
          tooltipText: strings.t("action.refresh")
          foreground: root.cardText
          fontFamily: root.uiFont
          enabled: !root.loading
          onClicked: root.refreshDaily(true)
        }
      }

      PanelSeparator {
        foreground: root.cardText
      }

      // Daily track details
      Column {
        width: parent.width
        spacing: Style.space(4)

        Text {
          textFormat: Text.PlainText
          text: strings.t("section.dailyTrack").toUpperCase()
          color: root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.caption
          font.letterSpacing: 0.8
          width: parent.width
          elide: Text.ElideRight
        }

        Text {
          textFormat: Text.PlainText
          text: root.safeDailyName !== ""
            ? root.safeDailyName
            : (root.loading
              ? strings.t("status.loading")
              : (root.noDailyToday ? strings.t("status.noDaily") : strings.t("status.unavailable")))
          color: root.safeDailyName !== "" ? root.cardText : root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.title
          font.bold: root.safeDailyName !== ""
          width: parent.width
          wrapMode: Text.Wrap
          maximumLineCount: 2
          elide: Text.ElideRight
        }

        Text {
          textFormat: Text.PlainText
          visible: root.safeDailyCountry !== ""
          text: root.safeDailyCountry
          color: root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.bodySmall
          width: parent.width
          elide: Text.ElideRight
        }

        Text {
          textFormat: Text.PlainText
          visible: root.fetchFailed && root.safeDailyName !== "" && root.formattedLastUpdated !== ""
          text: strings.t("status.stale").arg(root.formattedLastUpdated)
          color: root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.caption
          width: parent.width
          elide: Text.ElideRight
        }
      }

      // Primary action: Play (installed) or Install + disclosure (not installed)
      Column {
        width: parent.width
        spacing: Style.space(6)

        Button {
          visible: root.installed
          width: parent.width
          iconText: root.playIcon
          text: strings.t("action.play")
          selected: true
          bordered: true
          foreground: root.cardText
          accent: root.cardAccent
          fontFamily: root.uiFont
          onClicked: root.launchGame()
        }

        Button {
          visible: !root.installed
          width: parent.width
          iconText: root.installIcon
          text: root.installing ? strings.t("action.installing") : strings.t("action.install")
          selected: true
          bordered: true
          enabled: !root.installing
          opacity: enabled ? 1.0 : 0.6
          foreground: root.cardText
          accent: root.cardAccent
          fontFamily: root.uiFont
          onClicked: root.installGame()
        }

        Text {
          textFormat: Text.PlainText
          visible: !root.installed
          text: strings.t("install.disclosure")
          color: root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.caption
          width: parent.width
          wrapMode: Text.Wrap
        }
      }

      PanelSeparator {
        foreground: root.cardText
      }

      // Footer: last updated / times note + website link
      Item {
        width: parent.width
        height: Math.max(footerStatus.implicitHeight, websiteBtn.implicitHeight)

        Text {
          id: footerStatus
          textFormat: Text.PlainText
          anchors.left: parent.left
          anchors.right: websiteBtn.left
          anchors.rightMargin: Style.space(8)
          anchors.verticalCenter: parent.verticalCenter
          text: root.formattedLastUpdated !== ""
            ? strings.t("status.updated").arg(root.formattedLastUpdated)
            : strings.t("status.timesInGame")
          color: root.cardMuted
          font.family: root.uiFont
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }

        Button {
          id: websiteBtn
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          iconText: root.externalIcon
          text: strings.t("action.website")
          foreground: root.cardMuted
          accent: root.cardAccent
          fontFamily: root.uiFont
          fontSize: Style.font.caption
          iconSize: Style.font.iconSmall
          horizontalPadding: Style.spacing.md
          verticalPadding: Style.spacing.xs
          onClicked: root.openWebsite()
        }
      }
    }
  }
}
