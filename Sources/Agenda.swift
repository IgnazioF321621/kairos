import Foundation
import EventKit

// Legge Calendario e Promemoria del Mac. Modifica solo due cose: completa (o riapre) un promemoria
// quando Ignazio spunta l'attività, e scrive le attività aggiunte a mano nel calendario "Kairos".
final class AgendaReader {
    let store = EKEventStore()
    private var localID: [String: String] = [:] // chiave del promemoria -> identificativo su questo Mac

    // Chiede i permessi (solo la prima volta compare la finestra di macOS) e poi legge la giornata.
    func read(_ done: @escaping (String) -> Void) {
        ask(.event) { calOK in
            self.ask(.reminder) { remOK in
                DispatchQueue.main.async { self.collect(calOK: calOK, remOK: remOK, done: done) }
            }
        }
    }

    private func ask(_ type: EKEntityType, _ next: @escaping (Bool) -> Void) {
        let wasUndecided = EKEventStore.authorizationStatus(for: type) == .notDetermined
        let handler: (Bool, Error?) -> Void = { ok, _ in
            DispatchQueue.main.async {
                if ok && wasUndecided { self.store.reset() }
                next(ok)
            }
        }
        if #available(macOS 14.0, *) {
            if type == .event { store.requestFullAccessToEvents(completion: handler) }
            else { store.requestFullAccessToReminders(completion: handler) }
        } else {
            store.requestAccess(to: type, completion: handler)
        }
    }

    private func collect(calOK: Bool, remOK: Bool, done: @escaping (String) -> Void) {
        let cal = Calendar.current
        let dayStart = cal.startOfDay(for: Date())
        let dayEnd = cal.date(byAdding: .day, value: 1, to: dayStart)!
        var out: [String: Any] = ["day": dayStart.timeIntervalSince1970 * 1000, "calOK": calOK, "remOK": false, "remDenied": !remOK]
        var sources: [[String: Any]] = []
        var events: [[String: Any]] = []

        if calOK {
            let own = ownCalendar()?.calendarIdentifier
            for c in store.calendars(for: .event) where c.calendarIdentifier != own {
                // Compleanni e calendari in abbonamento (es. festività) partono spenti.
                sources.append(["id": c.calendarIdentifier, "title": c.title, "kind": "cal",
                                "on": c.type != .birthday && c.type != .subscription])
            }
            let found = store.events(matching: store.predicateForEvents(withStart: dayStart, end: dayEnd, calendars: nil))
            for e in found {
                guard let start = e.startDate, let end = e.endDate, let c = e.calendar else { continue }
                if c.calendarIdentifier == own || e.notes == Self.mark { continue } // voci scritte da Kairos: non sono impegni nuovi
                if e.status == .canceled { continue }
                if (e.attendees ?? []).contains(where: { $0.isCurrentUser && $0.participantStatus == .declined }) { continue }
                let base: String = e.eventIdentifier ?? e.calendarItemIdentifier
                var key = "cal:" + base
                if e.hasRecurrenceRules || e.isDetached {
                    let occurrence: Date = e.occurrenceDate ?? start
                    key += "@\(Int(occurrence.timeIntervalSince1970))"
                }
                let from = max(start, dayStart), to = min(end, dayEnd)
                events.append(["key": key, "title": e.title ?? "Evento", "cal": c.calendarIdentifier,
                               "allDay": e.isAllDay, "free": e.availability == .free,
                               "from": from.timeIntervalSince1970 * 1000, "to": to.timeIntervalSince1970 * 1000])
            }
        }
        out["events"] = events

        guard remOK else {
            out["sources"] = sources; out["reminders"] = [Any]()
            finish(out, done); return
        }
        for c in store.calendars(for: .reminder) {
            sources.append(["id": c.calendarIdentifier, "title": c.title, "kind": "rem", "on": true])
        }
        out["sources"] = sources
        let partial = out
        let open = store.predicateForIncompleteReminders(withDueDateStarting: nil, ending: nil, calendars: nil)
        store.fetchReminders(matching: open) { openList in
            var reminders: [[String: Any]] = []
            var ids: [String: String] = [:]
            for r in openList ?? [] {
                guard let c = r.calendar else { continue }
                ids[Self.key(r)] = r.calendarItemIdentifier
                var item: [String: Any] = ["key": Self.key(r), "title": r.title ?? "Promemoria", "cal": c.calendarIdentifier,
                                           "priority": r.priority, "recurs": r.hasRecurrenceRules, "notes": String((r.notes ?? "").prefix(500))]
                if let comps = r.dueDateComponents, let due = cal.date(from: comps) {
                    if due >= dayEnd { continue }
                    item["due"] = due.timeIntervalSince1970 * 1000
                    item["timed"] = comps.hour != nil
                }
                reminders.append(item)
            }
            var full = partial
            full["remOK"] = openList != nil
            full["reminders"] = reminders
            let withOpen = full
            let known = ids
            DispatchQueue.main.async { self.localID.merge(known) { $1 } }
            // Completati oggi: servono a contare tra le cose fatte anche quelli spuntati nell'app Promemoria.
            let closed = self.store.predicateForCompletedReminders(withCompletionDateStarting: dayStart, ending: dayEnd, calendars: nil)
            self.store.fetchReminders(matching: closed) { closedList in
                var result = withOpen
                result["done"] = (closedList ?? []).map { r -> [String: Any] in
                    let at: Date = r.completionDate ?? Date()
                    return ["key": Self.key(r), "title": r.title ?? "Promemoria", "at": at.timeIntervalSince1970 * 1000]
                }
                let final = result
                DispatchQueue.main.async { self.finish(final, done) }
            }
        }
    }

    // ---------- Calendario "Kairos" ----------
    static let mark = "Creato da Kairos"

    private func ownCalendar() -> EKCalendar? {
        let all = store.calendars(for: .event)
        if let id = UserDefaults.standard.string(forKey: "calendarID"), let c = all.first(where: { $0.calendarIdentifier == id }) { return c }
        return all.first { $0.title == "Kairos" && $0.allowsContentModifications && $0.type != .subscription }
    }

    // Lo crea accanto al calendario predefinito; se quell'account non lo permette, prova gli altri.
    private func makeCalendar() -> EKCalendar? {
        var places: [EKSource] = []
        if let s = store.defaultCalendarForNewEvents?.source { places.append(s) }
        places += store.sources.filter { $0.sourceType == .calDAV } + store.sources.filter { $0.sourceType == .local }
        for place in places {
            let c = EKCalendar(for: .event, eventStore: store)
            c.title = "Kairos"
            c.cgColor = CGColor(red: 0.85, green: 0.33, blue: 0.31, alpha: 1)
            c.source = place
            if (try? store.saveCalendar(c, commit: true)) != nil {
                UserDefaults.standard.set(c.calendarIdentifier, forKey: "calendarID")
                return c
            }
        }
        return nil
    }

    // Porta le voci di un giorno a coincidere con l'elenco. Tocca solo quelle create da Kairos nel suo calendario.
    func writeDay(_ day: Date, _ entries: [[String: Any]]) -> Bool {
        struct Entry { let title: String; let from: Date; let to: Date }
        var wanted: [Entry] = entries.compactMap {
            guard let title = $0["title"] as? String, let from = $0["from"] as? Double, let to = $0["to"] as? Double, to > from else { return nil }
            return Entry(title: title, from: Date(timeIntervalSince1970: from / 1000), to: Date(timeIntervalSince1970: to / 1000))
        }
        if #available(macOS 14.0, *) {
            guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else { return false }
        } else {
            guard EKEventStore.authorizationStatus(for: .event) == .authorized else { return false }
        }
        guard let calendar = ownCalendar() ?? (wanted.isEmpty ? nil : makeCalendar()) else { return wanted.isEmpty }
        let start = Calendar.current.startOfDay(for: day)
        let end = Calendar.current.date(byAdding: .day, value: 1, to: start)!
        var old = store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: [calendar]))
            .filter { $0.notes == Self.mark && $0.startDate >= start }
        // quelle già giuste restano ferme
        wanted.removeAll { w in
            guard let i = old.firstIndex(where: { $0.title == w.title && $0.startDate == w.from && $0.endDate == w.to }) else { return false }
            old.remove(at: i)
            return true
        }
        do {
            for w in wanted {
                let i = old.firstIndex { $0.title == w.title }
                let e = i.map { old.remove(at: $0) } ?? EKEvent(eventStore: store)
                e.calendar = calendar
                e.title = w.title
                e.startDate = w.from
                e.endDate = w.to
                e.notes = Self.mark
                e.alarms = nil
                e.availability = .free
                try store.save(e, span: .thisEvent, commit: false)
            }
            for e in old { try store.remove(e, span: .thisEvent, commit: false) }
            try store.commit()
            return true
        } catch {
            NSLog("Calendario Kairos: \(error)")
            store.reset()
            return false
        }
    }

    // Completa o riapre il promemoria con questa chiave, senza mai eliminarlo.
    // Risponde false se non lo trova o non può salvarlo.
    func setReminder(key: String, done: Bool, _ reply: @escaping (Bool) -> Void) {
        guard key.hasPrefix("rem:") else { reply(false); return }
        var id = String(key.dropFirst(4))
        if let date = id.range(of: #"@\d+-\d+-\d+$"#, options: .regularExpression) { id.removeSubrange(date) }
        var near: [EKCalendarItem] = []
        if let local = localID[key], let item = store.calendarItem(withIdentifier: local) { near.append(item) }
        near += store.calendarItems(withExternalIdentifier: id)
        let matches = near.compactMap { $0 as? EKReminder }.filter { Self.key($0) == key }
        if !matches.isEmpty { reply(mark(matches, done)); return }
        // Non sempre il Mac lo trova per identificativo: allora si cerca tra tutti i promemoria.
        store.fetchReminders(matching: store.predicateForReminders(in: nil)) { all in
            let found = (all ?? []).filter { Self.key($0) == key }
            DispatchQueue.main.async { reply(!found.isEmpty && self.mark(found, done)) }
        }
    }

    private func mark(_ items: [EKReminder], _ done: Bool) -> Bool {
        guard let r = items.first(where: { $0.isCompleted != done }) else { return true }
        r.isCompleted = done
        do { try store.save(r, commit: true); return true } catch {
            NSLog("Promemoria: \(error)")
            store.reset()
            return false
        }
    }

    // La scadenza fa parte della chiave: un promemoria ripetuto è un'attività nuova ogni volta.
    private static func key(_ r: EKReminder) -> String {
        let external: String? = r.calendarItemExternalIdentifier
        let id: String = external ?? r.calendarItemIdentifier
        guard let d = r.dueDateComponents else { return "rem:" + id }
        return "rem:\(id)@\(d.year ?? 0)-\(d.month ?? 0)-\(d.day ?? 0)"
    }

    private func finish(_ out: [String: Any], _ done: (String) -> Void) {
        guard let data = try? JSONSerialization.data(withJSONObject: out), let json = String(data: data, encoding: .utf8) else { return }
        done(json)
    }
}
