// Prints the words in a picture, one line each. The Home Screen lists a widget only as a button with the app's name,
// so its text can't be read any other way (Dec 25).
import Foundation
import Vision
let r = VNRecognizeTextRequest()
r.recognitionLevel = .accurate
r.usesLanguageCorrection = false
do {
    try VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1]), options: [:]).perform([r])
} catch {
    FileHandle.standardError.write("can't read the picture: \(error)\n".data(using: .utf8)!)
    exit(1)
}
for o in r.results ?? [] { if let t = o.topCandidates(1).first { print(t.string) } }
