import ExpoModulesCore

public class PasteImagesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PasteImages")

    View(PasteImagesView.self) {
      Events("onPasteImages")
    }
  }
}
