// Kairos (prima si chiamava Focus): app personale per Mac, pomodori e piano della giornata.
// Mostra Kairos.html in una finestra nativa, salva i dati in
// ~/Library/Application Support/Kairos/data.json e manda notifiche del Mac.
import Cocoa
import WebKit
import UserNotifications
import EventKit
import ServiceManagement

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate, NSWindowDelegate, NSMenuDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var ticker: Timer?
    var activity: NSObjectProtocol?
    var useSystemNotifications = false
    var statusItem: NSStatusItem!
    var menuState: [String: Any] = [:] // ultimo stato mandato dalla pagina: attività, testo di avvio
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
        if !onlyCopy() { NSApp.terminate(nil); return }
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
        // Solo per la prova automatica su GitHub: scrive un feedback con la foto, come farebbe Ignazio.
        if CommandLine.arguments.contains("--prova-feedback") {
            for (s, js) in [(4.0, "fbBtn.click(); document.querySelector('[data-motivo=idea]').click(); fbTesto.value = 'Prova «feedback»'; fbScatta.click()"), (8.0, "fbSi.click()")] {
                DispatchQueue.main.asyncAfter(deadline: .now() + s) { self.web.evaluateJavaScript(js + "; 0") { _, e in if let e = e { print("feedback:", e); fflush(stdout) } } }
            }
        }
        // Usato solo dalla prova automatica su GitHub: aggiorna subito, senza chiedere.
        if CommandLine.arguments.contains("--prova-aggiornamento") { updater.install { print("aggiornamento:", $0, $1); fflush(stdout) } }
    }

    // ---------- Una sola Kairos aperta ----------
    // Sul Mac possono esserci altre copie con lo stesso codice (la vecchia Focus, un backup). Due copie aperte
    // scriverebbero negli stessi dati: resta la versione più nuova e, a parità, quella aperta per prima.
    static func version(of a: NSRunningApplication) -> String { a.bundleURL.flatMap { Bundle(url: $0) }.map(Updater.version(of:)) ?? "0" }

    func beatenBy(_ other: NSRunningApplication) -> Bool {
        let mine = Updater.version(of: .main), its = Self.version(of: other)
        if Updater.isNewer(its, than: mine) { return true }
        return !Updater.isNewer(mine, than: its) && other.processIdentifier < ProcessInfo.processInfo.processIdentifier
    }

    func onlyCopy() -> Bool {
        let me = ProcessInfo.processInfo.processIdentifier
        let others = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "").filter { $0.processIdentifier != me && !$0.isTerminated }
        if let first = others.first(where: { beatenBy($0) }) { first.activate(options: [.activateIgnoringOtherApps]); return false }
        // Prima di leggere i dati si aspetta che le copie vecchie siano chiuse.
        others.forEach { $0.terminate() }
        let limit = Date().addingTimeInterval(5)
        while others.contains(where: { !$0.isTerminated }) && Date() < limit { RunLoop.current.run(until: Date().addingTimeInterval(0.1)) }
        others.filter { !$0.isTerminated }.forEach { $0.forceTerminate() }
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(otherOpened(_:)), name: NSWorkspace.didLaunchApplicationNotification, object: nil)
        return true
    }

    @objc func otherOpened(_ note: Notification) {
        guard let other = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
              other.bundleIdentifier == Bundle.main.bundleIdentifier,
              other.processIdentifier != ProcessInfo.processInfo.processIdentifier, !beatenBy(other) else { return }
        let path = other.bundleURL?.path ?? "", version = Self.version(of: other)
        NSLog("Altra copia di Kairos chiusa: \(version) \(path)")
        other.terminate()
        if path != Bundle.main.bundleURL.path { call("toast", ["Si era aperta un’altra copia di Kairos, la \(version), e l’ho chiusa. Si trova qui: \(path)"]) }
    }

    @objc func agendaChanged() {
        DispatchQueue.main.async {
            self.changeTimer?.invalidate()
            self.changeTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: false) { [weak self] _ in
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

    func tellFoto(_ jpeg: Data?, _ problem: String) { call("focusFoto", [jpeg?.base64EncodedString() ?? "", problem]) }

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
        } else if type == "menu" {
            menuState = m
        } else if type == "sync" {
            syncAgenda()
        } else if type == "reminder", let key = m["key"] as? String, let done = m["done"] as? Bool {
            agenda.setReminder(key: key, done: done) { [weak self] ok in self?.call("focusReminder", [key, done, ok]) }
        } else if type == "reschedule", let key = m["key"] as? String, let day = m["day"] as? String {
            agenda.moveReminder(key: key, day: day) { [weak self] ok in self?.call("focusRescheduled", [key, m["to"] as? String ?? key, ok]) }
        } else if type == "calendar", let day = m["day"] as? Double, let entries = m["entries"] as? [[String: Any]] {
            let ok = agenda.writeDay(Date(timeIntervalSince1970: day / 1000), entries)
            call("focusCalendar", [ok, agenda.writes])
        } else if type == "login", let on = m["on"] as? Bool {
            UserDefaults.standard.set(true, forKey: "loginChosen")
            setLogin(on)
        } else if type == "loginState" {
            // La prima volta si attiva da sola, come chiesto; poi decide l'interruttore nelle Impostazioni.
            if UserDefaults.standard.bool(forKey: "loginChosen") { tellLogin() }
            else { UserDefaults.standard.set(true, forKey: "loginChosen"); setLogin(true) }
        } else if type == "feedback" {
            call("focusFeedback", [Feedback.save(m)])
        } else if type == "feedbackFoto" {
            web.takeSnapshot(with: nil) { [weak self] image, _ in
                self?.tellFoto(image?.tiffRepresentation.flatMap(Feedback.reduced), "Non sono riuscita a fotografare Kairos: prova con uno screenshot copiato.")
            }
        } else if type == "feedbackIncolla" {
            tellFoto(Feedback.pasted(), "Negli appunti non c’è un’immagine. Copia uno screenshot con Ctrl+Maiusc+Cmd+4 e riprova.")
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
        menu.autoenablesItems = false
        menu.delegate = self
        statusItem.menu = menu
        updateStatus(time: "25:00", mode: "focus", running: false)
    }

    // Il menu si ricostruisce ogni volta che lo apri, con le attività di adesso.
    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        func add(_ title: String, _ what: String, _ id: String = "") -> NSMenuItem {
            let item = NSMenuItem(title: title, action: #selector(menuPick(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = [what, id]
            menu.addItem(item)
            return item
        }
        func label(_ title: String) {
            let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            item.isEnabled = false
            menu.addItem(item)
        }
        // I nomi lunghi non devono allargare il menu a tutto lo schermo.
        func cut(_ s: String) -> String { s.count > 48 ? String(s.prefix(47)) + "…" : s }

        _ = add(cut(menuState["toggle"] as? String ?? "Avvia"), "toggle")
        _ = add("Salta al prossimo intervallo", "skip")
        let tasks = menuState["tasks"] as? [[String: Any]] ?? []
        if !tasks.isEmpty {
            menu.addItem(.separator())
            label(menuState["head"] as? String ?? "Attività")
            for t in tasks {
                guard let id = t["id"] as? String, let name = t["name"] as? String else { continue }
                let item = add(cut(name) + "  (" + (t["count"] as? String ?? "") + ")", "task", id)
                item.state = (t["on"] as? Bool ?? false) ? .on : .off
            }
            let more = menuState["more"] as? Int ?? 0
            if more > 0 { label("Altre \(more) nella finestra") }
            menu.addItem(.separator())
            if let now = tasks.first(where: { $0["on"] as? Bool ?? false }), let id = now["id"] as? String, let name = now["name"] as? String {
                _ = add("Completa: " + cut(name), "done", id)
            }
            _ = add((menuState["off"] as? Bool ?? false) ? "Risistema la giornata (serve)…" : "Risistema la giornata…", "fix")
        }
        menu.addItem(.separator())
        let show = NSMenuItem(title: "Mostra Kairos", action: #selector(showWindow), keyEquivalent: "")
        show.target = self
        menu.addItem(show)
        menu.addItem(withTitle: "Esci da Kairos", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
    }

    @objc func menuPick(_ sender: NSMenuItem) {
        guard let pick = sender.representedObject as? [String], pick.count == 2 else { return }
        if pick[0] == "fix" { showWindow() }
        call("focusMenu", pick)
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
        // Minuti rimanenti anche sull'icona nel Dock (sempre visibile)
        let parts = time.split(separator: ":").compactMap { Int($0) }
        let secs = parts.count == 2 ? parts[0] * 60 + parts[1] : 0
        NSApp.dockTile.badgeLabel = running ? "\((secs + 59) / 60)" : nil
    }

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
