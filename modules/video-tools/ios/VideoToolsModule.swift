import AVKit
import ExpoModulesCore

public class VideoToolsModule: Module {
  private static let line = OneAtATime()

  public func definition() -> ModuleDefinition {
    Name("VideoTools")

    // Answers with a copy that fits. The picker's own copy goes once it's done with.
    AsyncFunction("fit") { (source: URL, maxBytes: Int) async throws -> [String: Any?] in
      defer { Self.removeIfOurs(source) }
      do {
        let video = try await Self.line.run { try await VideoFit.fit(source, maxBytes: maxBytes) }
        return [
          "uri": video.url.absoluteString,
          "poster": video.poster?.absoluteString,
          "seconds": video.seconds,
          "bytes": video.bytes,
        ]
      } catch {
        throw Exception(name: "VideoFit", description: error.localizedDescription)
      }
    }

    // Apple's full screen player, with sound even when the phone is on silent.
    AsyncFunction("play") { (url: URL) in
      guard let screen = self.appContext?.utilities?.currentViewController() else {
        throw Exception(name: "VideoPlay", description: "Could not open the video.")
      }
      try? AVAudioSession.sharedInstance().setCategory(.playback)
      let player = AVPlayerViewController()
      player.player = AVPlayer(url: url)
      screen.present(player, animated: true) { player.player?.play() }
    }
    .runOnQueue(.main)
  }

  // Only files in the app's own temporary folders, never one of the person's.
  private static func removeIfOurs(_ url: URL) {
    let path = url.resolvingSymlinksInPath().path
    let folders = [FileManager.default.temporaryDirectory] + FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)
    if folders.contains(where: { path.hasPrefix($0.resolvingSymlinksInPath().path + "/") }) {
      try? FileManager.default.removeItem(at: url)
    }
  }
}

// Several clips picked together are made to fit in turn. A phone has only so
// much room for reading and writing 4K video at once.
private actor OneAtATime {
  private var last: Task<Void, Never>?

  func run<T: Sendable>(_ work: @escaping @Sendable () async throws -> T) async throws -> T {
    let before = last
    let mine = Task {
      await before?.value
      return try await work()
    }
    last = Task { _ = try? await mine.value }
    return try await mine.value
  }
}
