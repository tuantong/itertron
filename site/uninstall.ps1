# Itertron uninstaller for Windows
# Usage: powershell -c "irm https://itertron.com/uninstall.ps1 | iex"
$ErrorActionPreference = "Stop"

# --- Output Helpers ---
function Header  { param([string]$msg) Write-Host "`n  $msg" -ForegroundColor White -NoNewline; Write-Host "" }
function Step    { param([string]$msg) Write-Host "  $msg" -ForegroundColor DarkGray }
function Success { param([string]$msg) Write-Host "  " -NoNewline; Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline; Write-Host " $msg" }
function Detail  { param([string]$msg) Write-Host "    $msg" }
function Warn    { param([string]$msg) Write-Host "  ! $msg" -ForegroundColor Yellow }
function Err     { param([string]$msg) Write-Host "`n  " -NoNewline; Write-Host ([char]0x2716) -ForegroundColor Red -NoNewline; Write-Host " $msg" -ForegroundColor Red; exit 1 }

function Stop-ItertronProcesses {
    Step "Stopping Itertron processes..."

    # Stop processes by name
    $processNames = @("itertron", "llama-server")

    foreach ($processName in $processNames) {
        try {
            $processes = Get-Process -Name $processName -ErrorAction SilentlyContinue
            if ($processes) {
                foreach ($process in $processes) {
                    # Check if it's actually an Itertron-related process
                    $isItertronProcess = $false
                    try {
                        $commandLine = (Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id)" -ErrorAction SilentlyContinue).CommandLine
                        if ($commandLine -and ($commandLine -like "*itertron*" -or $commandLine -like "*llama-server*")) {
                            $isItertronProcess = $true
                        }
                    } catch { }

                    if ($isItertronProcess -or $processName -eq "itertron") {
                        Step "Stopping $($process.Name) (PID: $($process.Id))..."
                        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
                    }
                }
            }
        } catch {
            # Process may have already stopped
        }
    }

    # Wait a moment for processes to stop
    Start-Sleep -Milliseconds 500
}

