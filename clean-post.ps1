$p = Resolve-Path 'source\_posts\我的第一篇文章.md'
$c = [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)

# 删除零宽空格和 BOM
$c = $c.Replace([string][char]0x200B, '').Replace([string][char]0xFEFF, '')

# 把开头重复的 --- 合并成一行
$c = $c -replace '(?s)^---\r?\n---\r?\n', ('---' + [Environment]::NewLine)

# 以 UTF-8 无 BOM 写回
[System.IO.File]::WriteAllText($p, $c, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "清理完成"