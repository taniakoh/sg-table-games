// Renders Radio Cha-Cha and encodes it for the game. Needs Windows, whose own AAC encoder it uses.
// Run: sh docs/music/samples.sh once, then node docs/music/export.mjs. A folder of recordings from elsewhere can be given after it.
// If the piece changes length, change LOOP_LENGTH in apps/web/src/music.ts to the number of samples this prints.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSong, SR } from './band.mjs';

const PAD = SR / 2, samples = process.argv[2] ?? fileURLToPath(new URL('samples', import.meta.url));
const [l, r] = renderSong(samples), n = l.length, total = n + PAD * 2;

const wav = Buffer.alloc(44 + total * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + total * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(total * 4, 40);
for (let i = 0; i < total; i++) {
  // Half a second of the loop is repeated at each end, for the padding an encoder adds
  const k = (i - PAD + n) % n;
  wav.writeInt16LE(Math.round(l[k] * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(r[k] * 32767), 46 + i * 4);
}

const encode = `
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]
$tasks = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
function Wait-Result($op, $type) { $t = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0].MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$dir = Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($env:MUSIC_DIR)) ([Windows.Storage.StorageFolder])
$from = Wait-Result ($dir.GetFileAsync('in.wav')) ([Windows.Storage.StorageFile])
$to = Wait-Result ($dir.CreateFileAsync('out.m4a')) ([Windows.Storage.StorageFile])
$as = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
$as.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateAac(44100, 2, 128000)
$job = Wait-Result ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($from, $to, $as)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $job.CanTranscode) { throw $job.FailureReason }
$run = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress\`1' })[0].MakeGenericMethod([double]).Invoke($null, @($job.TranscodeAsync()))
$run.Wait()
`;

const dir = mkdtempSync(join(tmpdir(), 'music-'));
try {
  writeFileSync(join(dir, 'in.wav'), wav);
  execFileSync('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(encode, 'utf16le').toString('base64')], { env: { ...process.env, MUSIC_DIR: dir }, stdio: ['ignore', 'inherit', 'inherit'] });
  copyFileSync(join(dir, 'out.m4a'), fileURLToPath(new URL('../../apps/web/src/music/radio-cha-cha.m4a', import.meta.url)));
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(`LOOP_LENGTH is ${n} samples`);
