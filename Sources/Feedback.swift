import Cocoa
import ImageIO
import UniformTypeIdentifiers

// I feedback scritti con l'insetto in alto: ognuno è un file a sé in ~/Kairos/feedback, più la schermata se c'è.
// Restano sul Mac. Quando Ignazio dice «controlla i feedback», Claude legge la cartella e sposta quelli sistemati in «fatti».
enum Feedback {
    static let folder = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Kairos/feedback", isDirectory: true)
    static let maxSide = 1600

    // Prima la schermata, poi il testo: chi legge non trova mai il nome di un'immagine che non c'è.
    static func save(_ m: [String: Any]) -> Bool {
        let fm = FileManager.default
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd_HH-mm-ss"
        let base = "feedback-" + f.string(from: Date())
        var stem = base, n = 2
        while fm.fileExists(atPath: folder.appendingPathComponent(stem + ".json").path) { stem = "\(base)-\(n)"; n += 1 }
        var note: [String: Any] = ["data": ISO8601DateFormatter().string(from: Date()), "macOS": ProcessInfo.processInfo.operatingSystemVersionString]
        for k in ["motivo", "testo", "dove", "versione"] { note[k] = m[k] }
        do {
            try fm.createDirectory(at: folder, withIntermediateDirectories: true)
            if let s = m["foto"] as? String {
                guard let image = Data(base64Encoded: s) else { return false }
                try image.write(to: folder.appendingPathComponent(stem + ".jpg"), options: .atomic)
                note["schermata"] = stem + ".jpg"
            }
            try JSONSerialization.data(withJSONObject: note, options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes])
                .write(to: folder.appendingPathComponent(stem + ".json"), options: .atomic)
            return true
        } catch { NSLog("Feedback: \(error)"); return false }
    }

    // L'immagine ridotta (lato lungo al massimo maxSide) in JPEG; nil se non è un'immagine.
    static func reduced(_ data: Data) -> Data? {
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: maxSide]
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        let out = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: 0.75] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? out as Data : nil
    }

    // L'immagine negli appunti. Prima il file: copiando dal Finder, negli appunti c'è anche la sua icona.
    static func pasted() -> Data? {
        let board = NSPasteboard.general
        if let url = NSURL(from: board) as URL?, url.isFileURL { return (try? Data(contentsOf: url)).flatMap(reduced) }
        return (board.data(forType: .png) ?? board.data(forType: .tiff)).flatMap(reduced)
    }
}
