$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$mediaPropertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$artStreamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
$asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsStream' -and $_.GetParameters().Count -eq 1
} | Select-Object -First 1
function Await-WinRT($operation, [Type] $type, [int] $timeout = 5000) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    if (!$task.Wait($timeout)) { throw 'Windows media operation timed out' }
    $task.Result
}
function Read-MediaThumbnail($reference) {
    if (!$reference) { return }
    $stream = $null
    try {
        $referenceStream = Await-WinRT ($reference.OpenReadAsync()) $artStreamType 700
        $stream = $asStream.Invoke($null, @($referenceStream))
        if ($stream.Length -lt 12 -or $stream.Length -gt 524288) { return }
        $size = [int]$stream.Length
        $bytes = [byte[]]::new($size)
        $offset = 0
        while ($offset -lt $size) {
            $read = $stream.Read($bytes, $offset, $size - $offset)
            if (!$read) { return }
            $offset += $read
        }
        $header = [BitConverter]::ToString($bytes, 0, 12)
        $mime = switch -Regex ($header) {
            '^FF-D8-FF' { 'image/jpeg'; break }
            '^89-50-4E-47-0D-0A-1A-0A' { 'image/png'; break }
            '^47-49-46-38-(37|39)-61' { 'image/gif'; break }
            '^52-49-46-46-(?:[0-9A-F]{2}-){4}57-45-42-50' { 'image/webp'; break }
        }
        if ($mime) { 'data:' + $mime + ';base64,' + [Convert]::ToBase64String($bytes) }
    } catch { } finally {
        if ($stream) { try { $stream.Dispose() } catch { } }
    }
}
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$manager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$artTrack = $null
$artwork = $null
$artRetry = [DateTime]::MinValue
while ($true) {
    try {
        $session = $manager.GetCurrentSession()
        $data = $null
        if ($session) {
            $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) $mediaPropertiesType
            $time = $session.GetTimelineProperties()
            $playback = $session.GetPlaybackInfo()
            $status = $playback.PlaybackStatus.ToString()
            if ($props.Title) {
                $track = @($session.SourceAppUserModelId,$props.Title,$props.Artist,$props.AlbumTitle) -join [char]0
                if ($track -cne $artTrack) {
                    $artTrack = $track
                    $artwork = $null
                    $artRetry = [DateTime]::MinValue
                }
                if (!$artwork -and [DateTime]::UtcNow -ge $artRetry) {
                    $artRetry = [DateTime]::UtcNow.AddSeconds(6)
                    $artwork = Read-MediaThumbnail $props.Thumbnail
                }
                $data = @{title=$props.Title; artist=$props.Artist; albumTitle=$props.AlbumTitle;
                    position=$time.Position.TotalSeconds; duration=$time.EndTime.TotalSeconds;
                    playing=($status -eq 'Playing'); updatedAt=$time.LastUpdatedTime.ToUnixTimeMilliseconds();
                    rate=$playback.PlaybackRate}
                if ($artwork) { $data.thumbnail = $artwork }
            }
        }
        if ($data) { [Console]::WriteLine((ConvertTo-Json -InputObject $data -Compress)) }
        else { $artTrack = $null; [Console]::WriteLine('null') }
    } catch { [Console]::WriteLine('null') }
    Start-Sleep -Milliseconds 900
}
