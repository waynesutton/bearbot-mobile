import ExpoModulesCore
import UIKit

// Wraps a multiline TextInput. A plain text box turns down a paste that is only
// a picture, so this teaches the one box inside it to say yes and hand the
// picture over. The box has to answer itself: the keyboard's paste suggestion
// asks nobody else. Anything with words still pastes as it always did. iOS
// doesn't ask for permission, because the person started the paste.
class PasteImagesView: ExpoView {
  let onPasteImages = EventDispatcher()

  private weak var box: UITextView?

  override func layoutSubviews() {
    super.layoutSubviews()
    attach()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil { detach() } else { attach() }
  }

  private func attach() {
    guard window != nil, let found = findTextView(in: self), found !== box else { return }
    detach()
    box = found
    PasteTarget.set(self, on: found)
  }

  // React Native reuses text boxes. Without a target the box behaves as it did.
  private func detach() {
    if let box, PasteTarget.get(box) === self { PasteTarget.set(nil, on: box) }
    box = nil
  }

  func pastePictures() {
    take(UIPasteboard.general.itemProviders)
  }

  private func findTextView(in view: UIView) -> UITextView? {
    if let match = view as? UITextView { return match }
    for child in view.subviews {
      if let match = findTextView(in: child) { return match }
    }
    return nil
  }

  // One paste can carry several pictures. They go to JavaScript together, in order.
  private func take(_ providers: [NSItemProvider]) {
    let pictures = providers.filter { $0.canLoadObject(ofClass: UIImage.self) }
    var uris = [String?](repeating: nil, count: pictures.count)
    let group = DispatchGroup()
    for (index, provider) in pictures.enumerated() {
      group.enter()
      provider.loadObject(ofClass: UIImage.self) { object, _ in
        let uri = (object as? UIImage).flatMap(Self.save)
        DispatchQueue.main.async {
          uris[index] = uri
          group.leave()
        }
      }
    }
    group.notify(queue: .main) { [weak self] in
      // An empty list tells JavaScript the picture could not be read.
      self?.onPasteImages(["uris": uris.compactMap { $0 }])
    }
  }

  // JPEG, like the photo picker, because every agent can read it.
  private static func save(_ image: UIImage) -> String? {
    guard let data = image.jpegData(compressionQuality: 0.8) else { return nil }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("paste-\(UUID().uuidString).jpg")
    do {
      try data.write(to: url)
      return url.absoluteString
    } catch {
      return nil
    }
  }
}

// Remembers which view takes a text box's pictures, and gives that one box a
// subclass that knows about it. No other text field in the app changes.
private enum PasteTarget {
  private final class Weak {
    weak var view: PasteImagesView?
    init(_ view: PasteImagesView) { self.view = view }
  }

  private static var key: UInt8 = 0
  private static let prefix = "BearbotPaste_"

  static func get(_ box: AnyObject) -> PasteImagesView? {
    (objc_getAssociatedObject(box, &key) as? Weak)?.view
  }

  static func set(_ view: PasteImagesView?, on box: UITextView) {
    objc_setAssociatedObject(box, &key, view.map(Weak.init), .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
    guard view != nil, let base = object_getClass(box), !NSStringFromClass(base).hasPrefix(prefix) else { return }
    if let subclass = subclass(of: base) { object_setClass(box, subclass) }
  }

  private static func subclass(of base: AnyClass) -> AnyClass? {
    let name = prefix + NSStringFromClass(base)
    if let made = NSClassFromString(name) { return made }

    let canPerform = #selector(UIResponder.canPerformAction(_:withSender:))
    let paste = #selector(UIResponderStandardEditActions.paste(_:))
    guard let canPerformMethod = class_getInstanceMethod(base, canPerform),
      let pasteMethod = class_getInstanceMethod(base, paste),
      let made = objc_allocateClassPair(base, name, 0)
    else { return nil }

    typealias CanPerform = @convention(c) (AnyObject, Selector, Selector, AnyObject?) -> Bool
    typealias Paste = @convention(c) (AnyObject, Selector, AnyObject?) -> Void
    let originalCanPerform = unsafeBitCast(method_getImplementation(canPerformMethod), to: CanPerform.self)
    let originalPaste = unsafeBitCast(method_getImplementation(pasteMethod), to: Paste.self)

    // Only pictures the box itself turns down, and only while it can be edited.
    // This asks whether there is a picture. Reading it here could make iOS prompt.
    func takesPicture(_ box: AnyObject) -> Bool {
      get(box) != nil && (box as? UITextView)?.isEditable == true && UIPasteboard.general.hasImages
    }

    let newCanPerform: @convention(block) (AnyObject, Selector, AnyObject?) -> Bool = { box, action, sender in
      originalCanPerform(box, canPerform, action, sender) || (action == paste && takesPicture(box))
    }
    let newPaste: @convention(block) (AnyObject, AnyObject?) -> Void = { box, sender in
      if !originalCanPerform(box, canPerform, paste, sender), takesPicture(box) {
        get(box)?.pastePictures()
      } else {
        originalPaste(box, paste, sender)
      }
    }
    class_addMethod(made, canPerform, imp_implementationWithBlock(newCanPerform), method_getTypeEncoding(canPerformMethod))
    class_addMethod(made, paste, imp_implementationWithBlock(newPaste), method_getTypeEncoding(pasteMethod))
    objc_registerClassPair(made)
    return made
  }
}
