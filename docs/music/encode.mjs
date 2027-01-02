// Encodes a sound as AAC in one channel, which halves the memory it takes once decoded. Needs Windows, whose own encoder it uses.
// Run: node docs/music/encode.mjs in.wav out.m4a, for a short sound in one channel of 16 bits. sound.ts skips the silence this puts in front.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = `
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]
$tasks = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
function Wait-Result($op, $type) { $t = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0].MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$dir = Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($env:SOUND_DIR)) ([Windows.Storage.StorageFolder])
$from = Wait-Result ($dir.GetFileAsync($env:SOUND_IN)) ([Windows.Storage.StorageFile])
$to = Wait-Result ($dir.CreateFileAsync('out.m4a')) ([Windows.Storage.StorageFile])
$as = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
$as.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateAac(44100, 1, [int]$env:SOUND_RATE)
$job = Wait-Result ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($from, $to, $as)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $job.CanTranscode) { throw $job.FailureReason }
$run = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress\`1' })[0].MakeGenericMethod([double]).Invoke($null, @($job.TranscodeAsync()))
$run.Wait()
`;

/** `rate` is in bits a second. The encoder spoils the first few hundredths of a second, so nothing there may matter. */
export function encode(from, to, rate) {
  const dir = mkdtempSync(join(tmpdir(), 'sound-')), name = `in${extname(from)}`;
  try {
    copyFileSync(from, join(dir, name));
    execFileSync('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { env: { ...process.env, SOUND_DIR: dir, SOUND_IN: name, SOUND_RATE: String(rate) }, stdio: ['ignore', 'inherit', 'inherit'] });
    copyFileSync(join(dir, 'out.m4a'), to);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** The same WAV with a tenth of a second of silence in front */
function padded(wav) {
  const at = wav.indexOf('data'), size = wav.readUInt32LE(at + 4), silence = Buffer.alloc(Math.round(wav.readUInt32LE(24) / 10) * 2);
  if (wav.readUInt16LE(22) !== 1 || wav.readUInt16LE(34) !== 16) throw new Error('Needs one channel of 16 bits');
  const head = Buffer.from(wav.subarray(0, at + 8)), sound = wav.subarray(at + 8, at + 8 + size);
  head.writeUInt32LE(sound.length + silence.length, at + 4);
  head.writeUInt32LE(head.length + sound.length + silence.length - 8, 4);
  return Buffer.concat([head, silence, sound]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [from, to] = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), 'sound-'));
  try {
    writeFileSync(join(dir, 'padded.wav'), padded(readFileSync(from)));
    encode(join(dir, 'padded.wav'), to, 96000);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
