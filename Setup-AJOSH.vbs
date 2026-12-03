Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
sh.Run Chr(34) & folder & "\Setup-AJOSH.exe" & Chr(34), 0, False
