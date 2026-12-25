// Review pictures of the Sately widget for Design (not part of the app). Runs on a Mac in CI:
//   swiftc -parse-as-library ../SatelySnapshot.swift ../SatelyWidgetViews.swift render.swift -o render && ./render out
// It also checks the snapshot-to-widget logic and exits 1 if any check fails.
import SwiftUI
import AppKit

@main
struct Render {
    static var failures = 0

    static func check(_ ok: Bool, _ what: String) {
        print(ok ? "OK   \(what)" : "FAIL \(what)")
        if !ok { failures += 1 }
    }

    static func snap(day: String, protein: Int = 52, goal: Int = 110, kind: String = "shot", last: String? = nil,
                     next: String? = nil, logged: Bool = false, gentle: Bool = false) -> SatelySnapshot {
        SatelySnapshot(v: 1, day: day, proteinG: protein, proteinGoalG: goal, doseKind: kind, lastDoseDay: last,
                       nextDoseDay: next, doseLoggedToday: logged, gentle: gentle, updatedAt: 0)
    }

    static func logicChecks() {
        let now = Date()
        let today = Days.string(now)
        func d(_ n: Int) -> String { Days.string(Days.calendar.date(byAdding: .day, value: n, to: Days.date(today)!)!) }

        let a = WidgetModel(snapshot: snap(day: today, last: d(-4), next: d(3)), now: now)
        check(a.ready && a.weekDay == 5 && !a.doseDue && a.nextShort == Days.weekday(d(3), long: false), "mid-week: day 5, next shot weekday")
        check(a.smallDoseLine == "Shot · \(Days.weekday(d(3), long: false))", "small dose line: Shot · weekday")
        let b = WidgetModel(snapshot: snap(day: today, last: d(-7), next: today), now: now)
        check(b.doseDue && b.smallDoseLine == "Shot today" && b.weekDay == nil, "shot day, not logged: Shot today")
        let c = WidgetModel(snapshot: snap(day: today, last: d(-6), next: d(1)), now: now)
        check(c.nextLong == "Tomorrow" && c.weekDay == 7, "day before the shot: Tomorrow, day 7")
        let o = WidgetModel(snapshot: snap(day: d(-1), last: d(-8), next: d(-1)), now: now)
        check(o.dose == .none && o.smallDoseLine == nil && !o.doseDue, "the day after a missed shot day: no dose line")
        let u = WidgetModel(snapshot: snap(day: today), now: now)
        check(u.dose == .none && u.smallDoseLine == nil, "no shot known: no dose line")
        let y = WidgetModel(snapshot: snap(day: d(-1), protein: 90, last: d(-5), next: d(2), logged: true, gentle: true), now: now)
        check(y.ready && y.protein == 0 && !y.gentle && !y.doseLogged, "after midnight: protein starts at 0, gentle and logged reset")
        let old = WidgetModel(snapshot: snap(day: d(-2)), now: now)
        check(!old.ready, "older than a day: empty state")
        let fut = WidgetModel(snapshot: snap(day: d(1)), now: now)
        check(!fut.ready, "a snapshot from a later day (clock change): empty state")
        check(!WidgetModel(snapshot: nil, now: now).ready, "no snapshot: empty state")
        let p = WidgetModel(snapshot: snap(day: today, kind: "pill", last: today, logged: true), now: now)
        check(p.smallDoseLine == "Pill · taken" && !p.doseDue, "pill taken")
        let p2 = WidgetModel(snapshot: snap(day: today, kind: "pill", last: d(-1)), now: now)
        check(p2.smallDoseLine == "Pill · due" && p2.doseDue, "pill due")
        let n = WidgetModel(snapshot: snap(day: today, kind: "none"), now: now)
        check(n.dose == .none && n.smallDoseLine == nil, "stopped: no dose line")
        let r = WidgetModel(snapshot: snap(day: today, protein: 130, goal: 110, last: d(-2), next: d(5)), now: now)
        check(r.reached && r.left == 0 && r.progress == 1, "goal reached: full ring")
        let json = #"{"v":1,"day":"\#(today)","proteinG":52,"proteinGoalG":110,"doseKind":"shot","lastDoseDay":"\#(d(-4))","nextDoseDay":"\#(d(3))","doseLoggedToday":false,"gentle":false,"updatedAt":1765500000000}"#
        let decoded = try? JSONDecoder().decode(SatelySnapshot.self, from: Data(json.utf8))
        check(decoded?.proteinG == 52 && decoded?.lastDoseDay == d(-4), "decodes the app's JSON (lib.js widgetSnapshot)")
        let nulls = #"{"v":1,"day":"\#(today)","proteinG":0,"proteinGoalG":90,"doseKind":"pill","lastDoseDay":null,"nextDoseDay":null,"doseLoggedToday":false,"gentle":false,"updatedAt":1}"#
        check((try? JSONDecoder().decode(SatelySnapshot.self, from: Data(nulls.utf8))) != nil, "decodes nulls")
    }

