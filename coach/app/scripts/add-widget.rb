# Adds the Home Screen widget (spec 08) to the iPhone project: the app's widget bridge file and
# the SatelyWidget extension target, embedded in the app. Safe to run again: it does nothing twice.
# Run from coach/app:  ruby scripts/add-widget.rb   (needs: gem install xcodeproj)
require "xcodeproj"

path = "ios/App/App.xcodeproj"
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == "App" } or abort("No App target")
app_group = project.main_group.children.find { |g| g.isa == "PBXGroup" && g.display_name == "App" } or abort("No App group")

unless app.source_build_phase.files_references.any? { |r| r && r.path == "SatelyWidgetBridge.swift" }
  app.add_file_references([app_group.new_file("SatelyWidgetBridge.swift")])
  puts "App: added SatelyWidgetBridge.swift"
end

if project.targets.any? { |t| t.name == "SatelyWidget" }
  puts "SatelyWidget target already there"
else
  widget = project.new_target(:app_extension, "SatelyWidget", :ios, "17.0")
  group = project.main_group.new_group("SatelyWidget", "SatelyWidget")
  sources = %w[SatelyWidget.swift SatelyWidgetViews.swift SatelySnapshot.swift].map { |f| group.new_file(f) }
  widget.add_file_references(sources)
  group.new_file("Info.plist")
  group.new_file("SatelyWidget.entitlements")
  widget.add_system_frameworks(%w[WidgetKit SwiftUI])

  widget.build_configurations.each do |config|
    app_settings = app.build_configuration_list[config.name].build_settings
    s = config.build_settings
    s["PRODUCT_NAME"] = "$(TARGET_NAME)"
    s["PRODUCT_BUNDLE_IDENTIFIER"] = "com.erlenco.sately.widget"
    s["INFOPLIST_FILE"] = "SatelyWidget/Info.plist"
    s["GENERATE_INFOPLIST_FILE"] = "NO"
    s["CODE_SIGN_ENTITLEMENTS"] = "SatelyWidget/SatelyWidget.entitlements"
    s["IPHONEOS_DEPLOYMENT_TARGET"] = "17.0"
    s["SWIFT_VERSION"] = app_settings["SWIFT_VERSION"] || "5.0"
    s["TARGETED_DEVICE_FAMILY"] = app_settings["TARGETED_DEVICE_FAMILY"] || "1,2"
    s["MARKETING_VERSION"] = app_settings["MARKETING_VERSION"] || "1.0"
    s["CURRENT_PROJECT_VERSION"] = app_settings["CURRENT_PROJECT_VERSION"] || "1"
    s["VERSIONING_SYSTEM"] = "apple-generic"
    s["DEVELOPMENT_TEAM"] = app_settings["DEVELOPMENT_TEAM"] if app_settings["DEVELOPMENT_TEAM"]
    s["CODE_SIGN_STYLE"] = app_settings["CODE_SIGN_STYLE"] if app_settings["CODE_SIGN_STYLE"]
    s["SKIP_INSTALL"] = "YES"
    s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
  end

  embed = app.new_copy_files_build_phase("Embed Foundation Extensions")
  embed.dst_subfolder_spec = "13" # PlugIns
  embed.add_file_reference(widget.product_reference, true).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
  app.add_dependency(widget)
  puts "Added SatelyWidget extension (com.erlenco.sately.widget, iOS 17+) embedded in App"
end

project.save
