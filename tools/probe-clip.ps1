$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$src = Get-ChildItem (Join-Path $root 'vids') -Filter 'Snowplow_clearing_residential*' | Select-Object -First 1
if (-not $src) { throw 'source not found' }
Write-Output ("source: " + $src.Name + "  " + [math]::Round($src.Length/1MB,1) + " MB")
& ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of default=noprint_wrappers=1 $src.FullName

Write-Output "`n---- average luma (0-255) per second: drives how strong the scrim must be ----"
$raw = & ffmpeg -v error -i $src.FullName -vf "fps=1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -an -f null - 2>&1
$vals = @(); $t = $null
foreach ($line in $raw) {
  if ($line -match 'pts_time:([\d.]+)') { $t = [math]::Round([double]$matches[1]) }
  if ($line -match 'YAVG=([\d.]+)') {
    $y = [double]$matches[1]; $vals += $y
    Write-Output ("  t={0,3}s  YAVG={1}" -f $t, [math]::Round($y,1))
  }
}
if ($vals.Count) {
  Write-Output ("`nmin={0}  max={1}  mean={2}   (compare: technician clip mean was 95.2)" -f
    [math]::Round(($vals | Measure-Object -Minimum).Minimum,1),
    [math]::Round(($vals | Measure-Object -Maximum).Maximum,1),
    [math]::Round(($vals | Measure-Object -Average).Average,1))
}
