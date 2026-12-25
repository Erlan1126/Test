// What a person logs and says to Coach stays on this phone and out of iCloud Backup (Apple 5.1.3(ii), Dec 24).
// UserDefaults is always part of a backup and can't be left out, so these texts live in files in one folder that is.
import Capacitor
import Foundation

@objc(SatelyPrivatePlugin)
public class SatelyPrivatePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SatelyPrivatePlugin"
    public let jsName = "SatelyPrivate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]

    /// Library/Application Support/private, made and marked on first use.
    static func folder() throws -> URL {
        let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        var folder = base.appendingPathComponent("private", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        return folder
    }

    /// "days:12ab" becomes days_12ab.json. Anything but letters, digits and a dash becomes _, so a key can't leave the folder.
    private func file(_ call: CAPPluginCall) throws -> URL? {
        guard let key = call.getString("key"), !key.isEmpty else { return nil }
        let name = String(key.map { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") ? $0 : "_" })
        return try Self.folder().appendingPathComponent(name + ".json")
    }

    private func run(_ call: CAPPluginCall, _ work: (URL) throws -> [String: Any]) {
        do {
            guard let url = try file(call) else { return call.reject("No key") }
            call.resolve(try work(url))
        } catch {
            call.reject("Private storage: \(error.localizedDescription)")
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        run(call) { url in
            guard FileManager.default.fileExists(atPath: url.path) else { return [:] }
            return ["value": try String(contentsOf: url, encoding: .utf8)]
        }
    }

    /// Atomic: the old text stays whole until the new one is complete.
    @objc func set(_ call: CAPPluginCall) {
        guard let value = call.getString("value") else { return call.reject("No value") }
        run(call) { url in
            try Data(value.utf8).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return [:]
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        run(call) { url in
            if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
            return [:]
        }
    }
}
