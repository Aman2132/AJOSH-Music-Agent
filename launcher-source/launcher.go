//go:build windows

// AJOSH graphical setup launcher. Build with GOOS=windows GOARCH=amd64 CGO_ENABLED=0.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

// Set by build.ps1 from the exact script bytes shipped beside this executable.
var setupSHA256 string

func checkSetup(root, expected string) (string, error) {
	script := filepath.Join(root, "Setup-AJOSH.ps1")
	for _, name := range []string{"Setup-AJOSH.ps1", "package.json", "main.js"} {
		info, err := os.Stat(filepath.Join(root, name))
		if err != nil || !info.Mode().IsRegular() {
			return "", fmt.Errorf("required AJOSH file missing: %s; extract the complete application ZIP first", name)
		}
	}
	digest, err := hex.DecodeString(expected)
	if err != nil || len(digest) != sha256.Size {
		return "", fmt.Errorf("this setup launcher has no valid script fingerprint; rebuild it with launcher-source/build.ps1")
	}
	file, err := os.Open(script)
	if err != nil {
		return "", err
	}
	defer file.Close()
	hash := sha256.New()
	if _, err := io.Copy(hash, file); err != nil {
		return "", err
	}
	if !bytes.Equal(digest, hash.Sum(nil)) {
		return "", fmt.Errorf("Setup-AJOSH.ps1 does not match this launcher; restore the original script or rebuild the launcher after reviewing your changes")
	}
	return script, nil
}

func systemPowerShell() (string, error) {
	buf := make([]uint16, 32768)
	n, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return "", fmt.Errorf("cannot locate the Windows system directory")
	}
	return filepath.Join(syscall.UTF16ToString(buf[:n]), "WindowsPowerShell", "v1.0", "powershell.exe"), nil
}

func setupCommand(ps, root, script string) *exec.Cmd {
	// This child executes only the fingerprint-verified setup script. Bypass is process-only:
	// no policy or Internet-zone marker is changed, and Group Policy still takes precedence.
	cmd := exec.Command(ps, "-NoLogo", "-NoProfile", "-STA", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script)
	cmd.Dir = root
	// CREATE_NO_WINDOW suppresses the console only. SW_HIDE and -WindowStyle Hidden
	// also hide the first WinForms dialog, leaving setup running without a window.
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x08000000}
	return cmd
}

func showError(message string) {
	title, _ := syscall.UTF16PtrFromString("AJOSH Music Agent Setup")
	body, _ := syscall.UTF16PtrFromString(message)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 0x10)
}

func main() {
	self, err := os.Executable()
	if err != nil {
		showError("Cannot locate the setup launcher: " + err.Error())
		return
	}
	root := filepath.Dir(self)
	script, err := checkSetup(root, setupSHA256)
	if len(os.Args) == 2 && os.Args[1] == "--check-integrity" {
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		fmt.Fprintln(os.Stdout, "Setup integrity verified.")
		return
	}
	if err != nil {
		showError(err.Error())
		os.Exit(1)
	}
	ps, err := systemPowerShell()
	if err != nil {
		showError(err.Error())
		os.Exit(1)
	}
	cmd := setupCommand(ps, root, script)
	var output bytes.Buffer
	cmd.Stdout, cmd.Stderr = &output, &output
	if err := cmd.Run(); err != nil {
		detail := strings.TrimSpace(output.String())
		if len(detail) > 1800 {
			detail = detail[:1800] + "..."
		}
		showError(fmt.Sprintf("The graphical setup could not finish (%v).\n\n%s\n\nIf Windows or your administrator blocks the script, do not disable security controls. Check the file's origin or contact your administrator.", err, detail))
		os.Exit(1)
	}
}
