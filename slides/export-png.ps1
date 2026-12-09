# Xuất từng slide của Slide-bao-ve.pptx ra PNG bằng PowerPoint đã cài (để kiểm tràn chữ, đè hình).
# Chạy: powershell -ExecutionPolicy Bypass -File slides/export-png.ps1 [thư mục đích]
param([string]$OutDir = (Join-Path $PSScriptRoot 'png'))
$deck = Join-Path $PSScriptRoot 'Slide-bao-ve.pptx'
New-Item -ItemType Directory -Force $OutDir | Out-Null
$app = New-Object -ComObject PowerPoint.Application
try {
  $pres = $app.Presentations.Open($deck, $true, $false, $false)  # chỉ đọc, không hiện cửa sổ
  $i = 0
  foreach ($s in $pres.Slides) {
    $i++
    $s.Export((Join-Path $OutDir ('slide-{0:D2}.png' -f $i)), 'PNG', 1600, 900)
  }
  $pres.Close()
  Write-Output "Đã xuất $i slide vào $OutDir"
} finally {
  $app.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) | Out-Null
}