    struct Tile: View {
        let model: WidgetModel
        let medium: Bool
        let side: CGFloat
        let dark: Bool
        var body: some View {
            Group {
                if medium { MediumWidgetView(m: model) } else { SmallWidgetView(m: model) }
            }
            .padding(16)
            .frame(width: medium ? side * 2.17 : side, height: side)
            .background(SatelyScene(layout: model.ready ? (medium ? .medium : .small) : (medium ? .emptyMedium : .emptySmall)))
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            .environment(\.colorScheme, dark ? .dark : .light)
        }
    }

    static func sheet(dark: Bool, states: [(String, WidgetModel)]) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            Text(dark ? "Sately widget, dark (iPhone SE 148pt and Pro Max 170pt)" : "Sately widget, light (iPhone SE 148pt and Pro Max 170pt)")
                .font(.system(size: 18, weight: .semibold)).foregroundColor(dark ? .white : .black)
            ForEach(states.indices, id: \.self) { i in
                VStack(alignment: .leading, spacing: 6) {
                    Text(states[i].0).font(.system(size: 13)).foregroundColor(dark ? .white : .black)
                    HStack(alignment: .top, spacing: 18) {
                        Tile(model: states[i].1, medium: false, side: 148, dark: dark)
                        Tile(model: states[i].1, medium: true, side: 148, dark: dark)
                        Tile(model: states[i].1, medium: false, side: 170, dark: dark)
                        Tile(model: states[i].1, medium: true, side: 170, dark: dark)
                    }
                }
            }
        }
        .padding(24)
        .background(dark ? Color(red: 0.11, green: 0.105, blue: 0.10) : Color(red: 0.82, green: 0.80, blue: 0.78))
        .environment(\.colorScheme, dark ? .dark : .light)
    }

    @MainActor static func save<V: View>(_ view: V, _ path: String) {
        let r = ImageRenderer(content: view)
        r.scale = 2
        guard let img = r.nsImage, let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
              let png = rep.representation(using: .png, properties: [:]) else { check(false, "render \(path)"); return }
        try? png.write(to: URL(fileURLWithPath: path))
        print("saved \(path)")
    }

    @MainActor static func main() {
        logicChecks()
        let out = CommandLine.arguments.dropFirst().first ?? "."
        try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
        var s = WidgetModel.sample
        var states: [(String, WidgetModel)] = [("Mid shot week (day 5)", s)]
        s.doseDue = true; s.nextShort = "Today"; s.nextLong = "Today"; s.weekDay = nil; s.protein = 18
        states.append(("Shot day, not logged yet", s))
        var g = WidgetModel.sample; g.protein = 116; g.gentle = true
        states.append(("Goal reached, gentle day", g))
        var p = WidgetModel.sample; p.dose = .pill; p.doseLogged = true; p.weekDay = nil; p.protein = 64; p.goal = 95
        states.append(("Pill, taken", p))
        p.doseLogged = false; p.doseDue = true
        states.append(("Pill, due", p))
        var n = WidgetModel.sample; n.dose = .none; n.weekDay = nil; n.protein = 74; n.goal = 100
        states.append(("Stopped (no dose)", n))
        var big = WidgetModel.sample; big.protein = 8; big.goal = 160; big.nextShort = "Wed"; big.nextLong = "Wednesday"
        states.append(("Long values (160 g goal, Wednesday)", big))
        states.append(("Not set up or older than a day", .empty))
        save(sheet(dark: false, states: states), "\(out)/widget-light.png")
        save(sheet(dark: true, states: states), "\(out)/widget-dark.png")
        if failures > 0 { print("\(failures) check(s) failed"); exit(1) }
        print("All widget checks passed")
    }
}
