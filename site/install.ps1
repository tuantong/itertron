# Itertron installer for Windows (native, no WSL)
# Usage: powershell -c "irm https://itertron.com/install.ps1 | iex"
$ErrorActionPreference = "Stop"

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# --- Configuration ---
$MinGitVersion    = "2.47.1"
$LlamaCppRelease  = "b8683"
$LlamaCppArmRelease = "b8683"  # ARM64 Windows version
$GgufModelUrl     = "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_0.gguf"
$GgufModelFile    = "Qwen3.5-4B-Q4_0.gguf"
$ItertronBaseUrl  = "https://pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev/releases"

# --- Output Helpers ---
function Header  { param([string]$msg) Write-Host "`n  $msg" -ForegroundColor White -NoNewline; Write-Host "" }
function Step    { param([string]$msg) Write-Host "  $msg" -ForegroundColor DarkGray }
function Success { param([string]$msg) Write-Host "  " -NoNewline; Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline; Write-Host " $msg" }
function Detail  { param([string]$msg) Write-Host "    $msg" }
function Warn    { param([string]$msg) Write-Host "  ! $msg" -ForegroundColor Yellow }
function Err     { param([string]$msg) Write-Host "`n  " -NoNewline; Write-Host ([char]0x2716) -ForegroundColor Red -NoNewline; Write-Host " $msg" -ForegroundColor Red; exit 1 }

function Get-Arch {
    # Enhanced architecture detection for Parallels ARM VMs and native ARM64 Windows

    # Method 1: Check via .NET runtime information
    try {
        $runtimeArch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
        if ($runtimeArch -eq "Arm64") {
            Step "Detected ARM64 (via .NET Runtime)"
            return "arm64"
        }
    } catch { }

    # Method 2: Check environment variables
    $procArch = $env:PROCESSOR_ARCHITECTURE
    $nativeArch = $env:PROCESSOR_ARCHITEW6432

    if ($procArch -eq "ARM64" -or $nativeArch -eq "ARM64" -or
        $procArch -eq "arm64" -or $nativeArch -eq "arm64") {
        Step "Detected ARM64 (via environment variables)"
        return "arm64"
    }

    # Method 3: Check system information for Parallels ARM VM
    try {
        $systemInfo = Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction SilentlyContinue
        if ($systemInfo -and $systemInfo.Model -like "*ARM*") {
            Step "Detected ARM64 (via system model)"
            return "arm64"
        }
    } catch { }

    # Method 4: Check WMI processor information
    try {
        $processor = Get-CimInstance -ClassName Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($processor -and ($processor.Architecture -eq 12 -or $processor.Name -like "*ARM*")) {
            Step "Detected ARM64 (via processor info)"
            return "arm64"
        }
    } catch { }

    Step "Detected x64 (default)"
    return "x64"
}


# --- Detect NVIDIA GPU for optimal llama-server build ---
function Test-NvidiaGpu {
    Step "Detecting GPU..."

    # Method 1: Try nvidia-smi command
    try {
        $nvidiaOutput = nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits 2>&1
        if ($LASTEXITCODE -eq 0 -and $nvidiaOutput) {
            $gpuInfo = ($nvidiaOutput | Select-Object -First 1).Trim()
            Success "NVIDIA GPU detected: $gpuInfo"
            return @{
                HasGpu = $true
                GpuInfo = $gpuInfo
                Method = "nvidia-smi"
            }
        }
    } catch { }

    # Method 2: Check Windows Device Manager via WMI
    try {
        $nvidiaDevices = Get-CimInstance -ClassName Win32_VideoController -ErrorAction SilentlyContinue | Where-Object {
            $_.Name -like "*NVIDIA*" -and $_.Name -notlike "*Basic*"
        }
        if ($nvidiaDevices -and $nvidiaDevices.Count -gt 0) {
            $gpuName = $nvidiaDevices[0].Name
            Success "NVIDIA GPU detected: $gpuName"
            return @{
                HasGpu = $true
                GpuInfo = $gpuName
                Method = "Device Manager"
            }
        }
    } catch { }

    # Method 3: Check NVIDIA registry keys
    try {
        $nvidiaKey = Get-ItemProperty -Path "HKLM:\SOFTWARE\NVIDIA Corporation\Global\*" -ErrorAction SilentlyContinue
        if ($nvidiaKey) {
            Success "NVIDIA detected (via registry)"
            return @{
                HasGpu = $true
                GpuInfo = "NVIDIA (detected via registry)"
                Method = "Registry"
            }
        }
    } catch { }

    Step "No NVIDIA GPU detected - will use CPU-only build"
    return @{
        HasGpu = $false
        GpuInfo = "CPU-only"
        Method = "None"
    }
}

