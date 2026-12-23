package inventory

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"runtime"
	"strconv"
	"strings"
)

const AgentVersion = "0.1.0"

type SystemInventory struct {
	Hostname     string `json:"hostname"`
	Platform     string `json:"platform"`
	OSVersion    string `json:"osVersion"`
	AgentVersion string `json:"agentVersion"`
	Architecture string `json:"architecture"`
	IPAddress    string `json:"ipAddress"`
	CPUCores     int    `json:"cpuCores"`
	MemoryBytes  int64  `json:"memoryBytes"`
}

func Collect() (*SystemInventory, error) {
	hostname, err := os.Hostname()
	if err != nil {
		return nil, fmt.Errorf("get hostname: %w", err)
	}

	return &SystemInventory{
		Hostname:     hostname,
		Platform:     runtime.GOOS,
		OSVersion:    getOSVersion(),
		AgentVersion: AgentVersion,
		Architecture: runtime.GOARCH,
		IPAddress:    getLocalIP(),
		CPUCores:     runtime.NumCPU(),
		MemoryBytes:  getTotalMemory(),
	}, nil
}

func getOSVersion() string {
	file, err := os.Open("/etc/os-release")
	if err != nil {
		return runtime.GOOS
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "PRETTY_NAME=") {
			value := strings.TrimPrefix(line, "PRETTY_NAME=")
			return strings.Trim(value, `"'`)
		}
	}

	return runtime.GOOS
}

func getLocalIP() string {
	interfaces, err := net.Interfaces()
	if err != nil {
		return ""
	}

	for _, iface := range interfaces {
		if iface.Flags&net.FlagUp == 0 ||
			iface.Flags&net.FlagLoopback != 0 {
			continue
		}

		addresses, err := iface.Addrs()
		if err != nil {
			continue
		}

		for _, address := range addresses {
			var ip net.IP

			switch value := address.(type) {
			case *net.IPNet:
				ip = value.IP
			case *net.IPAddr:
				ip = value.IP
			}

			if ip != nil && ip.To4() != nil && !ip.IsLoopback() {
				return ip.String()
			}
		}
	}

	return ""
}

func getTotalMemory() int64 {
	file, err := os.Open("/proc/meminfo")
	if err != nil {
		return 0
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		fields := strings.Fields(scanner.Text())

		if len(fields) >= 2 && fields[0] == "MemTotal:" {
			kilobytes, err := strconv.ParseInt(fields[1], 10, 64)
			if err == nil {
				return kilobytes * 1024
			}
		}
	}

	return 0
}
