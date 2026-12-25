Pod::Spec.new do |s|
  s.name           = 'VideoTools'
  s.version        = '1.0.0'
  s.summary        = 'Fits videos under an upload limit and plays them full screen.'
  s.license        = 'MIT'
  s.author         = 'Bearbot'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
