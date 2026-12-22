$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice.SetOutputToWaveFile((Join-Path $PSScriptRoot '..\.local\speech.wav'))
  $voice.Speak('Welcome to the interview. Please describe your machine learning project. How did you evaluate your model?')
} finally {
  $voice.Dispose()
}
$env:LINKUS_MEDIA_TEST = '1'
npm.cmd run test:e2e -- room.spec.ts
exit $LASTEXITCODE
