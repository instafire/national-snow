# Builds every video the marketing page plays, from the source takes in vids/.
#
#   hero-worker    pinned-hero scene A     (worker + snowblower, plow truck behind)
#   hero-truck     pinned-hero scene B     (branded plow truck, pulls back to skyline)
#   yard-fleet     stats-band box          (crews checking the fleet at the yard)
#   storm-dispatch "Storms don't wait"     (plow clearing a residential street)
#   visit-proof    "Know exactly when"     (technician photographing the visit)
#   pet-driveway   "Safe for pets"         (retriever on a just-cleared walk)
#
# Audio is stripped (every player is muted) and faststart is set so playback can begin
# before the whole file lands. CRF is per clip. The yard clip renders inside a 768px box,
# so it ships at 720p. The technician source is letterboxed (1920x864 inside 1080p); we
# crop the bars before scaling. Needs ffmpeg.
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$vidOut = Join-Path $root 'public\videos'
$imgOut = Join-Path $root 'public\images'
New-Item -ItemType Directory -Force -Path $vidOut, $imgOut | Out-Null

$clips = @(
  @{ name = 'hero-worker';    source = 'Worker_clearing_snow*.mp4';               crf = 25; width = 1920; poster_at = 0.2 },
  @{ name = 'hero-truck';     source = 'Truck_clearing_snow_on_road*.mp4';        crf = 27; width = 1920; poster_at = 0.2 },
  @{ name = 'yard-fleet';     source = 'Workers_inspecting_snowplow_trucks*.mp4'; crf = 26; width = 1280; poster_at = 0.3 },
  # Full-bleed background of the "Storms don't wait" feature, so it stays at 1080p.
  # Matched by pattern: the source filename contains a non-ASCII ellipsis. Plough spray is
  # heavy motion, so CRF 28 (SSIM 0.978 vs 26) keeps it near the other clips' weight.
  @{ name = 'storm-dispatch'; source = 'Snowplow_clearing_residential*.mp4';       crf = 28; width = 1920; poster_at = 0.3 },
  # Letterboxed 2.22:1 source. Crop the bars so object-cover does not keep them.
  @{ name = 'visit-proof';    source = 'Technician_taking_verification*.mp4';     crf = 26; width = 1920; poster_at = 4.5; crop = '1920:864:0:108' },
  @{ name = 'pet-driveway';   source = 'Golden_retriever*.mp4';                   crf = 26; width = 1920; poster_at = 0.4 }
)

$only = $env:NS_CLIP

foreach ($c in $clips) {
  if ($only -and $c.name -ne $only) { continue }

  $src = Get-ChildItem (Join-Path $root 'vids') -Filter $c.source | Select-Object -First 1
  if (-not $src) { throw ("no source matching " + $c.source) }
  $mp4 = Join-Path $vidOut ($c.name + '.mp4')

  $vfParts = @()
  if ($c.crop) { $vfParts += ("crop=" + $c.crop) }
  $vfParts += ("scale={0}:-2:flags=lanczos" -f $c.width)
  $vf = $vfParts -join ','

  & ffmpeg -y -v error -i $src.FullName -t 10 `
    -vf $vf `
    -an -c:v libx264 -preset slow -crf $c.crf -profile:v high -pix_fmt yuv420p `
    -g 48 -movflags +faststart $mp4

  $poster = Join-Path $imgOut ($c.name + '.jpg')
  & ffmpeg -y -v error -ss $c.poster_at -i $mp4 -frames:v 1 -q:v 4 $poster

  $meta = & ffprobe -v error -select_streams v:0 -show_entries stream=width,height,duration -of csv=p=0 $mp4
  Write-Output ("{0,-18} {1,5} MB  {2}  poster {3,4} KB" -f ($c.name + '.mp4'),
    [math]::Round((Get-Item $mp4).Length / 1MB, 2), $meta,
    [math]::Round((Get-Item $poster).Length / 1KB, 0))
}