# --- Check if software is already installed ---
# Node.js is bundled with itertron - no system installation needed.

function Test-PythonInstalled {
    try {
        $pythonVersion = python --version 2>&1
        if ($LASTEXITCODE -eq 0 -and $pythonVersion -and $pythonVersion -like "*Python*") {
            $version = $pythonVersion -replace "Python\s+", ""
            return @{
                Installed = $true
                Version = $version
            }
        }
    } catch { }

    # Also try py launcher
    try {
        $pythonVersion = py --version 2>&1
        if ($LASTEXITCODE -eq 0 -and $pythonVersion -and $pythonVersion -like "*Python*") {
            $version = $pythonVersion -replace "Python\s+", ""
            return @{
                Installed = $true
                Version = $version
                Launcher = "py"
            }
        }
    } catch { }

    return @{ Installed = $false }
}

function Test-LlamaServerFunctional {
    param([string]$InstallDir)

    # Test if llama-server can actually execute and respond
    $llamaPath = Join-Path $InstallDir "bin\llama-server.exe"
    if (-not (Test-Path $llamaPath)) {
        return $false
    }

    try {
        # Test with help flag - lightweight functional check
        & $llamaPath --help 2>$null | Out-Null
        return $LASTEXITCODE -eq 0
    }
    catch {
        return $false
    }
}

# Node.js is bundled with itertron - no system installation needed.

# --- Install Python if needed ---
function Install-Python {
    param([string]$Arch, [bool]$Force = $false)

    $pythonCheck = Test-PythonInstalled
    if ($pythonCheck.Installed -and -not $Force) {
        Success "Python already installed ($($pythonCheck.Version)), skipping"
        return
    } elseif ($pythonCheck.Installed -and $Force) {
        Step "Python detected ($($pythonCheck.Version)) - reinstalling (force mode)..."
    }

    Step "Installing Python..."

    $pythonArch = if ($Arch -eq "arm64") { "arm64" } else { "amd64" }

    $pythonVersion = "3.12.7"
    $pythonUrl = "https://www.python.org/ftp/python/$pythonVersion/python-$pythonVersion-$pythonArch.exe"
    $pythonInstaller = Join-Path $env:TEMP "python-installer.exe"

    try {
        Invoke-WebRequest -Uri $pythonUrl -OutFile $pythonInstaller

        # Silent install with all features
        Start-Process -FilePath $pythonInstaller -ArgumentList @(
            "/quiet",
            "InstallAllUsers=1",
            "PrependPath=1",
            "Include_test=0"
        ) -Wait

        # Update current session PATH
        $env:PATH = [Environment]::GetEnvironmentVariable("Path", "Machine")

        Success "Python $pythonVersion installed"
    } catch {
        Err "Failed to install Python: $_"
    } finally {
        Remove-Item $pythonInstaller -Force -ErrorAction SilentlyContinue
    }
}

