// Hands Today's numbers to the Home Screen widget (spec 08). The web app calls
// SatelyWidget.update({ snapshot }) after Today renders and SatelyWidget.clear() on sign-out.
// Storage: one keychain item in the access group shared with the widget extension.
import Foundation
import Capacitor
import WidgetKit
import Security

enum SharedKeychain {
    static let service = "com.erlenco.sately.widget"
    static let account = "snapshot"

    private static func base() -> [String: Any] {
        var q: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        if let prefix = Bundle.main.object(forInfoDictionaryKey: "AppIdentifierPrefix") as? String, !prefix.isEmpty {
            q[kSecAttrAccessGroup as String] = prefix + "com.erlenco.sately.shared"
        }
        return q
    }

    static func write(_ data: Data) -> OSStatus {
        let attrs: [String: Any] = [
            kSecValueData as String: data,
            // The widget refreshes at midnight while the phone may be locked.
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock,
        ]
        let status = SecItemUpdate(base() as CFDictionary, attrs as CFDictionary)
        guard status == errSecItemNotFound else { return status }
        let add = base().merging(attrs) { _, new in new }
        return SecItemAdd(add as CFDictionary, nil)
    }

    static func delete() {
        SecItemDelete(base() as CFDictionary)
    }
}

@objc(SatelyWidgetPlugin)
public class SatelyWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SatelyWidgetPlugin"
    public let jsName = "SatelyWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("snapshot"), let data = json.data(using: .utf8),
              (try? JSONSerialization.jsonObject(with: data)) != nil else {
            call.reject("snapshot must be a JSON string")
            return
        }
        let status = SharedKeychain.write(data)
        guard status == errSecSuccess else {
            call.reject("Could not save for the widget (\(status))")
            return
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        SharedKeychain.delete()
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

/// The storyboard's screen. SceneDelegate starts SatelyBridgeViewController itself, so the app's own plugins are
/// registered there; this only keeps the storyboard on the same class.
class MainViewController: SatelyBridgeViewController {}
