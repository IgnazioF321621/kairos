import Cocoa

// Aggiornamento dall'interno dell'app, come in Neatnik: guarda l'ultima versione su GitHub,
// la scarica, controlla che sia davvero Kairos e più nuova, la mette al posto di questa e riapre.
final class Updater {
    typealias Report = (String, String) -> Void

    static let latestAPI = URL(string: "https://api.github.com/repos/IgnazioF321621/kairos/releases/latest")!
    static let zipURL = URL(string: "https://github.com/IgnazioF321621/kairos/releases/latest/download/Kairos.zip")!
    struct Failure: Error { let text: String }
    private var working = false

    static func version(of bundle: Bundle) -> String { bundle.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0" }

    // "2.1.10" è più nuova di "2.1.9".
    static func isNewer(_ a: String, than b: String) -> Bool { a.compare(b, options: .numeric) == .orderedDescending }

    func check(_ report: @escaping Report) {
        if working { return }
        var req = URLRequest(url: Self.latestAPI, cachePolicy: .reloadIgnoringLocalCacheData)
        req.setValue("Kairos", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: req) { data, _, _ in
            let obj = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            let tag = (obj?["tag_name"] as? String).map { $0.hasPrefix("v") ? String($0.dropFirst()) : $0 }
            DispatchQueue.main.async {
                guard let v = tag else { report("failed", "Non riesco a controllare gli aggiornamenti. Verifica la connessione e riprova."); return }
                if Self.isNewer(v, than: Self.version(of: .main)) { report("available", v) } else { report("latest", v) }
            }
        }.resume()
    }

    func install(_ report: @escaping Report) {
        if working { return }
        working = true
        report("working", "")
        URLSession.shared.downloadTask(with: Self.zipURL) { file, response, error in
            let result = Result { () throws -> URL in
                guard let file = file, (response as? HTTPURLResponse)?.statusCode == 200 else { throw Failure(text: "Il download non è riuscito. Verifica la connessione e riprova.") }
                return try Self.replaceApp(with: file)
            }
            DispatchQueue.main.async {
                self.working = false
                switch result {
                case .success(let app): Self.relaunch(app)
                case .failure(let e): report("failed", (e as? Failure)?.text ?? "Aggiornamento non riuscito: \(e.localizedDescription)")
                }
            }
        }.resume()
    }

    private static func replaceApp(with download: URL) throws -> URL {
        let fm = FileManager.default
        let current = Bundle.main.bundleURL
        if current.path.contains("/AppTranslocation/") { throw Failure(text: "Sposta Kairos nella cartella Applicazioni, riaprila e riprova.") }
        // Stesso disco dell'app: lo scambio finale è immediato.
        let work = try fm.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: current, create: true)
        defer { try? fm.removeItem(at: work) }
        guard run("/usr/bin/ditto", ["-x", "-k", download.path, work.path]) else { throw Failure(text: "Il file scaricato è danneggiato. Riprova.") }
        let fresh = work.appendingPathComponent("Kairos.app", isDirectory: true)
        guard let b = Bundle(url: fresh), b.bundleIdentifier == Bundle.main.bundleIdentifier else { throw Failure(text: "Il file scaricato non è Kairos: non lo installo.") }
        guard isNewer(version(of: b), than: version(of: .main)) else { throw Failure(text: "Hai già l'ultima versione.") }
        guard run("/usr/bin/codesign", ["--verify", "--deep", "--strict", fresh.path]) else { throw Failure(text: "La nuova versione è incompleta: non la installo.") }
        _ = run("/usr/bin/xattr", ["-dr", "com.apple.quarantine", fresh.path])
        // Se lo scambio non riesce, la versione attuale resta al suo posto.
        _ = try fm.replaceItemAt(current, withItemAt: fresh)
        return current
    }

    private static func run(_ tool: String, _ args: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: tool)
        p.arguments = args
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        do { try p.run() } catch { return false }
        p.waitUntilExit()
        return p.terminationStatus == 0
    }

    private static func relaunch(_ app: URL) {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/sh")
        // Aspetta che questa copia sia davvero chiusa prima di aprire la nuova.
        p.arguments = ["-c", "while kill -0 \(ProcessInfo.processInfo.processIdentifier) 2>/dev/null; do sleep 0.3; done; /usr/bin/open \"$0\"", app.path]
        try? p.run()
        NSApp.terminate(nil)
    }
}
