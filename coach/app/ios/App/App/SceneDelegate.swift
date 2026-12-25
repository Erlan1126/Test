import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.backgroundColor = SatelyBridgeViewController.warm
        window?.rootViewController = SatelyBridgeViewController()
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

/// The web view and its container use the app's warm background (light #F7F4EF, dark #12100E),
/// so launch never flashes white or black between the splash and the first-launch reveal (spec 19).
/// Capacitor's ios.backgroundColor takes one colour only, so this is set natively.
class SatelyBridgeViewController: CAPBridgeViewController {
    static let warm = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0x12 / 255.0, green: 0x10 / 255.0, blue: 0x0E / 255.0, alpha: 1)
            : UIColor(red: 0xF7 / 255.0, green: 0xF4 / 255.0, blue: 0xEF / 255.0, alpha: 1)
    }

    /// The app's own plugins. They must be registered on the screen that really starts (this one): registered on the
    /// storyboard's screen, the widget never got a number (L93).
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SatelyWidgetPlugin())
        bridge?.registerPluginInstance(SatelyPhotosPlugin())
        bridge?.registerPluginInstance(SatelyPrivatePlugin())
        bridge?.registerPluginInstance(SatelyAgePlugin())
        ProgressPhotos.keepOutOfBackup()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.warm
        webView?.isOpaque = false
        webView?.backgroundColor = Self.warm
        webView?.scrollView.backgroundColor = Self.warm
    }
}
