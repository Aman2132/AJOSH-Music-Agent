//go:build windows

// AJOSH graphical setup launcher. Build with GOOS=windows GOARCH=amd64 CGO_ENABLED=0.
package main

import (
 "bytes"
 "fmt"
 "os"
 "os/exec"
 "path/filepath"
 "strings"
 "syscall"
 "unsafe"
)

func showError(message string) {
 title, _ := syscall.UTF16PtrFromString("AJOSH Music Agent Setup")
 body, _ := syscall.UTF16PtrFromString(message)
 syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 0x10)
}

func main() {
 self, err := os.Executable()
 if err != nil { showError("Cannot locate the setup launcher: " + err.Error()); return }
 root := filepath.Dir(self)
 script := filepath.Join(root, "Setup-AJOSH.ps1")
 for _, path := range []string{script, filepath.Join(root, "package.json"), filepath.Join(root, "main.js")} {
  if info, err := os.Stat(path); err != nil || info.IsDir() { showError("Required AJOSH file missing: " + filepath.Base(path) + "\n\nExtract the entire AJOSH application ZIP, then open Setup-AJOSH.exe in the extracted AJOSH-MusicAgent folder. Do not launch from inside a ZIP or move the launcher on its own."); return }
 }
 // Use the Windows system directory, never a PowerShell executable from PATH or the project folder.
 buf := make([]uint16, 32768)
 n, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
 if n == 0 || n >= uintptr(len(buf)) { showError("Cannot locate the Windows system directory."); return }
 ps := filepath.Join(syscall.UTF16ToString(buf[:n]), "WindowsPowerShell", "v1.0", "powershell.exe")
 // RemoteSigned applies to this child only. It does not bypass Group Policy or change stored policy.
 cmd := exec.Command(ps, "-NoLogo", "-NoProfile", "-STA", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-WindowStyle", "Hidden", "-File", script)
 cmd.Dir = root
 cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
 var output bytes.Buffer
 cmd.Stdout, cmd.Stderr = &output, &output
 if err := cmd.Run(); err != nil {
  detail := strings.TrimSpace(output.String())
  if len(detail) > 1800 { detail = detail[:1800] + "..." }
  showError(fmt.Sprintf("The graphical setup could not finish (%v).\n\n%s\n\nIf Windows or your administrator blocks the script, do not disable security controls. Check the file's origin or contact your administrator.", err, detail))
 }
}
