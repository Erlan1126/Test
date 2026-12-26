// Two things about photos the web app can't do by itself.
// 1. SatelyPhotos.pick({ max }): Apple's own photo picker. It runs outside the app, so the person picks one photo and
//    the app never asks for, or gets, the rest of the library (Apple 5.1.1(iii)). It works even when library access is
//    off. @capacitor/camera's chooseFromGallery asks for the whole library first, so iPhone doesn't use it.
// 2. ProgressPhotos.keepOutOfBackup(): the folder with progress photos is left out of iCloud Backup, so
//    "they stay on this phone" is true.
import Capacitor
import Foundation
import ImageIO
import PhotosUI
import UIKit
import UniformTypeIdentifiers

@objc(SatelyPhotosPlugin)
public class SatelyPhotosPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SatelyPhotosPlugin"
    public let jsName = "SatelyPhotos"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
    ]
    private var waiting: CAPPluginCall?

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.waiting == nil, let screen = self.bridge?.viewController else {
                call.reject("The photo picker is already open")
                return
            }
            self.waiting = call
            var config = PHPickerConfiguration() // no photoLibrary: that is what keeps it permission-free
            config.filter = .images
            config.selectionLimit = 1
            let picker = PHPickerViewController(configuration: config)
            picker.delegate = self
            screen.present(picker, animated: true)
            picker.presentationController?.delegate = self
        }
    }

    /// Hands the answer back once. Main thread only.
    private func finish(_ answer: (CAPPluginCall) -> Void) {
        guard let call = waiting else { return }
        waiting = nil
        answer(call)
    }

    /// Upright JPEG no larger than `max` pixels, read without loading the full photo into memory.
    static func jpeg(at url: URL, max: Int) -> Data? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: max,
        ]
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        return UIImage(cgImage: image).jpegData(compressionQuality: 0.9)
    }
}

extension SatelyPhotosPlugin: PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let item = results.first?.itemProvider else {
            finish { $0.reject("User cancelled") }
            return
        }
        let max = waiting?.getInt("max") ?? 1200
        // The file is only there until this block returns, so it is read inside it.
        item.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
            let data = url.flatMap { Self.jpeg(at: $0, max: max) }
            DispatchQueue.main.async {
                self.finish { call in
                    if let data { call.resolve(["data": data.base64EncodedString()]) } else { call.reject("That photo couldn't be read") }
                }
            }
        }
    }

    /// Swiped down instead of tapping Cancel.
    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        finish { $0.reject("User cancelled") }
    }
}

enum ProgressPhotos {
    /// Same folder the web app writes to: Filesystem directory "DATA" + "photos/". Marking the folder covers every
    /// photo in it, old and new, so nothing has to be moved.
    static func keepOutOfBackup() {
        guard var folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?.appendingPathComponent("photos", isDirectory: true) else { return }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? folder.setResourceValues(values)
    }
}