# --- Download and extract Itertron binary ---
function Install-Itertron {
    param([string]$InstallDir, [string]$Arch)

    Step "Resolving latest version..."

    # Get latest version from R2 bucket
    try {
        $latestUrl = "$ItertronBaseUrl/latest.txt"
        $script:ItertronVersion = (Invoke-RestMethod -Uri $latestUrl).Trim()
        if (-not $script:ItertronVersion) {
            Err "Unable to determine latest version from $latestUrl"
        }
    } catch {
        Err "Failed to fetch latest version from $latestUrl : $_"
    }

    Step "Downloading itertron $script:ItertronVersion ($Arch)..."
    $itertronUrl = "$ItertronBaseUrl/$script:ItertronVersion/itertron-win32-$Arch.zip"
    $zipPath = Join-Path $env:TEMP "itertron.zip"

    try {
        Invoke-WebRequest -Uri $itertronUrl -OutFile $zipPath

        Step "Extracting..."
        # Extract to bin/ subdirectory (archive contains: node.exe, itertron.mjs, itertron.cmd, better_sqlite3.node)
        $binDir = Join-Path $InstallDir "bin"
        if (Test-Path $binDir) {
            Remove-Item $binDir -Recurse -Force
        }
        New-Item -ItemType Directory -Path $binDir -Force | Out-Null
        Expand-Archive -Path $zipPath -DestinationPath $binDir -Force

        Success "Itertron $script:ItertronVersion installed"
    } catch {
        Err "Failed to download/extract itertron: $_"
    } finally {
        Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    }
}

# --- Install MinGit (for git functionality) ---
function Install-MinGit {
    param([string]$InstallDir, [string]$Arch, [bool]$Force = $false)

    # Check if ANY git installation exists (Git for Windows, GitHub Desktop, etc.)
    if (-not $Force) {
        try {
            $gitVersion = git --version 2>$null
            if ($LASTEXITCODE -eq 0 -and $gitVersion) {
                $gitSource = "system PATH"

                # Try to identify the git source for better user feedback
                $gitPath = Get-Command git -ErrorAction SilentlyContinue
                if ($gitPath) {
                    $gitLocation = $gitPath.Source
                    if ($gitLocation -like "*GitHub Desktop*") {
                        $gitSource = "GitHub Desktop"
                    } elseif ($gitLocation -like "*Git\\cmd*") {
                        $gitSource = "Git for Windows"
                    } elseif ($gitLocation -like "*ProgramData\\chocolatey*") {
                        $gitSource = "Chocolatey"
                    }
                }

                Success "Git already installed via $gitSource ($gitVersion), skipping"
                return
            }
        } catch {
            # Git command not found, continue with MinGit installation
        }
    }

    $gitDir = Join-Path $InstallDir "mingit"
    $gitExe = Join-Path $gitDir "cmd\git.exe"

    # Check if our MinGit is installed (for force mode info)
    if ((Test-Path $gitExe) -and $Force) {
        Step "Git detected but force mode enabled - installing MinGit..."
    }

    $gitArch = if ($Arch -eq "arm64") { "arm64" } else { "64-bit" }

    Step "Installing MinGit ($gitArch)..."
    $gitUrl = "https://github.com/git-for-windows/git/releases/download/v$MinGitVersion.windows.1/MinGit-$MinGitVersion-$gitArch.zip"
    $zipPath = Join-Path $env:TEMP "mingit.zip"
    $gitDir = Join-Path $InstallDir "mingit"

    try {
        Invoke-WebRequest -Uri $gitUrl -OutFile $zipPath

        Step "Extracting MinGit..."
        if (Test-Path $gitDir) {
            Remove-Item $gitDir -Recurse -Force
        }
        New-Item -ItemType Directory -Path $gitDir -Force | Out-Null
        Expand-Archive -Path $zipPath -DestinationPath $gitDir -Force

        Success "MinGit installed"
    } catch {
        Warn "Failed to install MinGit: $_"
    } finally {
        Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    }
}


