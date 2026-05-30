Add-Type -AssemblyName System.Drawing

function Save-Icon {
    param(
        [string]$Path,
        [int]$Size
    )

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::FromArgb(11, 15, 25))

    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(59, 130, 246))
    $margin = [int]($Size * 0.18)
    $g.FillRectangle($brush, $margin, $margin, $Size - (2 * $margin), $Size - (2 * $margin))

    $fontSize = [int]($Size * 0.28)
    $font = New-Object System.Drawing.Font("Arial", $fontSize, [System.Drawing.FontStyle]::Bold)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
    $g.DrawString("GT", $font, [System.Drawing.Brushes]::White, $rect, $sf)

    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

$dir = Join-Path $PSScriptRoot "..\icons"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Save-Icon (Join-Path $dir "apple-touch-icon.png") 180
Save-Icon (Join-Path $dir "icon-192.png") 192
Save-Icon (Join-Path $dir "icon-512.png") 512
Write-Output "Icons generated"
