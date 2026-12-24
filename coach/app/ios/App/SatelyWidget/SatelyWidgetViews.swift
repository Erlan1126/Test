// Goodserving widget views (Design spec 08, new look from sheet 21: the app's sky and sea behind the numbers,
// serif figures). Plain SwiftUI plus WidgetKit's widgetAccentable, so the same file also renders review
// pictures on a Mac. Sizes come from the system: nothing here hard-codes the widget size.
import SwiftUI
import WidgetKit

enum SatelyStyle {
    static func hex(_ v: UInt32, _ alpha: Double = 1) -> Color {
        Color(.sRGB, red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255,
              blue: Double(v & 0xFF) / 255, opacity: alpha)
    }
    static func accent(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? hex(0xF2A65A) : hex(0xA8501F)
    }
    /// The plain card colour of the 1.0 widget. Kept for the tinted and clear Home Screen styles, where
    /// the system drops the scene.
    static func surface(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? hex(0x1E1B18) : Color.white
    }
    /// Text on the scene: the app's ink, never grey.
    static func ink(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? hex(0xF4EEE8) : hex(0x1F1A17)
    }
    static func ink2(_ scheme: ColorScheme) -> Color { ink(scheme).opacity(0.8) }
    static func track(_ scheme: ColorScheme) -> Color {
        Color.white.opacity(scheme == .dark ? 0.16 : 0.55)
    }
    /// Big figures use the system serif (New York), the closest system face to the app's Fraunces.
    static func serif(_ size: CGFloat) -> Font { .system(size: size, weight: .semibold, design: .serif) }
    static func label(_ size: CGFloat, _ weight: Font.Weight = .medium) -> Font { .system(size: size, weight: weight) }
}

/// The app's scene, drawn small: sky, sun with its glow, sea and the sun's light on the water.
struct SatelyScene: View {
    enum Layout { case small, medium, emptySmall, emptyMedium }
    var layout: Layout
    @Environment(\.colorScheme) private var scheme

    private var dark: Bool { scheme == .dark }
    private var horizon: CGFloat { (layout == .small) ? 0.62 : 0.70 }
    private var sunX: CGFloat {
        switch layout {
        case .small: return 0.84
        case .medium: return 0.90
        case .emptySmall, .emptyMedium: return 0.50
        }
    }
    private var sunY: CGFloat {
        switch layout {
        case .small: return 0.53
        case .medium: return 0.20
        case .emptySmall: return 0.36
        case .emptyMedium: return 0.34
        }
    }
    private var sunR: CGFloat {
        switch layout {
        case .small: return 10
        case .medium: return 12
        case .emptySmall: return 15
        case .emptyMedium: return 17
        }
    }
    private var isEmpty: Bool { layout == .emptySmall || layout == .emptyMedium }
    private var sun0: Color { SatelyStyle.hex(dark ? 0xFFE2B0 : 0xFFF1CF) }
    private var sun1: Color { SatelyStyle.hex(dark ? 0xF2A65A : 0xFFC877) }

    private var sky: LinearGradient {
        let stops: [Gradient.Stop] = dark
            ? [.init(color: SatelyStyle.hex(0x203F62), location: 0), .init(color: SatelyStyle.hex(0x1F3C58), location: 0.6),
               .init(color: SatelyStyle.hex(0x2B4A68), location: 1)]
            : [.init(color: SatelyStyle.hex(0x8FBFE5), location: 0), .init(color: SatelyStyle.hex(0xA6CCE9), location: 0.6),
               .init(color: SatelyStyle.hex(0xD9E6EF), location: 1)]
        return LinearGradient(stops: stops, startPoint: .top, endPoint: .bottom)
    }
    /// Behind the medium tile's text the waterline is a soft haze, not a line: a hard horizon through a
    /// sentence reads as a strike-through.
    private var softSea: LinearGradient {
        let stops: [Gradient.Stop] = dark
            ? [.init(color: SatelyStyle.hex(0x2B4A68), location: 0), .init(color: SatelyStyle.hex(0x1B3855), location: 0.3),
               .init(color: SatelyStyle.hex(0x192632), location: 0.6), .init(color: SatelyStyle.hex(0x151F29), location: 1)]
            : [.init(color: SatelyStyle.hex(0xD9E6EF), location: 0), .init(color: SatelyStyle.hex(0xA9C4D9), location: 0.45),
               .init(color: SatelyStyle.hex(0xBDD2E0), location: 1)]
        return LinearGradient(stops: stops, startPoint: .top, endPoint: .bottom)
    }
    private var sea: LinearGradient {
        if layout == .medium { return softSea }
        let stops: [Gradient.Stop] = dark
            ? [.init(color: SatelyStyle.hex(0x1B3855), location: 0), .init(color: SatelyStyle.hex(0x192632), location: 0.25),
               .init(color: SatelyStyle.hex(0x151F29), location: 1)]
            : [.init(color: SatelyStyle.hex(0x81A8C8), location: 0), .init(color: SatelyStyle.hex(0xA9C4D9), location: 0.25),
               .init(color: SatelyStyle.hex(0xBDD2E0), location: 1)]
        return LinearGradient(stops: stops, startPoint: .top, endPoint: .bottom)
    }

