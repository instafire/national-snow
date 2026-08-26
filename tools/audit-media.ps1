# Reports which files in public/images and public/videos are referenced from source
# (src/, index.html, server.ts). Unreferenced files still ship in dist/, so this is the
# list of dead weight. Read-only: prints a table, changes nothing.
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$haystack = @()
foreach ($dir in 'src', 'backend-lib') {
  $p = Join-Path $root $dir
  if (Test-Path $p) { $haystack += Get-ChildItem $p -Recurse -File -Include *.ts,*.tsx,*.css,*.json }
}
foreach ($f in 'index.html', 'server.ts') {
  $p = Join-Path $root $f
  if (Test-Path $p) { $haystack += Get-Item $p }
}
$text = ($haystack | ForEach-Object { Get-Content $_.FullName -Raw }) -join "`n"

$used = 0; $unused = 0; $unusedBytes = 0
$dead = @()
foreach ($dir in 'public\images', 'public\videos') {
  $full = Join-Path $root $dir
  if (-not (Test-Path $full)) { continue }
  foreach ($f in Get-ChildItem $full -File -Recurse | Sort-Object Name) {
    # Direct reference by filename...
    $hit = $text.Contains($f.Name)
    # ...or built at runtime from a slug, e.g. `/images/cities/${map.slug}.webp` and its
    # `-card` variant, where the slug itself appears in the data (slug: "ajax").
    if (-not $hit) {
      $stem = [IO.Path]::GetFileNameWithoutExtension($f.Name) -replace '-card$', ''
      if ($text.Contains('slug: "' + $stem + '"')) { $hit = $true }
    }
    $mb = [math]::Round($f.Length / 1MB, 2)
    if ($hit) { $used++ } else {
      $unused++; $unusedBytes += $f.Length
      $dead += $f
      Write-Output ("UNUSED {0,-28} {1,7} MB" -f $f.Name, $mb)
    }
  }
}
Write-Output ("`nreferenced: {0}   unreferenced: {1}   dead weight: {2} MB" -f $used, $unused, [math]::Round($unusedBytes / 1MB, 1))
if ($env:NS_ARCHIVE -eq '1') {
  $archive = Join-Path $root 'media-archive'
  foreach ($f in $dead) {
    $rel = $f.FullName.Substring((Join-Path $root 'public').Length + 1)
    $dest = Join-Path $archive $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
    Move-Item $f.FullName $dest -Force
  }
  Write-Output ("moved {0} files to media-archive/ (still on disk, no longer shipped)" -f $dead.Count)
}
