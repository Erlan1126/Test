// Sately widget views (Design spec 08). Plain SwiftUI, SwiftUI plus WidgetKit's widgetAccentable, so the same file also
// renders review pictures on a Mac. Sizes come from the system: nothing here hard-codes the widget size.
import SwiftUI
import WidgetKit

enum SatelyStyle {
    static func accent(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0x4C / 255, green: 0xC3 / 255, blue: 0x8A / 255)
                        : Color(red: 0x1A / 255, green: 0x6B / 255, blue: 0x4C / 255)
    }
    static func surface(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0x1C / 255, green: 0x1C / 255, blue: 0x1E / 255) : Color.white
    }
}

/// The same ring as Today and the app icon: round caps, starts at 12 o'clock.
struct ProteinRing: View {
    var progress: Double
    var size: CGFloat
    var lineWidth: CGFloat
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        ZStack {
            Circle().inset(by: lineWidth / 2).stroke(Color.secondary.opacity(0.18), lineWidth: lineWidth)
            Circle().inset(by: lineWidth / 2).trim(from: 0, to: CGFloat(progress))
                .stroke(SatelyStyle.accent(scheme), style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

struct EmptyWidgetView: View {
    var ringSize: CGFloat
    var lineWidth: CGFloat
    var body: some View {
        VStack(spacing: 10) {
            ProteinRing(progress: 0, size: ringSize, lineWidth: lineWidth)
            Text("Open Sately to start").font(.system(size: 13)).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct SmallWidgetView: View {
    let m: WidgetModel
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if !m.ready {
            EmptyWidgetView(ringSize: 44, lineWidth: 6)
        } else if m.dose == .none {
            VStack(spacing: 8) {
                headline
                totals
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            VStack(alignment: .leading, spacing: 2) {
                headline
                Spacer(minLength: 0)
                if let line = m.smallDoseLine {
                    Text(line).font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(m.doseDue ? SatelyStyle.accent(scheme) : Color.primary)
                        .lineLimit(1).minimumScaleFactor(0.8)
                }
                totals
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    private var headline: some View {
        HStack(alignment: .center, spacing: 10) {
            ProteinRing(progress: m.progress, size: 44, lineWidth: 6)
            if m.reached {
                Text("Goal reached").font(.system(size: 17, weight: .semibold))
                    .lineLimit(2).minimumScaleFactor(0.8)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(m.left) g").font(.system(size: 28, weight: .bold)).monospacedDigit()
                        .foregroundStyle(SatelyStyle.accent(scheme)).widgetAccentable()
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text("to go").font(.system(size: 13)).foregroundStyle(.secondary)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(m.reached ? "Protein goal reached" : "\(m.left) grams of protein to go")
    }

    private var totals: some View {
        Text("\(m.protein) of \(m.goal) g").font(.system(size: 13)).monospacedDigit().foregroundStyle(.secondary).lineLimit(1)
    }
}

struct MediumWidgetView: View {
    let m: WidgetModel
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if !m.ready {
            EmptyWidgetView(ringSize: 64, lineWidth: 9)
        } else {
            HStack(spacing: 16) {
                left.frame(maxWidth: .infinity)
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
                VStack(spacing: -1) {
                    Text("\(m.protein)").font(.system(size: 30, weight: .bold)).monospacedDigit()
                        .widgetAccentable().lineLimit(1).minimumScaleFactor(0.6)
                    Text("of \(m.goal) g").font(.system(size: 11)).monospacedDigit().foregroundStyle(.secondary)
                        .lineLimit(1).minimumScaleFactor(0.7)
                }
                .frame(width: 50)
            }
            Text(m.reached ? "Goal reached" : "\(m.left) g to go").font(.system(size: 15, weight: .medium)).monospacedDigit().lineLimit(1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(m.protein) of \(m.goal) grams of protein. " + (m.reached ? "Goal reached." : "\(m.left) grams to go."))
    }

    @ViewBuilder private var right: some View {
        VStack(alignment: .leading, spacing: 2) {
            switch m.dose {
            case .shot:
                Text("Next shot").font(.system(size: 13)).foregroundStyle(.secondary)
                Text(m.nextLong).font(.system(size: 20, weight: .bold))
                    .foregroundStyle(m.doseDue ? SatelyStyle.accent(scheme) : Color.primary).lineLimit(1).minimumScaleFactor(0.7)
                if m.doseDue {
                    Text("Not logged yet").font(.system(size: 13)).foregroundStyle(.secondary)
                } else if let d = m.weekDay {
                    Text("Day \(d) of your shot week").font(.system(size: 13)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
                }
            case .pill:
                Text("Today's pill").font(.system(size: 13)).foregroundStyle(.secondary)
                Text(m.doseLogged ? "Taken" : "Due").font(.system(size: 20, weight: .bold))
                    .foregroundStyle(m.doseDue ? SatelyStyle.accent(scheme) : Color.primary)
            case .none:
                Text("Keep it off").font(.system(size: 20, weight: .bold))
                Text("Protein protects your muscle").font(.system(size: 13)).foregroundStyle(.secondary).lineLimit(2)
            }
            if m.gentle {
                Rectangle().fill(Color.secondary.opacity(0.35)).frame(height: 0.5).padding(.vertical, 6)
                Text("Gentle day").font(.system(size: 13, weight: .medium)).foregroundStyle(.secondary)
            }
        }
    }
}
