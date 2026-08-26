$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$src  = Join-Path $root 'pics'
$dest = Join-Path $root 'public\images\cities'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

# source file base name -> url slug (west -> east order on the map strip)
$map = [ordered]@{
  'Oakville'      = 'oakville'
  'Mississauga'   = 'mississauga'
  'Brampton'      = 'brampton'
  'Caledon'       = 'caledon'
  'Etobicoke'     = 'etobicoke'
  'Woodbridge'    = 'woodbridge'
  'Vaughn'        = 'vaughan'
  'Toronto'       = 'toronto'
  'North York'    = 'north-york'
  'Richmond Hill' = 'richmond-hill'
  'Markham'       = 'markham'
  'Scarborough'   = 'scarborough'
  'Ajax'          = 'ajax'
}

$total = 0
foreach ($name in $map.Keys) {
  $slug = $map[$name]
  $file = Get-ChildItem -Path (Join-Path $src ($name + '.*')) -File | Select-Object -First 1
  if (-not $file) { throw "Missing source image for $name" }

  # full map plate: uniform 2400x1008 (all sources are ~2.379:1 so distortion is <0.6%)
  $plate = Join-Path $dest ("$slug.webp")
  & ffmpeg -y -v error -i $file.FullName -vf "scale=2400:1008:flags=lanczos" `
    -c:v libwebp -preset picture -compression_level 6 -quality 74 -frames:v 1 $plate 2>&1 | Out-Null

  # card thumbnail (coverage cards are ~420x176 => same 2.38:1 aspect, 2x for retina)
  $card = Join-Path $dest ("$slug-card.webp")
  & ffmpeg -y -v error -i $file.FullName -vf "scale=840:353:flags=lanczos" `
    -c:v libwebp -preset picture -compression_level 6 -quality 80 -frames:v 1 $card 2>&1 | Out-Null

  $pk = [math]::Round((Get-Item $plate).Length/1KB, 0)
  $ck = [math]::Round((Get-Item $card).Length/1KB, 0)
  $total += $pk + $ck
  Write-Output ("{0,-14} -> {1,-16} plate {2,4} KB   card {3,3} KB" -f $name, "$slug.webp", $pk, $ck)
}
Write-Output ("TOTAL {0} KB ({1} MB)" -f $total, [math]::Round($total/1024, 2))
