$ErrorActionPreference = 'Stop'
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host 'Install Node.js 22 or newer and reopen this launcher.'
    exit 1
}
$version = & $node.Source --version
if ($version -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 22) {
    Write-Host 'Node.js 22 or newer is required.'
    exit 1
}

$original = $env:SPICY_LYRICS_SECRET_KEY
try {
    if (-not $original) {
        $secureKey = Read-Host 'Enter the Spicy Lyrics secret key (sl_sk_...)' -AsSecureString
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
        try {
            $env:SPICY_LYRICS_SECRET_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
            $secureKey.Dispose()
        }
    }
    & $node.Source (Join-Path $PSScriptRoot 'bridge.cjs')
    $result = $LASTEXITCODE
} finally {
    $env:SPICY_LYRICS_SECRET_KEY = $original
}
exit $result
