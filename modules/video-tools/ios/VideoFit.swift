import AVFoundation
import ImageIO
import UniformTypeIdentifiers

// Makes a video small enough to upload. Only AVFoundation here, nothing of
// Expo's, so it can be compiled and tried on a Mac by itself.
struct FittedVideo: Sendable {
  let url: URL
  let poster: URL?
  let seconds: Double
  let bytes: Int
}

enum VideoFitError: LocalizedError {
  case unreadable, tooLong, tooBig, failed

  var errorDescription: String? {
    switch self {
    case .unreadable: return "Could not read that video."
    case .tooLong: return "That video is over 5 minutes. Trim it in Photos first."
    case .tooBig: return "That video is over 10 MB, even made smaller. Trim it in Photos first."
    case .failed: return "Could not get that video ready."
    }
  }
}

enum VideoFit {
  static let maxSeconds = 300.0
  private static let audioBits = 64_000.0

  static func fit(_ source: URL, maxBytes: Int) async throws -> FittedVideo {
    let asset = AVURLAsset(url: source)
    guard let seconds = try? await asset.load(.duration).seconds, seconds.isFinite, seconds > 0,
      let tracks = try? await asset.loadTracks(withMediaType: .video), !tracks.isEmpty
    else { throw VideoFitError.unreadable }
    if seconds > maxSeconds { throw VideoFitError.tooLong }

    // What the limit allows each second, with some left for the file's own index.
    // The encoder only aims for a rate, so one that comes out over goes again lower.
    var bits = min(Double(maxBytes) * 8 * 0.92 / seconds - audioBits, 5_000_000)
    for _ in 0..<3 {
      let url = temporary("mp4")
      do {
        try await write(asset, to: url, bits: bits)
      } catch {
        try? FileManager.default.removeItem(at: url)
        throw VideoFitError.failed
      }
      let bytes = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? Int) ?? 0
      if bytes > 0, bytes <= maxBytes {
        return FittedVideo(url: url, poster: await poster(asset), seconds: seconds, bytes: bytes)
      }
      try? FileManager.default.removeItem(at: url)
      bits *= 0.65
    }
    throw VideoFitError.tooBig
  }

  // The longest side that still looks clean at a rate. Never larger than it was filmed.
  private static func longestSide(_ bits: Double) -> CGFloat {
    if bits >= 1_100_000 { return 1280 }
    if bits >= 500_000 { return 960 }
    return 640
  }

  private static func write(_ asset: AVAsset, to url: URL, bits: Double) async throws {
    // The composition turns the picture upright, scales it, and brings HDR down to standard color.
    let composition = try await AVMutableVideoComposition.videoComposition(withPropertiesOf: asset)
    let full = composition.renderSize
    let scale = min(1, longestSide(bits) / max(full.width, full.height))
    // Encoders want even sides.
    let size = CGSize(width: max(2, (full.width * scale / 2).rounded() * 2), height: max(2, (full.height * scale / 2).rounded() * 2))
    composition.renderSize = size
    composition.renderScale = 1
    composition.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2
    composition.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2
    composition.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2
    if composition.frameDuration.seconds < 1.0 / 30 { composition.frameDuration = CMTime(value: 1, timescale: 30) }
    let shrink = CGAffineTransform(scaleX: size.width / full.width, y: size.height / full.height)
    let duration = try await asset.load(.duration)
    for case let step as AVMutableVideoCompositionInstruction in composition.instructions {
      for case let layer as AVMutableVideoCompositionLayerInstruction in step.layerInstructions {
        var from = CGAffineTransform.identity
        _ = layer.getTransformRamp(for: .zero, start: &from, end: nil, timeRange: nil)
        layer.setTransform(from.concatenating(shrink), at: .zero)
      }
    }

    let reader = try AVAssetReader(asset: asset)
    reader.timeRange = CMTimeRange(start: .zero, duration: duration)
    let pictures = AVAssetReaderVideoCompositionOutput(
      videoTracks: try await asset.loadTracks(withMediaType: .video),
      videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
    )
    pictures.videoComposition = composition
    pictures.alwaysCopiesSampleData = false
    reader.add(pictures)

    // The new file carries no metadata, so nothing says where it was filmed.
    let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let pictureInput = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: size.width,
      AVVideoHeightKey: size.height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bits,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalDurationKey: 4,
      ],
    ])
    writer.add(pictureInput)
    var tracks: [(AVAssetWriterInput, AVAssetReaderOutput)] = [(pictureInput, pictures)]

    let sounds = try await asset.loadTracks(withMediaType: .audio)
    if !sounds.isEmpty {
      let sound = AVAssetReaderAudioMixOutput(audioTracks: sounds, audioSettings: [
        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 44_100, AVNumberOfChannelsKey: 1,
      ])
      reader.add(sound)
      let soundInput = AVAssetWriterInput(mediaType: .audio, outputSettings: [
        AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44_100, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: audioBits,
      ])
      writer.add(soundInput)
      tracks.append((soundInput, sound))
    }

    guard reader.startReading(), writer.startWriting() else { throw VideoFitError.failed }
    writer.startSession(atSourceTime: .zero)
    await withTaskGroup(of: Void.self) { group in
      for (input, output) in tracks { group.addTask { await copy(output, into: input) } }
    }
    guard reader.status == .completed else {
      reader.cancelReading()
      writer.cancelWriting()
      throw VideoFitError.failed
    }
    await writer.finishWriting()
    guard writer.status == .completed else { throw VideoFitError.failed }
  }

  private static func copy(_ output: AVAssetReaderOutput, into input: AVAssetWriterInput) async {
    await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
      var over = false
      input.requestMediaDataWhenReady(on: DispatchQueue(label: "bearbot.video-fit")) {
        while !over, input.isReadyForMoreMediaData {
          if let sample = output.copyNextSampleBuffer(), input.append(sample) { continue }
          over = true
          input.markAsFinished()
          done.resume()
        }
      }
    }
  }

  // The first frame, small, for the tile above the message box.
  private static func poster(_ asset: AVAsset) async -> URL? {
    let maker = AVAssetImageGenerator(asset: asset)
    maker.appliesPreferredTrackTransform = true
    maker.maximumSize = CGSize(width: 320, height: 320)
    guard let frame = try? await maker.image(at: .zero).image else { return nil }
    let url = temporary("jpg")
    guard let file = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
    CGImageDestinationAddImage(file, frame, nil)
    return CGImageDestinationFinalize(file) ? url : nil
  }

  private static func temporary(_ type: String) -> URL {
    FileManager.default.temporaryDirectory.appendingPathComponent("video-\(UUID().uuidString).\(type)")
  }
}
