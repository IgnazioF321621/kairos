import Foundation
import EventKit

// Legge Calendario e Promemoria del Mac. L'unica modifica che fa è completare (o riaprire)
// un promemoria quando Ignazio spunta l'attività in Kairos.
final class AgendaReader {
    let store = EKEventStore()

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
            for c in store.calendars(for: .event) {
                // Compleanni e calendari in abbonamento (es. festività) partono spenti.
                sources.append(["id": c.calendarIdentifier, "title": c.title, "kind": "cal",
                                "on": c.type != .birthday && c.type != .subscription])
            }
            let found = store.events(matching: store.predicateForEvents(withStart: dayStart, end: dayEnd, calendars: nil))
            for e in found {
                guard let start = e.startDate, let end = e.endDate, let c = e.calendar else { continue }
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
            for r in openList ?? [] {
                guard let c = r.calendar else { continue }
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
            let result = full
            DispatchQueue.main.async { self.finish(result, done) }
        }
    }

    // Completa o riapre il promemoria con questa chiave. Restituisce false se non lo trova o non può salvarlo.
    func setReminder(key: String, done: Bool) -> Bool {
        guard key.hasPrefix("rem:") else { return false }
        var id = String(key.dropFirst(4))
        if let date = id.range(of: #"@\d+-\d+-\d+$"#, options: .regularExpression) { id.removeSubrange(date) }
        let items = store.calendarItems(withExternalIdentifier: id) + [store.calendarItem(withIdentifier: id)].compactMap { $0 }
        let matches = items.compactMap { $0 as? EKReminder }.filter { Self.key($0) == key }
        guard let r = matches.first(where: { $0.isCompleted != done }) else { return !matches.isEmpty }
        r.isCompleted = done
        do { try store.save(r, commit: true); return true } catch { return false }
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
