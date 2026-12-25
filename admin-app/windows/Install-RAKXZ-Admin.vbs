Option Explicit

Dim shell, fso, scriptPath, command, exitCode, errorFile, message
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptPath = fso.BuildPath(fso.GetParentFolderName(WScript.ScriptFullName), "Install-RAKXZ-Admin.ps1")
errorFile = fso.BuildPath(shell.ExpandEnvironmentStrings("%TEMP%"), "rakxz-admin-install-error.txt")

If fso.FileExists(errorFile) Then fso.DeleteFile errorFile, True

command = "powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File " & Chr(34) & scriptPath & Chr(34)
exitCode = shell.Run(command, 0, True)

If exitCode = 0 Then
    MsgBox "RAKXZ Admin berhasil dipasang. Shortcut tersedia di Desktop dan Start Menu.", vbInformation, "RAKXZ Admin"
Else
    message = "Instalasi gagal. Pastikan seluruh isi ZIP sudah diekstrak."
    If fso.FileExists(errorFile) Then
        message = fso.OpenTextFile(errorFile, 1).ReadAll
        fso.DeleteFile errorFile, True
    End If
    MsgBox message, vbCritical, "RAKXZ Admin"
End If