    private func glow(_ r: CGFloat) -> some View {
        Circle()
            .fill(RadialGradient(colors: [sun0.opacity(0.55), sun0.opacity(0)], center: .center, startRadius: 0, endRadius: r * 3))
            .frame(width: r * 6, height: r * 6)
    }
    private func disc(_ r: CGFloat) -> some View {
        Circle()
            .fill(RadialGradient(colors: [sun0, sun1], center: UnitPoint(x: 0.42, y: 0.38), startRadius: 0, endRadius: r * 1.4))
            .frame(width: r * 2, height: r * 2)
    }
    /// The sun's light on the water: brightest at the horizon, soft at both sides, gone before the bottom edge.
    private func reflection(width: CGFloat, height: CGFloat) -> some View {
        let peak = sun0.opacity(dark ? 0.26 : 0.5)
        // The medium tile has no hard waterline, so its light fades in as well as out.
        let stops: [Gradient.Stop] = layout == .medium
            ? [.init(color: sun0.opacity(0), location: 0), .init(color: peak, location: 0.35), .init(color: sun0.opacity(0), location: 1)]
            : [.init(color: peak, location: 0), .init(color: sun0.opacity(0), location: 1)]
        return LinearGradient(stops: stops, startPoint: .top, endPoint: .bottom)
            .mask(LinearGradient(colors: [.clear, .white, .clear], startPoint: .leading, endPoint: .trailing))
            .frame(width: width, height: height)
    }
    private func hill(w: CGFloat, h: CGFloat, hz: CGFloat) -> some View {
        Path { p in
            p.move(to: CGPoint(x: 0, y: hz))
            p.addLine(to: CGPoint(x: 0, y: hz - h * 0.025))
            p.addQuadCurve(to: CGPoint(x: w * 0.42, y: hz - h * 0.006), control: CGPoint(x: w * 0.18, y: hz - h * 0.05))
            p.addLine(to: CGPoint(x: w * 0.45, y: hz))
            p.closeSubpath()
        }
        .fill(SatelyStyle.hex(dark ? 0x2A3D52 : 0x86A7C4))
    }
    private func clouds(w: CGFloat, hz: CGFloat) -> some View {
        let tint = dark ? SatelyStyle.hex(0x3A4F66, 0.75) : Color.white.opacity(0.85)
        return ZStack {
            Ellipse().fill(tint).frame(width: w * 0.24, height: hz * 0.07).position(x: w * 0.16, y: hz * 0.72)
            Ellipse().fill(tint).frame(width: w * 0.14, height: hz * 0.08).position(x: w * 0.21, y: hz * 0.69)
            Ellipse().fill(tint).frame(width: w * 0.18, height: hz * 0.044).position(x: w * 0.84, y: hz * 0.62)
        }
    }

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            let hz = h * horizon
            let sun = CGPoint(x: w * sunX, y: h * sunY)
            ZStack {
                sky.frame(width: w, height: hz).position(x: w / 2, y: hz / 2)
                glow(sunR).position(sun)
                disc(sunR).position(sun)
                if layout == .emptyMedium { clouds(w: w, hz: hz) }
                if isEmpty { hill(w: w, h: h, hz: hz) }
                sea.frame(width: w, height: h - hz).position(x: w / 2, y: hz + (h - hz) / 2)
                reflection(width: sunR * (dark ? 4.4 : 3.2), height: (h - hz) * 0.8)
                    .position(x: sun.x, y: hz + (h - hz) * 0.4)
            }
            .frame(width: w, height: h)
            .clipped()
        }
        .accessibilityHidden(true)
    }
}

/// The same ring as Today and the app icon: round caps, starts at 12 o'clock.
struct ProteinRing: View {
    var progress: Double
    var size: CGFloat
    var lineWidth: CGFloat
    @Environment(\.colorScheme) private var scheme

