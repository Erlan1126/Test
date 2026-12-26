// The Goodserving Home Screen widget (spec 08): protein left today and the next shot.
// The app writes Today's numbers to a keychain item shared with this extension (same team,
// access group com.erlenco.sately.shared); the widget never goes online.
import WidgetKit
import SwiftUI
import Security

enum SharedSnapshot {
    static let service = "com.erlenco.sately.widget"
    static let account = "snapshot"

    static var accessGroup: String? {
        guard let prefix = Bundle.main.object(forInfoDictionaryKey: "AppIdentifierPrefix") as? String, !prefix.isEmpty else { return nil }
        return prefix + "com.erlenco.sately.shared"
    }

    static func read() -> SatelySnapshot? {
        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        if let group = accessGroup { query[kSecAttrAccessGroup as String] = group }
        var out: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(SatelySnapshot.self, from: data)
    }
}

struct SatelyEntry: TimelineEntry {
    let date: Date
    let model: WidgetModel
}

struct SatelyProvider: TimelineProvider {
    func placeholder(in context: Context) -> SatelyEntry {
        SatelyEntry(date: Date(), model: .sample)
    }

    func getSnapshot(in context: Context, completion: @escaping (SatelyEntry) -> Void) {
        let model = WidgetModel(snapshot: SharedSnapshot.read(), now: Date())
        completion(SatelyEntry(date: Date(), model: context.isPreview && !model.ready ? .sample : model))
    }

    /// Now, then midnight (new day: protein starts at 0, dose labels move), then the next midnight.
    /// The app reloads the timeline whenever Today changes.
    func getTimeline(in context: Context, completion: @escaping (Timeline<SatelyEntry>) -> Void) {
        let now = Date()
        let snap = SharedSnapshot.read()
        let cal = Calendar.current
        let midnight = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: now) ?? now)
        let next = cal.date(byAdding: .day, value: 1, to: midnight) ?? midnight
        let entries = [now, midnight, next].map { SatelyEntry(date: $0, model: WidgetModel(snapshot: snap, now: $0)) }
        completion(Timeline(entries: entries, policy: .after(next)))
    }
}

struct SatelyWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    var entry: SatelyEntry

    /// The scene behind the numbers (Design sheet 21). The system drops it in the tinted and clear styles.
    private var sceneLayout: SatelyScene.Layout {
        let medium = family == .systemMedium
        if !entry.model.ready { return medium ? .emptyMedium : .emptySmall }
        return medium ? .medium : .small
    }

    var body: some View {
        Group {
            if family == .systemMedium {
                MediumWidgetView(m: entry.model)
            } else {
                SmallWidgetView(m: entry.model)
            }
        }
        .containerBackground(for: .widget) { SatelyScene(layout: sceneLayout) }
    }
}

@main
struct SatelyWidgetBundle: WidgetBundle {
    var body: some Widget { SatelyWidget() }
}

struct SatelyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SatelyWidget", provider: SatelyProvider()) { entry in
            SatelyWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Goodserving")
        .description("Protein left today and your next shot.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
