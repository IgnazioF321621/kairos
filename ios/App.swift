// Kairos per iPhone e iPad: mostra la stessa pagina del Mac (Kairos.html) con l'aspetto di mobile.css e mobile.js.
// Quando l'app è chiusa iOS la ferma, quindi l'avviso di fine pomodoro si prenota all'avvio del timer.
import UIKit
import WebKit
import UserNotifications
import EventKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = KairosController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

final class KairosController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, UNUserNotificationCenterDelegate {
    private var web: WKWebView!
    private var ticker: Timer?
    private var changeTimer: Timer?
    private var syncing = false
    private let agenda = AgendaReader()
    private let alarms = UNUserNotificationCenter.current()
    // Usato solo dalle prove automatiche su GitHub: niente richiesta per le notifiche, che coprirebbe le schermate.
    private let testing = UserDefaults.standard.bool(forKey: "prova")

    private lazy var dataURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("data.json")
    }()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor { $0.userInterfaceStyle == .dark
            ? UIColor(red: 0.09, green: 0.086, blue: 0.082, alpha: 1) : UIColor(red: 0.965, green: 0.957, blue: 0.945, alpha: 1) }

        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "focus")
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        view.addSubview(web)
        load()

        alarms.delegate = self
        if !testing { alarms.requestAuthorization(options: [.alert, .sound]) { _, _ in } }

        ticker = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.run("window.focusTick && window.focusTick()") }
        RunLoop.main.add(ticker!, forMode: .common)
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(cameBack), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(agendaChanged), name: .EKEventStoreChanged, object: agenda.store)
    }

    // I dati si rileggono a ogni caricamento: iOS può chiudere la pagina in sottofondo e va riaperta com'era.
    private func load() {
        let saved = (try? String(contentsOf: dataURL, encoding: .utf8)) ?? "{}"
        let boot = "window.FocusHost = { data: \(json([saved]))[0], name: '', post: m => window.webkit.messageHandlers.focus.postMessage(m) };"
            + "window.KairosTab = \(json([UserDefaults.standard.string(forKey: "scheda") ?? "oggi"]))[0];"
            + "window.KairosCSS = \(json([resource("mobile", "css")]))[0];"
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        scripts.addUserScript(WKUserScript(source: resource("mobile", "js"), injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        guard let page = Bundle.main.url(forResource: "Kairos", withExtension: "html") else { return }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    private func resource(_ name: String, _ ext: String) -> String {
        guard let url = Bundle.main.url(forResource: name, withExtension: ext) else { return "" }
        return (try? String(contentsOf: url, encoding: .utf8)) ?? ""
    }

    private func json(_ value: [Any]) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: value) else { return "[]" }
        return String(data: d, encoding: .utf8) ?? "[]"
    }

    private func run(_ js: String) { web.evaluateJavaScript(js, completionHandler: nil) }
    private func call(_ function: String, _ args: [Any]) { run("window.\(function) && window.\(function)(...\(json(args)))") }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    @objc private func cameBack() {
        run("window.focusTick && window.focusTick(); window.focusAgendaChanged && window.focusAgendaChanged()")
    }

    @objc private func agendaChanged() {
        DispatchQueue.main.async {
            self.changeTimer?.invalidate()
            self.changeTimer = Timer.scheduledTimer(withTimeInterval: 5, repeats: false) { [weak self] _ in
                self?.run("window.focusAgendaChanged && window.focusAgendaChanged()")
            }
        }
    }

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let type = m["type"] as? String else { return }
        if type == "save", let data = m["data"] as? String {
            try? data.write(to: dataURL, atomically: true, encoding: .utf8)
        } else if type == "sync" {
            if syncing { return }
            syncing = true
            agenda.read { [weak self] result in
                self?.syncing = false
                self?.run("window.focusSync && window.focusSync(\(result))")
            }
        } else if type == "reminder", let key = m["key"] as? String, let done = m["done"] as? Bool {
            agenda.setReminder(key: key, done: done) { [weak self] ok in self?.call("focusReminder", [key, done, ok]) }
        } else if type == "privacy" {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        } else if type == "notify" {
            notify(id: UUID().uuidString, title: m["title"] as? String ?? "Kairos", body: m["body"] as? String ?? "", after: nil)
        } else if type == "alarm" {
            setAlarm(m)
        }
    }

    // Avviso di fine intervallo. "keep" vale quando l'intervallo è finito da solo: l'avviso sta suonando e non va tolto.
    private func setAlarm(_ m: [String: Any]) {
        if m["keep"] as? Bool != true, let old = UserDefaults.standard.string(forKey: "alarm") {
            alarms.removePendingNotificationRequests(withIdentifiers: [old])
        }
        guard let at = m["at"] as? Double else { return }
        let wait = at / 1000 - Date().timeIntervalSince1970
        guard wait > 0 else { return }
        let id = "timer-\(Int(at))"
        UserDefaults.standard.set(id, forKey: "alarm")
        notify(id: id, title: m["title"] as? String ?? "Kairos", body: m["body"] as? String ?? "", after: wait)
    }

    private func notify(id: String, title: String, body: String, after: TimeInterval?) {
        let c = UNMutableNotificationContent()
        c.title = title
        c.body = body
        c.sound = .default
        let trigger = after.map { UNTimeIntervalNotificationTrigger(timeInterval: $0, repeats: false) }
        alarms.add(UNNotificationRequest(identifier: id, content: c, trigger: trigger))
    }

    // Con Kairos aperta il suono lo fa già la pagina: qui basta il riquadro.
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list])
    }
}
