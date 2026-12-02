# AJOSH Music Agent setup - Windows PowerShell 5.1 compatible.
# ASCII source so Windows PowerShell does not misread UTF-8 punctuation.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
[System.Windows.Forms.Application]::SetCompatibleTextRenderingDefault($false)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $root
$logDir = Join-Path $env:LOCALAPPDATA 'AJOSH\SetupLogs'
[void][IO.Directory]::CreateDirectory($logDir)
$script:logPath = Join-Path $logDir ('setup-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $PID + '.log')
$script:busy = $false
$script:done = $false
$script:runtimeDir = Join-Path $root 'runtime'
$script:runtimeVersion = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).devDependencies.electron

$form = New-Object Windows.Forms.Form
$form.Text = 'AJOSH Music Agent Setup'
$form.AutoScaleMode = 'Font'
$form.Font = New-Object Drawing.Font('Segoe UI', 10)
$form.ClientSize = New-Object Drawing.Size(720, 520)
$form.MinimumSize = New-Object Drawing.Size(600, 470)
$form.StartPosition = 'CenterScreen'
$form.BackColor = [Drawing.SystemColors]::Window
$form.ForeColor = [Drawing.SystemColors]::WindowText
$area = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea
if ($form.Width -gt $area.Width) { $form.Width = $area.Width }
if ($form.Height -gt $area.Height) { $form.Height = $area.Height }

# Docked layout, no fixed coordinates; footer stays visible when resized.
$layout = New-Object Windows.Forms.TableLayoutPanel
$layout.Dock = 'Fill'
$layout.ColumnCount = 1
$layout.RowCount = 9
$layout.Padding = New-Object Windows.Forms.Padding(22, 14, 22, 10)
[void]$layout.ColumnStyles.Add((New-Object Windows.Forms.ColumnStyle([Windows.Forms.SizeType]::Percent, 100)))
for ($i=0; $i -lt 9; $i++) {
    if ($i -eq 6) { [void]$layout.RowStyles.Add((New-Object Windows.Forms.RowStyle([Windows.Forms.SizeType]::Percent, 100))) }
    else { [void]$layout.RowStyles.Add((New-Object Windows.Forms.RowStyle([Windows.Forms.SizeType]::AutoSize))) }
}
$form.Controls.Add($layout)
function New-Label([string]$value, [int]$size, [bool]$bold) {
    $control = New-Object Windows.Forms.Label
    $control.Text = $value
    $control.AutoSize = $true
    $control.Dock = 'Top'
    $control.Margin = New-Object Windows.Forms.Padding(0, 3, 0, 6)
    $style = [Drawing.FontStyle]::Regular
    if ($bold) { $style = [Drawing.FontStyle]::Bold }
    $control.Font = New-Object Drawing.Font('Segoe UI', $size, $style)
    return $control
}
$title = New-Label 'AJOSH / Music Agent' 22 $true
$title.ForeColor = [Drawing.Color]::FromArgb(0, 100, 78)
$layout.Controls.Add($title,0,0)
$subtitle = New-Label 'Private by AJOSH | Installation and upgrade' 10 $false
$layout.Controls.Add($subtitle,0,1)
$intro = New-Label 'Close the old Music Agent from its system tray before installing. Your existing music and AI model are not removed.' 10 $false
$layout.Controls.Add($intro,0,2)
$status = New-Label 'Ready to install' 12 $true
$layout.Controls.Add($status,0,3)
$bar = New-Object Windows.Forms.ProgressBar
$bar.Dock = 'Top'
$bar.Height = 22
$bar.Margin = New-Object Windows.Forms.Padding(0,4,0,5)
$bar.Minimum = 0
$bar.Maximum = 100
$layout.Controls.Add($bar,0,4)
$detail = New-Label 'Select Install to begin. Electron is downloaded and verified only if needed.' 10 $false
$layout.Controls.Add($detail,0,5)
$log = New-Object Windows.Forms.TextBox
$log.Dock = 'Fill'
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = 'Both'
$log.WordWrap = $false
$log.BackColor = [Drawing.SystemColors]::Window
$log.ForeColor = [Drawing.SystemColors]::WindowText
$log.Font = New-Object Drawing.Font('Consolas', 10)
$log.Margin = New-Object Windows.Forms.Padding(0,5,0,5)
$layout.Controls.Add($log,0,6)
$hint = New-Label 'Install does not need npm. Build EXE is optional and needs Node.js and npm.' 9 $false
$layout.Controls.Add($hint,0,7)

