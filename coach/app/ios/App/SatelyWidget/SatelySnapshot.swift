// What the app hands the widget (lib.js widgetSnapshot) and what the widget shows for a given moment.
// Foundation only: the same file builds the widget and the picture renderer used for Design review.
import Foundation

struct SatelySnapshot: Codable, Equatable {
    var v: Int
    var day: String
    var proteinG: Int
    var proteinGoalG: Int
    var doseKind: String
    var lastDoseDay: String?
    var nextDoseDay: String?
    var doseLoggedToday: Bool
    var gentle: Bool
    var updatedAt: Double
}

enum DoseKind: Equatable { case shot, pill, none }

/// Everything the views need. Spec 08: never show data older than one day.
struct WidgetModel: Equatable {
    var ready: Bool
    var protein: Int
    var goal: Int
    var dose: DoseKind
    /// Shot day not logged yet, or today's pill not taken.
    var doseDue: Bool
    var doseLogged: Bool
    /// "Today", "Tomorrow", "Thu".
    var nextShort: String
    /// "Today", "Tomorrow", "Thursday".
    var nextLong: String
    /// Day N of the shot week (1...7), when inside a cycle.
    var weekDay: Int?
    var gentle: Bool

    var left: Int { max(0, goal - protein) }
    var progress: Double { goal > 0 ? min(1, Double(protein) / Double(goal)) : 0 }
    var reached: Bool { goal > 0 && protein >= goal }

    static let empty = WidgetModel(ready: false, protein: 0, goal: 0, dose: .none, doseDue: false, doseLogged: false,
                                   nextShort: "", nextLong: "", weekDay: nil, gentle: false)
    static let sample = WidgetModel(ready: true, protein: 52, goal: 110, dose: .shot, doseDue: false, doseLogged: false,
                                    nextShort: "Thu", nextLong: "Thursday", weekDay: 5, gentle: false)
}

enum Days {
    static var calendar: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return c
    }

    private static func formatter(_ format: String) -> DateFormatter {
        let f = DateFormatter()
        f.calendar = calendar
        f.timeZone = .current
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = format
        return f
    }

    /// Local calendar day "yyyy-MM-dd", the same as lib.js localDay().
    static func string(_ date: Date) -> String { formatter("yyyy-MM-dd").string(from: date) }

    /// Noon of that local day, so daylight-saving changes never move it to another day.
    static func date(_ day: String) -> Date? {
        guard let d = formatter("yyyy-MM-dd").date(from: day) else { return nil }
        return calendar.date(byAdding: .hour, value: 12, to: calendar.startOfDay(for: d))
    }

    /// Whole days from a to b (b later = positive).
    static func between(_ a: String, _ b: String) -> Int? {
        guard let x = date(a), let y = date(b) else { return nil }
        return calendar.dateComponents([.day], from: x, to: y).day
    }

    static func weekday(_ day: String, long: Bool) -> String {
        guard let d = date(day) else { return "" }
        let f = formatter(long ? "EEEE" : "EEE")
        f.locale = Locale.current
        return f.string(from: d)
    }
}

extension WidgetModel {
    init(snapshot s: SatelySnapshot?, now: Date) {
        let today = Days.string(now)
        guard let s = s, s.v == 1, let gap = Days.between(s.day, today), gap >= 0, gap <= 1 else {
            self = .empty
            return
        }
        let sameDay = gap == 0
        // A due day that has passed (the app wasn't opened since) shows no dose line: never "Shot today" on another day.
        let overdue = s.nextDoseDay.flatMap { Days.between(today, $0) }.map { $0 < 0 } ?? false
        let kind: DoseKind = s.doseKind == "pill" ? .pill : s.doseKind == "shot" && s.nextDoseDay != nil && !overdue ? .shot : .none
        let logged = sameDay && s.doseLoggedToday
        var due = false, short = "", long = "", week: Int? = nil
        switch kind {
        case .shot:
            let toNext = s.nextDoseDay.flatMap { Days.between(today, $0) } ?? 0
            if toNext <= 0 {
                due = !logged
                short = "Today"; long = "Today"
            } else if toNext == 1 {
                short = "Tomorrow"; long = "Tomorrow"
            } else if let next = s.nextDoseDay {
                short = Days.weekday(next, long: false); long = Days.weekday(next, long: true)
            }
            if toNext > 0, let last = s.lastDoseDay, let since = Days.between(last, today), since >= 0, since < 7 {
                week = since + 1
            }
        case .pill:
            due = !logged
        case .none:
            break
        }
        self.init(ready: true, protein: sameDay ? s.proteinG : 0, goal: s.proteinGoalG, dose: kind, doseDue: due,
                  doseLogged: logged, nextShort: short, nextLong: long, weekDay: week, gentle: sameDay && s.gentle)
    }

    /// Small widget dose line (spec 08): "Shot · Thu", "Shot today", "Pill · taken", "Pill · due".
    var smallDoseLine: String? {
        switch dose {
        case .shot: return doseDue ? "Shot today" : "Shot · \(nextShort)"
        case .pill: return doseLogged ? "Pill · taken" : "Pill · due"
        case .none: return nil
        }
    }
}
