$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$mediaPropertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
function Await-WinRT($operation, [Type] $type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    if (!$task.Wait(5000)) { throw 'Windows media operation timed out' }
    $task.Result
}
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$manager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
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
                $data = @{title=$props.Title; artist=$props.Artist; albumTitle=$props.AlbumTitle;
                    position=$time.Position.TotalSeconds; duration=$time.EndTime.TotalSeconds;
                    playing=($status -eq 'Playing'); updatedAt=$time.LastUpdatedTime.ToUnixTimeMilliseconds();
                    rate=$playback.PlaybackRate}
            }
        }
        if ($data) { [Console]::WriteLine((ConvertTo-Json -InputObject $data -Compress)) }
        else { [Console]::WriteLine('null') }
    } catch { [Console]::WriteLine('null') }
    Start-Sleep -Milliseconds 900
}