$footer = New-Object Windows.Forms.FlowLayoutPanel
$footer.Dock = 'Fill'
$footer.AutoSize = $true
$footer.AutoSizeMode = 'GrowAndShrink'
$footer.FlowDirection = 'RightToLeft'
$footer.WrapContents = $true
$footer.Padding = New-Object Windows.Forms.Padding(0,5,0,0)
$footer.Margin = New-Object Windows.Forms.Padding(0,0,0,0)
$layout.Controls.Add($footer,0,8)
function New-Button([string]$label, [int]$width) {
    $button = New-Object Windows.Forms.Button
    $button.Text = $label
    $button.AutoSize = $true
    $button.MinimumSize = New-Object Drawing.Size($width, 38)
    $button.Padding = New-Object Windows.Forms.Padding(8,3,8,3)
    $button.Margin = New-Object Windows.Forms.Padding(6,3,0,3)
    $button.UseVisualStyleBackColor = $true
    $button.FlatStyle = 'System'
    return $button
}
$close = New-Button 'Close' 80
$install = New-Button 'Install and launch' 155
$build = New-Button 'Build EXE' 100
$openLog = New-Button 'Open log' 90
foreach($control in @($close,$install,$build,$openLog)) { [void]$footer.Controls.Add($control) }
$form.AcceptButton = $install
function Update-LabelWidths {
    $maxWidth = [Math]::Max(100, $layout.ClientSize.Width - 48)
    foreach($label in @($intro,$status,$detail,$hint)) { $label.MaximumSize = New-Object Drawing.Size($maxWidth,0) }
}
$form.Add_Resize({ Update-LabelWidths })
$form.Add_Shown({ Update-LabelWidths })
function Add-Log([string]$message) {
    if ([string]::IsNullOrWhiteSpace($message)) { return }
    [IO.File]::AppendAllText($script:logPath, $message + [Environment]::NewLine, [Text.Encoding]::UTF8)
    if ($log.TextLength -gt 100000) { $log.Text = $log.Text.Substring($log.TextLength - 50000) }
    $log.AppendText($message + [Environment]::NewLine)
    $log.SelectionStart = $log.TextLength
    $log.ScrollToCaret()
}
function Stage([int]$percent,[string]$message) {
    $bar.Style = 'Continuous'
    $bar.Value = $percent
    $status.ForeColor = [Drawing.SystemColors]::WindowText
    $status.Text = $message
    $detail.Text = "Overall step progress: $percent% (not download bytes)"
    Add-Log "[$percent%] $message"
    [Windows.Forms.Application]::DoEvents()
}
# Use a directly owned .NET Process with both redirected streams drained
# concurrently. WaitForExit and ExitCode refer to the same process handle.
function Run-Step([string]$program, [string]$commandLine, [int]$timeoutSeconds = 1800, [string]$downloadPath = '') {
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $program
    $info.Arguments = $commandLine
    $info.WorkingDirectory = $root
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $process = New-Object Diagnostics.Process
    $process.StartInfo = $info
    $clock = [Diagnostics.Stopwatch]::StartNew()
    try {
        Add-Log ('> ' + $program + ' ' + $commandLine)
        if (-not $process.Start()) { throw "Could not start $program" }
        $stdout = $process.StandardOutput.ReadLineAsync()
        $stderr = $process.StandardError.ReadLineAsync()
        $bar.Style = 'Marquee'
        $bar.MarqueeAnimationSpeed = 25
        while (($null -ne $stdout) -or ($null -ne $stderr) -or (-not $process.HasExited)) {
            for ($i=0; $i -lt 60; $i++) {
                if (($null -eq $stdout) -or (-not $stdout.IsCompleted)) { break }
                $line = $stdout.GetAwaiter().GetResult()
                if ($null -eq $line) { $stdout = $null; break }
                Add-Log $line
                $stdout = $process.StandardOutput.ReadLineAsync()
            }
            for ($i=0; $i -lt 60; $i++) {
                if (($null -eq $stderr) -or (-not $stderr.IsCompleted)) { break }
                $line = $stderr.GetAwaiter().GetResult()
                if ($null -eq $line) { $stderr = $null; break }
                Add-Log $line
                $stderr = $process.StandardError.ReadLineAsync()
            }
            if ($clock.Elapsed.TotalSeconds -ge $timeoutSeconds) {
                if (-not $process.HasExited) { $process.Kill() }
                throw "Timed out after $timeoutSeconds seconds: $program. Retry or check the log."
            }
            $detail.Text = ('Working... Elapsed: ' + $clock.Elapsed.ToString('hh\:mm\:ss') + ' | See live log below.')
            if ($downloadPath -and (Test-Path -LiteralPath $downloadPath -PathType Leaf)) {
                $bytes = (Get-Item -LiteralPath $downloadPath).Length
                $detail.Text = ('Downloaded {0:N1} MB | Elapsed: {1}' -f ($bytes / 1MB), $clock.Elapsed.ToString('hh\:mm\:ss'))
            }
            [Windows.Forms.Application]::DoEvents()
            Start-Sleep -Milliseconds 75
        }
        $process.WaitForExit()
        $exitCode = $process.ExitCode
        if ($null -eq $exitCode) { throw "Could not determine the exit code of $program. See setup log." }
        Add-Log "Process exit code: $exitCode"
        if ($exitCode -ne 0) { throw "Command failed with exit code ${exitCode}: $program $commandLine" }
    } finally {
        $clock.Stop()
        $bar.Style = 'Continuous'
        $process.Dispose()
    }
}
function Refresh-NodePath {
    $paths = @([Environment]::GetEnvironmentVariable('Path','Machine'),[Environment]::GetEnvironmentVariable('Path','User'),$env:Path,(Join-Path $env:ProgramFiles 'nodejs'))
    $env:Path = ($paths -join ';')
}
function Ensure-Shortcut([string]$targetDir,[string]$exePath) {
    if ([string]::IsNullOrWhiteSpace($targetDir) -or -not (Test-Path -LiteralPath $targetDir)) { return }
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut((Join-Path $targetDir 'AJOSH Music Agent.lnk'))
    $link.TargetPath = $exePath
    $link.Arguments = '"' + $root + '"'
    $link.WorkingDirectory = $root
    $link.Description = 'Private by AJOSH'
    if (Test-Path -LiteralPath (Join-Path $root 'icon.ico')) { $link.IconLocation = Join-Path $root 'icon.ico' }
    $link.Save()
}
# Standalone Electron release: the npm package is not required for normal use.
# A successful npm install does not imply that the binary was installed.
function Get-RuntimeArch {
    $arch = $env:PROCESSOR_ARCHITEW6432
    if ([string]::IsNullOrWhiteSpace($arch)) { $arch = $env:PROCESSOR_ARCHITECTURE }
    switch ($arch.ToUpperInvariant()) {
        'AMD64' { return 'x64' }
        'ARM64' { return 'arm64' }
        default { throw "This release requires 64-bit Windows (x64 or ARM64). Detected: $arch" }
    }
}
function Test-RuntimeFiles([string]$directory) {
    foreach ($relative in @('electron.exe','icudtl.dat','resources.pak','locales\en-US.pak','resources\default_app.asar')) {
        if (-not (Test-Path -LiteralPath (Join-Path $directory $relative) -PathType Leaf)) { return $false }
    }
    return $true
}
function Fetch-ReleaseFile([string]$url, [string]$destination) {
    $curl = Join-Path $env:SystemRoot 'System32\curl.exe'
    if (-not (Test-Path -LiteralPath $curl -PathType Leaf)) { throw 'Windows curl.exe is not available. Download the official release files manually as described in README.md.' }
    $partial = $destination + '.part'
    # Keep partial bytes on failure; curl resumes from the existing file size.
    # The fully downloaded Electron ZIP is verified against Electron's official SHA-256 before extraction.
    if (Test-Path -LiteralPath $partial -PathType Leaf) {
        $previousBytes = (Get-Item -LiteralPath $partial).Length
        Add-Log ('Resuming previous download: {0:N1} MB already saved.' -f ($previousBytes / 1MB))
    }
    $commandLine = '--fail --location --silent --show-error --retry 2 --continue-at - --connect-timeout 30 --max-time 900 --proto =https --proto-redir =https --output "' + $partial + '" "' + $url + '"'
    try {
        Run-Step $curl $commandLine 1200 $partial
    } catch {
        if (Test-Path -LiteralPath $partial -PathType Leaf) {
            $savedBytes = (Get-Item -LiteralPath $partial).Length
            Add-Log ('Incomplete download preserved ({0:N1} MB). Select Retry installation to resume.' -f ($savedBytes / 1MB))
        }
        throw
    }
    if (-not (Test-Path -LiteralPath $partial -PathType Leaf)) { throw 'Download finished without creating a file.' }
    Move-Item -LiteralPath $partial -Destination $destination -Force
}
function Get-ExpectedHash([string]$hashFile,[string]$asset) {
    $pattern = '^([0-9a-fA-F]{64})\s+\*?' + [regex]::Escape($asset) + '\s*$'
    $hashes = @(Get-Content -LiteralPath $hashFile | ForEach-Object {
        if ($_ -match $pattern) { $Matches[1].ToUpperInvariant() }
    })
    if ($hashes.Count -ne 1) { throw "The official checksum list has no unique SHA-256 entry for $asset. Check the download." }
    return $hashes[0]
}
# Rename an entire directory on the same volume, never move its contents one
# at a time. A failed rename leaves the original directory intact. Windows
# scanners or recently exited Electron processes may hold transient handles.
function Move-RuntimeDirectory([string]$source, [string]$destination) {
    for ($attempt = 1; $attempt -le 16; $attempt++) {
        if (!(Test-Path -LiteralPath $source -PathType Container)) { throw "Runtime directory missing: $source" }
        if (Test-Path -LiteralPath $destination) { throw "Runtime destination already exists: $destination" }
        try {
            [IO.Directory]::Move($source, $destination)
            return
        } catch {
            if ($attempt -eq 16) {
                throw "Could not rename runtime directory after 16 attempts. Close AJOSH from its tray (or restart Windows), then retry. The verified download is preserved. Source: $source. Destination: $destination. Windows error: $($_.Exception.Message)"
            }
            Add-Log "Runtime directory temporarily unavailable (attempt $attempt of 16). Retrying in 2 seconds."
            $detail.Text = 'Waiting for Windows to release runtime files...'
            [Windows.Forms.Application]::DoEvents()
            Start-Sleep -Seconds 2
        }
    }
}
function Install-Runtime {
    $arch = Get-RuntimeArch
    $version = $script:runtimeVersion
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Electron version is not pinned in package.json.' }
    $asset = "electron-v${version}-win32-${arch}.zip"
    $release = "https://github.com/electron/electron/releases/download/v$version/"
    $cache = Join-Path $root "runtime-downloads\v${version}-${arch}"
    [void][IO.Directory]::CreateDirectory($cache)
    $zip = Join-Path $cache $asset
    $hashFile = Join-Path $cache 'SHASUMS256.txt'
    Stage 15 "Preparing Electron $version ($arch)"
    Add-Log "Official release: $release"
    Add-Log "Download cache: $cache"
    if (!(Test-Path -LiteralPath $hashFile -PathType Leaf)) { Fetch-ReleaseFile ($release + 'SHASUMS256.txt') $hashFile }
    try { $expected = Get-ExpectedHash $hashFile $asset }
    catch {
        Add-Log 'Checksum list is invalid. Refreshing it from the official release.'
        Remove-Item -LiteralPath $hashFile -Force
        Fetch-ReleaseFile ($release + 'SHASUMS256.txt') $hashFile
        $expected = Get-ExpectedHash $hashFile $asset
    }
    if (Test-Path -LiteralPath $zip -PathType Leaf) {
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected) {
            Add-Log 'Cached archive checksum mismatch. Fetching a fresh copy.'
            Remove-Item -LiteralPath $zip -Force
        }
    }
    if (!(Test-Path -LiteralPath $zip -PathType Leaf)) {
        Stage 25 'Downloading the official Electron runtime'
        Fetch-ReleaseFile ($release + $asset) $zip
    } else { Add-Log 'Reusing verified cached Electron archive.' }
    Stage 48 'Verifying the Electron archive (SHA-256)'
    $actual = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
    if ($actual -ne $expected) {
        Remove-Item -LiteralPath $zip -Force
        throw 'Electron archive checksum mismatch. The invalid archive was removed. Retry the download.'
    }
    Add-Log "SHA-256 verified: $actual"
    $stageDir = Join-Path $root ('runtime-staging-' + [Guid]::NewGuid().ToString('N'))
    try {
        [void][IO.Directory]::CreateDirectory($stageDir)
        Stage 55 'Extracting and checking the Electron runtime'
        $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
        if (Test-Path -LiteralPath $tar -PathType Leaf) {
            Run-Step $tar ('-xf "' + $zip + '" -C "' + $stageDir + '"') 300
        } else {
            Expand-Archive -LiteralPath $zip -DestinationPath $stageDir -Force
        }
        if (!(Test-RuntimeFiles $stageDir)) { throw 'The verified archive did not extract all required runtime files. Check disk space and Windows security history.' }
        # Promote the verified extraction BEFORE running Electron. Never rename
        # the freshly tested executable after its Windows child processes exit.
        # Keep the previous runtime until the real startup test succeeds.
        Stage 65 'Installing Electron into its permanent folder'
        $old = $null
        if (Test-Path -LiteralPath $script:runtimeDir) {
            $old = Join-Path $root ('runtime-previous-' + [Guid]::NewGuid().ToString('N'))
            Move-RuntimeDirectory $script:runtimeDir $old
        }
        try {
            Move-RuntimeDirectory $stageDir $script:runtimeDir
            Test-AppLaunch (Join-Path $script:runtimeDir 'electron.exe')
        } catch {
            $installFailure = $_
            # If startup failed, restore the previous runtime where possible.
            # Keep it intact at its backup path if Windows prevents rollback.
            if ($old -and (Test-Path -LiteralPath $old -PathType Container)) {
                try {
                    if (Test-Path -LiteralPath $script:runtimeDir) {
                        $failed = Join-Path $root ('runtime-failed-' + [Guid]::NewGuid().ToString('N'))
                        Move-RuntimeDirectory $script:runtimeDir $failed
                        Add-Log "Failed runtime retained for diagnosis: $failed"
                    }
                    Move-RuntimeDirectory $old $script:runtimeDir
                    Add-Log 'Previous runtime restored.'
                } catch {
                    Add-Log "Rollback could not complete. Previous runtime preserved at: $old. $($_.Exception.Message)"
                }
            }
            throw $installFailure
        }
        if ($old -and (Test-Path -LiteralPath $old -PathType Container)) {
            Remove-Item -LiteralPath $old -Recurse -Force -ErrorAction SilentlyContinue
        }
        Add-Log 'Electron runtime installed and smoke-tested.'
    } finally {
        if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue }
    }
    return (Join-Path $script:runtimeDir 'electron.exe')
}
function Test-AppLaunch([string]$exePath) {
    Stage 72 'Testing the real AJOSH interface and local backend'
    $scratch = Join-Path ([IO.Path]::GetTempPath()) ('ajosh-smoke-' + [Guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($scratch)
    $oldSmokeDir = $env:AJOSH_SETUP_SMOKE_DIR
    try {
        $env:AJOSH_SETUP_SMOKE_DIR = $scratch
        $resultPath = Join-Path $scratch 'result.json'
        try { Run-Step $exePath ('"' + $root + '" --ajosh-setup-smoke') 90 }
        catch {
            if (Test-Path -LiteralPath $resultPath -PathType Leaf) { Add-Log ('Startup test result: ' + (Get-Content -LiteralPath $resultPath -Raw)) }
            throw
        }
        if (!(Test-Path -LiteralPath $resultPath -PathType Leaf)) { throw 'Electron exited without completing the application startup test. See the setup log.' }
        $result = Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json
        if ($result.ok -ne $true -or $result.electron -ne $script:runtimeVersion) { throw 'The application startup test did not pass or the Electron version is incorrect.' }
        Add-Log ('Application startup verified: ' + ($result | ConvertTo-Json -Compress))
    } finally {
        $env:AJOSH_SETUP_SMOKE_DIR = $oldSmokeDir
        Remove-Item -LiteralPath $scratch -Recurse -Force -ErrorAction SilentlyContinue
    }
}
function Install-App([bool]$package) {
    if ($script:busy) { return }
    $script:busy = $true
    $script:done = $false
    $install.Enabled = $false; $build.Enabled = $false; $close.Enabled = $false
    try {
        Stage 5 'Checking Windows prerequisites and AJOSH project files'
        $null = Get-RuntimeArch
        foreach ($name in @('main.js','index.html','preload.js','renderer.js','style.css','wizard.js','tasks.js','selection.js','tools-windows.js','assets\hero-record.webp','sample-history.json','package.json')) {
            if (!(Test-Path -LiteralPath (Join-Path $root $name) -PathType Leaf)) { throw "Missing $name. Extract the complete AJOSH ZIP first." }
        }
        if ($package) {
            # Only developers building a distributable installer need npm.
            Refresh-NodePath
            if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'EXE packaging requires Node.js LTS. Normal Install does not need Node.js.' }
            if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'EXE packaging requires npm. Normal Install does not need npm.' }
            Stage 20 'Installing developer dependencies for EXE packaging'
            Run-Step $env:ComSpec '/d /c npm.cmd install --include=dev --ignore-scripts=false --no-audit --no-fund'
            Stage 45 'Explicitly installing the Electron binary'
            Run-Step $env:ComSpec '/d /c npm.cmd run install:electron'
            $exe = Join-Path $root 'node_modules\electron\dist\electron.exe'
            if (!(Test-RuntimeFiles (Split-Path -Parent $exe))) { throw 'The npm Electron runtime is incomplete. Normal Install is available without npm.' }
            Test-AppLaunch $exe
            Stage 80 'Running tests and building the Windows NSIS installer'
            Run-Step $env:ComSpec '/d /c npm.cmd test'
            Run-Step $env:ComSpec '/d /c npm.cmd run dist:win'
            $appVersion = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
            $installer = Join-Path $root ('dist\AJOSH-MusicAgent-Setup-' + $appVersion + '.exe')
            if (!(Test-Path -LiteralPath $installer -PathType Leaf)) { throw 'No installer executable was found in dist.' }
            Stage 100 'Windows installer created successfully'
            Start-Process explorer.exe -ArgumentList ('"' + (Join-Path $root 'dist') + '"')
        } else {
            # The runtime is installed and tested independently of npm.
            $exe = Join-Path $script:runtimeDir 'electron.exe'
            $ready = $false
            if (Test-RuntimeFiles $script:runtimeDir) {
                Add-Log 'Checking previously installed standalone Electron runtime.'
                try { Test-AppLaunch $exe; $ready = $true }
                catch { Add-Log ('Existing runtime test failed: ' + $_.Exception.Message) }
            }
            if (-not $ready) { $exe = Install-Runtime }
            Stage 88 'Creating desktop and Start menu shortcuts'
            Ensure-Shortcut ([Environment]::GetFolderPath('Desktop')) $exe
            Ensure-Shortcut ([Environment]::GetFolderPath('Programs')) $exe
            Stage 95 'Launching AJOSH Music Agent'
            $null = Start-Process -FilePath $exe -ArgumentList ('"' + $root + '"') -WorkingDirectory $root -PassThru
            Stage 100 'Installation complete - startup test passed'
            $detail.Text = 'Open Guided setup in AJOSH to verify your local AI and audio tools.'
        }
        $script:done = $true
    } catch {
        $bar.Style = 'Continuous'
        $status.Text = 'Installation failed. You can retry.'
        $status.ForeColor = [Drawing.Color]::DarkRed
        $detail.Text = 'Select Open log to view the full diagnostic file.'
        Add-Log ('ERROR: ' + $_.Exception.Message)
        Add-Log ($_ | Out-String)
    } finally {
        $script:busy = $false
        $install.Enabled = $true; $build.Enabled = $true; $close.Enabled = $true
        if ($script:done) { $close.Text = 'Finish'; $form.AcceptButton = $close }
        else { $install.Text = 'Retry installation'; $form.AcceptButton = $install }
    }
}
$install.Add_Click({ Install-App $false })
$build.Add_Click({ Install-App $true })
$openLog.Add_Click({ if (Test-Path -LiteralPath $script:logPath) { Start-Process notepad.exe -ArgumentList ('"' + $script:logPath + '"') } })
$close.Add_Click({ $form.Close() })
$form.Add_FormClosing({ param($sender,$eventArgs) if ($script:busy) { $eventArgs.Cancel = $true } })
Add-Log ('AJOSH setup started: ' + (Get-Date))
Add-Log ('Project directory: ' + $root)
Add-Log ('Setup log: ' + $script:logPath)
[void]$form.ShowDialog()
