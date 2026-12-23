Pod::Spec.new do |s|
  s.name           = 'PasteImages'
  s.version        = '1.0.0'
  s.summary        = 'Hands pictures pasted into a text box to JavaScript.'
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
