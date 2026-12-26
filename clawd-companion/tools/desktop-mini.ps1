param(
  [string]$StateUrl = 'http://127.0.0.1:17890/state',
  [string]$BridgeUrl = 'http://127.0.0.1:17890/',
  [switch]$SelfTest,
  [switch]$NoAutoStartBridge,
  [int]$UiSmokeMs = 0
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$script:ProjectRoot = Split-Path -Parent $PSScriptRoot
$script:GifRoot = Join-Path $script:ProjectRoot 'images\gif'
$script:StateFile = Join-Path $env:LOCALAPPDATA 'ClawdCompanion\web-mini-state.json'
$script:PidFile = Join-Path $env:LOCALAPPDATA 'ClawdCompanion\desktop-mini.pid'
$script:drag = @{ active = $false; moved = $false; startX = 0; startY = 0; formX = 0; formY = 0; source = $null }
$script:suppressClickUntil = 0L

function Convert-ToneColor([string]$tone) {
  switch ($tone) {
    'working' { return '#e56a3f' }
    'waiting' { return '#d98a00' }
    'done' { return '#2f9f61' }
    'error' { return '#e0454d' }
    default { return '#7e7392' }
  }
}

function Describe-State($data) {
  if ($null -eq $data) {
    return @{
      Gif = 'hello.gif'; Title = '未连接本地桥接'; Detail = '请双击 tools\start-bridge.bat，或重新运行 start-mini.bat'; Agent = ''
      Counts = '只读桌面小窗 · 不读取内存中的网页状态'; Tone = 'idle'; BadgeAlert = ''
    }
  }
  $state = [string]$data.state
  $phase = [string]$data.phase
  $gif = 'thinking.gif'
  $title = '待机中'
  $tone = 'idle'
  if ($state -eq 'approval') { $gif = 'proceed.gif'; $title = '等你确认'; $tone = 'waiting' }
  elseif ($state -eq 'working') {
    $tone = 'working'
    if ($phase -eq 'tool') { $gif = 'loop.gif'; $title = '干活中' }
    elseif ($phase -eq 'replying') { $gif = 'works.gif'; $title = '回复中' }
    else { $gif = 'thinking.gif'; $title = '思考中' }
  } elseif ($state -eq 'done') { $gif = 'passed.gif'; $title = '完成啦！'; $tone = 'done' }
  elseif ($state -eq 'error') { $gif = 'error.gif'; $title = '出错了'; $tone = 'error' }
  elseif ($state -eq 'stopped') { $gif = 'esc.gif'; $title = '已停止'; $tone = 'idle' }

  $agents = @()
  if ($null -ne $data.agents) { $agents = @($data.agents) }
  $approval = 0; $working = 0; $done = 0; $errorCount = 0; $dsh = 0; $cc = 0; $codex = 0
  foreach ($agent in $agents) {
    if ([string]$agent.state -eq 'approval') { $approval += 1 }
    elseif ([string]$agent.state -eq 'working') { $working += 1 }
    elseif ([string]$agent.state -eq 'done') { $done += 1 }
    elseif ([string]$agent.state -eq 'error') { $errorCount += 1 }
    if ([string]$agent.source -eq 'dsh') { $dsh += 1 }
    elseif ([string]$agent.source -eq 'claude-code') { $cc += 1 }
    elseif ([string]$agent.source -eq 'codex') { $codex += 1 }
  }
  $alert = ''
  if ($approval -gt 0) { $alert = "✋ $approval" }
  elseif (($done + $errorCount) -gt 0) { $alert = "● $($done + $errorCount)" }
  $detail = [string]$data.detail
  if (-not $detail) { $detail = $title }
  $agentTitle = [string]$data.title
  $agentLine = if ($agentTitle) { "当前：$agentTitle" } else { '当前：暂无 Agent' }
  $countsLine = "共 $($agents.Count) 条 · 等确认 $approval · 工作中 $working`r`nDSH $dsh · Claude Code $cc · Codex $codex"
  return @{
    Gif = $gif; Title = $title; Detail = $detail; Agent = $agentLine
    Counts = $countsLine; Tone = $tone; BadgeAlert = $alert
  }
}

function Resolve-NodeExe {
  $dshNode = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
  if (Test-Path -LiteralPath $dshNode) { return $dshNode }
  $command = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($null -eq $command) { $command = Get-Command node -ErrorAction SilentlyContinue }
  if ($null -ne $command) { return $command.Source }
  return ''
}

function Start-BridgeIfNeeded {
  if ($NoAutoStartBridge) { return }
  try {
    $health = Invoke-RestMethod -Uri ($BridgeUrl.TrimEnd('/') + '/health') -TimeoutSec 1
    if ($health.ok) { return }
  } catch { }
  $node = Resolve-NodeExe
  if (-not $node) { return }
  $bridge = Join-Path $PSScriptRoot 'dsh-bridge.js'
  if (-not (Test-Path -LiteralPath $bridge)) { return }
  try { Start-Process -FilePath $node -ArgumentList @('"' + $bridge + '"') -WindowStyle Hidden | Out-Null } catch { }
}

function Read-MiniState {
  $saved = @{ x = $null; y = $null; pinned = $true; collapsed = $false }
  try {
    if (Test-Path -LiteralPath $script:StateFile) {
      $json = Get-Content -LiteralPath $script:StateFile -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($null -ne $json.x -and $null -ne $json.y) { $saved.x = [int]$json.x; $saved.y = [int]$json.y }
      if ($null -ne $json.pinned) { $saved.pinned = [bool]$json.pinned }
      if ($null -ne $json.collapsed) { $saved.collapsed = [bool]$json.collapsed }
    }
  } catch { }
  return $saved
}

if ($SelfTest) {
  $sample = '{"state":"working","phase":"tool","detail":"正在使用 pwsh 干活…","title":"测试任务","agents":[{"state":"working","source":"dsh"},{"state":"approval","source":"claude-code"},{"state":"idle","source":"codex"}]}' | ConvertFrom-Json
  $view = Describe-State $sample
  if ($view.Gif -ne 'loop.gif' -or $view.Title -ne '干活中' -or $view.Tone -ne 'working' -or $view.BadgeAlert -ne '✋ 1') { throw 'Describe-State working sample failed' }
  if ($view.Counts -notmatch '共 3 条' -or $view.Counts -notmatch 'DSH 1' -or $view.Counts -notmatch 'Claude Code 1' -or $view.Counts -notmatch 'Codex 1') { throw 'Describe-State counts failed' }
  $wait = Describe-State ('{"state":"approval","phase":"approval","detail":"等待确认","title":"审批","agents":[]}' | ConvertFrom-Json)
  if ($wait.Gif -ne 'proceed.gif' -or $wait.Tone -ne 'waiting') { throw 'Describe-State waiting sample failed' }
  $offline = Describe-State $null
  if ($offline.Title -ne '未连接本地桥接') { throw 'Describe-State offline sample failed' }
  Write-Output 'DESKTOP_MINI_SELFTEST_OK'
  exit 0
}

if (-not $SelfTest) {
  $mutexName = if ($UiSmokeMs -gt 0) { 'Local\ClawdCompanionDesktopMiniSmoke' } else { 'Local\ClawdCompanionDesktopMini' }
  $script:mutex = New-Object System.Threading.Mutex($false, $mutexName)
  $createdNew = $false
  try { $createdNew = $script:mutex.WaitOne(0) }
  catch [System.Threading.AbandonedMutexException] { $createdNew = $true }
  if (-not $createdNew) { exit 0 }
}

Start-BridgeIfNeeded
$script:saved = Read-MiniState
$script:pinned = [bool]$script:saved.pinned
$script:collapsed = [bool]$script:saved.collapsed
$script:lastGif = ''

$colors = @{
  Ink = '#2b2748'; Text = '#3a3458'; Muted = '#8c7f9d'; Card = '#fffaf1'; Wall = '#ffefd9'; Accent = '#ff8256'; Shadow = '#e9b98e'; Button = '#fff4e4'; MutedBg = '#f3e5d1'
}
function Get-Color([string]$hex) { return [System.Drawing.ColorTranslator]::FromHtml($hex) }

$script:fontTitle = New-Object System.Drawing.Font('Microsoft YaHei UI', [single]14, [System.Drawing.FontStyle]::Bold)
$script:fontState = New-Object System.Drawing.Font('Microsoft YaHei UI', [single]15, [System.Drawing.FontStyle]::Bold)
$script:fontBody = New-Object System.Drawing.Font('Microsoft YaHei UI', [single]9.5)
$script:fontSmall = New-Object System.Drawing.Font('Microsoft YaHei UI', [single]8.5)
$script:fontButton = New-Object System.Drawing.Font('Microsoft YaHei UI', [single]8.5, [System.Drawing.FontStyle]::Bold)

function New-SolidControl([string]$type) {
  $control = New-Object $type
  $control.BackColor = Get-Color $colors.Card
  $control.ForeColor = Get-Color $colors.Text
  return $control
}
function New-FlatButton([string]$text, [int]$x, [int]$y, [int]$width, [int]$height, [bool]$primary) {
  $button = New-Object System.Windows.Forms.Button
  $button.Text = $text
  $button.Location = New-Object System.Drawing.Point($x, $y)
  $button.Size = New-Object System.Drawing.Size($width, $height)
  $button.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
  $button.FlatAppearance.BorderSize = 0
  $button.Font = $script:fontButton
  $button.Cursor = [System.Windows.Forms.Cursors]::Hand
  if ($primary) { $button.BackColor = Get-Color $colors.Accent; $button.ForeColor = [System.Drawing.Color]::White }
  else { $button.BackColor = Get-Color $colors.Button; $button.ForeColor = Get-Color $colors.Text }
  $button.UseVisualStyleBackColor = $false
  return $button
}
function New-TextLabel([string]$text, [int]$x, [int]$y, [int]$width, [int]$height, $font, [string]$color, [bool]$wrap) {
  $label = New-Object System.Windows.Forms.Label
  $label.Text = $text
  $label.Location = New-Object System.Drawing.Point($x, $y)
  $label.Size = New-Object System.Drawing.Size($width, $height)
  $label.Font = $font
  $label.ForeColor = Get-Color $color
  $label.BackColor = [System.Drawing.Color]::Transparent
  $label.AutoSize = $false
  $label.UseMnemonic = $false
  $label.AutoEllipsis = ($wrap -eq $false)
  return $label
}
function Set-RoundedRegion($target, [int]$radius) {
  $rect = $target.ClientRectangle
  if ($rect.Width -le 0 -or $rect.Height -le 0) { return }
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
  $path.AddArc(($rect.Right - $d), $rect.Y, $d, $d, 270, 90)
  $path.AddArc(($rect.Right - $d), ($rect.Bottom - $d), $d, $d, 0, 90)
  $path.AddArc($rect.X, ($rect.Bottom - $d), $d, $d, 90, 90)
  $path.CloseFigure()
  $old = $target.Region
  $target.Region = New-Object System.Drawing.Region($path)
  if ($null -ne $old) { $old.Dispose() }
  $path.Dispose()
}

$script:form = New-Object System.Windows.Forms.Form
$script:form.Text = 'Clawd 桌面小窗'
$script:form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
$script:form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
$script:form.ShowInTaskbar = $true
$script:form.TopMost = $script:pinned
$script:form.BackColor = Get-Color $colors.Card
$script:form.ForeColor = Get-Color $colors.Text
$script:form.ClientSize = New-Object System.Drawing.Size(380, 224)
$script:form.MinimizeBox = $false
$script:form.MaximizeBox = $false
$script:form.BackColor = Get-Color $colors.Card

$script:expandedPanel = New-SolidControl 'System.Windows.Forms.Panel'
$script:expandedPanel.Dock = [System.Windows.Forms.DockStyle]::Fill
$script:expandedPanel.BackColor = Get-Color $colors.Card
$script:header = New-SolidControl 'System.Windows.Forms.Panel'
$script:header.Location = New-Object System.Drawing.Point(0, 0)
$script:header.Size = New-Object System.Drawing.Size(380, 34)
$script:header.BackColor = Get-Color $colors.Wall
$script:expandedPanel.Controls.Add($script:header)
$script:grip = New-TextLabel '⋮⋮' 6 6 24 24 $script:fontTitle $colors.Muted $false
$script:grip.Cursor = [System.Windows.Forms.Cursors]::SizeAll
$script:gripText = New-TextLabel 'Clawd 小窗' 32 7 108 22 $script:fontButton $colors.Text $false
$script:header.Controls.Add($script:grip)
$script:header.Controls.Add($script:gripText)
$script:pinBtn = New-FlatButton '置顶:开' 142 4 80 27 $false
$script:webBtn = New-FlatButton '网页' 226 4 56 27 $true
$script:collapseBtn = New-FlatButton '–' 286 4 32 27 $false
$script:closeBtn = New-FlatButton '×' 322 4 32 27 $false
$script:header.Controls.Add($script:pinBtn)
$script:header.Controls.Add($script:webBtn)
$script:header.Controls.Add($script:collapseBtn)
$script:header.Controls.Add($script:closeBtn)

$script:stageFrame = New-SolidControl 'System.Windows.Forms.Panel'
$script:stageFrame.Location = New-Object System.Drawing.Point(12, 44)
$script:stageFrame.Size = New-Object System.Drawing.Size(126, 154)
$script:stageFrame.BackColor = Get-Color $colors.Ink
$script:expandedPanel.Controls.Add($script:stageFrame)
$script:expandedPic = New-Object System.Windows.Forms.PictureBox
$script:expandedPic.Location = New-Object System.Drawing.Point(2, 2)
$script:expandedPic.Size = New-Object System.Drawing.Size(122, 150)
$script:expandedPic.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
$script:expandedPic.BackColor = Get-Color $colors.Wall
$script:stageFrame.Controls.Add($script:expandedPic)

$script:stateLabel = New-TextLabel '连接中…' 148 43 220 30 $script:fontState $colors.Muted $false
$script:detailLabel = New-TextLabel '正在连接本地桥接…' 148 75 220 42 $script:fontBody $colors.Text $true
$script:agentLabel = New-TextLabel '当前：—' 148 121 220 20 $script:fontSmall $colors.Text $false
$script:countsLabel = New-TextLabel '正在读取 Agent…' 148 145 220 54 $script:fontSmall $colors.Muted $true
$script:expandedPanel.Controls.Add($script:stateLabel)
$script:expandedPanel.Controls.Add($script:detailLabel)
$script:expandedPanel.Controls.Add($script:agentLabel)
$script:expandedPanel.Controls.Add($script:countsLabel)

$script:collapsedPanel = New-SolidControl 'System.Windows.Forms.Panel'
$script:collapsedPanel.Dock = [System.Windows.Forms.DockStyle]::Fill
$script:collapsedPanel.BackColor = Get-Color $colors.Card
$script:badgePic = New-Object System.Windows.Forms.PictureBox
$script:badgePic.Location = New-Object System.Drawing.Point(4, 5)
$script:badgePic.Size = New-Object System.Drawing.Size(50, 50)
$script:badgePic.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
$script:badgePic.BackColor = Get-Color $colors.Wall
$script:badgeTitle = New-TextLabel '连接中…' 60 6 148 23 $script:fontTitle $colors.Text $false
$script:badgeSub = New-TextLabel 'Clawd 桌面小窗' 60 30 148 20 $script:fontSmall $colors.Muted $false
$script:badgeAlert = New-TextLabel '' 212 9 44 26 $script:fontButton $colors.Text $false
$script:badgeAlert.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$script:badgeAlert.BackColor = Get-Color $colors.Accent
$script:badgeAlert.ForeColor = [System.Drawing.Color]::White
$script:collapsedPanel.Controls.Add($script:badgePic)
$script:collapsedPanel.Controls.Add($script:badgeTitle)
$script:collapsedPanel.Controls.Add($script:badgeSub)
$script:collapsedPanel.Controls.Add($script:badgeAlert)
$script:form.Controls.Add($script:expandedPanel)
$script:form.Controls.Add($script:collapsedPanel)

function Save-MiniState {
  if ($null -eq $script:form) { return }
  try {
    $dir = Split-Path -Parent $script:StateFile
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $state = @{ x = $script:form.Left; y = $script:form.Top; pinned = $script:pinned; collapsed = $script:collapsed } | ConvertTo-Json -Compress
    Set-Content -LiteralPath $script:StateFile -Value $state -Encoding UTF8
  } catch { }
}

function Update-PinUi {
  if ($script:pinned) { $script:pinBtn.Text = '置顶:开'; $script:pinBtn.BackColor = Get-Color $colors.Accent; $script:pinBtn.ForeColor = [System.Drawing.Color]::White }
  else { $script:pinBtn.Text = '置顶:关'; $script:pinBtn.BackColor = Get-Color $colors.Button; $script:pinBtn.ForeColor = Get-Color $colors.Text }
  $script:form.TopMost = [bool]$script:pinned
}

function Set-MiniCollapsed([bool]$value) {
  $script:collapsed = $value
  if ($null -eq $script:form) { return }
  $script:expandedPanel.Visible = (-not $value)
  $script:collapsedPanel.Visible = $value
  if ($value) { $script:form.ClientSize = New-Object System.Drawing.Size(264, 60) }
  else { $script:form.ClientSize = New-Object System.Drawing.Size(380, 224) }
  $wa = [System.Windows.Forms.Screen]::FromControl($script:form).WorkingArea
  $nx = [Math]::Max($wa.Left, [Math]::Min($script:form.Left, $wa.Right - $script:form.Width))
  $ny = [Math]::Max($wa.Top, [Math]::Min($script:form.Top, $wa.Bottom - $script:form.Height))
  $script:form.Location = New-Object System.Drawing.Point([int]$nx, [int]$ny)
  Set-RoundedRegion $script:form 14
  Save-MiniState
}

function Add-DragHandler($control) {
  $control.Add_MouseDown({
    param($sender, $e)
    if ($e.Button -ne [System.Windows.Forms.MouseButtons]::Left) { return }
    $script:drag.active = $true; $script:drag.moved = $false; $script:drag.source = $sender
    $script:drag.startX = [System.Windows.Forms.Cursor]::Position.X; $script:drag.startY = [System.Windows.Forms.Cursor]::Position.Y
    $script:drag.formX = $script:form.Left; $script:drag.formY = $script:form.Top
    $sender.Capture = $true
  })
  $control.Add_MouseMove({
    param($sender, $e)
    if (-not $script:drag.active -or $script:drag.source -ne $sender) { return }
    $x = [System.Windows.Forms.Cursor]::Position.X; $y = [System.Windows.Forms.Cursor]::Position.Y
    $dx = $x - $script:drag.startX; $dy = $y - $script:drag.startY
    if (-not $script:drag.moved -and ([Math]::Abs($dx) + [Math]::Abs($dy)) -gt 4) { $script:drag.moved = $true }
    if ($script:drag.moved) { $script:form.Location = New-Object System.Drawing.Point([int]($script:drag.formX + $dx), [int]($script:drag.formY + $dy)) }
  })
  $control.Add_MouseUp({
    param($sender, $e)
    if (-not $script:drag.active -or $script:drag.source -ne $sender) { return }
    $script:drag.active = $false; $sender.Capture = $false
    if ($script:drag.moved) { $script:suppressClickUntil = [DateTime]::Now.AddMilliseconds(180).Ticks; Save-MiniState }
    $script:drag.source = $null
  })
}
function Add-BadgeExpandClick($control) {
  $control.Add_Click({
    if ([DateTime]::Now.Ticks -lt $script:suppressClickUntil) { return }
    Set-MiniCollapsed $false
  })
}

Add-DragHandler $script:grip
Add-DragHandler $script:gripText
foreach ($control in @($script:collapsedPanel, $script:badgePic, $script:badgeTitle, $script:badgeSub, $script:badgeAlert)) {
  Add-DragHandler $control
  Add-BadgeExpandClick $control
}
$script:pinBtn.Add_Click({ $script:pinned = (-not $script:pinned); Update-PinUi; Save-MiniState })
$script:webBtn.Add_Click({ try { Start-Process $BridgeUrl } catch { } })
$script:collapseBtn.Add_Click({ Set-MiniCollapsed $true })
$script:closeBtn.Add_Click({ $script:form.Close() })

function Update-MiniFromBridge {
  $data = $null
  try { $data = Invoke-RestMethod -Uri $StateUrl -TimeoutSec 1 } catch { $data = $null }
  $view = Describe-State $data
  $gifPath = Join-Path $script:GifRoot $view.Gif
  if ($script:lastGif -ne $view.Gif -and (Test-Path -LiteralPath $gifPath)) {
    $old = $script:expandedPic.Image
    try {
      $img = [System.Drawing.Image]::FromFile($gifPath)
      $script:expandedPic.Image = $img
      $script:badgePic.Image = $img
      $script:lastGif = $view.Gif
      if ($null -ne $old) { $old.Dispose() }
    } catch { }
  }
  $tone = Get-Color (Convert-ToneColor $view.Tone)
  $script:stateLabel.Text = $view.Title
  $script:stateLabel.ForeColor = $tone
  $script:detailLabel.Text = $view.Detail
  $script:agentLabel.Text = $view.Agent
  $script:countsLabel.Text = $view.Counts
  $script:badgeTitle.Text = $view.Title
  $script:badgeTitle.ForeColor = $tone
  $script:badgeSub.Text = $view.Agent
  if ($view.BadgeAlert) { $script:badgeAlert.Text = $view.BadgeAlert; $script:badgeAlert.Visible = $true }
  else { $script:badgeAlert.Visible = $false }
}

$wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$startX = $wa.Right - $script:form.Width - 24
$startY = $wa.Bottom - $script:form.Height - 24
if ($null -ne $script:saved.x -and $null -ne $script:saved.y) {
  $startX = [Math]::Max($wa.Left, [Math]::Min([int]$script:saved.x, $wa.Right - 120))
  $startY = [Math]::Max($wa.Top, [Math]::Min([int]$script:saved.y, $wa.Bottom - 60))
}
$script:form.Location = New-Object System.Drawing.Point([int]$startX, [int]$startY)
Update-PinUi

$script:uiTimer = New-Object System.Windows.Forms.Timer
$script:uiTimer.Interval = 1000
$script:uiTimer.Add_Tick({ Update-MiniFromBridge })
$script:form.Add_Shown({
  Set-MiniCollapsed ([bool]$script:collapsed)
  Update-MiniFromBridge
  $script:uiTimer.Start()
  if ($UiSmokeMs -gt 0) {
    $script:closeTimer = New-Object System.Windows.Forms.Timer
    $script:closeTimer.Interval = $UiSmokeMs
    $script:closeTimer.Add_Tick({ $script:closeTimer.Stop(); Write-Output 'DESKTOP_MINI_UI_SMOKE_OK'; $script:form.Close() })
    $script:closeTimer.Start()
  }
})
$script:form.Add_FormClosed({
  $script:uiTimer.Stop()
  try { if ($null -ne $script:expandedPic.Image) { $script:expandedPic.Image.Dispose() } } catch { }
  try {
    if (Test-Path -LiteralPath $script:PidFile) {
      $pidInfo = Get-Content -LiteralPath $script:PidFile -Raw -Encoding UTF8 | ConvertFrom-Json
      if ([int]$pidInfo.pid -eq $PID) { Remove-Item -LiteralPath $script:PidFile -Force }
    }
  } catch { }
  try { $script:mutex.ReleaseMutex(); $script:mutex.Dispose() } catch { }
})
try {
  $runDir = Split-Path -Parent $script:PidFile
  if (-not (Test-Path -LiteralPath $runDir)) { New-Item -ItemType Directory -Path $runDir -Force | Out-Null }
  $pidJson = @{ pid = $PID; startedAt = (Get-Date).ToString('o') } | ConvertTo-Json -Compress
  Set-Content -LiteralPath $script:PidFile -Value $pidJson -Encoding UTF8
} catch { }
[void][System.Windows.Forms.Application]::Run($script:form)
