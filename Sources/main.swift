// Kairos (prima si chiamava Focus): app personale per Mac, pomodori e piano della giornata.
// Mostra Kairos.html in una finestra nativa, salva i dati in
// ~/Library/Application Support/Kairos/data.json e manda notifiche del Mac.
import Cocoa
import WebKit
import UserNotifications
import EventKit
import ServiceManagement

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate, NSWindowDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var ticker: Timer?
    var activity: NSObjectProtocol?
    var useSystemNotifications = false
    var statusItem: NSStatusItem!
    var toggleItem: NSMenuItem!
    let agenda = AgendaReader()
    let updater = Updater()
    var syncing = false
    var changeTimer: Timer?

    lazy var dataURL: URL = {
        let fm = FileManager.default
        let base = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("Kairos", isDirectory: true)
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let file = dir.appendingPathComponent("data.json")
        // Prima volta con il nome nuovo: porta qui attività e statistiche di Focus (l'originale resta dov'è).
        let old = base.appendingPathComponent("Focus/data.json")
        if !fm.fileExists(atPath: file.path), fm.fileExists(atPath: old.path) { try? fm.copyItem(at: old, to: file) }
        return file
    }()

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()
        buildStatusItem()
        // Evita che il Mac "addormenti" l'app mentre il timer corre.
        activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: "Timer Pomodoro")

        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { ok, _ in
            DispatchQueue.main.async { self.useSystemNotifications = ok }
        }

        let saved = (try? String(contentsOf: dataURL, encoding: .utf8)) ?? "{}"
        let savedJS = String(data: try! JSONSerialization.data(withJSONObject: [saved], options: .fragmentsAllowed), encoding: .utf8)!
        let first = NSFullUserName().split(separator: " ").first.map(String.init) ?? ""
        let nameJS = String(data: try! JSONSerialization.data(withJSONObject: [first]), encoding: .utf8)!
        let boot = """
        window.FocusHost = { data: \(savedJS)[0], name: \(nameJS)[0], post: function(m){ window.webkit.messageHandlers.focus.postMessage(m); } };
        """
        let config = WKWebViewConfiguration()
        config.userContentController.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(self, name: "focus")
        config.mediaTypesRequiringUserActionForPlayback = []

        web = WKWebView(frame: .zero, configuration: config)
        web.setValue(false, forKey: "drawsBackground")

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1040, height: 860),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: false)
        window.title = "Kairos"
        window.minSize = NSSize(width: 420, height: 560)
        window.contentView = web
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.setFrameAutosaveName("FocusMain")
        if !window.setFrameUsingName("FocusMain") { window.center() }
        window.makeKeyAndOrderFront(nil)

        if let url = Bundle.main.url(forResource: "Kairos", withExtension: "html") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        // Il ritmo del timer lo dà l'app, così resta preciso anche con la finestra nascosta.
        ticker = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            self?.web.evaluateJavaScript("window.focusTick && window.focusTick()", completionHandler: nil)
        }
        RunLoop.main.add(ticker!, forMode: .common)
        // Se cambi qualcosa in Calendario o Promemoria, Kairos si aggiorna dopo pochi secondi.
        NotificationCenter.default.addObserver(self, selector: #selector(agendaChanged), name: .EKEventStoreChanged, object: agenda.store)
        NSApp.activate(ignoringOtherApps: true)
        // Usato solo dalla prova automatica su GitHub: aggiorna subito, senza chiedere.
        if CommandLine.arguments.contains("--prova-aggiornamento") { updater.install { print("aggiornamento:", $0, $1); fflush(stdout) } }
    }

    @objc func agendaChanged() {
        DispatchQueue.main.async {
            self.changeTimer?.invalidate()
            self.changeTimer = Timer.scheduledTimer(withTimeInterval: 5, repeats: false) { [weak self] _ in
                self?.web.evaluateJavaScript("window.focusAgendaChanged && window.focusAgendaChanged()", completionHandler: nil)
            }
        }
    }

    func syncAgenda() {
        if syncing { return }
        syncing = true
        agenda.read { [weak self] json in
            guard let self = self else { return }
            self.syncing = false
            self.web.evaluateJavaScript("window.focusSync && window.focusSync(\(json))", completionHandler: nil)
        }
    }

    // Stato dell'aggiornamento per la pagina: "available", "latest", "working" oppure "failed".
    func tellUpdate(_ state: String, _ text: String) {
        call("focusUpdate", [state, text])
    }

    func call(_ function: String, _ args: [Any]) {
        guard let d = try? JSONSerialization.data(withJSONObject: args), let json = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.\(function) && window.\(function)(...\(json))", completionHandler: nil)
    }

    // Apertura automatica all'accensione del Mac
    func setLogin(_ on: Bool) {
        do { if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } } catch { NSLog("Apertura automatica: \(error)") }
        tellLogin()
    }

    func tellLogin() {
        let status = SMAppService.mainApp.status
        call("focusLogin", [status == .enabled ? "on" : status == .requiresApproval ? "approve" : "off"])
    }

    // Chiudere la finestra non ferma il timer: l'app resta nel Dock.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        window.makeKeyAndOrderFront(nil); return true
    }

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let type = m["type"] as? String else { return }
        if type == "save", let data = m["data"] as? String {
            try? data.write(to: dataURL, atomically: true, encoding: .utf8)
        } else if type == "status" {
            updateStatus(time: m["time"] as? String ?? "", mode: m["mode"] as? String ?? "focus", running: m["running"] as? Bool ?? false)
        } else if type == "sync" {
            syncAgenda()
        } else if type == "reminder", let key = m["key"] as? String, let done = m["done"] as? Bool {
            let ok = agenda.setReminder(key: key, done: done)
            call("focusReminder", [key, done, ok])
        } else if type == "login", let on = m["on"] as? Bool {
            UserDefaults.standard.set(true, forKey: "loginChosen")
            setLogin(on)
        } else if type == "loginState" {
            // La prima volta si attiva da sola, come chiesto; poi decide l'interruttore nelle Impostazioni.
            if UserDefaults.standard.bool(forKey: "loginChosen") { tellLogin() }
            else { UserDefaults.standard.set(true, forKey: "loginChosen"); setLogin(true) }
        } else if type == "loginSettings" {
            SMAppService.openSystemSettingsLoginItems()
        } else if type == "checkUpdate" {
            updater.check { [weak self] in self?.tellUpdate($0, $1) }
        } else if type == "installUpdate" {
            updater.install { [weak self] in self?.tellUpdate($0, $1) }
        } else if type == "privacy" {
            let pane = (m["what"] as? String) == "rem" ? "Privacy_Reminders" : "Privacy_Calendars"
            if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?" + pane) { NSWorkspace.shared.open(url) }
        } else if type == "notify" {
            notify(title: m["title"] as? String ?? "Kairos", body: m["body"] as? String ?? "")
        }
    }

    func notify(title: String, body: String) {
        if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
        if useSystemNotifications {
            let c = UNMutableNotificationContent()
            c.title = title; c.body = body
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: nil))
        } else {
            // Ripiego se le notifiche dell'app non sono permesse.
            let esc = { (s: String) in s.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\"") }
            NSAppleScript(source: "display notification \"\(esc(body))\" with title \"\(esc(title))\"")?.executeAndReturnError(nil)
        }
    }

    // Mostra la notifica anche quando l'app è in primo piano.
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list])
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        NSApp.activate(ignoringOtherApps: true); window.makeKeyAndOrderFront(nil); done()
    }

    // ---------- Timer nella barra dei menu in alto ----------
    func buildStatusItem() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.autosaveName = "FocusTimer"
        statusItem.isVisible = true
        statusItem.button?.imagePosition = .imageLeading
        let menu = NSMenu()
        toggleItem = menu.addItem(withTitle: "Avvia", action: #selector(toggleTimer), keyEquivalent: "")
        menu.addItem(withTitle: "Salta al prossimo intervallo", action: #selector(skipTimer), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: "Mostra Kairos", action: #selector(showWindow), keyEquivalent: "")
        menu.addItem(withTitle: "Esci da Kairos", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
        for item in menu.items where item.action != #selector(NSApplication.terminate(_:)) { item.target = self }
        statusItem.menu = menu
        updateStatus(time: "25:00", mode: "focus", running: false)
    }

    func updateStatus(time: String, mode: String, running: Bool) {
        guard let button = statusItem?.button else { return }
        let symbol = !running ? "pause.circle" : (mode == "focus" ? "scope" : "cup.and.saucer")
        let img = NSImage(systemSymbolName: symbol, accessibilityDescription: "Kairos")
        img?.isTemplate = true
        button.image = img
        // Stesso colore delle altre icone della barra (si adatta a sfondo chiaro, scuro o colorato)
        button.contentTintColor = nil
        button.attributedTitle = NSAttributedString(string: " " + time, attributes: [
            .font: NSFont.monospacedDigitSystemFont(ofSize: NSFont.systemFontSize, weight: .medium)
        ])
        toggleItem?.title = running ? "Metti in pausa" : "Avvia"
        // Minuti rimanenti anche sull'icona nel Dock (sempre visibile)
        let parts = time.split(separator: ":").compactMap { Int($0) }
        let secs = parts.count == 2 ? parts[0] * 60 + parts[1] : 0
        NSApp.dockTile.badgeLabel = running ? "\((secs + 59) / 60)" : nil
    }

    @objc func toggleTimer() { web.evaluateJavaScript("document.getElementById('startBtn').click()", completionHandler: nil) }
    @objc func skipTimer() { web.evaluateJavaScript("document.getElementById('skipBtn').click()", completionHandler: nil) }
    @objc func showWindow() { NSApp.activate(ignoringOtherApps: true); window.makeKeyAndOrderFront(nil) }

    func buildMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let app = NSMenu()
        app.addItem(withTitle: "Informazioni su Kairos", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "Nascondi Kairos", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Esci da Kairos", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = app

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Modifica")
        edit.addItem(withTitle: "Annulla", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Ripeti", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Taglia", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copia", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Incolla", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Seleziona tutto", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit

        let winItem = NSMenuItem(); main.addItem(winItem)
        let win = NSMenu(title: "Finestra")
        win.addItem(withTitle: "Chiudi finestra", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        win.addItem(withTitle: "Riduci a icona", action: #selector(NSWindow.miniaturize(_:)), keyEquivalent: "m")
        winItem.submenu = win
        NSApp.windowsMenu = win
        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
