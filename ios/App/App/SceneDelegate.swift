import UIKit
import Capacitor
import Security

// Keeps a copy of the player's progress in the keychain, which today outlives a deleted app.
// Two copies: one on this phone, and one that iCloud Keychain carries to the player's next phone if they use it.
// No account, no server, no new permission; the game checks what it gets back (keepBack in echo/save.js).
@objc(LumenKeepPlugin)
class LumenKeepPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "LumenKeepPlugin"
    let jsName = "LumenKeep"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "put", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "drop", returnType: CAPPluginReturnPromise)
    ]
    private let queue = DispatchQueue(label: "lumen.keep")

    private func item(_ synced: Bool) -> [String: Any] {
        return [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "lumen-rush-progress",
            kSecAttrAccount as String: "city",
            kSecAttrSynchronizable as String: synced ? kCFBooleanTrue! : kCFBooleanFalse!
        ]
    }

    @objc func put(_ call: CAPPluginCall) {
        guard let text = call.getString("text"), let data = text.data(using: .utf8), data.count < 200_000 else { call.reject("nothing to keep"); return }
        queue.async {
            var kept = 0
            for synced in [false, true] {
                let query = self.item(synced)
                var status = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
                if status == errSecItemNotFound {
                    var fresh = query
                    fresh[kSecValueData as String] = data
                    fresh[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
                    status = SecItemAdd(fresh as CFDictionary, nil)
                }
                if status == errSecSuccess { kept += 1 }
            }
            call.resolve(["kept": kept])
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        queue.async {
            var copies: [String] = []
            for synced in [false, true] {
                var query = self.item(synced)
                query[kSecReturnData as String] = kCFBooleanTrue!
                query[kSecMatchLimit as String] = kSecMatchLimitOne
                var found: AnyObject?
                if SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data, let text = String(data: data, encoding: .utf8) { copies.append(text) }
            }
            call.resolve(["copies": copies])
        }
    }

    @objc func drop(_ call: CAPPluginCall) {
        queue.async {
            for synced in [false, true] { SecItemDelete(self.item(synced) as CFDictionary) }
            call.resolve()
        }
    }
}

class LumenViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LumenKeepPlugin())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = LumenViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