function Remove-ItertronFromPath {
    param([string]$InstallDir)

    $binDir = Join-Path $InstallDir "bin"

    # Remove from user PATH
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($userPath -and $userPath -like "*$binDir*") {
        $pathEntries = $userPath -split ";" | Where-Object { $_ -ne $binDir -and $_ -ne "" }
        $newPath = $pathEntries -join ";"
        [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
        Success "Removed itertron from user PATH"
    }

    # Check system PATH (in case it was added there)
    try {
        $systemPath = [Environment]::GetEnvironmentVariable("Path", "Machine")
        if ($systemPath -and $systemPath -like "*$binDir*") {
            Warn "Itertron found in system PATH - may require administrator privileges to remove"
            Warn "You can manually remove: $binDir"
        }
    } catch {
        # May not have permissions to read system PATH
    }
}

function Remove-ItertronRegistryEntries {
    Step "Cleaning up registry entries..."

    # Remove any application registrations
    $appKeys = @(
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Itertron",
        "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Itertron"
    )

    foreach ($key in $appKeys) {
        if (Test-Path $key) {
            try {
                Remove-Item $key -Recurse -Force -ErrorAction SilentlyContinue
                Success "Removed registry key: $key"
            } catch {
                Warn "Could not remove registry key: $key"
            }
        }
    }
}

function Remove-ItertronStartMenuEntries {
    Step "Removing Start Menu entries..."

    $startMenuPaths = @(
        "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Itertron",
        "$env:ALLUSERSPROFILE\Microsoft\Windows\Start Menu\Programs\Itertron"
    )

    foreach ($path in $startMenuPaths) {
        if (Test-Path $path) {
            try {
                Remove-Item $path -Recurse -Force
                Success "Removed Start Menu folder"
            } catch {
                Warn "Could not remove Start Menu folder: $path"
            }
        }
    }
}

function Remove-ItertronDesktopShortcuts {
    Step "Removing desktop shortcuts..."

    $desktopPaths = @(
        "$env:USERPROFILE\Desktop\Itertron.lnk",
        "$env:PUBLIC\Desktop\Itertron.lnk"
    )

    foreach ($shortcut in $desktopPaths) {
        if (Test-Path $shortcut) {
            try {
                Remove-Item $shortcut -Force
                Success "Removed desktop shortcut"
            } catch {
                Warn "Could not remove desktop shortcut: $shortcut"
            }
        }
    }
}

function Remove-ItertronUserData {
    param([boolean]$RemoveUserData = $false)

    if ($RemoveUserData) {
        Step "Removing user data and configuration..."

        $userDataPaths = @(
            "$env:APPDATA\itertron",
            "$env:LOCALAPPDATA\itertron-updater",
            "$env:USERPROFILE\.itertron"
        )

        foreach ($path in $userDataPaths) {
            if (Test-Path $path) {
                try {
                    Remove-Item $path -Recurse -Force
                    Success "Removed: $path"
                } catch {
                    Warn "Could not remove: $path"
                }
            }
        }
    } else {
        Step "Preserving user data and configuration"
    }
}

function Remove-TempFiles {
    Step "Cleaning up temporary files..."

    # Only clean up files specifically related to Itertron installation
    $tempPatterns = @(
        "itertron*.zip",
        "itertron*.tar.gz",
        "llama-cpp*.zip",
        "mingit*.zip",
        "python-installer*.exe",
        "vc_redist*.exe"
    )

    $removedCount = 0
    foreach ($pattern in $tempPatterns) {
        try {
            $files = Get-ChildItem -Path $env:TEMP -Name $pattern -ErrorAction SilentlyContinue
            foreach ($file in $files) {
                $fullPath = Join-Path $env:TEMP $file
                try {
                    # Use proper parameters to avoid confirmation prompts
                    Remove-Item $fullPath -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue
                    $removedCount++
                } catch {
                    # Ignore errors for temp file cleanup
                }
            }
        } catch {
            # Continue if pattern search fails
        }
    }

    if ($removedCount -gt 0) {
        Success "Removed $removedCount temporary files"
    }
}

function Remove-LocalModels {
    Header "Cleaning up local LLM models..."
    Write-Host ""

    # Stop any running MLX/llama-server processes
    $modelProcesses = Get-Process -Name "*llama*", "*mlx*", "*python*" -ErrorAction SilentlyContinue | Where-Object {
        $_.ProcessName -like "*llama*" -or $_.ProcessName -like "*mlx*" -or
        ($_.ProcessName -eq "python" -and (Get-CimInstance Win32_Process -Filter "ProcessId = $($_.Id)" -ErrorAction SilentlyContinue).CommandLine -like "*mlx_lm*")
    }

    if ($modelProcesses) {
        Step "Stopping MLX/llama-server processes..."
        foreach ($process in $modelProcesses) {
            try {
                Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
            } catch { }
        }
        Start-Sleep -Milliseconds 1000
    }

    # Clean up Hugging Face cached models (MLX and GGUF)
    $huggingfaceCache = Join-Path $env:USERPROFILE ".cache\huggingface\hub"

    if (Test-Path $huggingfaceCache) {
        Step "Removing cached Qwen3.5-4B models..."

        # Remove Qwen3.5-4B models specifically (both MLX and GGUF)
        $qwenModels = Get-ChildItem -Path $huggingfaceCache -Directory -ErrorAction SilentlyContinue | Where-Object {
            $_.Name -like "*Qwen3.5-4B*" -or $_.Name -like "*Qwen3*"
        }

        foreach ($modelDir in $qwenModels) {
            $fullPath = $modelDir.FullName
            try {
                # Get model size before removal
                $modelSize = (Get-ChildItem -Path $fullPath -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
                $modelSizeMB = if ($modelSize) { [math]::Round($modelSize / 1MB, 1) } else { "unknown" }

                Step "Removing $($modelDir.Name) ($modelSizeMB MB)..."
                Remove-Item $fullPath -Recurse -Force -ErrorAction SilentlyContinue
            } catch {
                Warn "Could not remove: $fullPath"
            }
        }

        # Remove lock files for Qwen models
        $lockDir = Join-Path $huggingfaceCache ".locks"
        if (Test-Path $lockDir) {
            $lockFiles = Get-ChildItem -Path $lockDir -ErrorAction SilentlyContinue | Where-Object {
                $_.Name -like "*Qwen3*" -or $_.Name -like "*Qwen*"
            }
            foreach ($lockFile in $lockFiles) {
                try {
                    Remove-Item $lockFile.FullName -Force -ErrorAction SilentlyContinue
                } catch { }
            }
        }

        # Show remaining cache size
        try {
            $cacheSize = (Get-ChildItem -Path $huggingfaceCache -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
            $cacheSizeMB = [math]::Round($cacheSize / 1MB, 2)
            Success "Models cleaned up (remaining cache: $cacheSizeMB MB)"
        } catch {
            Success "Models cleaned up"
        }
    } else {
        Step "No Qwen3.5-4B models found to remove"
    }
}

function Main {
    param([string[]]$args)

    $installDir = Join-Path $env:LOCALAPPDATA "itertron"
    $removeUserData = $false
    $force = $false
    $warnings = @()

    # Parse command line arguments
    foreach ($arg in $args) {
        switch ($arg.ToLower()) {
            "--all" { $removeUserData = $true }
            "--user-data" { $removeUserData = $true }
            "--force" { $force = $true }
            "--help" {
                Write-Host "Usage: uninstall.ps1 [options]"
                Write-Host ""
                Write-Host "Options:"
                Write-Host "  --all        Remove everything including user data"
                Write-Host "  --user-data  Remove user data and configurations"
                Write-Host "  --force      Skip confirmation prompts"
                Write-Host "  --help       Show this help"
                Write-Host ""
                exit 0
            }
        }
    }

    Write-Host ""
    Write-Host "  Uninstalling Itertron..." -ForegroundColor White
    Write-Host ""

    # Check if Itertron is installed
    if (-not (Test-Path $installDir)) {
        Step "Itertron installation not found at: $installDir"

        # Check alternative locations
        $alternativeLocations = @(
            "C:\Program Files\itertron",
            "C:\Program Files (x86)\itertron",
            "$env:APPDATA\itertron"
        )

        $foundAlternative = $false
        foreach ($altLocation in $alternativeLocations) {
            if (Test-Path $altLocation) {
                $installDir = $altLocation
                $foundAlternative = $true
                Step "Found alternative installation at: $installDir"
                break
            }
        }

        if (-not $foundAlternative) {
            Step "No Itertron installation found. Cleaning up remaining traces..."
            Write-Host ""
            Remove-ItertronFromPath -InstallDir $installDir
            Remove-ItertronRegistryEntries
            Remove-ItertronStartMenuEntries
            Remove-ItertronDesktopShortcuts
            Remove-TempFiles
            Write-Host ""
            Success "Cleanup complete"
            Write-Host ""
            exit 0
        }
    }

    # Show what will be removed
    Step "The following will be removed:"
    Detail "Installation: $installDir"
    if ($removeUserData) {
        Detail "User data and configurations"
    }
    Detail "PATH entries, registry entries, shortcuts"
    Detail "Local LLM models"
    Write-Host ""

    # Confirm uninstall
    if (-not $force) {
        $confirmation = Read-Host "  Continue with uninstall? (y/N)"
        if ($confirmation -ne "y" -and $confirmation -ne "Y") {
            Write-Host ""
            Step "Uninstall cancelled"
            Write-Host ""
            exit 0
        }
    }

    # Begin uninstall process
    try {
        Write-Host ""
        Header "Removing installation..."
        Write-Host ""

        # Stop any running processes
        Stop-ItertronProcesses

        # Remove from PATH
        Remove-ItertronFromPath -InstallDir $installDir

        # Remove installation directory
        Step "Removing $installDir..."
        if (Test-Path $installDir) {
            try {
                Remove-Item $installDir -Recurse -Force
                Success "Installation directory removed"
            } catch {
                $warnings += "Could not completely remove installation directory: $_"
                try {
                    # Try to remove what we can
                    Get-ChildItem $installDir -Recurse | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue
                } catch { }
            }
        }

        Write-Host ""
        Header "Cleaning up system integration..."
        Write-Host ""

        # Clean up system integration
        Remove-ItertronRegistryEntries
        Remove-ItertronStartMenuEntries
        Remove-ItertronDesktopShortcuts
        Remove-TempFiles

        # Clean up local models (MLX/GGUF)
        Write-Host ""
        Remove-LocalModels

        # Handle user data
        Write-Host ""
        Remove-ItertronUserData -RemoveUserData $removeUserData

        # --- Final summary ---
        $success = $warnings.Count -eq 0

        Write-Host ""
        Write-Host "  " -NoNewline
        Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline
        if ($success) {
            Write-Host " Itertron successfully uninstalled!" -ForegroundColor Green
        } else {
            Write-Host " Itertron uninstalled with warnings" -ForegroundColor Yellow
        }
        Write-Host ""

        if ($success) {
            Detail "Installation directory removed"
            Detail "PATH entries cleaned up"
            Detail "Registry entries removed"
            Detail "Shortcuts cleaned up"
            Detail "Local LLM models cleaned up"
        }

        if ($warnings -and $warnings.Count -gt 0) {
            Write-Host ""
            Warn "The following issues occurred:"
            foreach ($warning in $warnings) {
                Detail $warning
            }
            Write-Host ""
            Warn "You may need to manually clean up remaining files"
        }

        Write-Host ""
        Write-Host "  " -NoNewline
        Write-Host ([char]0x2714) -ForegroundColor Green -NoNewline
        Write-Host " Uninstall complete!" -ForegroundColor Green
        Write-Host ""

    } catch {
        Err "Uninstall failed: $_"
    }
}

# Check if script is being run with parameters
if ($args) {
    Main -args $args
} else {
    Main
}
