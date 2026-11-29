#Requires -Version 5.1
<#
.SYNOPSIS
    Khởi động an toàn CKD Predict AI cục bộ (FastAPI Backend + React Frontend).
.DESCRIPTION
    Chỉ bind trên 127.0.0.1 (port 8000 và 5173), không tự cài phần mềm, không xóa dữ liệu,
    không yêu cầu quyền Administrator và không tạo tiến trình trùng lặp nếu cổng đã hoạt động.
#>

$ErrorActionPreference = 'Stop'

$WorkspaceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $WorkspaceRoot 'CKD_Predict_AI_Backend_Buoc6'
$FrontendDir = Join-Path $WorkspaceRoot 'ckd-predict-frontend'
$PythonExe = Join-Path $WorkspaceRoot '.venv\Scripts\python.exe'

Write-Host '=== CKD Predict AI – Local Launcher (Research Prototype) ===' -ForegroundColor Cyan

# 1. Kiểm tra đường dẫn và môi trường
foreach ($RequiredPath in @($BackendDir, $FrontendDir, $PythonExe)) {
    if (-not (Test-Path -Path $RequiredPath)) {
        Write-Error "Không tìm thấy thành phần bắt buộc: $RequiredPath"
        exit 1
    }
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$NpmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $NodeCmd -or -not $NpmCmd) {
    Write-Error 'Không tìm thấy Node.js hoặc npm trong PATH.'
    exit 1
}

function Test-PortListening {
    param([int]$Port)
    $Conn = Get-NetTCPConnection -LocalAddress '127.0.0.1' -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    if (-not $Conn) {
        $Conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    }
    return $null -ne $Conn
}

# 2. Khởi động FastAPI Backend trên 127.0.0.1:8000
if (Test-PortListening -Port 8000) {
    Write-Host '[Backend] Cổng 8000 đã đang lắng nghe. Không tạo tiến trình trùng lặp.' -ForegroundColor Yellow
} else {
    Write-Host '[Backend] Đang khởi động FastAPI tại http://127.0.0.1:8000 ...' -ForegroundColor Green
    Start-Process -FilePath $PythonExe `
        -ArgumentList '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000' `
        -WorkingDirectory $BackendDir `
        -WindowStyle Normal
}

# 3. Khởi động Vite React Frontend trên 127.0.0.1:5173
if (Test-PortListening -Port 5173) {
    Write-Host '[Frontend] Cổng 5173 đã đang lắng nghe. Không tạo tiến trình trùng lặp.' -ForegroundColor Yellow
} else {
    Write-Host '[Frontend] Đang khởi động Vite Dev Server tại http://localhost:5173 ...' -ForegroundColor Green
    Start-Process -FilePath 'cmd.exe' `
        -ArgumentList '/c', 'npm run dev -- --host 127.0.0.1 --port 5173' `
        -WorkingDirectory $FrontendDir `
        -WindowStyle Normal
}

Write-Host ''
Write-Host 'Truy cập ứng dụng tại: http://localhost:5173/' -ForegroundColor Cyan
Write-Host 'Kiểm tra Backend health: http://127.0.0.1:8000/health' -ForegroundColor Cyan
Write-Host 'Lưu ý: Chỉ phục vụ nghiên cứu, không sử dụng dữ liệu bệnh nhân thật.' -ForegroundColor DarkGray