    private var stroke: LinearGradient {
        LinearGradient(colors: [SatelyStyle.hex(0xE9A15B), SatelyStyle.hex(scheme == .dark ? 0xF07F3A : 0xB4521F)],
                       startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    var body: some View {
        ZStack {
            Circle().inset(by: lineWidth / 2).stroke(SatelyStyle.track(scheme), lineWidth: lineWidth)
            if progress > 0 {
                Circle().inset(by: lineWidth / 2).trim(from: 0, to: CGFloat(min(progress, 1)))
                    .stroke(stroke, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .widgetAccentable()
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// Not set up, or the numbers are older than a day: the scene carries the tile, one line says what to do.
struct EmptyWidgetView: View {
    var medium: Bool
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            Text(medium ? "Open Goodserving to start" : "Open Goodserving\nto start")
                .font(SatelyStyle.label(12, .semibold)).foregroundStyle(SatelyStyle.ink(scheme))
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct SmallWidgetView: View {
    let m: WidgetModel
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if !m.ready {
            EmptyWidgetView(medium: false)
        } else {
            VStack(alignment: .leading, spacing: 1) {
                headline
                Spacer(minLength: 0)
                if let line = m.smallDoseLine {
                    Text(line).font(SatelyStyle.label(12, .semibold))
                        .foregroundStyle(SatelyStyle.ink(scheme))
                        .lineLimit(1).minimumScaleFactor(0.8)
                }
                Text("\(m.protein) of \(m.goal) g").font(SatelyStyle.label(12)).monospacedDigit()
                    .foregroundStyle(SatelyStyle.ink2(scheme)).lineLimit(1)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    private var headline: some View {
        HStack(alignment: .center, spacing: 9) {
            ProteinRing(progress: m.progress, size: 50, lineWidth: 7)
            if m.reached {
                Text("Goal\nreached").font(SatelyStyle.serif(18))
                    .foregroundStyle(SatelyStyle.ink(scheme))
                    .lineLimit(2).minimumScaleFactor(0.7).fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(m.left) g").font(SatelyStyle.serif(24))
                        .foregroundStyle(SatelyStyle.ink(scheme))
                        .lineLimit(1).minimumScaleFactor(0.75)
                    Text("to go").font(SatelyStyle.label(13)).foregroundStyle(SatelyStyle.ink2(scheme))
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(m.reached ? "Protein goal reached" : "\(m.left) grams of protein to go")
    }
}

struct MediumWidgetView: View {
    let m: WidgetModel
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if !m.ready {
            EmptyWidgetView(medium: true)
        } else {
            HStack(spacing: 16) {
                left.frame(width: 112)
                right.frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var left: some View {
        VStack(spacing: 6) {
            ZStack {
                // Hole is 88 - 2*10 = 68pt; text stays inside a 50pt box so the
                // "of 110 g" line never touches the stroke where the hole narrows.
                ProteinRing(progress: m.progress, size: 88, lineWidth: 10)
                VStack(spacing: 0) {
                    Text("\(m.protein)").font(SatelyStyle.serif(28))
                        .foregroundStyle(SatelyStyle.ink(scheme))
                        .widgetAccentable().lineLimit(1).minimumScaleFactor(0.6)
                    Text("of \(m.goal) g").font(SatelyStyle.label(10.5)).monospacedDigit()
                        .foregroundStyle(SatelyStyle.ink2(scheme))
                        .lineLimit(1).minimumScaleFactor(0.7)
                }
                .frame(width: 50)
            }
            Text(m.reached ? "Goal reached" : "\(m.left) g to go").font(SatelyStyle.label(12, .semibold)).monospacedDigit()
                .foregroundStyle(SatelyStyle.ink(scheme)).lineLimit(1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(m.protein) of \(m.goal) grams of protein. " + (m.reached ? "Goal reached." : "\(m.left) grams to go."))
    }

    private func eyebrow(_ text: String) -> some View {
        Text(text).font(SatelyStyle.label(12)).foregroundStyle(SatelyStyle.ink2(scheme)).lineLimit(1)
    }
    private func title(_ text: String) -> some View {
        Text(text).font(SatelyStyle.serif(21)).foregroundStyle(SatelyStyle.ink(scheme))
            .lineLimit(1).minimumScaleFactor(0.7)
    }
    private func note(_ text: String) -> some View {
        Text(text).font(SatelyStyle.label(12)).foregroundStyle(SatelyStyle.ink2(scheme))
            .lineLimit(2).minimumScaleFactor(0.8)
    }

    @ViewBuilder private var right: some View {
        VStack(alignment: .leading, spacing: 3) {
            switch m.dose {
            case .shot:
                eyebrow("Next shot")
                title(m.nextLong)
                if m.doseDue {
                    note("Not logged yet")
                } else if let d = m.weekDay {
                    note("Day \(d) of your shot week")
                }
            case .pill:
                eyebrow("Today's pill")
                title(m.doseLogged ? "Taken" : "Due")
            case .none:
                eyebrow("Steady days")
                title("Stay steady")
                note("Protein helps keep muscle")
            }
            if m.gentle {
                Text("Gentle day").font(SatelyStyle.label(12, .semibold))
                    .foregroundStyle(SatelyStyle.ink(scheme)).padding(.top, 3)
            }
        }
    }
}
