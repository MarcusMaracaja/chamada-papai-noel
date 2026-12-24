$ErrorActionPreference = "Stop"
npm run build
$tmp = Join-Path $env:TEMP ("gh-pages-papai-noel-" + [guid]::NewGuid().ToString("N"))
$originUrl = git remote get-url origin
Copy-Item -Recurse -Force "dist" $tmp
New-Item -ItemType File -Force (Join-Path $tmp ".nojekyll") | Out-Null
Push-Location $tmp
try {
  git init -b gh-pages | Out-Null
  git add -A
  git commit -m "Deploy Chamada com o Papai Noel para GitHub Pages" | Out-Null
  git remote add origin $originUrl
  git push -f origin gh-pages
} finally {
  Pop-Location
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
Write-Host "Deploy concluido! Acesse: https://marcusmaracaja.github.io/chamada-papai-noel/" -ForegroundColor Green