# --- Install skills ---
function Install-Skills {
    $skillsDir = Join-Path $env:USERPROFILE ".agents\skills"
    $skillsUrl = "$ItertronBaseUrl/../skills/skills.tar.gz"

    Step "Installing skills to $skillsDir..."
    New-Item -ItemType Directory -Path $skillsDir -Force -ErrorAction SilentlyContinue | Out-Null

    $tarPath = Join-Path $env:TEMP "skills.tar.gz"
    $extractDir = Join-Path $env:TEMP "skills-extract"

    try {
        Invoke-WebRequest -Uri $skillsUrl -OutFile $tarPath

        if (Test-Path $extractDir) {
            Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
        }
        New-Item -ItemType Directory -Path $extractDir -Force -ErrorAction SilentlyContinue | Out-Null

        # Extract tar.gz using tar (available on Windows 10+)
        tar -xzf $tarPath -C $extractDir 2>$null

        # Copy only files that don't already exist
        Get-ChildItem -Path $extractDir -Recurse -File | ForEach-Object {
            $rel = $_.FullName.Substring($extractDir.Length + 1)
            $dest = Join-Path $skillsDir $rel
            if (-not (Test-Path $dest)) {
                $destDir = Split-Path $dest -Parent
                New-Item -ItemType Directory -Path $destDir -Force -ErrorAction SilentlyContinue | Out-Null
                Copy-Item -Path $_.FullName -Destination $dest -ErrorAction SilentlyContinue
            }
        }

        Success "Skills installed"
    } catch {
        Warn "Failed to download skills. Skipping."
    } finally {
        Remove-Item $tarPath -Force -ErrorAction SilentlyContinue
        Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

# --- Install LLM server (improved ARM64 Windows support) ---
function Install-LlamaServer {
    param([string]$InstallDir, [string]$Arch, [hashtable]$GpuInfo, [bool]$Force = $false)

    # Check if llama-server is already functional (unless forced)
    if (-not $Force -and (Test-LlamaServerFunctional -InstallDir $InstallDir)) {
        try {
            $llamaPath = Join-Path $InstallDir "bin\llama-server.exe"
            $llamaVersion = & $llamaPath --version 2>$null | Select-Object -First 1
            Success "llama-server already installed ($llamaVersion), skipping"
        } catch {
            Success "llama-server already installed, skipping"
        }

        # Return build info for existing installation
        return @{
            Type = "Existing"
            HasGpu = $GpuInfo.HasGpu
            GpuInfo = $GpuInfo.GpuInfo
        }
    }

    $binDir = Join-Path $InstallDir "bin"
    New-Item -ItemType Directory -Path $binDir -Force | Out-Null

    return Install-StandardLlamaServer -InstallDir $InstallDir -Arch $Arch -GpuInfo $GpuInfo
}




function Install-StandardLlamaServer {
    param([string]$InstallDir, [string]$Arch, [hashtable]$GpuInfo)

    $binDir = Join-Path $InstallDir "bin"

    # Determine build type based on GPU
    $buildType = if ($GpuInfo.HasGpu) { "cuda-12.4" } else { "cpu" }

    # Handle ARM64 architecture with custom build (cross-compiled with llvm-mingw, dotprod+i8mm+REPACK)
    if ($Arch -eq "arm64") {
        $llamaUrl = "$ItertronBaseUrl/llama/llama-server-arm64-win.zip"
        Step "Downloading llama-server for ARM64 Windows (custom build)..."
    } else {
        $buildArch = $Arch
        $releaseVersion = $LlamaCppRelease
        $llamaUrl = "https://github.com/ggml-org/llama.cpp/releases/download/$releaseVersion/llama-$releaseVersion-bin-win-$buildType-$buildArch.zip"
        Step "Downloading llama-server ($buildType, $buildArch)..."
    }
    $zipPath = Join-Path $env:TEMP "llama-cpp.zip"
    $extractDir = Join-Path $env:TEMP "llama-cpp"

    try {
        Invoke-WebRequest -Uri $llamaUrl -OutFile $zipPath

        if (Test-Path $extractDir) {
            Remove-Item $extractDir -Recurse -Force
        }
        New-Item -ItemType Directory -Path $extractDir -Force | Out-Null
        Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force

        # Find llama-server.exe and copy it along with all sibling DLLs
        $serverExe = Get-ChildItem -Path $extractDir -Recurse -Filter "llama-server.exe" | Select-Object -First 1
        if ($serverExe) {
            $serverSourceDir = $serverExe.DirectoryName
            # Copy llama-server.exe
            Copy-Item $serverExe.FullName (Join-Path $binDir "llama-server.exe") -Force
            # Copy all DLLs from the same directory (ggml.dll, llama.dll, VC++ runtime, etc.)
            Get-ChildItem -Path $serverSourceDir -Filter "*.dll" | ForEach-Object {
                Copy-Item $_.FullName (Join-Path $binDir $_.Name) -Force
            }
            Success "llama-server installed"

            return @{
                Type = "llama-cpp $buildType"
                HasGpu = $GpuInfo.HasGpu
                GpuInfo = $GpuInfo.GpuInfo
                ExecutablePath = (Join-Path $binDir "llama-server.exe")
            }
        } else {
            throw "llama-server.exe not found in downloaded archive"
        }
    } catch {
        throw "Failed to install llama-server: $_"
    } finally {
        Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
        Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}



# --- Download AI model ---
function Download-Model {
    param([string]$InstallDir)

    $modelDir = Join-Path $InstallDir "models"
    New-Item -ItemType Directory -Path $modelDir -Force | Out-Null
    $modelPath = Join-Path $modelDir $GgufModelFile

    if (Test-Path $modelPath) {
        $modelSize = (Get-Item $modelPath).Length
        if ($modelSize -gt 1GB) {
            Success "Model already downloaded ($([math]::Round($modelSize / 1GB, 1))GB), skipping"
            return
        }
    }

    Step "Downloading model $GgufModelFile (~3GB)..."

    try {
        # Use curl for better progress and resume capability
        $curlArgs = @("-L", "-o", $modelPath, "--continue-at", "-", $GgufModelUrl)
        $process = Start-Process -FilePath "curl" -ArgumentList $curlArgs -Wait -PassThru -NoNewWindow

        if ($process.ExitCode -eq 0) {
            $finalSize = (Get-Item $modelPath).Length
            Success "Model downloaded ($([math]::Round($finalSize / 1GB, 1))GB)"
        } else {
            throw "curl failed with exit code $($process.ExitCode)"
        }
    } catch {
        Warn "Model download failed: $_"
        Warn "You can download manually from: $GgufModelUrl"
    }
}

# --- Create launcher scripts ---
function Create-Launcher {
    param([string]$InstallDir)

    $binDir = Join-Path $InstallDir "bin"

    # Main launcher (itertron.cmd) is included in the archive - no need to create it.

    # Create LLM server launchers
    $llamaServerPath = Join-Path $binDir "llama-server.exe"
    $modelPath = Join-Path $InstallDir "models\$GgufModelFile"

    # Auto launcher (recommended)
    $autoLauncher = Join-Path $binDir "start-llm-auto.cmd"
    $autoScript = @"
@echo off
echo Starting LLM Server (Auto mode)...
"$llamaServerPath" -m "$modelPath" --host 127.0.0.1 --port 8080 -c 8192 -n 2048 --threads %NUMBER_OF_PROCESSORS%
"@
    Set-Content -Path $autoLauncher -Value $autoScript -Encoding ASCII

    # CPU-only launcher
    $cpuLauncher = Join-Path $binDir "start-llm-cpu.cmd"
    $cpuScript = @"
@echo off
echo Starting LLM Server (CPU-only mode)...
"$llamaServerPath" -m "$modelPath" --host 127.0.0.1 --port 8080 -c 8192 -n 2048 --threads %NUMBER_OF_PROCESSORS% --no-gpu
"@
    Set-Content -Path $cpuLauncher -Value $cpuScript -Encoding ASCII

    # GPU launcher (if GPU available)
    $gpuLauncher = Join-Path $binDir "start-llm-gpu.cmd"
    $gpuScript = @"
@echo off
echo Starting LLM Server (GPU mode)...
"$llamaServerPath" -m "$modelPath" --host 127.0.0.1 --port 8080 -c 16384 -n 2048 --threads %NUMBER_OF_PROCESSORS% --gpu-layers 35
"@
    Set-Content -Path $gpuLauncher -Value $gpuScript -Encoding ASCII
}

# --- Create/replace environment configuration ---
function Create-DefaultEnv {
    param([string]$InstallDir, [hashtable]$BuildInfo)

    # App reads from ~/.itertron/.env (see src/utils/env.ts)
    $itertronHome = Join-Path $env:USERPROFILE ".itertron"
    if (-not (Test-Path $itertronHome)) {
        New-Item -ItemType Directory -Path $itertronHome -Force | Out-Null
    }
    $envPath = Join-Path $itertronHome ".env"

    # Always create/replace .env with fresh configuration
    if (Test-Path $envPath) {
        Step "Replacing existing .env with updated configuration..."
    } else {
        Step "Creating fresh config at $envPath..."
    }

    # Create env content that matches env.ts expectations
    $envContent = @"
# ===============================================================
# Itertron - Environment Configuration
# ===============================================================
# Generated by installer on $(Get-Date)

# ┌─────────────────────────────────────────────────────────────┐
# │  API Keys                                                    │
# └─────────────────────────────────────────────────────────────┘

ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=

# ┌─────────────────────────────────────────────────────────────┐
# │  Vendor - controls which model set is used                   │
# └─────────────────────────────────────────────────────────────┘

LLM_VENDOR=openai

# ┌─────────────────────────────────────────────────────────────┐
# │  Local Models (Windows/Linux - GGUF format)                 │
# └─────────────────────────────────────────────────────────────┘

ITERTRON_LOCAL_MODEL_DEFAULT=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_LARGE=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_MEDIUM=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_SMALL=local:Qwen3.5-4B-Q4_0

LOCAL_BASE_URL=http://localhost:8080/v1
"@

    Set-Content -Path $envPath -Value $envContent -Encoding UTF8
    Success "Configuration updated"

    # --- Prompt for API keys ---
    Write-Host ""
    Header "API Key Setup (press Enter to skip any)"
    Write-Host ""

    $keyOpenai     = Read-Host "  OpenAI API key     "
    $keyAnthropic  = Read-Host "  Anthropic API key  "
    $keyGemini     = Read-Host "  Gemini API key     "
    $keyOpenrouter = Read-Host "  OpenRouter API key "

    $content = Get-Content $envPath -Raw
    if ($keyOpenai)     { $content = $content -replace "(?m)^OPENAI_API_KEY=.*",     "OPENAI_API_KEY=$keyOpenai" }
    if ($keyAnthropic)  { $content = $content -replace "(?m)^ANTHROPIC_API_KEY=.*",  "ANTHROPIC_API_KEY=$keyAnthropic" }
    if ($keyGemini)     { $content = $content -replace "(?m)^GEMINI_API_KEY=.*",     "GEMINI_API_KEY=$keyGemini" }
    if ($keyOpenrouter) { $content = $content -replace "(?m)^OPENROUTER_API_KEY=.*", "OPENROUTER_API_KEY=$keyOpenrouter" }
    Set-Content -Path $envPath -Value $content -Encoding UTF8

    $keysSet = @($keyOpenai, $keyAnthropic, $keyGemini, $keyOpenrouter) | Where-Object { $_ } | Measure-Object | Select-Object -ExpandProperty Count
    if ($keysSet -gt 0) {
        Success "$keysSet API key(s) saved"
    } else {
        Step "No API keys set - you can add them later with /config inside itertron"
    }
}

# --- Add to Windows PATH ---
function Add-ToPath {
    param([string]$InstallDir)

    $binDir = Join-Path $InstallDir "bin"

    # Add to user PATH
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not $userPath) { $userPath = "" }

    if ($userPath -notlike "*$binDir*") {
        $newPath = if ($userPath) { "$userPath;$binDir" } else { $binDir }
        [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
        Success "Added itertron to user PATH"
    }

    # Update current session PATH
    $env:PATH = "$env:PATH;$binDir"
}

# --- Main installation function ---
function Main {
    param([string[]]$args)

    # Parse command line arguments
    $forcePython = $false    # Skip Python if already installed
    $forceMinGit = $false    # Skip MinGit if already installed
    $forceLlama = $false     # Skip llama-server if already functional

    foreach ($arg in $args) {
        switch ($arg.ToLower()) {
            "--force-python" { $forcePython = $true }
            "--force-mingit" { $forceMinGit = $true }
            "--force-llama" { $forceLlama = $true }
            "--force-all" { $forcePython = $true; $forceMinGit = $true; $forceLlama = $true }
            "--help" {
                Write-Host "Usage: install.ps1 [options]"
                Write-Host ""
                Write-Host "Options:"
                Write-Host "  --force-python Force reinstall Python (default: skip if installed)"
                Write-Host "  --force-mingit Force install MinGit (default: skip if ANY git found)"
                Write-Host "  --force-llama   Force install llama-server (default: skip if functional)"
                Write-Host "  --force-all    Force reinstall all dependencies"
                Write-Host "  --help         Show this help"
                Write-Host ""
                Write-Host "Git Detection: Skips MinGit if Git for Windows, GitHub Desktop,"
                Write-Host "               or any other git installation is detected."
                Write-Host ""
                Write-Host "Note: Itertron bundles its own Node.js runtime - no system Node.js needed!"
                Write-Host ""
                exit 0
            }
        }
    }

    Write-Host ""
    Write-Host "  Setting up Itertron..." -ForegroundColor White
    Write-Host ""

    $arch = Get-Arch
    $installDir = Join-Path $env:LOCALAPPDATA "itertron"

    # Detect GPU for optimal performance
    $gpuInfo = Test-NvidiaGpu

    Write-Host ""
    Header "Installing Itertron..."
    Write-Host ""

    # Install components
    Install-Python   -Arch $arch -Force:$forcePython    # Optional for advanced features
    Install-Itertron -InstallDir $installDir -Arch $arch # Main binary + bundled Node.js

    Write-Host ""
    Header "Installing dependencies..."
    Write-Host ""

    Install-MinGit   -InstallDir $installDir -Arch $arch -Force:$forceMinGit # Git for version control

    Write-Host ""
    Header "Installing skills..."
    Write-Host ""

    Install-Skills

    Write-Host ""
    Header "Setting up local LLM server..."
    Write-Host ""

    try {
        $llamaBuildInfo = Install-LlamaServer -InstallDir $installDir -Arch $arch -GpuInfo $gpuInfo -Force:$forceLlama
    } catch {
        Warn "LLM server setup failed: $_"
        Warn "You can set it up later if you want to use local models."
        $llamaBuildInfo = $null
    }

    Write-Host ""
    Header "Configuring environment..."
    Write-Host ""

    Create-DefaultEnv -InstallDir $installDir -BuildInfo $llamaBuildInfo

    # Create LLM server launcher scripts only when vendor is local
    $envPath = Join-Path $env:USERPROFILE ".itertron\.env"
    $currentVendor = ""
    if (Test-Path $envPath) {
        $vendorLine = Get-Content $envPath | Where-Object { $_ -match "^LLM_VENDOR=" } | Select-Object -First 1
        if ($vendorLine) { $currentVendor = ($vendorLine -split "=", 2)[1].Trim() }
    }
    if ($currentVendor -eq "local") {
        Create-Launcher -InstallDir $installDir
    }

    Add-ToPath       -InstallDir $installDir

    # --- Final summary ---
    $version = if ($script:ItertronVersion) { $script:ItertronVersion } else { "latest" }
    $binDir = Join-Path $installDir "bin"

    Write-Host ""
    Write-Host "  " -NoNewline
    Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline
    Write-Host " Itertron successfully installed!" -ForegroundColor Green
    Write-Host ""
    Detail "Version:  $version"
    Detail "Location: $binDir"
    Write-Host ""

    if ($llamaBuildInfo) {
        Detail "LLM Server: $($llamaBuildInfo.Type)"
        $gpuStatus = if ($llamaBuildInfo.HasGpu) { "Available ($($llamaBuildInfo.GpuInfo))" } else { "Not detected (CPU-only)" }
        Detail "GPU:        $gpuStatus"
        Write-Host ""
    }

    Detail "OpenAI is set as the default vendor."
    Detail "Use /config inside itertron to set your API key."
    Detail "Use /config to switch vendors or enable local LLM."
    Write-Host ""
    Write-Host "  Next: Run " -NoNewline
    Write-Host "itertron" -ForegroundColor Green -NoNewline
    Write-Host " to get started"
    Write-Host ""
    Write-Host "  " -NoNewline
    Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline
    Write-Host " Installation complete!" -ForegroundColor Green
    Write-Host ""
}

# --- Entry point ---
$script:ItertronVersion = $null
if ($args) {
    Main -args $args
} else {
    Main
}
