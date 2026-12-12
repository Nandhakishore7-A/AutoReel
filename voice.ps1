$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $stream = New-Object System.IO.MemoryStream
  $voice.SetOutputToWaveStream($stream)
  $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:AR_TEXT))
  $voice.Speak($text)
  $voice.SetOutputToNull()
  [Console]::Write([Convert]::ToBase64String($stream.ToArray()))
} finally { $voice.Dispose() }

