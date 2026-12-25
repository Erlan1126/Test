// Some US states make apps ask the phone for the person's age range (California from January 1, 2027, Texas already).
// SatelyAge.check() asks only when iOS says a law here requires it. It answers with one word and nothing else:
//   "notRequired"  no law asks for it here
//   "adult"        18 or older
//   "minor"        under 18
//   "none"         no answer: declined, not available, an error, or an older iPhone
// The age range itself never leaves this file: it isn't saved, logged or handed to the app's own code.
import Capacitor
import UIKit
// The law check (requiredRegulatoryFeatures) came with the iOS 26.4 SDK, Swift 6.3. Older Xcodes, used only by some free
// checks, leave this out. The paid build refuses to start without it (scripts/ci-signing.py).
#if canImport(DeclaredAgeRange) && compiler(>=6.3)
import DeclaredAgeRange
#endif

@objc(SatelyAgePlugin)
public class SatelyAgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SatelyAgePlugin"
    public let jsName = "SatelyAge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
    ]

    @objc func check(_ call: CAPPluginCall) {
        #if canImport(DeclaredAgeRange) && compiler(>=6.3)
        if #available(iOS 26.2, *) {
            Task { @MainActor in
                guard let screen = self.bridge?.viewController else { return call.resolve(["answer": "none"]) }
                call.resolve(["answer": await Self.ask(on: screen)])
            }
            return
        }
        #endif
        call.resolve(["answer": "none"])
    }

    #if canImport(DeclaredAgeRange) && compiler(>=6.3)
    @available(iOS 26.2, *)
    @MainActor
    private static func ask(on screen: UIViewController) async -> String {
        let ages = AgeRangeService.shared
        do {
            guard try await ages.isEligibleForAgeFeatures else { return "notRequired" }
            if #available(iOS 26.4, *) {
                let laws = try await ages.requiredRegulatoryFeatures
                guard laws.contains(.declaredAgeRangeRequired) else { return "notRequired" }
            }
            switch try await ages.requestAgeRange(ageGates: 18, in: screen) {
            case .sharing(let range):
                if let from = range.lowerBound, from >= 18 { return "adult" }
                if let to = range.upperBound, to <= 18 { return "minor" }
                return "none" // a range on both sides of 18 says nothing: never guess
            case .declinedSharing:
                return "none"
            @unknown default:
                return "none"
            }
        } catch {
            return "none"
        }
    }
    #endif
}
