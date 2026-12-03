//go:build windows

package main

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func setupFixture(t *testing.T, script []byte) (string, string, string) {
	t.Helper()
	root := t.TempDir()
	for _, name := range []string{"main.js", "package.json"} {
		if err := os.WriteFile(filepath.Join(root, name), []byte("{}"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	file := filepath.Join(root, "Setup-AJOSH.ps1")
	if err := os.WriteFile(file, script, 0600); err != nil {
		t.Fatal(err)
	}
	hash := sha256.Sum256(script)
	return root, file, hex.EncodeToString(hash[:])
}

func TestSetupFingerprintRejectsChangedAndMissingScripts(t *testing.T) {
	root, file, hash := setupFixture(t, []byte("# reviewed script\r\n"))
	if _, err := checkSetup(root, hash); err != nil {
		t.Fatal(err)
	}
	if _, err := checkSetup(root, ""); err == nil {
		t.Fatal("missing build fingerprint was accepted")
	}
	if err := os.WriteFile(file, []byte("# changed script\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := checkSetup(root, hash); err == nil {
		t.Fatal("changed setup script was accepted")
	}
	if err := os.Remove(file); err != nil {
		t.Fatal(err)
	}
	if _, err := checkSetup(root, hash); err == nil {
		t.Fatal("missing setup script was accepted")
	}
}

func TestDownloadedVerifiedScriptRunsWithChildPolicyOnly(t *testing.T) {
	root, file, hash := setupFixture(t, []byte("[IO.File]::WriteAllText($env:AJOSH_LAUNCHER_PROBE, (Get-ExecutionPolicy -Scope Process))\r\n"))
	if err := os.WriteFile(file+":Zone.Identifier", []byte("[ZoneTransfer]\r\nZoneId=3\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	script, err := checkSetup(root, hash)
	if err != nil {
		t.Fatal(err)
	}
	ps, err := systemPowerShell()
	if err != nil {
		t.Fatal(err)
	}
	marker := filepath.Join(root, "child-policy.txt")
	cmd := setupCommand(ps, root, script)
	cmd.Env = append(os.Environ(), "AJOSH_LAUNCHER_PROBE="+marker)
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("downloaded script failed: %v: %s", err, output)
	}
	policy, err := os.ReadFile(marker)
	if err != nil {
		t.Fatal(err)
	}
	if strings.TrimSpace(string(policy)) != "Bypass" {
		t.Fatalf("unexpected child policy: %s", policy)
	}
	if _, err := os.ReadFile(file + ":Zone.Identifier"); err != nil {
		t.Fatal("launcher removed the script's Internet-zone marker")
	}
	if cmd.SysProcAttr.HideWindow || cmd.SysProcAttr.CreationFlags&0x08000000 == 0 || cmd.Dir != root {
		t.Fatal("setup must suppress its console without hiding the graphical dialog")
	}
	for _, arg := range cmd.Args {
		if strings.EqualFold(arg, "-WindowStyle") || strings.EqualFold(arg, "Hidden") {
			t.Fatal("PowerShell window hiding also hides the setup dialog")
		}
	}
}
